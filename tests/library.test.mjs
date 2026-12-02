import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import recipes from '../web/data/recipes.mjs';
import {catalog,byId} from '../web/core/catalog.mjs';
import {findRecipes} from '../web/core/matching.mjs';
const report=JSON.parse(readFileSync(new URL('../database/import-report.json',import.meta.url),'utf8'));
test('配方与名称组数量、来源和发行范围与报告一致',()=>{
 const publicEdition=report.edition==='public';
 assert.ok(recipes.length>=(publicEdition?1500:1900));
 assert.equal(new Set(recipes.map(r=>r.familyId)).size,report.drinkCount);
 if(publicEdition){
   assert.deepEqual(report.sources.map(source=>source.id).sort(),['barassistant','iba','opendrinks','published']);
   assert.ok(recipes.filter(recipe=>recipe.source.id==='iba').every(recipe=>recipe.source.stepTextType==='summary'));
 }
 assert.equal(recipes.length,report.recipeCount);assert.equal(new Set(recipes.map(r=>r.id)).size,recipes.length);
 assert.deepEqual([...new Set(recipes.map(r=>r.source.id))].sort(),report.sources.map(s=>s.id).sort());
 assert.equal(recipes.filter(r=>r.source.id==='iba').length,102);
 assert.equal(report.recipeCount+report.sources.reduce((n,s)=>n+s.merged,0)+report.skipped.length,report.sourceRecordCount);
});
test('所有配方材料和做法均有引用，步骤和来源非空，原文得以保留',()=>{
 assert.equal(new Set(catalog.map(i=>i.id)).size,catalog.length);
 for(const r of recipes){
  assert.ok(r.ingredients.length>0,r.id);assert.ok(r.steps.length>0,r.id);assert.ok(r.steps.every(s=>typeof s==='string'&&s.trim()),r.id);
  assert.ok(r.source.originalIngredients.length>0,r.id);assert.ok(r.source.originalSteps,r.id);
  const url=new URL(r.source.url);assert.equal(url.protocol,'https:');
  if(r.source.id==='published')assert.equal(r.source.stepTextType,'summary');
  else assert.ok(['iba-world.com','www.thecocktaildb.com','github.com'].includes(url.hostname));
  for(const i of [...r.ingredients,...r.garnishes]){assert.ok(byId[i.id],r.id+'/'+i.id);assert.ok(i.amount);for(const id of i.anyOf??[])assert.ok(byId[id]);}
  for(const id of r.methods)assert.equal(byId[id].category,'method');
 }
});
test('默认完整字段记录与待核对记录可独立筛选；无虚构缺失用量',()=>{
 const complete=findRecipes(recipes,{quality:'complete'});const incomplete=findRecipes(recipes,{quality:'incomplete'});
 assert.equal(complete.length,report.completeCount);assert.equal(incomplete.length,report.incompleteCount);assert.equal(complete.length+incomplete.length,recipes.length);
 for(const m of complete)assert.deepEqual(m.recipe.dataQuality.missingAmounts,[]);
 assert.ok(incomplete.some(m=>m.recipe.ingredients.some(i=>i.amount.includes('来源未注明'))));
 const tiki=recipes.find(r=>r.id==='iba-tiki');assert.equal(tiki.dataQuality.status,'incomplete');
});
test('材料别名映射保留核心差别；果汁不与整果混淆',()=>{
 const last=recipes.find(r=>r.id==='last-word');assert.ok(last.ingredients.some(i=>i.id==='lime-juice'));
 const ramos=recipes.find(r=>r.id==='ramos-fizz');assert.ok(ramos.ingredients.some(i=>i.id==='cream'));
 assert.notEqual(byId['coconut-cream'].id,byId['coconut-liqueur'].id);
 assert.ok(recipes.find(r=>r.id==='three-dots-and-a-dash').ingredients.length>=8);
});
test('来源、酒精分类和搜索筛选能与匹配共同使用',()=>{
 const iba=findRecipes(recipes,{source:'iba'});assert.equal(iba.length,102);
 const zero=findRecipes(recipes,{alcohol:'non-alcoholic'});assert.ok(zero.length>100);assert.ok(zero.every(m=>m.recipe.alcoholic==='non-alcoholic'));
 assert.ok(findRecipes(recipes,{query:'B-52'}).length>0);
 assert.ok(findRecipes(recipes,{source:'barassistant',methods:['shake'],materials:['gin']}).every(m=>m.recipe.source.id==='barassistant'&&m.recipe.methods.includes('shake')));
});
test('SQLite 完整性与外键通过，全部来源原始记录和配方均落库',()=>{
 const db=new DatabaseSync(fileURLToPath(new URL('../database/cocktails.sqlite',import.meta.url)),{readOnly:true});
 try{assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);assert.equal(db.prepare('SELECT count(*) AS n FROM recipes').get().n,recipes.length);assert.equal(db.prepare('SELECT count(*) AS n FROM source_records').get().n,report.sourceRecordCount);assert.equal(db.prepare("SELECT count(*) AS n FROM source_records WHERE status='quarantined'").get().n,report.skipped.length);assert.equal(db.prepare('SELECT count(*) AS n FROM complete_recipes').get().n,report.completeCount);assert.equal(db.prepare('SELECT count(*) AS n FROM recipe_step_texts').get().n,recipes.length);assert.ok(db.prepare('SELECT count(*) AS n FROM stock_class_materials').get().n>=200);}finally{db.close();}
});
