import {readFile,writeFile,mkdir,cp,access} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {sha256} from './android-build-env.mjs';
import {commonRecipeBank} from '../web/lab/recipe-bank.mjs';

const readJson=path=>readFile(path,'utf8').then(JSON.parse);
const pkg=await readJson('package.json');
const tc=await readJson(resolve(process.env.SIP_ANDROID_TOOLCHAIN??'.cache/android-toolchain','toolchain.json'));
const expected=await readJson('database/database-verification.json');
const reportPath=resolve('release','v'+pkg.version+'-android-verification.json');
const report=await readJson(reportPath);
const filename='微醺手册-v'+pkg.version+'-Android-release.apk';
const apk=resolve('release',filename);
const buildTools=resolve(tc.sdkHome,'build-tools/36.0.0');
const jar=resolve(tc.jdkHome,'bin/jar.exe'),java=resolve(tc.jdkHome,'bin/java.exe');
const run=(exe,args,cwd)=>execFileSync(exe,args,{encoding:'utf8',windowsHide:true,cwd});
const entries=run(jar,['tf',apk]).trim().split(/\r?\n/);
assert.ok(!entries.some(path=>/\.p12$|\.jks$|\.secrets|password\.txt/i.test(path)));

const temp=resolve('.cache/apk-verification');
await mkdir(temp,{recursive:true});
const asciiApk=resolve(temp,'v4-package.apk');
await cp(apk,asciiApk);
const aapt=resolve(buildTools,'aapt.exe');
const badging=run(aapt,['dump','badging',asciiApk]);
assert.ok(badging.includes("name='"+report.applicationId+"' versionCode='"+report.versionCode+"' versionName='"+pkg.version+"'"));
assert.match(badging,/sdkVersion:'24'/);
assert.match(badging,/targetSdkVersion:'36'/);
assert.match(badging,/launchable-activity: name='com\.sipandfind\.app\.MainActivity'/);
assert.doesNotMatch(badging,/application-debuggable|MANAGE_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|READ_CONTACTS/);
run(resolve(buildTools,'zipalign.exe'),['-c','-p','4',asciiApk]);

function signature(file){
  return run(java,['-jar',resolve(buildTools,'lib/apksigner.jar'),'verify','--verbose','--print-certs',file]);
}
const verified=signature(asciiApk);
const digest=output=>output.match(/certificate SHA-256 digest: ([a-f0-9]{64})/i)?.[1];
const fingerprint=digest(verified);
assert.ok(fingerprint);
assert.match(verified,/APK Signature Scheme v[23]\): true/);
const checkedEarlierVersions=[];
for(const version of ['3.0.0','4.0.0','4.1.0','4.2.0','4.3.0','4.4.0','4.5.0','4.6.0','4.6.1','0.9.0','0.9.1','0.9.2','0.9.3','0.9.4','0.9.5'].filter(version=>version!==pkg.version)){
  const previous=resolve(process.env.SIP_PREVIOUS_RELEASES??'release','微醺手册-v'+version+'-Android-release.apk');
  if(!await access(previous).then(()=>true,()=>false))continue;
  assert.equal(fingerprint,digest(signature(previous)),'Signing certificate changed since '+version);
  checkedEarlierVersions.push(version);
}

const webFiles=['index.html','app.mjs','translation-view.mjs','translation.css','core/translation.mjs','core/user-data.mjs',
  'core/page-translation.mjs','data/interface-language.mjs','data/library-meta.mjs','data/recipes.mjs','data/recipes.json','data/drink-names.json','data/stock-groups.mjs',
  'data/classic-series.mjs','core/recipe-text.mjs','styles.css','lab/lab.css','lab/index.mjs','lab/ingredients.mjs',
  'lab/cup-view.mjs','lab/physics.mjs','lab/scoring.mjs','lab/measure-ui.mjs','lab/result-view.mjs',
  'lab/pour-meter.mjs','lab/liquid-layers.mjs','lab/optics.mjs','lab/air-effects.mjs','lab/render-air.mjs','lab/recipe-bank.mjs',
  'lab/glass-shapes.mjs','lab/serving-glass.mjs','lab/ice-shapes.mjs','lab/render-ice.mjs','lab/liquid-volume.mjs',
  'lab/glass-view.mjs','lab/cup-scene.mjs','lab/bar-scene.mjs','lab/studio.mjs','lab/tool-scene.mjs',
  'lab/tool-motion.mjs','lab/shaker-liquid.mjs','lab/practice-review.mjs','lab/practice-history-view.mjs'];
