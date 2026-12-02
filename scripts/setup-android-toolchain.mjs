import {mkdir,readFile,writeFile,readdir,cp,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {downloadResumable} from './download-resumable.mjs';
const root=resolve('.cache/android-toolchain'),downloads=resolve(root,'downloads'),sdkHome=resolve(root,'sdk');await mkdir(downloads,{recursive:true});
const exists=async p=>{try{await access(p);return true;}catch{return false;}};
const hash=async(p,algorithm)=>{const h=createHash(algorithm);for await(const b of createReadStream(p))h.update(b);return h.digest('hex');};
async function download(url,file,algorithm,expected){
 if(await exists(file)&&await hash(file,algorithm)===expected)return;
 console.log('Downloading '+new URL(url).hostname+' / '+file.split(/[\\/]/).at(-1));
 const response=await fetch(url,{signal:AbortSignal.timeout(900000)});if(!response.ok)throw new Error(`Download HTTP ${response.status}: ${url}`);
 await pipeline(Readable.fromWeb(response.body),createWriteStream(file));if(await hash(file,algorithm)!==expected)throw new Error('Download checksum mismatch: '+file);console.log('Checksum verified: '+file.split(/[\\/]/).at(-1));
}
function run(command,args,{env=process.env,input}={}){return new Promise((resolve,reject)=>{const child=spawn(command,args,{env,stdio:[input?'pipe':'inherit','inherit','inherit'],windowsHide:true});if(input){child.stdin.on('error',()=>{});child.stdin.end(input);}child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error(command+' exit '+code)));});}
const quote=s=>"'"+s.replaceAll("'","''")+"'";
async function extract(file,dest){await mkdir(dest,{recursive:true});await run('powershell.exe',['-NoProfile','-Command',`Expand-Archive -LiteralPath ${quote(file)} -DestinationPath ${quote(dest)} -Force`]);}
const metadata=[{version:{openjdk_version:'21.0.2'}}];
const jdkLink='https://download.java.net/java/GA/jdk21.0.2/f2283984656d49d69e91c558476027ac/13/GPL/openjdk-21.0.2_windows-x64_bin.zip';
const checksum=(await(await fetch(jdkLink+'.sha256')).text()).trim().split(/\s+/)[0];
const jdk={name:'openjdk-21.0.2_windows-x64_bin.zip',link:jdkLink,checksum},jdkZip=resolve(downloads,jdk.name),jdkDir=resolve(root,'jdk21');
if(!await exists('.cache/android-repository.xml'))await downloadResumable('https://dl.google.com/android/repository/repository2-1.xml',resolve('.cache/android-repository.xml'));
const xml=await readFile('.cache/android-repository.xml','utf8');
const remote=[...xml.matchAll(/<remotePackage\b[\s\S]*?<\/remotePackage>/g)].map(x=>x[0]).find(x=>x.includes('path="cmdline-tools;latest"'));
if(!remote)throw new Error('Official Android command line tools metadata not found');
const archive=[...remote.matchAll(/<archive>[\s\S]*?<\/archive>/g)].map(x=>x[0]).find(x=>x.includes('<host-os>windows</host-os>'));
const sdkUrl='https://dl.google.com/android/repository/'+archive.match(/<url>([^<]+)<\/url>/)[1];
const sdkHash=archive.match(/<checksum[^>]*>([^<]+)<\/checksum>/)[1],sdkZip=resolve(downloads,'android-commandline-tools.zip');
await Promise.all([download(jdk.link,jdkZip,'sha256',jdk.checksum),download(sdkUrl,sdkZip,'sha1',sdkHash)]);
if(!await exists(jdkDir))await extract(jdkZip,jdkDir);
const jdkHome=resolve(jdkDir,(await readdir(jdkDir)).find(x=>x.startsWith('jdk-')));
if(!await exists(resolve(sdkHome,'cmdline-tools/latest/bin/sdkmanager.bat'))){const temp=resolve(root,'tools-unpacked');await extract(sdkZip,temp);await cp(resolve(temp,'cmdline-tools'),resolve(sdkHome,'cmdline-tools/latest'),{recursive:true});}
const env={...process.env,JAVA_HOME:jdkHome,ANDROID_HOME:sdkHome,ANDROID_SDK_ROOT:sdkHome,PATH:resolve(jdkHome,'bin')+';'+process.env.PATH};
await writeFile(resolve(root,'toolchain.json'),JSON.stringify({jdkHome,sdkHome,jdkVersion:metadata[0].version.openjdk_version,jdkSha256:jdk.checksum,sdkToolsSha1:sdkHash,sdkUrl},null,2));
const manager=resolve(sdkHome,'cmdline-tools/latest/bin/sdkmanager.bat');
await run('cmd.exe',['/d','/c',manager,`--sdk_root=${sdkHome}`,'--licenses'],{env,input:'y\n'.repeat(100)});
await import('./install-android-packages.mjs');
console.log('Isolated Android toolchain ready: '+root);
