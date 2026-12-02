import {spawn} from 'node:child_process';
import {stat,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
export async function downloadResumable(url,file){
 await mkdir(dirname(file),{recursive:true});
 await new Promise((res,rej)=>{const p=spawn('curl.exe',['--silent','--show-error','--fail','--location','--retry','5','--retry-all-errors','--continue-at','-','--connect-timeout','20','--speed-limit','1024','--speed-time','60','--max-time','1200','--output',file,url],{stdio:'inherit',windowsHide:true});p.on('error',rej);p.on('exit',code=>code===0?res():rej(new Error('Resumable download exit '+code)));});
 console.log('Downloaded '+(await stat(file)).size+' bytes: '+file.split(/[\\/]/).at(-1));
}
