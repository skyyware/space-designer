import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync,chmodSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID,createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {imageProvider} from '../src/imagegen.mjs'
import {DatabaseSync} from 'node:sqlite'
import jpeg from 'jpeg-js'
import {openStore,initialize,rotate} from '../src/store.mjs'
import {validate} from '../src/validate.mjs'
import {initial} from '../src/plan.mjs'
import {loadGallery} from '../src/photos.mjs'
import {prepareRevision} from '../src/revision.mjs'

const plan=validate(JSON.parse(readFileSync('examples/studio.json')))
function picture(tone=160){
  const data=Buffer.alloc(64*48*4,tone)
  return jpeg.encode({data,width:64,height:48,comments:['sensitive-note']},92).data.toString('base64')
}
const shot=()=>({request:randomUUID(),render:false,revision:0,reference:picture(),
  camera:{mode:'walk',room:'atelier',day:0,width:64,height:48,position:[210,154,245],
    rotation:[0,0,0,1],projection:[1,0,0,0,0,1,0,0,0,0,-1,-1,0,0,-5,0]}})
const status=n=>e=>e.status===n
function setup(t,provider){
  const dir=mkdtempSync(join(tmpdir(),'sd-album-')),path=join(dir,'private.db')
  const keys=initialize(path)
  let store=openStore(path,plan,{provider})
  const a=store.join({key:keys.guest,name:'A'})
  const b=store.join({key:keys.guest,name:'B'})
  const owner=store.join({key:keys.owner,name:''})
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true})})
  return {path,a,b,owner,store,album:store.photos,again:()=>{store.close();store=openStore(path,plan,{provider});return store.photos}}
}
test('originals are personal, metadata-free and idempotent, including with no generator',async t=>{
  const {album,a,b,owner,again,path}=setup(t)
  const input=shot()
  const {id,phase}=await album.create(a,input)
  assert.equal(phase,'original')
  const repeat=await album.create(a,input)
  assert.equal(repeat.id,id)
  assert.equal((await album.list(a)).mine.length,1)
  assert.equal((await album.list(a)).connected,false)
  assert.equal((await album.list(b)).mine.length,0)
  assert.equal((await album.list(owner)).shared.length,0)
  for(const k of [b,owner]){
    assert.throws(()=>album.image(k,id),status(404))
    assert.throws(()=>album.share(k,{id,shared:true}),status(404))
    await assert.rejects(album.retry(k,{id,attempt:0}),status(404))
  }
  assert.throws(()=>album.image(null,id),status(401))
  assert.throws(()=>album.share(a,{id,shared:true,name:'extra'}),status(422))
  await assert.rejects(album.retry(a,{id,attempt:0}),status(503))
  await assert.rejects(album.create(a,{...input,reference:picture(20)}),status(409))
  const next=again()
  assert.equal((await next.list(a)).mine[0].id,id)
  assert.equal(next.image(a,id).includes('sensitive-note'),false)
  next.share(a,{id,shared:true})
  const item=(await next.list(b)).shared[0]
  assert.deepEqual(Object.keys(item).sort(),['id','kind','room'])
  assert.deepEqual(next.image(b,id),next.image(a,id))
  assert.throws(()=>next.image(b,id,'reference'),status(404))
  next.share(a,{id,shared:false})
  assert.throws(()=>next.image(b,id),status(404))
  assert.throws(()=>next.remove(b,{id}),status(404))
  next.remove(a,{id})
  assert.throws(()=>next.image(a,id),status(404))
  rotate(path,'guest')
  await assert.rejects(next.list(a),status(401))
})
test('input refuses extra fields, arbitrary jobs, wrong revisions and malformed image headers',async t=>{
  const {album,a}=setup(t)
  const s=shot(),c=s.camera
  for(const patch of [{request:'raw'},{prompt:'free text'},{render:1},{camera:{...c,x:0}},{camera:{...c,width:400}},
    {camera:{...c,room:'other'}},{camera:{...c,rotation:[0,0,2,0]}},{camera:{...c,projection:Array(16).fill(0)}},
    {reference:'AA=='},{reference:'https://example.org'},{reference:s.reference.slice(0,200)}]){
    await assert.rejects(album.create(a,{...s,...patch}),status(422))
  }
  await assert.rejects(album.create(a,{...s,revision:1}),status(409))
  assert.deepEqual((await album.list(a)).mine,[])
})
test('frozen frames survive a changed draft, a restart, retry and another user viewing a shared result',async t=>{
  const calls=[]
  let stage='rendering'
  const provider={ready:async()=>true,submit:async(job,reference)=>{
    calls.push({job,reference})
    return {phase:'rendering'}
  },status:async()=>stage==='ready'?{phase:stage,image:picture(9)}:{phase:stage}}
  const {album,a,b,owner,store,path,again}=setup(t,provider)
  const one={...shot(),render:true}
  const photo=await album.create(a,one)
  await album.sync(a)
  assert.equal(calls.length,1)
  assert.equal(calls[0].reference.includes('sensitive-note'),false)
  assert.equal((await album.list(a)).mine[0].phase,'rendering')
  assert.throws(()=>album.share(a,{id:photo.id,shared:true}),status(409))
  store.save(a,{state:{...initial(plan),choices:[2,null,null]},revision:0})
  assert.equal((await album.create(a,one)).id,photo.id)
  const next=again()
  await next.sync(b)
  assert.equal((await next.list(b)).mine.length,0)
  stage='failed'
  await next.sync(a)
  assert.equal((await next.list(a)).mine[0].phase,'failed')
  const retry={id:photo.id,attempt:1}
  await next.retry(a,retry)
  await assert.rejects(next.retry(a,retry),status(409))
  await next.sync(a)
  assert.equal(calls.length,2)
  assert.notEqual(calls[0].job,calls[1].job)
  assert.deepEqual(calls[0].reference,calls[1].reference)
  stage='ready'
  await next.sync(a)
  const ready=(await next.list(a)).mine[0]
  assert.equal(ready.phase,'ready')
  assert.equal(ready.revision,0)
  assert.equal(ready.shared,false)
  assert.notDeepEqual(next.image(a,photo.id),next.image(a,photo.id,'reference'))
  const db=new DatabaseSync(path,{readOnly:true})
  const row=db.prepare('SELECT camera,design FROM photos WHERE id=?').get(photo.id)
  db.close()
  assert.deepEqual(JSON.parse(row.camera),one.camera)
  assert.equal(JSON.parse(row.design).choices[0],null)
  next.share(a,{id:photo.id,shared:true})
  assert.equal(next.image(b,photo.id).includes('sensitive-note'),false)
  assert.equal((await next.list(owner)).shared.length,1)
  assert.throws(()=>next.image(owner,photo.id,'reference'),status(404))
  assert.throws(()=>next.remove(a,{id:photo.id}),status(409))
  next.share(a,{id:photo.id,shared:false})
  assert.equal((await next.list(b)).shared.length,0)
})
test('an uncertain submission reuses a single job until the service confirms a terminal result',async t=>{
  const attempts=[]
  let alive=true
  const provider={ready:async()=>alive,
    async submit(id){attempts.push(id);if(attempts.length===1)throw Error('offline');return {phase:'queued'}},
    status:async()=>({phase:'failed'})}
  const {a,album}=setup(t,provider)
  const frame={...shot(),render:true}
  const photo=await album.create(a,frame)
  await assert.rejects(album.create(a,{...frame,request:randomUUID()}),status(409))
  assert.deepEqual(await album.sync(a),{ok:false})
  alive=false
  assert.deepEqual(await album.sync(a),{ok:false})
  assert.equal((await album.list(a)).mine[0].phase,'queued')
  alive=true
  await Promise.all([album.sync(a),album.sync(a)])
  assert.equal(attempts.length,2)
  assert.equal(attempts[0],attempts[1])
  await album.sync(a)
  assert.equal((await album.list(a)).mine[0].phase,'failed')
  const retry={id:photo.id,attempt:1}
  const replies=await Promise.allSettled([album.retry(a,retry),album.retry(a,retry)])
  assert.equal(replies.filter(x=>x.status==='fulfilled').length,1)
  assert.equal((await album.list(a)).mine[0].attempt,2)
})

