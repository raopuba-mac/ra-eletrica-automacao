// Build for the Node compatibility runtime without browser-only CJS shims.
import { build } from 'esbuild';
import { isBuiltin } from 'node:module';
import { writeFile } from 'node:fs/promises';
const outfile='tests/erp-cloudflare/ui/worker-bundle.mjs';
const result=await build({entryPoints:['tests/erp-cloudflare/ui/worker.ts'],outfile,bundle:true,
  platform:'node',format:'esm',target:'es2022',external:['cloudflare:node','node:*'],
  // The package's own browser build emits the same deprecation behavior
  // without dynamic code generation, prohibited by Workers.
  alias:{depd:'depd/lib/browser/index.js'},metafile:true,write:false});
const calls=[...new Set(Object.values(result.metafile.outputs).flatMap(x=>x.imports)
  .filter(x=>x.kind==='require-call'&&isBuiltin(x.path)).map(x=>x.path))];
const imports=calls.map((name,i)=>{
  // The only terminal use is dependency color/debug detection. Workers have
  // no terminal; fail explicitly if a dependency actually tries to open one.
  if(name==='tty'||name==='node:tty')return 'const ra_builtin_'+i+'={isatty:()=>false,WriteStream:class{constructor(){throw new Error("Terminal unavailable in Worker");}}};';
  return 'import ra_builtin_'+i+' from '+JSON.stringify(name.startsWith('node:')?name:'node:'+name)+';';
});
const mapping=calls.map((name,i)=>JSON.stringify(name)+':ra_builtin_'+i);
const banner=imports.join('\n')+'\nconst ra_builtins={'+mapping.join(',')+'};\nfunction require(name){if(Object.hasOwn(ra_builtins,name))return ra_builtins[name];throw new Error("Unsupported optional require: "+name);}\n';
await writeFile(outfile,banner+result.outputFiles[0].text);
console.log('Node bundle:',calls.length,'builtin imports;',result.outputFiles[0].contents.byteLength,'bytes before compression');
