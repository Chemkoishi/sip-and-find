import {readFile,mkdir,access,readdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {spawn} from 'node:child_process';
import {downloadResumable} from './download-resumable.mjs';
export function run(command,args,{env=process.env,cwd=process.cwd(),input}={}){return new Promise((res,rej)=>{const child=spawn(command,args,{env,cwd,stdio:[input?'pipe':'inherit','inherit','inherit'],windowsHide:true});if(input){child.stdin.on('error',()=>{});child.stdin.end(input);}child.on('error',rej);child.on('exit',code=>code===0?res():rej(new Error(command+' failed ('+code+')')));});}
export const sha256=async file=>{const h=createHash('sha256');for await(const b of createReadStream(file))h.update(b);return h.digest('hex');};
export async function androidEnvironment(){
 const root=resolve(process.env.SIP_ANDROID_TOOLCHAIN??'.cache/android-toolchain'),toolchain=JSON.parse(await readFile(resolve(root,'toolchain.json'),'utf8'));
 const version='8.14.3',filename=`gradle-${version}-bin.zip`,archive=resolve(root,'downloads',filename),destination=resolve(root,'gradle'),gradle=resolve(destination,`gradle-${version}/bin/gradle.bat`);
 let installed=false;try{await access(gradle);installed=true;}catch{}
 if(!installed){
  const official=`https://downloads.gradle.org/distributions/${filename}`,checksum=(await(await fetch(official+'.sha256')).text()).trim();
  let downloaded=false;try{downloaded=await sha256(archive)===checksum;}catch{}
  if(!downloaded){for(const url of [`https://repo.huaweicloud.com/gradle/${filename}`,official,`https://mirrors.cloud.tencent.com/gradle/${filename}`]){try{console.log('Downloading Gradle from '+new URL(url).hostname);await downloadResumable(url,archive);if(await sha256(archive)!==checksum)throw new Error('Official Gradle checksum mismatch');downloaded=true;break;}catch(error){console.log(error.message);}}if(!downloaded)throw new Error('Gradle download unavailable');}
  await mkdir(destination,{recursive:true});const q=s=>"'"+s.replaceAll("'","''")+"'";await run('powershell.exe',['-NoProfile','-Command',`Expand-Archive -LiteralPath ${q(archive)} -DestinationPath ${q(destination)} -Force`]);
 }
 const gradleHome=resolve(process.env.SIP_ANDROID_GRADLE_HOME??'.cache/android-gradle'),buildTemp=resolve('.cache/gradle-tmp');
 await mkdir(gradleHome,{recursive:true});await mkdir(buildTemp,{recursive:true});
 const proxyValue=process.env.HTTPS_PROXY??process.env.HTTP_PROXY;
 if(proxyValue){const proxy=new URL(proxyValue);const properties=[`systemProp.https.proxyHost=${proxy.hostname}`,`systemProp.https.proxyPort=${proxy.port||80}`,`systemProp.http.proxyHost=${proxy.hostname}`,`systemProp.http.proxyPort=${proxy.port||80}`,'systemProp.http.nonProxyHosts=localhost|127.*|[::1]'];if(proxy.username){properties.push(`systemProp.https.proxyUser=${decodeURIComponent(proxy.username)}`,`systemProp.http.proxyUser=${decodeURIComponent(proxy.username)}`,`systemProp.https.proxyPassword=${decodeURIComponent(proxy.password)}`,`systemProp.http.proxyPassword=${decodeURIComponent(proxy.password)}`);}await writeFile(resolve(gradleHome,'gradle.properties'),properties.join('\n')+'\n',{mode:0o600});}
 if(process.env.NODE_EXTRA_CA_CERTS){try{await run(resolve(toolchain.jdkHome,'bin/keytool.exe'),['-importcert','-noprompt','-alias','workspace-network-ca','-file',process.env.NODE_EXTRA_CA_CERTS,'-keystore',resolve(toolchain.jdkHome,'lib/security/cacerts'),'-storepass','changeit']);}catch{console.log('Network CA already present or not required.');}}
 return {...toolchain,gradle,buildTemp,env:{...process.env,
  JAVA_HOME:toolchain.jdkHome,ANDROID_HOME:toolchain.sdkHome,ANDROID_SDK_ROOT:toolchain.sdkHome,
  GRADLE_USER_HOME:gradleHome,TEMP:buildTemp,TMP:buildTemp,PATH:resolve(toolchain.jdkHome,'bin')+';'+process.env.PATH}};
}
