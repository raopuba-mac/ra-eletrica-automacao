// Build for the Node compatibility runtime without browser-only CJS shims.
import { build } from 'esbuild';
import { isBuiltin } from 'node:module';
import { writeFile } from 'node:fs/promises';
const outfile='tests/erp-cloudflare/ui/worker-bundle.mjs';
const result=await build({entryPoints:['tests/erp-cloudflare/ui/worker.ts'],outfile,bundle:true,
  platform:'node',format:'esm',target:'es2022',external:['cloudflare:node','node:*'],
  metafile:true,write:false});
const calls=[...new Set(Object.values(result.metafile.outputs).flatMap(x=>x.imports)
  .filter(x=>x.kind==='require-call'&&isBuiltin(x.path)).map(x=>x.path))];
const imports=calls.map((name,i)=>'import ra_builtin_'+i+' from '+JSON.stringify(name.startsWith('node:')?name:'node:'+name)+';');
const mapping=calls.map((name,i)=>JSON.stringify(name)+':ra_builtin_'+i);
const banner=imports.join('\n')+'\nconst ra_builtins={'+mapping.join(',')+'};\nfunction require(name){if(Object.hasOwn(ra_builtins,name))return ra_builtins[name];throw new Error("Unsupported optional require: "+name);}\n';
await writeFile(outfile,banner+result.outputFiles[0].text);
console.log('Node bundle:',calls.length,'builtin imports;',result.outputFiles[0].contents.byteLength,'bytes before compression');
