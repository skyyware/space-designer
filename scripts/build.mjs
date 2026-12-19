import {build} from 'esbuild'
import {mkdirSync,writeFileSync,readFileSync,copyFileSync,readdirSync,statSync,renameSync,mkdtempSync,rmSync,lstatSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {openProject} from '../src/agent.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const example=openProject({file:'examples/studio.json'}).read()
const output=mkdtempSync('.build-')
const pub=join(output,'public')
mkdirSync(pub)
mkdirSync(join(output,'examples'))
const bundled=['jpeg-js','three','ajv','fast-deep-equal','fast-uri','require-from-string','json-schema-traverse','@fontsource-variable/manrope']
const licenses=[readFileSync('LICENSE','utf8')]
licenses.push(readFileSync('docs/assets.md','utf8'))
for (const name of bundled) {
  const dir='node_modules/'+name
  const license=readdirSync(dir).find(f=>/^license(\.txt)?$/i.test(f))
  if (!license) throw Error('Missing license for '+name)
  licenses.push(name+'\n'+readFileSync(join(dir,license),'utf8'))
}
writeFileSync(join(pub,'licenses.txt'),licenses.join('\n\n'))
writeFileSync(join(output,'examples/studio.json'),JSON.stringify(example))
writeFileSync(join(output,'examples/walkup.json'),JSON.stringify(openProject({file:'examples/walkup.json'}).read()))
writeFileSync(join(pub,'app.css'),['app','desk'].map(name=>readFileSync('web/'+name+'.css','utf8')).join('\n'))
for (const name of ['index.html','icon.svg']) copyFileSync('web/'+name,join(pub,name))
for (const [family,file] of [['manrope','sans']]) {
  copyFileSync('node_modules/@fontsource-variable/'+family+'/files/'+family+'-latin-wght-normal.woff2',join(pub,file+'.woff2'))
}
for(const file of ['wooden_floor_02.jpg','wooden_floor_02_normal.jpg','concrete_pavement.jpg','rough_linen.jpg','rough_linen_normal.jpg','white_oak_veneer.jpg','white_plaster_02.jpg','white_plaster_02_normal.jpg']){
  const source=join('textures',file)
  if(!lstatSync(source).isFile())throw Error('Missing texture '+file)
  copyFileSync(source,join(pub,file))
}
for (let i=0;i<12;i++) {
  const name='room-'+String(i).padStart(2,'0')+'.webp'
  const source='art/'+name
  if (!lstatSync(source).isFile() || statSync(source).size<1024) throw Error('Invalid image '+name)
  copyFileSync(source,join(pub,name))
}
await build({entryPoints:['web/app.js','web/walk.js','web/desk.js'],bundle:true,format:'esm',target:'es2022',minify:true,legalComments:'inline',outdir:pub,external:['./walk.js','./desk.js']})
for(const [input,file] of [['bin/space.mjs','bin/space.mjs'],['src/index.mjs','api.mjs']]){
  await build({entryPoints:[input],bundle:true,format:'esm',platform:'node',target:'node22.13',outfile:join(output,file),legalComments:'inline',banner:{js:"import {createRequire as createNodeRequire} from 'node:module'; const require=createNodeRequire(import.meta.url);"}})
}
const demo=join(output,'demo')
mkdirSync(demo)
for (const path of readdirSync(pub)) copyFileSync(join(pub,path),join(demo,path))
writeFileSync(join(demo,'studio.json'),JSON.stringify(example))
copyFileSync('web/space-designer.jpg',join(pub,'space-designer.jpg'))
writeFileSync(join(demo,'index.html'),readFileSync('web/index.html','utf8').replace('<html lang="de">','<html lang="de" data-demo="true">'))
writeFileSync(join(output,'.space-build'),'v1\n')
if (exists('dist')) {
  if (!lstatSync('dist').isDirectory() || !exists('dist/.space-build') || readFileSync('dist/.space-build','utf8')!=='v1\n') throw Error('Refusing to overwrite an unrelated dist folder')
  rmSync('dist',{recursive:true})
}
renameSync(output,'dist')
console.log('Built local runtime and stand-alone studio demo')
function exists(path) {
  try {lstatSync(path);return true} catch(e) {if(e.code==='ENOENT') return false;throw e}
}
