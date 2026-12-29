import test from 'node:test'
import assert from 'node:assert/strict'
import {chmodSync,mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {initialize,rotate,openStore} from '../src/store.mjs'
import {createApp} from '../src/server.mjs'
import {openVisitors} from '../src/visitors.mjs'
import {codexChatStatus} from '../src/connector.mjs'
import {validate} from '../src/validate.mjs'
import {projectKey} from '../src/revision.mjs'

const source=JSON.parse(readFileSync('examples/studio.json','utf8'))
async function fixture(t,reviewStyles=false,publicMode=false,deskPlay,codexChat,direct=false) {
  const dir=mkdtempSync(join(tmpdir(),'sd-runtime-'))
  const path=join(dir,'private.sqlite')
  const keys=initialize(path)
  assert.throws(()=>initialize(path))
  assert.equal(statSync(path).mode & 0o077,0)
  assert.ok(keys.guest.length>=42 && keys.owner!==keys.guest)
  const plan=validate(source)
  const store=openStore(path,plan,{deskPlay,webPlan:publicMode?projectKey(plan):undefined})
  const origin='https://planner.invalid'
  const visitors=direct?openVisitors(join(dir,'visitors.sqlite'),{...plan,title:'Open studio'}):undefined
  const server=createApp({store,visitors,origin,assets:new URL('../web/',import.meta.url),revision:'sample',reviewStyles,codexChat})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const host='http://127.0.0.1:'+server.address().port
  t.after(()=>{server.close();server.closeAllConnections();visitors?.close();store.close();rmSync(dir,{recursive:true,force:true})})
  const tags=new Map()
  async function request(url,body,cookie='',headers={}) {
    const res=await fetch(host+url,{
      method:body===undefined?'GET':'POST',
      headers:{origin,'Content-Type':'application/json','X-Space-Request':'1','X-Space-Session':tags.get(cookie)??'',cookie,...headers},
      body:body===undefined?undefined:JSON.stringify(body)
    })
    const text=await res.text()
    return {status:res.status,body:res.headers.get('content-type')?.includes('application/json')?JSON.parse(text):text,
      cookie:res.headers.get('set-cookie')?.split(';')[0],headers:res.headers}
  }
  async function login(key,name='') {
    const res=await request('/api/join',{key,name})
    assert.equal(res.status,200)
    assert.match(res.headers.get('set-cookie'),/HttpOnly.*Secure.*SameSite=Strict/)
    tags.set(res.cookie,(await request('/api/me',undefined,res.cookie)).body.session)
    return res.cookie
  }
  async function enter() {
    const reply=await request('/api/enter',{})
    assert.equal(reply.status,200)
    const me=(await request('/api/me',undefined,reply.cookie)).body
    tags.set(reply.cookie,me.session)
    return reply.cookie
  }
  return {keys,path,store,request,login,enter}
}

test('only an authenticated, current positive Codex readiness check reveals chat',async t=>{
  const plain=await fixture(t)
  const me=async(app,cookie)=>{
    const {body}=await app.request('/api/me',undefined,cookie)
    assert.ok(!Object.hasOwn(body,'codexChatActive'))
    return body.chatActive
  }
  assert.equal(await me(plain,await plain.login(plain.keys.guest,'Guest')),false)
  let probes=0,readiness=()=>true
  const app=await fixture(t,false,false,undefined,{ready:()=>{probes++;return readiness()},advise:async()=>{}})
  assert.equal((await app.request('/api/me')).status,401)
  assert.equal(probes,0)
  const session=await app.login(app.keys.owner)
  assert.equal(await me(app,session),true)
  for(const unavailable of [()=>false,()=>'true',()=>({ready:true}),()=>{throw Error('offline')},async()=>{throw Error('closed')},()=>new Promise(()=>{})]){
    readiness=unavailable
    assert.equal(await me(app,session),false)
  }
  readiness=async()=>true
  assert.equal(await me(app,session),true)
})

test('the chat indicator accepts only a private active chat capability and sends no participant data',async t=>{
  assert.equal(codexChatStatus(),null)
  assert.equal(codexChatStatus('true'),null)
  const dir=mkdtempSync(join(tmpdir(),'sd-cap-'))
  const path=join(dir,'status.sock')
  const traffic=[]
  const positive={private:true,version:1,codexChat:true,active:true,catalogAdvice:true}
  let status=positive
  const host=createServer(async(req,res)=>{
    const body=[]
    for await(const part of req)body.push(part)
    traffic.push([req.method,req.url,req.headers.cookie,req.headers.authorization,Buffer.concat(body).length])
    res.writeHead(200,{'Content-Type':'application/json'})
    res.end(JSON.stringify(status))
  })
  host.listen(path)
  await once(host,'listening')
  t.after(()=>{host.close();rmSync(dir,{recursive:true,force:true})})
  const app=await fixture(t,false,false,undefined,codexChatStatus(path))
  chmodSync(path,0o666)
  const cookie=await app.login(app.keys.guest,'Guest')
  const active=async()=>(await app.request('/api/me',undefined,cookie)).body.chatActive
  assert.equal(await active(),false)
  assert.equal(traffic.length,0)
  chmodSync(path,0o600)
  status={version:1,imagegen:true,private:true,idempotent:true}
  assert.equal(await active(),false)
  for(const flags of [{active:false},{catalogAdvice:undefined},{codexChat:'true'},{private:false},{version:2},{extra:'a'.repeat(1024)}]){
    status={...positive,...flags}
    assert.equal(await active(),false)
  }
  status=positive
  assert.equal(await active(),true)
  assert.equal(traffic.length,8)
  for(const hit of traffic)assert.deepEqual(hit,['GET','/v1/space-designer/capabilities',undefined,undefined,0])
})

test('the private advice socket only receives catalog fields and supports cancellation',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'sd-compare-'))
  const path=join(dir,'compare.sock')
  const traffic=[]
  let pending
  const paused=new Promise(resolve=>{pending=resolve})
  const host=createServer(async(req,res)=>{
    const body=[]
    for await(const part of req)body.push(part)
    traffic.push([req.method,req.url,req.headers.cookie,req.headers.authorization,JSON.parse(Buffer.concat(body))])
    res.writeHead(200,{'Content-Type':'application/json'})
    if(traffic.length===1)res.end(JSON.stringify({choice:2,advice:'Der zweite Stuhl kostet weniger.'}))
    else pending()
  })
  host.listen(path)
  await once(host,'listening')
  t.after(()=>{host.close();host.closeAllConnections();rmSync(dir,{recursive:true,force:true})})
  chmodSync(path,0o600)
  const socket=codexChatStatus(path)
  const data={version:1,currency:'EUR',priorities:['value'],products:[
    {name:'Stuhl A',dimensions:'60 cm',price:4500},{name:'Stuhl B',dimensions:'65 cm',price:3600}
  ]}
  const controller=new AbortController()
  assert.deepEqual(await socket.advise(data,controller.signal),{choice:2,advice:'Der zweite Stuhl kostet weniger.'})
  const request=socket.advise(data,controller.signal)
  await paused
  controller.abort()
  await assert.rejects(request,{name:'AbortError'})
  assert.equal(traffic.length,2)
  for(const hit of traffic)assert.deepEqual(hit,['PUT','/v1/space-designer/advice',undefined,undefined,data])
})

