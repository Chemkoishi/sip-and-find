import { cp,mkdir,rename,writeFile,access,readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NtExecutable, NtExecutableResource, Resource } from 'resedit';
import { ensureRuntime,runtimeDir,run,version } from './runtime.mjs';

async function setApplicationVersion(file, {productName, version: appVersion}) {
 const executable = NtExecutable.from(await readFile(file));
 const resources = NtExecutableResource.from(executable);
 const [info] = Resource.VersionInfo.fromEntries(resources.entries);
 if (!info) throw new Error('Electron 运行程序缺少 Windows 版本资源。');

 info.setFileVersion(appVersion);
 info.setProductVersion(appVersion);
 for (const language of info.getAllLanguagesForStringValues()) {
  info.setStringValues(language, {
   FileDescription: productName,
   ProductName: productName,
   FileVersion: appVersion,
   ProductVersion: appVersion
  });
 }
 info.outputToResourceEntries(resources.entries);
 resources.outputResource(executable);
 const updatedFile = file + '.tmp';
 await writeFile(updatedFile, Buffer.from(executable.generate()));
 await rename(updatedFile, file);
}

await import('./prepare-library.mjs');
await import('./export-database.mjs');
const recipeData=JSON.parse(await readFile('web/data/recipes.json','utf8'));
const packageData=JSON.parse(await readFile('package.json','utf8'));
await ensureRuntime();
const output=resolve('release',`微醺手册-v${packageData.version}-Windows-x64`);
await mkdir(output,{recursive:true});
const brandedExe=resolve(output,'微醺手册.exe');
let hasRuntime=false;
try{await access(brandedExe);hasRuntime=true;}catch{}
if(hasRuntime){
 const previous=JSON.parse(await readFile(resolve(output,'build-info.json'),'utf8'));
 if(previous.electronVersion!==version)throw new Error('运行环境版本已变化，请使用新的输出目录重新打包。');
}else{
 await cp(runtimeDir,output,{recursive:true});
 await rename(resolve(output,'electron.exe'),brandedExe);
}
await setApplicationVersion(brandedExe, packageData);
const appDir=resolve(output,'resources','app');
await mkdir(appDir,{recursive:true});
await cp('web',resolve(appDir,'web'),{recursive:true});
await cp('desktop',resolve(appDir,'desktop'),{recursive:true});
await cp('package.json',resolve(appDir,'package.json'));
await cp('LICENSE',resolve(appDir,'LICENSE'));
await mkdir(resolve(appDir,'database'),{recursive:true});
await cp('database/cocktails.sqlite',resolve(appDir,'database/cocktails.sqlite'));
await cp('database/import-report.json',resolve(appDir,'database/import-report.json'));
await cp('database/curation-report.json',resolve(appDir,'database/curation-report.json'));
await cp('database/README.md',resolve(appDir,'database/README.md'));
await cp('database/v4-coverage.json',resolve(appDir,'database/v4-coverage.json'));
await cp('database/name-translation-report.json',resolve(appDir,'database/name-translation-report.json'));
await cp('database/drink-names.csv',resolve(appDir,'database/drink-names.csv'));
await cp('database/licenses',resolve(appDir,'database/licenses'),{recursive:true});
await writeFile(resolve(output,'开始使用.txt'), `微醺手册 v${packageData.version}\r\n\r\n解压后双击「微醺手册.exe」启动。请保留整个文件夹。\r\n\r\n进入「调酒实验台」可选料、倒料和加冰。点击「搅拌」或「摇和」后拖动工具，拖动背景可转动视角。倒回原杯后点击「对照常见配方」评分。\r\n在列表、详情或跟做中点击中文、原文或中外文对照，立即切换酒名与步骤。\r\n白朗姆、金朗姆、黑朗姆等规格各自可选。搜索品牌可找到对应规格，配方详情保留原方指定材料。\r\n在详情切换同名配方版本，或打开同系列配方对比。\r\n\r\n内置 ${recipeData.length} 份离线配方，逐条保存来源。部分步骤使用参考译文。\r\n支持多酒柜、库存匹配、收藏、个人配方、用量换算、调酒记录和清单。\r\n个人资料存放在本机。可通过右上角的导出、导入备份在设备间转移。\r\n`);
const checksum=await import('node:crypto');
const fs=await import('node:fs/promises');
const data=await fs.readFile(resolve(output,'微醺手册.exe'));
await writeFile(resolve(output,'build-info.json'),JSON.stringify({appVersion:packageData.version,platform:'win32-x64',electronVersion:version,buildDate:new Date().toISOString(),exeSha256:checksum.createHash('sha256').update(data).digest('hex'),recipeCount:recipeData.length},null,2));
const zip=resolve('release',`微醺手册-v${packageData.version}-Windows-x64.zip`);
const q=s=>"'"+s.replaceAll("'","''")+"'";
await run('powershell.exe',['-NoProfile','-Command',`Compress-Archive -LiteralPath ${q(output)} -DestinationPath ${q(zip)} -Force`]);
console.log('Windows 软件已打包：'+output+'\\微醺手册.exe');
console.log('便携压缩包：'+zip);
