import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import * as engine from '../src/index.mjs'
import {openStore,initialize} from '../src/store.mjs'
import {openVisitors} from '../src/visitors.mjs'

const before=engine.validate(JSON.parse(readFileSync('examples/studio.json')))
function changed(){
  const next=structuredClone(before)
  next.catalog=next.catalog.filter(p=>p.id!=='paper')
  next.baskets.shift()
  next.furniture.find(f=>f.id==='couch').x-=15
  next.furniture.find(f=>f.id==='seat').y+=12
  return engine.validate(next)
}
function sample(t){
  const dir=mkdtempSync(join(tmpdir(),'sd-conversion-'))
  const path=join(dir,'sample.sqlite'),keys=initialize(path)
  const store=openStore(path,before)
  const first=store.join({key:keys.guest,name:'One'})
  const second=store.join({key:keys.guest,name:'Two'})
  const owner=store.join({key:keys.owner,name:''})
  const db=new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys=ON')
  const readers=[store]
  const open=plan=>{const s=openStore(path,plan);readers.push(s);return s}
  t.after(()=>{readers.forEach(s=>s.close());db.close();rmSync(dir,{recursive:true})})
  return {store,db,first,second,owner,open}
}

test('a reviewed revision keeps saved designs intact and carries only the affected participant’s changes',t=>{
  const {store,db,first,second,owner,open}=sample(t)
  const state=engine.initial(before)
  state.budget=77000
  state.delivery=0
  state.prices={swivel:8912,paper:5600}
  state.choices=[2,0,3]
  state.placements={couch:{x:343,y:74,turn:0}}
  const prior=store.save(first,{revision:0,state})
  const rows=()=>db.prepare('SELECT * FROM members ORDER BY id').all()
  const original=rows()
  const after=changed()
  assert.equal(typeof engine.prepareRevision,'function')
  assert.throws(()=>engine.prepareRevision(db,before,after,[]),/retired/i)
  assert.deepEqual(rows(),original)
  for(let i=0;i<2;i++)engine.prepareRevision(db,before,after,['paper'])
  engine.checkSaved(db,after)
  assert.deepEqual(rows(),original)
  const reader=open(after)
  const next=reader.me(first)
  assert.deepEqual(next.state,{...state,placements:{couch:{x:328,y:74,turn:0}},cart:{swivel:1},prices:{swivel:8912}})
  assert.equal(next.adjustment.removed[0].label,before.catalog[0].label)
  assert.equal(next.adjustment.removed[0].unit,5600)
  assert.equal(reader.me(second).adjustment,undefined)
  assert.equal(reader.me(owner).adjustment,undefined)
  assert.deepEqual(reader.me(second).state,engine.initial(after))
  assert.throws(()=>reader.checkSession(first,prior.session),e=>e.status===409)
  assert.deepEqual(store.me(first).state,state)
  const later=structuredClone(after)
  later.priceDate='2032-04-04'
  engine.prepareRevision(db,after,later,[])
  const last=open(later)
  assert.deepEqual(last.me(first).state,next.state)
  const edited={...next.state,budget:88000}
  assert.equal(last.save(first,{revision:1,state:edited}).adjustment,undefined)
  assert.deepEqual(open(later).me(first).state,edited)
  assert.throws(()=>last.save(first,{revision:1,state:next.state}),e=>e.status===409)
  assert.deepEqual(last.me(second).state,engine.initial(later))
})

test('incompatible submitted ballots and final decisions stop a revision before changes',t=>{
  const {store,db,first,owner}=sample(t)
  const state={...engine.initial(before),choices:[0,1,2]}
  store.save(first,{revision:0,state,action:'vote'})
  assert.equal(typeof engine.prepareRevision,'function')
  assert.throws(()=>engine.prepareRevision(db,before,changed(),['paper']),/snapshot/i)
  assert.deepEqual(store.results(owner).ballots[0].state,state)
  store.save(first,{revision:1,state,action:'withdraw'})
  store.save(owner,{revision:0,state})
  store.decide(owner,{revision:1})
  assert.throws(()=>engine.prepareRevision(db,before,changed(),['paper']),/snapshot/i)
  assert.deepEqual(store.me(owner).final,state)
})

