import { ensureRuntime, run } from './runtime.mjs';
import { resolve } from 'node:path';
import { mkdir,mkdtemp,cp } from 'node:fs/promises';
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
await mkdir('.cache',{recursive:true});await mkdir('test-output',{recursive:true});
const profile=await mkdtemp(resolve('.cache','electron-ui-'));
const output=resolve(profile,'results');
env.SIP_UI_TEST_OUTPUT=output;
const flags=['--user-data-dir='+profile];
// Some managed test hosts cannot create the Electron sandbox token. The
// compatibility mode applies only to this offline UI test, never the release.
if(process.argv.includes('--compat')) flags.push('--no-sandbox','--disable-crash-reporter');
try {
 await run(await ensureRuntime(),[...flags,resolve('tests/ui-smoke.cjs')],{env,windowsHide:true});
} finally {
 await cp(output,'test-output',{recursive:true,force:true}).catch(()=>{});
}
