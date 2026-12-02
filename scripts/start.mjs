import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { ensureRuntime } from './runtime.mjs';
const exe=await ensureRuntime();
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const child=spawn(exe,[resolve('.')],{stdio:'inherit',env,windowsHide:false});
child.on('exit',code=>process.exit(code??0));
