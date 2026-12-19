import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import * as engine from '../src/index.mjs'
import {openStore,initialize} from '../src/store.mjs'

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
