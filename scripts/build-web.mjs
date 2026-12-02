import { cp,mkdir,access } from 'node:fs/promises';
await import('./prepare-library.mjs');
const source='web';
await access(source+'/index.html');
await mkdir('dist',{recursive:true});
await cp(source,'dist',{recursive:true});
console.log('已输出共享界面到 dist/，可用于 Capacitor 安卓打包。');