test('a placement blocked by new furniture stays in the personal adjustment record',t=>{
  const {store,db,first,open}=sample(t)
  const state=engine.layout(before,engine.initial(before),1)
  store.save(first,{revision:0,state})
  const after=structuredClone(before)
  after.layouts[1]={}
  after.layouts[3]={}
  after.constraints.push({id:'supply',room:'atelier',kind:'clear',x:310,y:310,w:28,d:30,label:'Reserved'})
  engine.validate(after)
  assert.equal(typeof engine.prepareRevision,'function')
  engine.prepareRevision(db,before,after,[])
  const next=open(after).me(first)
  assert.deepEqual(next.state.placements,{})
  assert.deepEqual(next.adjustment.unplaced[0].placement,state.placements.couch)
  assert.deepEqual(store.me(first).state,state)
})

function extend(plan){
  const next=structuredClone(plan)
  const {starter,...item}=next.catalog.find(p=>p.id==='swivel')
  next.catalog.push({...item,id:'compact',label:'Stuhl Schmal',url:'https://example.org/#compact',price:3900})
  return next
}

test('a direct visit keeps a superseded selection, price and camera across a catalog extension',t=>{
  const dir=mkdtempSync(join(tmpdir(),'sd-visitor-'))
  const file=join(dir,'visits.sqlite')
  const plan=extend(before)
  const app=openVisitors(file,plan)
  const first=app.enter(),second=app.enter()
  const price={compact:1735}
  const state=engine.order(plan,{...engine.initial(plan),prices:price},'compact')
  app.save(first,{state,revision:0})
  const profile=app.me(first)
  const workspace={...engine.firstWorkspace(plan),page:'shop',opened:['compact'],productFocus:'compact'}
  app.saveWorkspace(first,{projectTag:profile.projectTag,revision:1,viewRevision:0,workspace})
  const replacement=structuredClone(plan)
  const {pickup,url,...entry}=replacement.catalog.at(-1)
  replacement.catalog.push({...entry,id:'salvage',label:'Stuhl aus Fundus',reuse:true,price:null,supersedes:'compact'})
  app.close()
  const db=new DatabaseSync(file)
  try{
    engine.prepareRevision(db,plan,replacement,[],{extend:true})
  }finally{db.close()}
  const next=openVisitors(file,replacement)
  t.after(()=>{next.close();rmSync(dir,{recursive:true})})
  const restored=next.me(first)
  assert.deepEqual(restored.workspace,workspace)
  assert.deepEqual(restored.state,state)
  assert.equal(restored.revision,1)
  assert.ok(engine.visibleCatalog(replacement,restored.state).some(p=>p.id==='compact'))
  assert.ok(!engine.visibleCatalog(replacement,next.me(second).state).some(p=>p.id==='compact'))
  assert.throws(()=>next.checkSession(first,profile.session),e=>e.status===409)
  const change=engine.order(replacement,restored.state,'salvage')
  next.save(first,{state:change,revision:1})
  assert.equal(engine.quote(replacement,next.me(first).state).total,null)
  assert.deepEqual(next.me(second).state,engine.initial(plan))
  assert.equal(next.me(second).workspace,null)
})

