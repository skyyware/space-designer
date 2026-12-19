import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {validate} from '../src/validate.mjs'
import {projectKey} from '../src/revision.mjs'
import {openStore,initialize} from '../src/store.mjs'
import {projectScene} from '../src/scene.mjs'
import {initial,order} from '../src/plan.mjs'
import {explore} from '../src/world.mjs'

const source=JSON.parse(readFileSync('examples/studio.json'))
source.title='Test Only Address 12'
source.rooms[0].label='Private Room'
source.rooms[0].note='Contact details'
source.rooms[0].drawing={turn:90,walls:{n:{label:'Hidden Span',cm:467}},gaps:[{item:'work',side:'s',cm:157}]}
source.start={room:'atelier',x:160,z:356,yaw:0,pitch:.135}
source.furniture[0].note='Private command'
source.catalog[0].label='Secret Product'
source.figure=[{part:'head',shape:'pill',center:[0,14,0],size:[16,14,9],color:'#dddddd'}]
source.catalog.push({...source.catalog[0],id:'optional-lamp',group:'lamp',model:{
  part:'light',form:'gooseneck',color:'#123456',basis:'synthetic',material:'Private material',description:'Private detail'
}})
delete source.catalog.at(-1).size
const plan=validate(source)
const webPlan=projectKey(plan)
const status=n=>e=>e.status===n
function setup(t,allow=webPlan){
  const dir=mkdtempSync(join(tmpdir(),'sd-tour-')),file=join(dir,'private.db')
  const keys=initialize(file)
  let store=openStore(file,plan,{webPlan:allow})
  const owner=store.join({key:keys.owner,name:''})
  const guest=store.join({key:keys.guest,name:'Hidden Person'})
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true})})
  function reopen(pin=webPlan){store.close();store=openStore(file,plan,{webPlan:pin});return store}
  return {owner,guest,reopen,store,keys}
}
const consent=preview=>({revision:preview.revision,review:preview.review,version:preview.version,confirm:true})

test('web publishing needs an exact operator opt-in, an owner review and specific consent',t=>{
  for(const key of ['',true,'yes','0'.repeat(64)]){
    const {store,owner}=setup(t,key)
    assert.equal(store.web,null)
    assert.equal(store.me(owner).publication,undefined)
  }
  const {store,guest,owner}=setup(t)
  assert.equal(store.me(guest).publication,undefined)
  assert.deepEqual(store.me(owner).publication,{id:null,version:0})
  assert.throws(()=>store.web.preview(guest,{revision:0}),status(403))
  assert.throws(()=>store.web.preview(owner,{revision:0,member:2}),status(422))
  assert.throws(()=>store.web.publish(owner,{review:'none',confirm:true,revision:0,version:0}),status(409))
  const preview=store.web.preview(owner,{revision:0})
  assert.equal(store.me(owner).publication.id,null)
  assert.throws(()=>store.web.publish(guest,consent(preview)),status(403))
  assert.throws(()=>store.web.publish(owner,{...consent(preview),confirm:false}),status(422))
  assert.throws(()=>store.web.publish(owner,{...consent(preview),plan}),status(422))
  assert.throws(()=>store.web.view(preview.review),status(404))
  store.save(owner,{state:initial(plan),revision:0})
  assert.throws(()=>store.web.publish(owner,consent(preview)),status(409))
  assert.equal(store.me(owner).publication.id,null)
})

test('only the reviewing session can publish and a second check supersedes the last one',t=>{
  const {store,owner,keys}=setup(t)
  const other=store.join({key:keys.owner,name:''})
  const first=store.web.preview(owner,{revision:0})
  assert.throws(()=>store.web.publish(other,consent(first)),status(409))
  const second=store.web.preview(other,{revision:0})
  assert.throws(()=>store.web.publish(owner,consent(first)),status(409))
  const selected=store.web.publish(other,consent(second))
  const pending=store.web.preview(owner,{revision:0})
  assert.deepEqual(store.web.revoke(other,selected),{id:null,version:2})
  assert.throws(()=>store.web.publish(owner,consent(pending)),status(409))
  assert.throws(()=>store.web.view(selected.id),status(404))
})

test('a web view renders the reviewed owner layout with fresh IDs and no private metadata',t=>{
  const {store,owner,guest,reopen}=setup(t)
  const withFinishes=['finish-0','finish-2','finish-4','finish-6'].reduce((draft,id)=>order(plan,draft,id),initial(plan))
  const state={...order(plan,withFinishes,'graphite'),choices:[2,1,3],prices:{graphite:35000},budget:921001,delivery:723}
  state.placements={work:{x:96,y:125,turn:0}}
  store.save(owner,{state,revision:0})
  const preview=store.web.preview(owner,{revision:1})
  const published=store.web.publish(owner,consent(preview))
  assert.equal(published.version,1)
  const publicView=store.web.view(published.id)
  assert.deepEqual(publicView.plan,preview.plan)
  assert.deepEqual(publicView.design,preview.design)
  assert.equal(store.me(owner).publication.id,published.id)
  const serialized=JSON.stringify(publicView)
  assert.doesNotMatch(serialized,/Hidden Person|Hidden Span|Test Only|Private Room|Contact details|Private command|Private material|Private detail|optional-lamp|Secret Product|Planung|atelier|graphite|35000|921001|https?:|@/)
  for(const privateField of ['url','idToken','session','viewScope','source','note','description','material','prices','priceDate','offer','figure','yaw','pitch','pose','access','workspace','layersSource','drawing','gaps','year','projectTag','review','owner','name','account','budget','delivery','ballot','reference','sku']){
    assert.ok(!serialized.includes('"'+privateField+'":'),privateField)
  }
  assert.equal(publicView.plan.start,undefined)
  assert.ok(publicView.plan.openings.every(o=>Number.isSafeInteger(o.start)))
  const safeState={...initial(publicView.plan),...publicView.design}
  const publishedScene=projectScene(publicView.plan,safeState)
  const ownerScene=projectScene(plan,state)
  for(const key of ['furniture','rooms']){
    const geometry=scene=>scene[key].map(f=>[f.kind,f.position,f.size,f.rotationY,f.model?.color])
    assert.deepEqual(geometry(publishedScene),geometry(ownerScene))
  }
  const accents=scene=>scene.surfaces.map(s=>[s.kind,s.model?.color,s.model?.form,s.model?.kelvin,s.model?.dimensions])
  assert.deepEqual(accents(publishedScene),accents(ownerScene))
  assert.ok(publishedScene.furniture.some(f=>f.products.some(p=>p.model.color==='#123456')))
  assert.ok(explore(publicView.plan,safeState).room)
  assert.throws(()=>store.web.publish(owner,consent(preview)),status(409))
  store.save(owner,{state:initial(plan),revision:1})
  assert.deepEqual(store.web.view(published.id),publicView)
  assert.throws(()=>store.web.revoke(guest,published),status(403))
  const off=reopen('')
  assert.equal(off.web,null)
  const active=reopen()
  assert.deepEqual(active.web.view(published.id),publicView)
  const next=active.web.publish(owner,consent(active.web.preview(owner,{revision:2})))
  assert.notEqual(next.id,published.id)
  assert.throws(()=>active.web.view(published.id),status(404))
  assert.throws(()=>active.web.revoke(owner,published),status(409))
  assert.deepEqual(active.web.revoke(owner,next),{id:null,version:3})
  assert.throws(()=>active.web.view(next.id),status(404))
  assert.equal(reopen().me(owner).publication.id,null)
})