test('the optional desktop belongs to two known objects in one installation',async t=>{
  const off=await fixture(t)
  const me=async app=>(await app.request('/api/me',undefined,await app.login(app.keys.guest,'Guest'))).body
  assert.ok(!('computer' in await me(off)))
  for(const name of ['seat:work','work:nothing','work:seat:extra','work:work']){
    assert.throws(()=>openStore(off.path,validate(source),{deskPlay:name}),/desk and chair/i)
  }
  const enabled=await fixture(t,false,false,'work:seat')
  assert.deepEqual((await me(enabled)).computer,{desk:'work',seat:'seat'})
  assert.equal((await enabled.request('/api/me')).status,401)
})

test('an anonymous web route serves only the reviewed snapshot and closes on revocation',async t=>{
  const disabled=await fixture(t)
  const base='/api/web/'
  const owner=await disabled.login(disabled.keys.owner)
  assert.equal((await disabled.request(base+'preview',{revision:0},owner)).status,404)
  const enabled=await fixture(t,false,true)
  const {keys,login,request}=enabled
  const publisher=await login(keys.owner)
  const viewer=await login(keys.guest,'Sample Visitor')
  assert.equal((await request(base+'preview',{revision:0})).status,401)
  assert.equal((await request(base+'preview',{revision:0},viewer)).status,403)
  const preview=await request(base+'preview',{revision:0},publisher)
  assert.equal(preview.status,200)
  const {revision,review,version}=preview.body
  const grant={revision,review,version,confirm:true}
  assert.equal((await request(base+'publish',grant,publisher,{origin:'https://other.invalid'})).status,403)
  const publication=await request(base+'publish',grant,publisher)
  assert.equal(publication.status,200)
  const path='/show-'+publication.body.id
  const json=base+publication.body.id
  const html=await request(path)
  assert.equal(html.status,200)
  assert.match(html.headers.get('x-robots-tag'),/noindex/)
  assert.match(html.headers.get('cache-control'),/no-store/)
  assert.ok(html.body.includes('https://planner.invalid'+path+'"'))
  assert.ok(!html.body.includes(source.title))
  assert.ok(!html.cookie)
  const scene=await request(json)
  assert.equal(scene.status,200)
  assert.match(scene.headers.get('cache-control'),/no-store/)
  assert.deepEqual(scene.body.plan,preview.body.plan)
  assert.equal((await request('/api/me')).status,401)
  assert.equal((await request('/api/group/'+publication.body.id)).status,401)
  assert.equal((await request(json,{state:{}},viewer)).status,404)
  assert.equal((await disabled.request(path)).status,404)
  assert.equal((await request(base+'revoke',publication.body,viewer)).status,403)
  assert.equal((await request(base+'revoke',publication.body,publisher)).status,200)
  assert.equal((await request(path)).status,404)
  assert.equal((await request(json)).status,404)
})

