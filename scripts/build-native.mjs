import {build} from 'esbuild';
await build({entryPoints:['native/bridge.mjs'],outfile:'web/vendor/native-bridge.mjs',bundle:true,format:'esm',platform:'browser',target:'es2020',minify:true,legalComments:'eof'});
console.log('Native bridge bundled; browser fallback retained.');
