import {createRequire} from 'node:module';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const [,,root,jobs]=process.argv;const es=createRequire(import.meta.url)('/home/user/Cognigravity_Simulator/node_modules/.pnpm/esbuild@0.25.12/node_modules/esbuild');
for(const l of readFileSync(jobs,'utf8').trim().split('\n')){const f=l.split(' ').map(x=>x.match(/scripts\/.*\.ts$/)&&x.slice(x.indexOf('/scripts/')>=0?x.lastIndexOf('scripts/'):0)).filter(Boolean).pop();
const o=await es.build({entryPoints:[f],absWorkingDir:root,bundle:true,write:false,platform:'node',format:'esm',packages:'external',logLevel:'error',metafile:true});
console.log(l.split(' ')[0],createHash('sha256').update(o.outputFiles[0].contents).digest('hex').slice(0,16),Object.keys(o.metafile.inputs).filter(x=>x.startsWith('src/views')).length)}