test('the dedicated connector accepts a private idempotent image service and transfers only a static recipe and normalized pixels',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'sd-job-'))
  const path=join(dir,'i.sock')
  assert.equal(imageProvider(),null)
  assert.throws(()=>imageProvider('./temporary.sock'))
  let body,proven=false,replace=false
  const mock=createServer(async(req,res)=>{
    const parts=[]
    for await(const part of req)parts.push(part)
    if(parts.length)body=JSON.parse(Buffer.concat(parts))
    res.writeHead(200,{'Content-Type':'application/json'})
    const id=req.url.split('/').pop()
    res.end(JSON.stringify(id==='capabilities'?{version:1,imagegen:true,private:true,idempotent:proven}:
      {id:replace?randomUUID():id,phase:req.method==='PUT'?'queued':'ready',image:picture(40)}))
  })
  mock.listen(path)
  await once(mock,'listening')
  t.after(()=>{mock.close();rmSync(dir,{recursive:true,force:true})})
  const provider=imageProvider(path)
  chmodSync(path,0o666)
  await assert.rejects(provider.ready())
  chmodSync(path,0o600)
  assert.equal(await provider.ready(),false)
  proven=true
  const {a,b,album}=setup(t,provider)
  const {id}=await album.create(a,{...shot(),render:true})
  await album.sync(a)
  assert.deepEqual(Object.keys(body),['recipe','reference'])
  assert.match(body.recipe,/mirror/)
  assert.equal(body.reference,album.image(a,id,'reference').toString('base64'))
  assert.ok(!JSON.stringify(body).includes(id))
  replace=true
  assert.equal((await album.sync(a)).ok,false)
  assert.equal((await album.list(a)).mine[0].phase,'queued')
  replace=false
  await album.sync(a)
  assert.equal((await album.list(a)).mine[0].phase,'ready')
  assert.equal((await album.list(b)).shared.length,0)
})
test('only administrator-pinned private galleries with known room ids are accepted',t=>{
  const dir=mkdtempSync(join(tmpdir(),'sd-series-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const item={id:'view-a',label:'Atelier',note:'Study',room:plan.entry,image:picture(),thumb:picture()}
  const write=items=>{
    const bytes=Buffer.from(JSON.stringify({version:1,items}))
    const pin=createHash('sha256').update(bytes).digest('hex')
    const file=join(dir,'series-'+pin+'.json')
    writeFileSync(file,bytes,{mode:0o600})
    return {pin,file}
  }
  const {file,pin}=write([item])
  const result=loadGallery(dir,pin,plan)
  assert.equal(result.length,1)
  assert.equal(result[0].image.includes('sensitive-note'),false)
  for(const items of [[item,item],[{...item,room:'unknown'}],[{...item,url:'file:///'}]]){
    assert.throws(()=>loadGallery(dir,write(items).pin,plan))
  }
  chmodSync(file,0o644)
  assert.throws(()=>loadGallery(dir,pin,plan))
  chmodSync(file,0o600)
  writeFileSync(file,'[]')
  assert.throws(()=>loadGallery(dir,pin,plan))
})

test('private originals and intentional shares survive a catalog extension with their permissions',async t=>{
  const {path,a,b,album}=setup(t)
  const privateShot=await album.create(a,shot())
  const shared=await album.create(a,shot())
  album.share(a,{id:shared.id,shared:true})
  const next=structuredClone(plan)
  next.rooms[0].drawing={turn:90,walls:{w:{label:'Left',cm:400}}}
  const db=new DatabaseSync(path)
  try{prepareRevision(db,plan,next,[],{extend:true})}finally{db.close()}
  const reopened=openStore(path,next)
  try{
    assert.equal((await reopened.photos.list(a)).mine.length,2)
    assert.deepEqual((await reopened.photos.list(b)).shared.map(it=>it.id),[shared.id])
    assert.throws(()=>reopened.photos.image(b,privateShot.id),status(404))
    reopened.photos.share(a,{id:shared.id,shared:false})
    assert.throws(()=>album.image(b,shared.id),status(404))
  }finally{reopened.close()}
})
