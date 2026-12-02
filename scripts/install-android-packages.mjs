import {readFile,mkdir,cp,writeFile,readdir,access} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import {spawn} from 'node:child_process';
const root=resolve('.cache/android-toolchain'),{sdkHome}=JSON.parse(await readFile(resolve(root,'toolchain.json'),'utf8'));
const xml=await readFile('.cache/android-repository.xml','utf8'),packages=[...xml.matchAll(/<remotePackage\b[\s\S]*?<\/remotePackage>/g)].map(x=>x[0]);
const hash=async p=>{const h=createHash('sha1');for await(const b of createReadStream(p))h.update(b);return h.digest('hex');};
const exists=async p=>{try{await access(p);return true;}catch{return false;}};
const quote=s=>"'"+s.replaceAll("'","''")+"'";
async function install(id,directory){
 if(await exists(resolve(sdkHome,directory,'source.properties')))return console.log('Installed: '+id);
 const pkg=packages.find(x=>x.includes(`path="${id}"`));if(!pkg)throw new Error('Package unavailable: '+id);
 const archives=[...pkg.matchAll(/<archive>[\s\S]*?<\/archive>/g)].map(x=>x[0]);const archive=archives.find(x=>x.includes('<host-os>windows</host-os>'))??archives.find(x=>!x.includes('<host-os>'));
 const url='https://dl.google.com/android/repository/'+archive.match(/<url>([^<]+)<\/url>/)[1],checksum=archive.match(/<checksum[^>]*>([^<]+)<\/checksum>/)[1];
 const file=resolve(root,'downloads',id.replaceAll(';','-')+'.zip');
 if(!await exists(file)||await hash(file)!==checksum){console.log('Downloading '+id);const response=await fetch(url,{signal:AbortSignal.timeout(900000)});if(!response.ok)throw new Error('HTTP '+response.status);await pipeline(Readable.fromWeb(response.body),createWriteStream(file));if(await hash(file)!==checksum)throw new Error('Invalid official checksum');}
 const unpack=resolve(root,'unpacked',id.replaceAll(';','-'));await mkdir(unpack,{recursive:true});
 await new Promise((res,rej)=>{const p=spawn('powershell.exe',['-NoProfile','-Command',`Expand-Archive -LiteralPath ${quote(file)} -DestinationPath ${quote(unpack)} -Force`],{stdio:'inherit',windowsHide:true});p.on('exit',c=>c===0?res():rej(new Error('Unzip failed')));});
 const folders=await readdir(unpack),source=folders.length===1?resolve(unpack,folders[0]):unpack;await cp(source,resolve(sdkHome,directory),{recursive:true});console.log('Installed '+id+' (official SHA1 verified)');
 const licenseId=pkg.match(/<uses-license ref="([^"]+)"/)?.[1];if(licenseId){const license=[...xml.matchAll(/<license\b[\s\S]*?<\/license>/g)].map(x=>x[0]).find(x=>x.includes(`id="${licenseId}"`));const text=license.replace(/^<license[^>]*>/,'').replace(/<\/license>$/,'').replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>');await mkdir(resolve(sdkHome,'licenses'),{recursive:true});await writeFile(resolve(sdkHome,'licenses',licenseId),createHash('sha1').update(text).digest('hex')+'\n');}
}
await Promise.all([install('platforms;android-36','platforms/android-36'),install('build-tools;36.0.0','build-tools/36.0.0'),install('build-tools;35.0.0','build-tools/35.0.0')]);
