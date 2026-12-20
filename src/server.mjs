import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {RequestError} from './store.mjs'

const mime={jpg:'image/jpeg',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp',woff2:'font/woff2',svg:'image/svg+xml',txt:'text/plain; charset=utf-8'}
const headers={
  'Cache-Control':'private, no-store',
  'X-Robots-Tag':'noindex, nofollow, noarchive, nosnippet',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; img-src 'self'; font-src 'self'"
}
function fail(status,message='Anfrage abgelehnt') {
  throw new RequestError(status,message)
}

async function body(req,max=65536) {
  if (req.headers['content-type']?.split(';')[0]!=='application/json') fail(415)
  if (Number(req.headers['content-length'])>max) fail(413)
  let length=0
  const pieces=[]
  for await (const part of req) {
    length+=part.length
    if (length>max) fail(413)
    pieces.push(part)
  }
  try {return JSON.parse(Buffer.concat(pieces).toString('utf8'))}
  catch {fail(400)}
}

function throttle() {
  const count=new Map()
  return req=>{
    const from=req.headers['x-real-ip']??req.socket.remoteAddress
    const now=Date.now()
    const slot=count.get(from)
    if (!slot || slot.end<=now) {
      if (count.size>=2048) {
        for (const [k,v] of count) if (v.end<=now) count.delete(k)
        if (count.size>=2048) fail(429)
      }
      count.set(from,{end:now+60000,total:1})
    } else if (++slot.total>32) fail(429,'Bitte eine Minute warten.')
  }
}

export function previewHTML(template,origin,path='/') {
  if(path!=='/'&&!/^\/show-[a-f0-9-]{36}$/.test(path))throw Error('Use an approved preview path')
  const site=new URL(origin)
  if(site.origin!==origin||/["'<>&]/.test(origin))throw Error('Use an exact origin for the preview')
  if(site.protocol!=='https:')return template
  const image=origin+'/space-designer.jpg'
  const title=path==='/'?'Space Designer · Gemeinsam einrichten':'Space Designer · 3D-Rundgang'
  const description=path!=='/'?'Erkunde den freigegebenen Entwurf im Rundgang, im Modell oder im Grundriss.':'Geh in 3D durch die Räume, probiere Möbel aus und vergleiche die Kosten. Du entscheidest, welchen Entwurf du teilst.'
  const tags={
    'og:type':'website','og:site_name':'Space Designer','og:locale':'de_DE',
    'og:title':title,'og:description':description,'og:url':origin+path,
    'og:image':image,'og:image:secure_url':image,'og:image:type':'image/jpeg',
    'og:image:width':'1200','og:image:height':'630',
    'og:image:alt':'Space Designer · Korallroter Sessel mit feinen Konturlinien im warmen Licht'
  }
  const markup=Object.entries(tags).map(([k,v])=>'<meta property="'+k+'" content="'+v+'">')
  markup.push('<meta name="description" content="'+description+'">','<meta name="twitter:card" content="summary_large_image">')
  return template.replace('<title>Space Designer</title>','<title>'+title+'</title>\n  '+markup.join('\n  '))
}

async function chatReady(connector){
  const controller=new AbortController()
  let timer
  try{
    const timeout=new Promise(resolve=>{
      timer=setTimeout(()=>{resolve(false);controller.abort()},500)
    })
    return await Promise.race([connector.ready(controller.signal),timeout])===true
  }catch{return false}
  finally{clearTimeout(timer)}
}

export function createApp({store,origin,assets,revision='local',reviewStyles=false,codexChat}) {
  const folder=assets instanceof URL ? fileURLToPath(assets) : assets
  const files=new Map()
  let template
  for (const entry of readdirSync(folder,{withFileTypes:true})) {
    if (!entry.isFile() || !/^(?:(?:(?:wooden_floor_02|rough_linen|white_plaster_02)(?:_normal)?|white_oak_veneer|concrete_pavement|space-designer)\.jpg|index\.html|app\.css|app\.js|walk\.js|desk\.js|room-\d\d\.webp|sans\.woff2|icon\.svg|licenses\.txt)$/.test(entry.name)) continue
    const type=mime[entry.name.split('.').at(-1)]
    const raw=readFileSync(join(folder,entry.name))
    if(type===mime.html)template=raw.toString('utf8')
    const data=type===mime.html?Buffer.from(previewHTML(template,origin)):raw
    const tag=type===mime.html?null:'"'+createHash('sha256').update(data).digest('hex')+'"'
    files.set(entry.name==='index.html'?'/':'/'+entry.name,{type,data,tag})
  }
  const secure=origin.startsWith('https://')
  const name=secure?'__Host-space':'space_dev'
  const limit=throttle()
  return createServer({requestTimeout:12000,headersTimeout:8000},async(req,res)=>{
    const send=(status,value,type='application/json; charset=utf-8',extra={})=>{
      const data=Buffer.isBuffer(value)?value:Buffer.from(typeof value==='string'?value:JSON.stringify(value))
      res.writeHead(status,{...headers,'Content-Type':type,'Content-Length':data.length,...extra})
      res.end(req.method==='HEAD'?undefined:data)
    }
    const session=(token)=>res.setHeader('Set-Cookie',name+'='+token+'; Path=/; HttpOnly; '+(secure?'Secure; ':'')+'SameSite=Strict; Max-Age='+(token?7776000:0))
    try {
      const uri=req.url
      const token=req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith(name+'='))?.slice(name.length+1)
      if (uri.includes('?') || uri.includes('#')) fail(404)
      if (req.method==='GET'||req.method==='HEAD') {
        if (uri==='/robots.txt') return send(200,'User-agent: *\nAllow: /$\nAllow: /space-designer.jpg$\nDisallow: /\n',mime.txt)
        if (uri==='/health.json') return send(200,{ok:true,revision,schema:1})
        const tour=store.web&&uri.match(/^\/show-([a-f0-9-]{36})$/)
        if(tour){
          if(store.web.status().id!==tour[1])fail(404)
          return send(200,previewHTML(template,origin,uri),mime.html)
        }
        const asset=files.get(uri)
        if (asset) {
          if(asset.tag){
            const cache=uri==='/space-designer.jpg'?
              {'Cache-Control':'public, max-age=3600','Cross-Origin-Resource-Policy':'cross-origin',ETag:asset.tag}:
              {'Cache-Control':'private, no-cache',ETag:asset.tag}
            if(req.headers['if-none-match']===asset.tag){
              res.writeHead(304,{...headers,...cache})
              return res.end()
            }
            return send(200,asset.data,asset.type,cache)
          }
          const policy=reviewStyles&&uri==='/'&&asset.type===mime.html?
            {'Content-Security-Policy':headers['Content-Security-Policy']+"; style-src-elem 'self' 'unsafe-inline'"}:{}
          return send(200,asset.data,asset.type,policy)
        }
      }
      if (!uri.startsWith('/api/')) fail(404)
      if (req.headers.origin && req.headers.origin!==origin) fail(403)
      if (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site'])) fail(403)
      if (req.method==='GET') {
        const tour=store.web&&uri.match(/^\/api\/web\/([a-f0-9-]{36})$/)
        if(tour)return send(200,store.web.view(tour[1]))
        if (req.headers['x-space-session']) store.checkSession(token,req.headers['x-space-session'])
        if (uri==='/api/me') {
          const member=store.me(token)
          if(!codexChat)return send(200,{...member,codexChatActive:false})
          const codexChatActive=await chatReady(codexChat)
          return send(200,{...store.me(token),codexChatActive})
        }
        if (uri==='/api/v1/project') return send(200,store.project(token))
        const share=uri.match(/^\/api\/group\/([a-f0-9-]{36})$/)
        if(share||uri==='/api/group'){
          store.checkSession(token,req.headers['x-space-session'])
          return send(200,share?store.group.visit(token,share[1]):store.group.list(token))
        }
        if (uri==='/api/photos'){
          store.checkSession(token,req.headers['x-space-session'])
          return send(200,await store.photos.list(token))
        }
        const photo=uri.match(/^\/api\/photos\/([a-z0-9-]{1,40})(?:\/(thumb|reference))?$/)
        if(photo)return send(200,store.photos.image(token,photo[1],photo[2]),mime.jpg)
        if (uri==='/api/results') {
          store.checkSession(token,req.headers['x-space-session'])
          return send(200,store.results(token))
        }
        fail(404)
      }
      if (req.method!=='POST') fail(405)
      if (req.headers.origin!==origin || req.headers['x-space-request']!=='1') fail(403)
      if(uri==='/api/photos'){
        store.checkSession(token,req.headers['x-space-session'])
        store.me(token)
        return send(201,await store.photos.create(token,await body(req,1650000)))
      }
      const input=await body(req)
      if (uri==='/api/join') {
        limit(req)
        session(store.join(input))
        return send(200,{ok:true})
      }
      store.checkSession(token,req.headers['x-space-session'])
      if(store.web&&uri==='/api/web/preview')return send(200,store.web.preview(token,input))
      if(store.web&&uri==='/api/web/publish')return send(200,store.web.publish(token,input))
      if(store.web&&uri==='/api/web/revoke')return send(200,store.web.revoke(token,input))
      if(uri==='/api/group/propose')return send(200,store.group.propose(token,input))
      if(uri==='/api/group/vote')return send(200,store.group.vote(token,input))
      if(uri==='/api/group/share')return send(200,store.group.publish(token,input))
      if(uri==='/api/photos/sync'){
        if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length)fail(422)
        return send(200,await store.photos.sync(token))
      }
      if(uri==='/api/photos/retry')return send(200,await store.photos.retry(token,input))
      if(uri==='/api/photos/share')return send(200,store.photos.share(token,input))
      if(uri==='/api/photos/remove')return send(200,store.photos.remove(token,input))
      if(uri==='/api/workspace')return send(200,store.saveWorkspace(token,input))
      if (uri==='/api/save') return send(200,store.save(token,input))
      if (uri==='/api/final') return send(200,store.decide(token,input))
      if (uri==='/api/recovery') return send(200,store.recovery(token))
      if (uri==='/api/logout') {
        store.logout(token)
        session('')
        return send(200,{ok:true})
      }
      fail(404)
    } catch(e) {
      if (e instanceof RequestError) send(e.status,{error:e.message})
      else send(500,{error:'Speichern oder Laden fehlgeschlagen.'})
    }
  })
}
