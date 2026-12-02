import {readFile,writeFile,mkdir,access,cp}from'node:fs/promises';
import{resolve}from'node:path';import{randomBytes}from'node:crypto';
import{androidEnvironment,run,sha256}from'./android-build-env.mjs';
import{validateNameCoverage}from'./validate-name-coverage.mjs';
await import('./build-native.mjs');await import('./build-web.mjs');await import('./export-database.mjs');const coverage=await validateNameCoverage();
const pkg=JSON.parse(await readFile('package.json','utf8')),toolchain=await androidEnvironment();
const gradleConfig=await readFile('android/app/build.gradle','utf8');
const versionCode=Number(gradleConfig.match(/\bversionCode\s+(\d+)/)?.[1]);
if(!versionCode||gradleConfig.match(/\bversionName\s+"([^"]+)"/)?.[1]!==pkg.version)throw new Error('Android 版本号与 package.json 不一致。');
await run(process.execPath,['node_modules/@capacitor/cli/bin/capacitor','sync','android']);
await writeFile('android/local.properties','sdk.dir='+toolchain.sdkHome.replaceAll('\\','/')+'\n');
await mkdir('android/app/src/main/assets/database',{recursive:true});for(const name of ['cocktails.sqlite','import-report.json','name-translation-report.json','v4-coverage.json'])await cp('database/'+name,'android/app/src/main/assets/database/'+name);
await cp('database/licenses','android/app/src/main/assets/database/licenses',{recursive:true});
await run('cmd.exe',['/d','/c',toolchain.gradle,'--no-daemon','--max-workers=2',
  '-Dorg.gradle.jvmargs=-Xmx1536m -Djava.io.tmpdir='+toolchain.buildTemp.replaceAll('\\','/'),':app:assembleRelease'],
  {env:toolchain.env,cwd:resolve('android')});
const sharedSigningDir=process.env.SIP_ANDROID_SIGNING_DIR;
const secretDir=resolve(sharedSigningDir??'.secrets'),keystore=resolve(secretDir,'android-release.p12'),password=resolve(secretDir,'android-release-password.txt');
if(sharedSigningDir){await Promise.all([access(keystore),access(password)]);}else{await mkdir(secretDir,{recursive:true});}
let exists=false;try{await access(keystore);exists=true;}catch{}
if(!exists){await writeFile(password,randomBytes(32).toString('hex')+'\n',{mode:0o600});await run(resolve(toolchain.jdkHome,'bin/keytool.exe'),['-genkeypair','-storetype','PKCS12','-keystore',keystore,'-storepass:file',password,'-keypass:file',password,'-alias','sip-and-find-release','-keyalg','RSA','-keysize','3072','-sigalg','SHA256withRSA','-validity','10000','-dname','CN=Sip and Find'],{env:toolchain.env});}
if(!sharedSigningDir)await writeFile(resolve(secretDir,'签名备份说明.txt'),'此目录包含 Android 发布签名密钥及密码。请私下备份整个目录。\r\n后续更新须继续使用同一密钥；源码压缩包和 APK 不包含私钥。\r\n请勿上传此目录到公开仓库或发送给无关人员。\r\n');
const output=resolve('release',`微醺手册-v${pkg.version}-Android-release.apk`),aligned=resolve('.cache','android-release-aligned.apk'),buildTools=resolve(toolchain.sdkHome,'build-tools/36.0.0');await mkdir('release',{recursive:true});
await run(resolve(buildTools,'zipalign.exe'),['-f','-p','4',resolve('android/app/build/outputs/apk/release/app-release-unsigned.apk'),aligned],{env:toolchain.env});
// PKCS12 uses the store password for the key; reading the same password file twice exhausts its stream.
await run('cmd.exe',['/d','/c',resolve(buildTools,'apksigner.bat'),'sign','--ks',keystore,'--ks-key-alias','sip-and-find-release','--ks-pass','file:'+password,'--out',output,aligned],{env:toolchain.env});
await run('cmd.exe',['/d','/c',resolve(buildTools,'apksigner.bat'),'verify','--verbose','--print-certs',output],{env:toolchain.env});
await run(resolve(buildTools,'zipalign.exe'),['-c','-p','4',output],{env:toolchain.env});
const report={version:pkg.version,applicationId:'com.sipandfind.app',versionCode,minimumAndroid:'7.0 (API 24)',targetSdk:36,...coverage,releaseType:'signed-release-apk',signatureVerified:true,alignmentVerified:true,sha256:await sha256(output),builtAt:new Date().toISOString()};
await writeFile(resolve('release',`v${pkg.version}-android-verification.json`),JSON.stringify(report,null,2));console.log('Signed Android release APK: '+output);console.log(JSON.stringify(report,null,2));