test('adding reviewed options keeps the visit, vote and view while rotating the tab guard',t=>{
  const {db,store,first,second,owner,open}=sample(t)
  const profile=store.me(first)
  const workspace={...engine.firstWorkspace(before),page:'shop'}
  store.saveWorkspace(first,{projectTag:profile.projectTag,revision:0,viewRevision:0,workspace})
  const {id}=store.group.publish(first,{version:0,mode:'live',revision:0,confirm:true}).mine
  store.group.vote(second,{product:'swivel',active:true})
  const summary=store.group.list(second)
  const newPlan=extend(before)
  for(let i=0;i<2;i++)engine.prepareRevision(db,before,newPlan,[],{extend:true})
  const next=open(newPlan)
  assert.deepEqual(next.me(first).workspace,workspace)
  assert.equal(next.me(second).workspace,null)
  assert.deepEqual(next.group.list(second),summary)
  assert.notEqual(next.me(first).projectTag,profile.projectTag)
  assert.throws(()=>next.checkSession(first,profile.session),e=>e.status===409)
  assert.throws(()=>next.saveWorkspace(first,{projectTag:profile.projectTag,revision:0,viewRevision:1,workspace}),e=>e.status===409)
  const edit=engine.order(newPlan,profile.state,'compact')
  assert.throws(()=>next.save(first,{state:edit,revision:0}),e=>e.status===409)
  next.save(first,{state:edit,revision:0,live:id})
  assert.deepEqual(next.group.visit(second,id).design.cart,edit.cart)
  assert.deepEqual(next.me(owner).state,profile.state)
  assert.throws(()=>engine.checkSaved(db,before))
  next.group.publish(first,{version:2,mode:'private',revision:1,confirm:true})
  assert.throws(()=>next.group.visit(second,id),e=>e.status===404)
})

test('downgrades refuse to orphan a proposal, a vote or a shared snapshot',t=>{
  const {db,first,open}=sample(t)
  const next=extend(before)
  engine.prepareRevision(db,before,next,[],{extend:true})
  const store=open(next)
  for(const name of ['vote','propose']){
    store.group[name](first,{product:'compact',active:true})
    assert.throws(()=>engine.checkSaved(db,before),/group/i)
    store.group[name](first,{product:'compact',active:false})
    engine.checkSaved(db,before)
  }
  const state=engine.initial(next)
  store.save(first,{revision:0,state:engine.order(next,state,'compact')})
  store.group.publish(first,{version:0,mode:'snapshot',revision:1,confirm:true})
  store.save(first,{revision:1,state})
  assert.throws(()=>engine.checkSaved(db,before),/group/i)
  store.group.publish(first,{version:1,mode:'private',revision:2,confirm:true})
  engine.checkSaved(db,before)
})

test('keeping shares requires explicit intent and unchanged geometry, starter and products',t=>{
  const {db,store,first,second,open}=sample(t)
  store.group.vote(first,{product:'swivel',active:true})
  for(const change of [
    p=>{p.catalog[0].price++},
    p=>{p.furniture.find(f=>f.id==='seat').y+=2},
    p=>{p.label='Other'},
    p=>{p.catalog.at(-1).starter=1;delete p.catalog[2].starter},
    p=>{p.rooms[0].note='Changed'}
  ]){
    const modified=extend(before)
    change(modified)
    assert.throws(()=>engine.prepareRevision(db,before,modified,[],{extend:true}))
  }
  const isolated=extend(before)
  engine.prepareRevision(db,before,isolated,[])
  assert.deepEqual(open(isolated).group.list(second).products,[])
  assert.equal(store.group.list(second).products[0].votes,1)
})

test('an extension reuses pending owner adjustments and cannot combine independent histories',t=>{
  const {db,store,first,open}=sample(t)
  store.save(first,{revision:0,state:engine.initial(before)})
  const revised=changed()
  engine.prepareRevision(db,before,revised,['paper'])
  const prior=open(revised).me(first)
  assert.ok(prior.adjustment)
  const next=extend(revised)
  const rows=()=>db.prepare('SELECT * FROM plan_adjustments ORDER BY member').all()
  const original=rows()
  engine.prepareRevision(db,revised,next,[],{extend:true})
  const after=open(next).me(first)
  assert.deepEqual(after.adjustment,prior.adjustment)
  assert.deepEqual(after.state,prior.state)
  assert.deepEqual(rows(),original)
  const other=extend(before)
  open(other).group.vote(first,{product:'compact',active:true})
  assert.throws(()=>engine.prepareRevision(db,before,other,[],{extend:true}),/separate history/)
})

