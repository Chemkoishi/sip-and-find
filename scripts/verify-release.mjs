import {readFile,writeFile,readdir,stat} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
const pkg=JSON.parse(await readFile('package.json','utf8'));
const expected=JSON.parse(await readFile('database/database-verification.json','utf8'));
const output=resolve('release',`微醺手册-v${pkg.version}-Windows-x64`),app=resolve(output,'resources','app');
const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex');
const packaged=JSON.parse(await readFile(resolve(app,'package.json'),'utf8'));assert.equal(packaged.version,pkg.version);
const executable = resolve(output, `${pkg.productName}.exe`);
const versionInfo = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-Command',
 '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; (Get-Item -LiteralPath $env:SIP_RELEASE_EXE).VersionInfo | Select-Object FileVersion,ProductVersion,ProductName | ConvertTo-Json -Compress'
], {encoding: 'utf8', windowsHide: true, env: {...process.env, SIP_RELEASE_EXE: executable}}));
assert.equal(versionInfo.FileVersion, pkg.version);
assert.equal(versionInfo.ProductVersion, pkg.version);
assert.equal(versionInfo.ProductName, pkg.productName);
async function files(path){const found=[];for(const entry of await readdir(path,{withFileTypes:true})){const full=resolve(path,entry.name);if(entry.isDirectory())found.push(...await files(full));else found.push(full);}return found;}
const codeFiles=[...await files(resolve('web')),...await files(resolve('desktop'))];
for(const file of codeFiles)assert.equal(await hash(file),await hash(resolve(app,relative(resolve('.'),file))),`Packaged file mismatch: ${file}`);
assert.equal(await hash('database/cocktails.sqlite'),await hash(resolve(app,'database','cocktails.sqlite')));
const db=new DatabaseSync(resolve(app,'database','cocktails.sqlite'),{readOnly:true});
const integrity=db.prepare('PRAGMA integrity_check').get().integrity_check;assert.equal(integrity,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
const recipes=db.prepare('SELECT COUNT(*) AS n FROM recipes').get().n,raw=db.prepare('SELECT COUNT(*) AS n FROM source_records').get().n,chinese=db.prepare("SELECT COUNT(*) AS n FROM recipes WHERE source_id='iba' AND step_language='zh'").get().n;
assert.equal(recipes,expected.recipeCount);assert.equal(raw,expected.sourceRecordCount);assert.equal(chinese,102);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM recipe_step_texts').get().n,expected.stepPairs);db.close();
const zip=resolve('release',`微醺手册-v${pkg.version}-Windows-x64.zip`),size=(await stat(zip)).size;
const ui=JSON.parse(await readFile('test-output/ui-results.json','utf8'));assert.equal(ui.failed,0);assert.ok(ui.results.every(r=>r.status==='passed'));
const browser=JSON.parse(await readFile('test-output/v4-browser-results.json','utf8'));
const lab=JSON.parse(await readFile('test-output/lab-browser-results.json','utf8'));
assert.equal(lab.failed,0);
const boot=await readFile('test-output/v4-packaged-windows.json','utf8').then(JSON.parse,()=>null);
const report={version:pkg.version,executableProductVersion:versionInfo.ProductVersion,executableFileVersion:versionInfo.FileVersion,verifiedAt:new Date().toISOString(),filesCompared:codeFiles.length,
 recipeVersions:recipes,originalRecords:raw,chineseIbaRecipes:chinese,stepPairs:expected.stepPairs,databaseIntegrity:integrity,
 zipBytes:size,zipSha256:await hash(zip),desktopUiChecks:ui.passed,browserUiChecks:browser.passed.length,labBrowserChecks:lab.passed.length,
 packagedLaunchTested:Boolean(boot?.version===pkg.version&&boot.passed),launchTestMode:boot?.mode??null};
await writeFile(resolve('release',`v${pkg.version}-verification.json`),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