test('only invited participants can propose, vote and open the projected scene',async t=>{
  const {keys,request,login}=await fixture(t)
  const a=await login(keys.guest,'Guest A'),b=await login(keys.guest,'Guest B')
  const owner=await login(keys.owner)
  const show=async session=>(await request('/api/group',undefined,session)).body
  const scene=await request('/api/group')
  assert.equal(scene.status,401)
  const choice={product:'graphite',active:true}
  const share={mode:'snapshot',confirm:true,revision:0,version:0}
  const propose='/api/group/propose',publish='/api/group/share'
  for(const [url,body] of [[propose,choice],['/api/group/vote',choice],[publish,share]]){
    assert.equal((await request(url,body)).status,401)
    assert.equal((await request(url,body,a,{origin:'https://elsewhere.invalid'})).status,403)
    assert.equal((await request(url,body,a,{'X-Space-Session':'stale'})).status,409)
    assert.equal((await request(url,{...body,role:'owner'},a)).status,422)
    assert.equal((await request(url,body,a)).status,200)
  }
  const both=await show(b)
  assert.equal(both.homes.length,1)
  assert.equal(both.homes[0].name,'Guest A')
  assert.equal(both.products.find(p=>p.id==='graphite').votes,1)
  assert.equal((await show(owner)).homes.length,1)
  const path='/api/group/'+both.homes[0].id
  assert.equal((await request(path)).status,401)
  const view=await request(path,undefined,b)
  assert.deepEqual(Object.keys(view.body.design).sort(),['cart','choices','placements'])
  assert.equal((await request(path,{product:'paper'},b)).status,404)
  assert.equal((await request('/api/save',{revision:0,state:view.body.design},b)).status,422)
  assert.equal((await request(publish,{...share,mode:'private',version:1},a)).status,200)
  assert.equal((await request(path,undefined,b)).status,404)
  assert.deepEqual((await show(b)).homes,[])
})

