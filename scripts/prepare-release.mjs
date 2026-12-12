// Maintainer utility only. The delivered application runs without a build step.
// node scripts/prepare-release.mjs /absolute/path/to/terser/main.js
import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const root=new URL('../',import.meta.url);
if(!process.argv[2])throw Error('Pass the installed Terser module path. End users do not need this script.');
const {minify}=await import(pathToFileURL(process.argv[2]));
const read=p=>readFile(new URL(p,root),'utf8');
const stripImports=s=>s.replace(/^import .*?;\s*$/gm,'');
const practice=(await read('src/practice.js')).replace(/^export /gm,'');
const features=stripImports(await read('src/features.js')).replace(/^export /gm,'');
const app=(await read('src/app.js')).replace(/^import .*from '\.\/(?:practice|features)\.js';\s*$/gm,'');
const bundle=practice+'\n'+features+'\n'+app;
for(const [name,source]of [['app',bundle],['core',await read('src/core.js')],['sw',await read('src/sw.js')],['theme-init',await read('src/theme-init.js')]]){
 const result=await minify(source,{module:name!=='sw'&&name!=='theme-init',compress:{passes:2},mangle:true,format:{comments:false,ascii_only:false}});
 if(!result.code)throw Error('Minifier returned no code: '+name);
 await writeFile(new URL(name+'.js',root),result.code+'\n');
}
await writeFile(new URL('styles.css',root),(await read('src/base.css'))+'\n'+await read('src/features.css'));
console.log('Prepared static release from readable sources. No runtime dependencies.');