const databaseFiles=['cocktails.sqlite','v4-coverage.json','licenses/SOURCES.md'];
const assets=Object.fromEntries([
  ...webFiles.map(file=>['assets/public/'+file,'web/'+file]),
  ...databaseFiles.map(file=>['assets/database/'+file,'database/'+file])
]);
run(jar,['xf',apk,...Object.keys(assets)],temp);
for(const [entry,path] of Object.entries(assets)){
  if(entry.endsWith('.sqlite'))continue;
  assert.equal(await sha256(resolve(temp,entry)),await sha256(path),entry);
}
const db=new DatabaseSync(resolve(temp,'assets/database/cocktails.sqlite'),{readOnly:true});
const workspaceDb=new DatabaseSync('database/cocktails.sqlite',{readOnly:true});
try {
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  assert.equal(db.prepare('SELECT count(*) AS n FROM recipes').get().n,expected.recipeCount);
  assert.equal(db.prepare('SELECT count(*) AS n FROM drink_names').get().n,expected.drinkGroups);
  assert.equal(db.prepare('SELECT count(*) AS n FROM recipe_step_texts').get().n,expected.stepPairs);
  assert.equal(db.prepare('SELECT count(*) AS n FROM stock_classes').get().n,expected.stockClasses);
  assert.equal(db.prepare('SELECT count(*) AS n FROM classic_series').get().n,expected.classicSeries);
  // SQLite page headers change when the same content is rebuilt for Windows.
  // Compare the ordered logical rows to verify the published recipe dataset.
  for(const [table,order] of [
    ['recipes','id'],['ingredients','id'],['sources','id'],['drink_names','family_id'],
    ['recipe_ingredients','recipe_id, role, position'],['recipe_methods','recipe_id, method_id'],
    ['recipe_step_texts','recipe_id'],['recipe_provenance','recipe_id, position'],
    ['source_records','source_id, record_id'],['stock_classes','id'],['stock_class_materials','class_id, ingredient_id'],['stock_class_parents','class_id, generic_class_id'],
    ['classic_series','id'],['classic_series_drinks','series_id, family_id']
  ]){
    const select='SELECT * FROM '+table+' ORDER BY '+order;
    assert.deepEqual(db.prepare(select).all(),workspaceDb.prepare(select).all(),table);
  }
} finally {
  db.close();
  workspaceDb.close();
}
assert.equal(await sha256(apk),report.sha256);
const runtime=await readJson('test-output/android-v4-runtime.json').catch(()=>null);
const ui=await readJson('test-output/v4-browser-results.json').catch(()=>null);
const lab=await readJson('test-output/lab-browser-results.json').catch(()=>null);
const pours=await readJson('test-output/lab-pour-browser-results.json').catch(()=>null);
const visuals=await readJson('test-output/lab-visual-browser-results.json').catch(()=>null);
const glass=await readJson('test-output/lab-glass-browser-results.json').catch(()=>null);
const studio=await readJson('test-output/lab-studio-browser-results.json').catch(()=>null);
const tools=await readJson('test-output/lab-tools-browser-results.json').catch(()=>null);
const bank=commonRecipeBank(await readJson(resolve(temp,'assets/public/data/recipes.json')));
assert.ok(bank.length>=200&&bank.length<=300);
Object.assign(report,{
  certificateSha256:fingerprint,previousSignatureMatches:checkedEarlierVersions.length?true:null,checkedEarlierVersions,debuggable:false,
  packagedDataVerified:true,sqliteIntegrity:'ok',privateKeyExcluded:true,stepPairs:expected.stepPairs,
  stockClasses:expected.stockClasses,classicSeries:expected.classicSeries,
  sharedBrowserChecks:ui?.passed?.length??null,labBrowserChecks:lab?.passed?.length??null,
  pourBrowserChecks:pours?.failed===0?pours.passed.length:null,
  touchBrowserVerified:pours?.failed===0&&pours.verifiedTouchEvents===true,
  visualBrowserChecks:visuals?.failed===0?visuals.passed.length:null,gameReferenceRecipes:bank.length,
  glassBrowserChecks:glass?.failed===0?glass.passed.length:null,
  studioBrowserChecks:studio?.failed===0?studio.passed.length:null,
  toolBrowserChecks:tools?.failed===0?tools.passed.length:null,
  androidRuntimeTested:Boolean(runtime?.apkSha256===report.sha256 && runtime.passed),
  physicalDeviceTested:Boolean(runtime?.apkSha256===report.sha256 && runtime.passed && runtime.physicalDevice)
});
await writeFile(reportPath,JSON.stringify(report,null,2)+'\n');
await writeFile(resolve('release',filename+'.sha256'),report.sha256+'  '+filename+'\n');
console.log(JSON.stringify(report,null,2));
