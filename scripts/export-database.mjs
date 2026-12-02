import {DatabaseSync} from 'node:sqlite';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {catalog,stockClasses} from '../web/core/catalog.mjs';
import {sourceSteps} from '../web/core/recipe-text.mjs';
import {classicSeries} from '../web/core/classics.mjs';
const recipes=JSON.parse(await readFile('web/data/recipes.json','utf8'));
const report=JSON.parse(await readFile('database/import-report.json','utf8'));
const raw=JSON.parse(await readFile('database/source-records.json','utf8'));
await mkdir('database',{recursive:true});
const db=new DatabaseSync('database/cocktails.sqlite');
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS drink_names(family_id TEXT PRIMARY KEY,original_name TEXT NOT NULL,chinese_name TEXT NOT NULL,original_language TEXT NOT NULL,translation_status TEXT NOT NULL,metadata_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sources(id TEXT PRIMARY KEY,name TEXT NOT NULL,license TEXT,commit_sha TEXT,checked_at TEXT);
CREATE TABLE IF NOT EXISTS ingredients(id TEXT PRIMARY KEY,name TEXT NOT NULL,english TEXT,category TEXT NOT NULL,aliases_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS recipes(id TEXT PRIMARY KEY,family_id TEXT NOT NULL,name TEXT NOT NULL,english TEXT NOT NULL,source_id TEXT NOT NULL REFERENCES sources(id),source_url TEXT NOT NULL,glass TEXT,alcoholic TEXT,quality TEXT,step_language TEXT,notes TEXT,display_order INTEGER,missing_amounts_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS recipe_ingredients(recipe_id TEXT NOT NULL REFERENCES recipes(id),position INTEGER NOT NULL,role TEXT NOT NULL,ingredient_id TEXT NOT NULL REFERENCES ingredients(id),amount TEXT NOT NULL,optional INTEGER NOT NULL,any_of_json TEXT NOT NULL,note TEXT,original_name TEXT,amount_specified INTEGER,PRIMARY KEY(recipe_id,position,role));
CREATE TABLE IF NOT EXISTS recipe_methods(recipe_id TEXT NOT NULL REFERENCES recipes(id),method_id TEXT NOT NULL REFERENCES ingredients(id),PRIMARY KEY(recipe_id,method_id));
CREATE TABLE IF NOT EXISTS recipe_steps(recipe_id TEXT NOT NULL REFERENCES recipes(id),position INTEGER NOT NULL,text TEXT NOT NULL,PRIMARY KEY(recipe_id,position));
CREATE TABLE IF NOT EXISTS recipe_provenance(recipe_id TEXT NOT NULL REFERENCES recipes(id),position INTEGER NOT NULL,source_json TEXT NOT NULL,PRIMARY KEY(recipe_id,position));
CREATE TABLE IF NOT EXISTS recipe_step_texts(recipe_id TEXT PRIMARY KEY REFERENCES recipes(id),original_json TEXT NOT NULL,chinese_json TEXT NOT NULL,translation_status TEXT NOT NULL,aligned INTEGER NOT NULL,missing_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS stock_classes(id TEXT PRIMARY KEY,name TEXT NOT NULL,english TEXT NOT NULL,category TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS stock_class_materials(class_id TEXT NOT NULL REFERENCES stock_classes(id),ingredient_id TEXT NOT NULL REFERENCES ingredients(id),is_generic INTEGER NOT NULL,PRIMARY KEY(class_id,ingredient_id));
CREATE TABLE IF NOT EXISTS stock_class_parents(class_id TEXT NOT NULL REFERENCES stock_classes(id),generic_class_id TEXT NOT NULL REFERENCES stock_classes(id),PRIMARY KEY(class_id,generic_class_id));
CREATE TABLE IF NOT EXISTS classic_series(id TEXT PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS classic_series_drinks(series_id TEXT NOT NULL REFERENCES classic_series(id),family_id TEXT NOT NULL REFERENCES drink_names(family_id),position INTEGER NOT NULL,PRIMARY KEY(series_id,family_id));
CREATE TABLE IF NOT EXISTS source_records(source_id TEXT NOT NULL REFERENCES sources(id),record_id TEXT NOT NULL,record_json TEXT NOT NULL,status TEXT NOT NULL,PRIMARY KEY(source_id,record_id));
CREATE INDEX IF NOT EXISTS recipes_family ON recipes(family_id);
CREATE INDEX IF NOT EXISTS recipes_source_quality ON recipes(source_id,quality);
CREATE INDEX IF NOT EXISTS recipe_material ON recipe_ingredients(ingredient_id,recipe_id);
CREATE VIEW IF NOT EXISTS complete_recipes AS SELECT * FROM recipes WHERE quality='complete';
BEGIN;
DELETE FROM recipe_ingredients;DELETE FROM recipe_methods;DELETE FROM recipe_steps;DELETE FROM recipe_step_texts;DELETE FROM recipe_provenance;
DELETE FROM stock_class_materials;DELETE FROM stock_class_parents;DELETE FROM stock_classes;DELETE FROM classic_series_drinks;DELETE FROM classic_series;
DELETE FROM source_records;DELETE FROM recipes;DELETE FROM ingredients;DELETE FROM sources;DELETE FROM metadata;DELETE FROM drink_names;`);
try{
 const meta=db.prepare('INSERT INTO metadata VALUES(?,?)');for(const [key,value] of Object.entries(report))meta.run(key,JSON.stringify(value));
 const curation=JSON.parse(await readFile('database/curation-report.json','utf8'));meta.run('curation',JSON.stringify(curation));
 const v4=JSON.parse(await readFile('database/v4-coverage.json','utf8'));meta.run('v4Coverage',JSON.stringify(v4));
 try{const names=JSON.parse(await readFile('web/data/drink-names.json','utf8'));const insert=db.prepare('INSERT INTO drink_names VALUES(?,?,?,?,?,?)');for(const [id,name]of Object.entries(names))insert.run(id,name.original,name.chinese,name.originalLanguage,name.status,JSON.stringify(name));meta.run('nameTranslations',await readFile('database/name-translation-report.json','utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
 const source=db.prepare('INSERT INTO sources VALUES(?,?,?,?,?)');
 const licenses={iba:'IBA public recipe facts',cocktaildb:'TheCocktailDB API terms (development)',published:'Independently summarized public recipe facts',opendrinks:'MIT',barassistant:'MIT'};
 for(const s of report.sources)source.run(s.id,s.name,licenses[s.id],s.commit,s.checkedAt??report.collectedAt);
 const ingredient=db.prepare('INSERT INTO ingredients VALUES(?,?,?,?,?)');for(const i of catalog)ingredient.run(i.id,i.name,i.english,i.category,JSON.stringify(i.aliases??[]));
 const recipe=db.prepare('INSERT INTO recipes VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)');
 const material=db.prepare('INSERT INTO recipe_ingredients VALUES(?,?,?,?,?,?,?,?,?,?)');
 const method=db.prepare('INSERT INTO recipe_methods VALUES(?,?)');
 const step=db.prepare('INSERT INTO recipe_steps VALUES(?,?,?)');
 const provenance=db.prepare('INSERT INTO recipe_provenance VALUES(?,?,?)');
 const textPair=db.prepare('INSERT INTO recipe_step_texts VALUES(?,?,?,?,?,?)');
 for(const r of recipes){
  recipe.run(r.id,r.familyId,r.name,r.english,r.source.id,r.source.url,r.glass,r.alcoholic,r.dataQuality.status,r.stepLanguage,r.notes??'',r.order,JSON.stringify(r.dataQuality.missingAmounts));
  for(const role of ['ingredients','garnishes'])for(const [n,i] of r[role].entries())material.run(r.id,n,role,i.id,i.amount,Number(Boolean(i.optional)),JSON.stringify(i.anyOf??[]),i.note??'',i.originalName??null,Number(i.amountSpecified!==false));
  for(const m of r.methods)method.run(r.id,m);
  for(const [n,s] of r.steps.entries())step.run(r.id,n,s);
  const text=r.stepTranslation;
  textPair.run(r.id,JSON.stringify(sourceSteps(r)),JSON.stringify(r.steps),text.status,Number(text.aligned),JSON.stringify(text.missing));
  for(const [n,s] of [r.source,...(r.additionalSources??[])].entries())provenance.run(r.id,n,JSON.stringify(s));
 }
 const stock=db.prepare('INSERT INTO stock_classes VALUES(?,?,?,?)'),stockMember=db.prepare('INSERT INTO stock_class_materials VALUES(?,?,?)');
 const stockParent=db.prepare('INSERT INTO stock_class_parents VALUES(?,?)');
 for(const group of stockClasses)stock.run(group.id,group.name,group.english,group.category);
 for(const group of stockClasses){
  for(const id of group.members)stockMember.run(group.id,id,Number(group.generic===id));
  for(const parent of group.parents)stockParent.run(group.id,parent);
 }
 const series=db.prepare('INSERT INTO classic_series VALUES(?,?)'),seriesDrink=db.prepare('INSERT INTO classic_series_drinks VALUES(?,?,?)');
 const represented=new Set(recipes.map(recipe=>recipe.familyId));
 for(const item of classicSeries){series.run(item.id,item.name);item.members.forEach((family,position)=>{if(represented.has(family))seriesDrink.run(item.id,family,position);});}
 const record=db.prepare('INSERT INTO source_records VALUES(?,?,?,?)');
 for(const r of raw)record.run(r.source,String(r.id),JSON.stringify(r.raw),report.skipped.some(s=>s.source===r.source&&s.id===r.id)?'quarantined':'retained');
 db.exec('COMMIT;');
 const integrity=db.prepare('PRAGMA integrity_check').get();
 if(integrity.integrity_check!=='ok')throw new Error(JSON.stringify(integrity));
 const actual=db.prepare('SELECT count(*) AS count FROM recipes').get().count;
 if(actual!==recipes.length)throw new Error('SQLite record count mismatch');
 if(db.prepare('PRAGMA foreign_key_check').all().length)throw new Error('SQLite foreign key check failed');
 const summary={recipeCount:actual,sourceRecordCount:raw.length,integrity:'ok',drinkGroups:represented.size,
   stepPairs:db.prepare('SELECT count(*) AS n FROM recipe_step_texts').get().n,
   stockClasses:stockClasses.length,classicSeries:classicSeries.length,checkedAt:v4.date};
 await writeFile('database/database-verification.json',JSON.stringify(summary,null,2));
 console.log('SQLite export verified:',JSON.stringify(summary));
}catch(error){try{db.exec('ROLLBACK;');}catch{}throw error;}finally{db.close();}