test('the photo API requires a participant and current session tag even for larger frames',async t=>{
  const {request,login,keys}=await fixture(t)
  const me=await login(keys.guest,'Guest')
  const list='/api/photos'
  const code=async(...args)=>(await request(...args)).status
  assert.equal(await code(list),401)
  assert.equal(await code(list+'/view-gallery'),401)
  assert.equal(await code(list,undefined,me),200)
  assert.equal(await code(list,undefined,me,{'X-Space-Session':''}),409)
  assert.equal(await code(list+'/view-gallery',undefined,me),404)
  assert.equal(await code(list,{},me,{origin:'https://example.net'}),403)
  assert.equal(await code(list,{reference:'0'.repeat(88000)},me),422)
  assert.equal(await code(list,{reference:'0'.repeat(1650000)},me),413)
  assert.equal(await code(list+'/sync',{id:'other'},me),422)
  assert.equal(await code(list+'/retry',{reference:'0'.repeat(88000)},me),413)
  assert.equal(await code(list+'/share',{},me,{'X-Space-Request':'0'}),403)
})
test('anonymous previews use the configured origin without guest or project state',async t=>{
  const {request,login,keys}=await fixture(t)
  const html=await request('/',undefined,'',{host:'unrelated.invalid'})
  assert.equal(html.status,200)
  assert.equal(html.cookie,undefined)
  const tags=Object.fromEntries([...html.body.matchAll(/<meta property="(og:[^"]+)" content="([^"]+)">/g)].map(([,k,v])=>[k,v]))
  assert.equal(tags['og:url'],'https://planner.invalid/')
  assert.equal(tags['og:image'],'https://planner.invalid/space-designer.jpg')
  assert.equal(tags['og:type'],'website')
  assert.match(tags['og:title'],/Space Designer/)
  assert.match(tags['og:description'],/3D/)
  assert.equal(tags['og:image:width'],'1200')
  assert.equal(tags['og:image:height'],'630')
  assert.equal(tags['og:image:type'],'image/jpeg')
  assert.ok(tags['og:image:alt'])
  assert.doesNotMatch(html.body,/unrelated|#join|#owner|#resume|Atelier/)
  const asset=await request('/space-designer.jpg')
  assert.equal(asset.status,200)
  assert.equal(asset.headers.get('content-type'),'image/jpeg')
  assert.match(asset.headers.get('cache-control'),/^public,/)
  assert.equal(asset.cookie,undefined)
  assert.equal(asset.headers.get('cross-origin-resource-policy'),'cross-origin')
  const guest=await login(keys.guest,'Guest preview')
  assert.equal((await request('/',undefined,guest)).body,html.body)
  assert.equal((await request('/space-designer.jpg?token=absent')).status,404)
  assert.match((await request('/robots.txt')).body,/Disallow: \/\n/)
})

test('review styles apply only to the opt-in HTML shell and preserve other boundaries',async t=>{
  const normal=await fixture(t)
  const review=await fixture(t,true)
  const csp=async(client,url)=>(await client.request(url)).headers.get('content-security-policy')
  const strict=await csp(normal,'/')
  assert.doesNotMatch(strict,/unsafe-inline/)
  assert.equal(await csp(review,'/'),strict+"; style-src-elem 'self' 'unsafe-inline'")
  for(const path of ['/api/me','/api/results','/health.json','/icon.svg','/app.css','/missing']){
    assert.equal(await csp(review,path),strict)
  }
})

test('only packaged assets can be revalidated without another transfer',async t=>{
  const {request,login,keys}=await fixture(t)
  const session=await login(keys.guest,'Guest')
  const sheet=await request('/app.css')
  const tag=sheet.headers.get('etag')
  assert.match(tag??'',/^"[0-9a-f]{64}"$/)
  assert.equal(sheet.headers.get('cache-control'),'private, no-cache')
  const conditional={'if-none-match':tag}
  const unchanged=await request('/app.css',undefined,session,conditional)
  assert.equal(unchanged.status,304)
  assert.equal(unchanged.body,'')
  assert.equal(unchanged.headers.get('etag'),tag)
  assert.equal(unchanged.headers.get('set-cookie'),null)
  const another=await request('/icon.svg',undefined,session,conditional)
  assert.equal(another.status,200)
  assert.notEqual(another.headers.get('etag'),tag)
  for(const path of ['/','/health.json','/api/v1/project','/api/me','/missing']){
    const response=await request(path,undefined,session,conditional)
    assert.notEqual(response.status,304)
    assert.equal(response.headers.get('etag'),null)
    assert.equal(response.headers.get('cache-control'),'private, no-store')
  }
})

test('the public shell and denied calls expose no project, keys or session data',async t=>{
  const {keys,path,request,login}=await fixture(t)
  for(const url of ['/api/me','/api/results','/api/v1/project','/project.json','/private.sqlite','/.env','/api/me?x=1']){
    const response=await request(url)
    assert.ok([400,401,404].includes(response.status),url)
    assert.match(response.headers.get('cache-control'),/no-store/)
    assert.match(response.headers.get('x-robots-tag'),/noindex/)
    assert.doesNotMatch(JSON.stringify(response.body),/Atelier/)
  }
  assert.equal((await request('/api/join',{key:'a'.repeat(43),name:'Example'})).status,403)
  assert.equal((await request('/api/join',{key:keys.guest,name:''})).status,422)
  assert.equal((await request('/api/join',{key:keys.guest,name:'Other'},{},{origin:'https://elsewhere.invalid'})).status,403)
  const session=await login(keys.guest,'Guest')
  assert.equal((await request('/api/me',undefined,session,{'sec-fetch-site':'cross-site'})).status,403)
  assert.equal((await request('/api/save',{},session,{'X-Space-Request':''})).status,403)
  assert.equal((await request('/api/save',{},session,{'Content-Type':'text/plain'})).status,415)
  assert.equal((await request('/api/save',{blob:'x'.repeat(70000)},session)).status,413)
  assert.equal((await request('/api/final',{revision:0,role:'owner'},session)).status,403)
  const db=readFileSync(path)
  for(const secret of [keys.guest,keys.owner,session.split('=')[1]]) assert.ok(!db.includes(secret))
})
test('real HTTP sockets isolate guest variants and ballots from the owner’s fixed decision',async t=>{
  const {keys,request,login}=await fixture(t)
  const a=await login(keys.guest,'River'),b=await login(keys.guest,'Brook'),owner=await login(keys.owner)
  const me=async c=>(await request('/api/me',undefined,c)).body
  const getVotes=async()=>(await request('/api/results',undefined,owner)).body
  const state=(await me(a)).state
  state.choices=[2,1,3]
  state.budget=21500
  assert.equal((await request('/api/save',{revision:0,state,action:'vote'},a)).status,200)
  assert.equal((await request('/api/save',{revision:0,state},a)).status,409)
  assert.equal((await request('/api/save',{revision:1,state:{...state,owner:true}},a)).status,422)
  assert.equal((await request('/api/save',{revision:1,state,role:'owner'},a)).status,422)
  assert.equal((await request('/api/results',undefined,b)).status,403)
  assert.equal((await request('/api/final',{revision:0},b)).status,403)
  assert.deepEqual((await me(a)).vote,[2,1,3])
  assert.equal((await me(b)).state.budget,null)
  assert.equal((await me(owner)).state.budget,null)
  assert.doesNotMatch(JSON.stringify(await me(b)),/River/)
  assert.equal((await getVotes()).ballots.length,1)
  assert.equal((await getVotes()).ballots[0].name,'River')
  assert.equal((await request('/api/save',{revision:0,state},owner)).status,200)
  assert.equal((await request('/api/final',{revision:1},owner)).status,200)
  state.budget=9999
  state.choices=[0,3,2]
  assert.equal((await request('/api/save',{revision:1,state,action:'vote'},a)).status,200)
  assert.deepEqual((await getVotes()).ballots[0].state.choices,[0,3,2])
  assert.deepEqual((await me(owner)).final.choices,[2,1,3])
  assert.equal((await me(a)).final,undefined)
  assert.equal((await request('/api/save',{revision:2,state,action:'withdraw'},a)).status,200)
  assert.equal((await getVotes()).ballots.length,0)
  assert.equal((await me(owner)).final.budget,21500)
})
test('recovery resumes only one variant. Rotation revokes sessions and old links',async t=>{
  const {path,keys,request,login}=await fixture(t)
  const a=await login(keys.guest,'Test')
  const {key}=(await request('/api/recovery',{},a)).body
  const b=await login(key)
  assert.equal((await request('/api/me',undefined,b)).body.name,'Test')
  assert.equal((await request('/api/logout',{},a)).status,200)
  assert.equal((await request('/api/me',undefined,a)).status,401)
  const owner=await login(keys.owner)
  const next=rotate(path,'guest')
  assert.equal((await request('/api/me',undefined,b)).status,401)
  assert.equal((await request('/api/me',undefined,owner)).status,200)
  assert.equal((await request('/api/join',{key:keys.guest,name:'Old'})).status,403)
  assert.equal((await request('/api/join',{key,name:''})).status,403)
  assert.ok(await login(next,'New'))
})
test('a stale tab cannot act on a different profile sharing the same browser',async t=>{
  const {keys,request,login}=await fixture(t)
  const first=await login(keys.guest,'One'),second=await login(keys.owner)
  const me=(await request('/api/me',undefined,first)).body
  const wrong={'X-Space-Session':me.session}
  assert.ok(me.session && !first.includes(me.session))
  for(const [path,input] of [['save',{state:me.state,revision:0}],['final',{revision:0}],['me'],['v1/project'],['results'],['logout',{}]]) {
    assert.equal((await request('/api/'+path,input,second,wrong)).status,409)
  }
  assert.equal((await request('/api/recovery',{},first,{'X-Space-Session':''})).status,409)
  assert.equal((await request('/api/me',undefined,second)).body.revision,0)
})

test('workspaces survive session changes without writing drafts, votes or other memberships',async t=>{
  const {keys,request,login}=await fixture(t)
  const first=await login(keys.guest,'Same name'),second=await login(keys.guest,'Same name')
  const me=async token=>(await request('/api/me',undefined,token)).body
  const a=await me(first)
  assert.equal(a.workspace,null)
  assert.equal(a.viewRevision,0)
  const {firstWorkspace}=await import('../src/workspace.mjs')
  const view=firstWorkspace(source)
  view.page='shop'
  view.filters.priority=true
  view.opened=['paper']
  view.scroll.document={left:0,top:172,anchor:'p-paper',offset:-40}
  const draft={revision:0,viewRevision:0,projectTag:a.projectTag,workspace:view}
  const write=(data,token=first)=>request('/api/workspace',data,token)
  assert.equal((await write(draft)).status,200)
  assert.equal((await write(draft)).status,409)
  assert.equal((await me(first)).revision,0)
  assert.equal((await me(second)).workspace,null)
  const personal=(await request('/api/recovery',{},first)).body.key
  const otherSession=await login(personal)
  assert.deepEqual((await me(otherSession)).workspace,view)
  const latest={...draft,viewRevision:1}
  for(const change of [{mode:'bad'},{opened:['missing']},{session:'anything'},{room:'unknown'},{dialog:'recovery'},{scroll:{}}]){
    assert.equal((await write({...latest,workspace:{...view,...change}})).status,422)
  }
  assert.equal((await write({...latest,projectTag:'old'})).status,409)
  assert.equal((await write(latest,'')).status,401)
  const owner=await login(keys.owner)
  assert.equal((await me(owner)).workspace,null)
  const vote={...a.state,choices:[1,2,3]}
  assert.equal((await request('/api/save',{revision:0,state:vote,action:'vote'},first)).status,200)
  assert.equal((await write(latest)).status,409)
  assert.equal((await me(first)).workspace,null)
  assert.equal((await write({...latest,revision:1})).status,200)
  assert.deepEqual((await request('/api/results',undefined,owner)).body.ballots[0].state,vote)
})

test('stale geometry invalidates only the workspace when the design is still compatible',async t=>{
  const {keys,path,store}=await fixture(t)
  const {firstWorkspace}=await import('../src/workspace.mjs')
  const token=store.join({key:keys.guest,name:'Studio'})
  const {projectTag}=store.me(token)
  store.saveWorkspace(token,{revision:0,viewRevision:0,projectTag,workspace:firstWorkspace(source)})
  const changed=structuredClone(source)
  changed.rooms[0].h+=2
  const other=openStore(path,changed)
  try {
    assert.equal(other.me(token).workspace,null)
    assert.notEqual(other.me(token).projectTag,projectTag)
  } finally {other.close()}
})

test('opening a link starts an isolated workspace only on explicit opt-in',async t=>{
  const closed=await fixture(t)
  assert.equal((await closed.request('/api/enter',{})).status,404)
  assert.doesNotMatch((await closed.request('/')).body,/data-visitor/)
  assert.throws(()=>openVisitors(closed.path,source))
  const {request,login,keys,enter}=await fixture(t,false,false,undefined,undefined,true)
  assert.match((await request('/')).body,/data-visitor/)
  assert.equal((await request('/api/enter',{},'',{Origin:'https://other.invalid'})).status,403)
  assert.equal((await request('/api/enter',{role:'owner'})).status,422)
  const person=await login(keys.guest,'Visitor Test'),owner=await login(keys.owner)
  const me=async cookie=>(await request('/api/me',undefined,cookie)).body
  for(const current of [person,owner]){
    const keep=await request('/api/enter',{},current)
    assert.equal(keep.cookie,undefined)
    assert.equal(keep.status,200)
    assert.equal((await request('/api/v1/project',undefined,current)).body.title,source.title)
  }
  const first=await enter(),second=await enter()
  const profile=await me(first)
  assert.equal(profile.role,'visitor')
  assert.notEqual(profile.projectTag,(await me(person)).projectTag)
  assert.equal((await request('/api/v1/project',undefined,first)).body.title,'Open studio')
  assert.equal((await request('/api/enter',{},first)).cookie,undefined)
  assert.equal((await request('/api/me',undefined,first.replace('visit.',''))).status,401)
  assert.equal((await request('/api/me',undefined,person.replace('=','=visit.'))).status,401)
  const save={revision:0,state:{...profile.state,budget:52100}}
  for(const url of ['/api/group','/api/results','/api/group/'+crypto.randomUUID()])
    assert.equal((await request(url,undefined,first)).status,403)
  for(const url of ['/api/final','/api/group/vote','/api/group/propose','/api/group/share','/api/photos/share','/api/web/publish'])
    assert.equal((await request(url,{},first)).status,403)
  assert.equal((await request('/api/save',{...save,action:'vote'},first)).status,403)
  assert.equal((await request('/api/save',save,first,{'X-Space-Session':(await me(second)).session})).status,409)
  const saved=await request('/api/save',save,first)
  assert.equal(saved.status,200)
  assert.equal(saved.body.role,'visitor')
  const {curated,shared,mine}= (await request('/api/photos',undefined,first)).body
  assert.deepEqual([curated,shared,mine],[[],[],[]])
  const {key}= (await request('/api/recovery',{},first)).body
  assert.match(key,/^visit\./)
  const resumed=await login(key)
  assert.deepEqual((await me(resumed)).state,save.state)
  assert.equal((await request('/api/join',{key:key.slice(6),name:''})).status,403)
  for(const other of [person,owner,second])assert.equal((await me(other)).state.budget,null)
  assert.equal((await request('/api/logout',{},first)).status,200)
  assert.equal((await request('/api/me',undefined,first)).status,401)
  assert.equal((await me(resumed)).role,'visitor')
  assert.equal((await me(owner)).role,'owner')
})

test('catalog advice accepts a bounded comparison and belongs only to its requester',async t=>{
  const input={id:crypto.randomUUID(),ids:['paper','graphite'],priorities:['compact']}
  let available=true,finish,calls=0
  const connector={ready:async()=>available,advise:(data,signal)=>{
    calls++
    assert.ok(signal instanceof AbortSignal)
    assert.deepEqual(data,{version:1,currency:'EUR',priorities:['compact'],products:source.catalog.slice(0,2)
      .map(({label:name,dimensions,price})=>({name,dimensions,price}))})
    return new Promise(resolve=>{finish=resolve})
  }}
  const {request,login,keys,enter}=await fixture(t,false,false,null,connector,true)
  const a=await enter(),b=await login(keys.guest,'Person B')
  const status='/api/chat/'+input.id
  const me=async c=>(await request('/api/me',undefined,c)).body
  const before=await me(a)
  assert.equal((await request('/api/chat',input)).status,401)
  assert.equal((await request('/api/chat',input,a,{origin:'https://other.invalid'})).status,403)
  assert.equal((await request('/api/chat',input,a,{'X-Space-Session':(await me(b)).session})).status,409)
  assert.equal((await request('/api/chat',input,a,{'X-Space-Session':''})).status,409)
  available=false
  assert.equal((await request('/api/chat',input,b)).status,503)
  available=true
  for(const patch of [{message:'private'}, {id:'not a request'}, {priorities:['run']}, {ids:['paper','swivel']},
    {ids:['paper','paper']},{ids:['missing']},{ids:[]},{ids:Array(5).fill('paper')}]){
    assert.equal((await request('/api/chat',{...input,...patch},a)).status,422)
  }
  assert.equal(calls,0)
  assert.equal((await request('/api/chat',input,a)).status,202)
  assert.equal((await request('/api/chat',input,a)).status,202)
  assert.equal((await request('/api/chat',{...input,ids:['paper']},a)).status,409)
  assert.equal((await request('/api/chat',{...input,id:crypto.randomUUID()},a)).status,429)
  assert.equal(calls,1)
  assert.equal((await request(status,undefined,a)).body.phase,'waiting')
  assert.equal((await request(status,undefined,b)).status,404)
  finish({choice:1,advice:'Der erste Tisch benötigt weniger Platz.'})
  assert.deepEqual((await request(status,undefined,a)).body,{phase:'ready',product:'paper',advice:'Der erste Tisch benötigt weniger Platz.'})
  assert.deepEqual(await me(a),before)
  assert.equal((await request(status,undefined,b)).status,404)
  assert.equal((await request('/api/chat',input,b)).status,202)
  finish({choice:99,advice:'<script>wrong</script>'})
  assert.deepEqual((await request(status,undefined,b)).body,{phase:'failed'})
  assert.equal((await request('/api/logout',{},a)).status,200)
  assert.equal((await request(status,undefined,a)).status,401)
})
