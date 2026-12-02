import { mkdir, readFile, writeFile, access, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
export const version = '44.7.2';
// SHA256 from the official GitHub release asset's digest (verified 2026-10-14).
const archiveSha256 = '10a89447ef64ac5cb9f782af48ffd83734a40ae91681259d1048ca3c9e6c5da4';
const cacheDir = resolve(process.env.SIP_ELECTRON_CACHE ?? '.cache');
export const runtimeDir = resolve(cacheDir, `electron-${version}-win32-x64`);
export const electronPath = resolve(runtimeDir, 'electron.exe');
export function run(command, args, options={}) {
  return new Promise((ok,bad)=>{
    const child=spawn(command,args,{stdio:'inherit',...options});
    child.on('error',bad); child.on('exit',code=>code===0?ok():bad(new Error(`${command} exited ${code}`)));
  });
}
export async function ensureRuntime() {
  try { await access(electronPath); return electronPath; } catch {}
  await mkdir(cacheDir,{recursive:true});
  const name=`electron-v${version}-win32-x64.zip`;
  const archive=resolve(cacheDir,name);
  const base=`https://github.com/electron/electron/releases/download/v${version}/`;
  console.log(`正在准备 Electron ${version} 运行环境…`);
  const expected=archiveSha256;
  let data;
  try { data=await readFile(archive); } catch {}
  if(!data || createHash('sha256').update(data).digest('hex')!==expected) {
    for(const url of [base+name,`https://npmmirror.com/mirrors/electron/${version}/${name}`]) {
      try {
        const response=await fetch(url,{signal:AbortSignal.timeout(120000)});
        if(!response.ok)throw new Error(`HTTP ${response.status}`);
        const chunks=[];let bytes=0,last=0;
        for await(const chunk of response.body){chunks.push(chunk);bytes+=chunk.length;if(bytes-last>30*1024*1024){last=bytes;console.log(`已下载 ${Math.round(bytes/1024/1024)} MB`);}}
        data=Buffer.concat(chunks);break;
      }catch(error){console.log('下载地址暂不可用，尝试下一地址。');}
    }
    if(!data)throw new Error('无法下载 Electron 运行环境，请检查网络后重试。');
    if(createHash('sha256').update(data).digest('hex')!==expected) throw new Error('Electron SHA256 校验失败');
    await writeFile(archive+'.partial',data); await rename(archive+'.partial',archive);
  }
  await mkdir(runtimeDir,{recursive:true});
  const quote=s=>"'"+s.replaceAll("'","''")+"'";
  await run('powershell.exe',['-NoProfile','-Command',`Expand-Archive -LiteralPath ${quote(archive)} -DestinationPath ${quote(runtimeDir)} -Force`]);
  console.log('运行环境已准备，SHA256 校验通过。');
  return electronPath;
}
