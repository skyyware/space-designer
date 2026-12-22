import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
import {mkdtempSync,existsSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {openProject} from './agent.mjs'
import {openStore,initialize,rotate} from './store.mjs'
import {createApp} from './server.mjs'
import {imageProvider} from './imagegen.mjs'
import {codexChatStatus} from './connector.mjs'
import {loadGallery} from './photos.mjs'
import {loadVisitors} from './visitors.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const link=(origin,role,key)=>origin+'/#'+(role==='owner'?'owner':'join')+'='+key

function checkedOrigin(text) {
  const url=new URL(text)
  if (url.origin!==text || !(url.protocol==='https:' || (url.protocol==='http:' && ['localhost','127.0.0.1'].includes(url.hostname)))) {
    throw Error('Provide an exact HTTPS origin without a trailing slash. Loopback HTTP is allowed for development.')
  }
  return text
}

export function runtime(op,options) {
  process.umask(0o077)
  const demo=op==='demo'
  const port=Number(options.port??8080)
  if (!Number.isInteger(port)||port<1||port>65535) throw Error('Invalid loopback port')
  const origin=checkedOrigin(demo?'http://127.0.0.1:'+port:options.origin)
  const state=options.state
  if (op==='init') {
    const keys=initialize(state)
    return {guest:link(origin,'guest',keys.guest),owner:link(origin,'owner',keys.owner)}
  }
  if (op==='rotate') return {[options.role]:link(origin,options.role,rotate(state,options.role))}
  const assets=join(root,existsSync(join(root,'public','app.js'))?'public':'dist/public')
  for (const file of ['app.js','walk.js','index.html','app.css','room-11.webp','space-designer.jpg']) {
    if (!existsSync(join(assets,file))) throw Error('Missing built assets. Run npm run build first.')
  }
  const plan=openProject({file:demo?join(root,'examples/studio.json'):options.project}).read()
  const temp=demo?mkdtempSync(join(tmpdir(),'sd-demo-')):null
  const path=demo?join(temp,'session.sqlite'):state
  const keys=demo?initialize(path):null
  const gallery=demo?[]:loadGallery(dirname(path),process.env.SPACE_GALLERY_SHA256,plan)
  const provider=demo?null:imageProvider(process.env.SPACE_IMAGEGEN_SOCKET)
  const webPlan=demo?undefined:process.env.SPACE_WEB_PROJECT_SHA256
  const deskPlay=demo?undefined:process.env.SPACE_DESK_PLAY
  const store=openStore(path,plan,{gallery,provider,webPlan,deskPlay})
  const visitors=demo?null:loadVisitors(dirname(path),process.env.SPACE_VISITOR_PLAN_SHA256,deskPlay)
  const revision=/^[a-zA-Z0-9._-]{1,64}$/.test(process.env.SPACE_REVISION??'')?process.env.SPACE_REVISION:'local'
  const codexChat=demo?null:codexChatStatus(process.env.SPACE_CODEX_CHAT_SOCKET)
  const server=createApp({store,visitors,origin,assets,revision,codexChat,reviewStyles:process.env.SPACE_REVIEW_STYLES==='1'})
  server.listen(port,'127.0.0.1',()=>{
    if (demo) console.log(JSON.stringify({guest:link(origin,'guest',keys.guest),owner:link(origin,'owner',keys.owner)}))
    else console.log('Space Designer ready · '+revision)
  })
  const stop=()=>server.close(()=>{
    visitors?.close()
    store.close()
    if (temp) rmSync(temp,{recursive:true,force:true})
  })
  process.once('SIGINT',stop)
  process.once('SIGTERM',stop)
  return undefined
}