test('an extension can annotate a recorded gap once without revising earlier evidence',t=>{
  const {db,first,store,open}=sample(t)
  const plan=structuredClone(before)
  plan.rooms[0].drawing={turn:270}
  engine.prepareRevision(db,before,plan,[],{extend:true})
  const next=structuredClone(plan)
  next.rooms[0].drawing.gaps=[{item:'work',side:'w',cm:50}]
  const original=store.me(first).state
  engine.prepareRevision(db,plan,next,[],{extend:true})
  assert.deepEqual(open(next).me(first).state,original)
  for(const edit of [
    d=>{d.gaps[0].cm=46},d=>{delete d.gaps},d=>{d.turn=180},
    d=>{d.gaps.push({item:'work',side:'s',cm:220});d.gaps[0].cm=20}
  ]){
    const changed=structuredClone(next)
    edit(changed.rooms[0].drawing)
    assert.throws(()=>engine.prepareRevision(db,next,changed,[],{extend:true}),/Expected only/)
  }
})

test('a portrait first view changes only direction and keeps saved camera data independent',()=>{
  const plan=structuredClone(before)
  const pose={room:'atelier',x:160,z:356,yaw:0,pitch:.135}
  const angle={yaw:.22,pitch:.18}
  plan.start={...pose,portrait:angle}
  engine.validate(plan)
  const wide=engine.firstWorkspace(plan)
  const upright=engine.firstWorkspace(plan,{portrait:true})
  const base=engine.initial(plan)
  assert.deepEqual(wide.view.pose,pose)
  assert.deepEqual(upright.view.pose,{...pose,...angle})
  for(const ws of [wide,upright]){
    assert.ok(engine.validWorkspace(plan,base,ws))
    ws.view.pose.pitch=-.38
    assert.ok(engine.validWorkspace(plan,base,ws))
    assert.equal(engine.explore(plan,base,ws.view.pose).pose().pitch,-.38)
  }
  assert.deepEqual(plan.start,{...pose,portrait:angle})
  for(const portrait of [{yaw:1},{...angle,room:'other'},{...angle,x:165},{...angle,pitch:1.55},{...angle,yaw:'up'}]){
    assert.throws(()=>engine.validate({...plan,start:{...pose,portrait}}))
  }
  assert.deepEqual(engine.firstWorkspace(before,{portrait:true}),engine.firstWorkspace(before))
})

test('a new portrait angle can be added once without replacing an earlier location',t=>{
  const {db,first,open}=sample(t)
  const normal={...before,start:{room:'atelier',x:160,z:356,yaw:0,pitch:.135}}
  const portrait={yaw:.13,pitch:.2}
  const tall={...normal,start:{...normal.start,portrait}}
  const store=open(normal)
  const original=engine.firstWorkspace(normal)
  original.view.pose={...normal.start,yaw:-.41,pitch:.38}
  store.saveWorkspace(first,{projectTag:store.me(first).projectTag,viewRevision:0,revision:0,workspace:original})
  engine.prepareRevision(db,normal,tall,[],{extend:true})
  assert.deepEqual(open(tall).me(first).workspace,original)
  for(const start of [normal.start,{...tall.start,x:162},{...tall.start,yaw:.24},{...tall.start,portrait:{yaw:.3,pitch:.2}}]){
    assert.throws(()=>engine.prepareRevision(db,tall,{...tall,start},[],{extend:true}),/Expected only/)
  }
  assert.throws(()=>engine.prepareRevision(db,before,tall,[],{extend:true}),/Expected only/)
})
