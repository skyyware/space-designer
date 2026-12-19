import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validate} from '../src/validate.mjs'
import {atWall, items, footprint, inspect, initial, quote, order, variant, passable, layout} from '../src/plan.mjs'

const plan=JSON.parse(readFileSync(new URL('../examples/studio.json',import.meta.url)))
test('a wall aligned piece keeps its back edge after swaps until it has an explicit placement',()=>{
  const sample=structuredClone(plan)
  const table=sample.furniture.find(f=>f.id==='work')
  const option=sample.catalog.find(p=>p.id==='paper')
  table.alignBack=true
  option.size=[table.w,table.d+8,table.h]
  const draft=initial(sample)
  const current=()=>items(sample,draft).find(f=>f.id===table.id)
  for(const [turn,dx,dy] of [[0,0,4],[90,-4,0],[180,0,-4],[270,4,0]]){
    table.turn=turn
    assert.deepEqual([current().x,current().y],[table.x+dx,table.y+dy])
  }
  draft.placements.work={x:134,y:153,turn:90}
  assert.deepEqual([current().x,current().y],[134,153])
})
test('a starting basket leaves at most three alternative baskets',()=>{
  const sample=structuredClone(plan)
  sample.baskets=Array.from({length:3},(_,n)=>({...plan.baskets[0],label:'Bundle '+n}))
  assert.equal(validate(sample),sample)
  sample.baskets.push({...plan.baskets[0],label:'One too many'})
  assert.throws(()=>validate(sample),/baskets/)
})
test('the starter is valid, connects both rooms and has four legal alternatives',()=>{
  assert.equal(validate(plan),plan)
  const {rooms,openings}=plan
  assert.deepEqual(atWall(rooms[1],openings[1],rooms),{wall:'w', start:160})
  assert.equal(passable(plan,458,214,461,214),true)
  assert.equal(passable(plan,458,100,461,100),false)
  assert.equal(passable(plan,225,4,225,-2),false)
  for(const i of [0,1,2,3]) assert.doesNotThrow(()=>variant(plan,layout(plan,initial(plan),i)))
})
test('untrusted documents fail at the boundary',()=>{
  for(const change of [
    p=>p.version=2,p=>p.units='m',p=>p.rooms[1].x=440,p=>p.rooms[1].x=465,
    p=>p.openings[1].width=405,p=>p.openings[1].to='unknown',p=>p.openings[2].to='salon',
    p=>p.rooms[0].id='__proto__',p=>p.furniture[2].x=-56,p=>p.furniture[1].id='work',
    p=>p.catalog[1].url='javascript:void(0)',p=>p.catalog[1].price=-5,p=>p.catalog[0].target='absent',
    p=>p.catalog[1].starter=1,p=>p.constraints[1].w=550,p=>p.openings[2].start=350,
    p=>p.furniture[0].private='secret',p=>p.layouts[2].missing={x:24,y:12,turn:90},
    p=>p.openings[1].kind='window',p=>p.openings.push({...p.openings[2],id:'dup'}),
    p=>p.rooms[0].w=NaN,p=>p.furniture[0].turn=45,p=>p.layouts[1].couch.y=398
  ]){
    const bad=structuredClone(plan)
    change(bad)
    assert.throws(()=>validate(bad),undefined,String(change))
  }
})
test('turns change footprints. The same geometry rejects blocked placements in a variant',()=>{
  const state=initial(plan)
  assert.deepEqual(footprint(plan.furniture[0]),{x:50,y:32,w:72,d:146})
  assert.equal(inspect(plan,state).length,0)
  for(const update of [{x:300,y:208,turn:0},{x:360,y:76,turn:0},{x:1000,y:0,turn:0},{x:150,y:352,turn:0}]){
    const bad={...state,placements:{work:update}}
    assert.throws(()=>variant(plan,bad))
  }
  assert.throws(()=>variant(plan,{...state,role:'owner'}))
  assert.throws(()=>variant(plan,{...state,choices:[4,0,1]}))
  assert.throws(()=>variant(plan,{...state,cart:{swivel:-1}}))
  assert.throws(()=>variant(plan,{...state,prices:{paper:-1}}))
  assert.throws(()=>variant(plan,{...state,budget:'0'}))
})
test('cent arithmetic, shipping and mutually exclusive shopping options',()=>{
  const state=initial(plan)
  assert.equal(quote(plan,state).total,15450)
  assert.throws(()=>variant(plan,{...state,cart:{paper:1,graphite:1}}))
  const changed=order(plan,state,'graphite',1)
  assert.deepEqual(changed.cart,{swivel:1,graphite:1})
  const custom={...changed,prices:{swivel:4005},delivery:799,budget:20000}
  assert.equal(quote(plan,custom).remaining,2296)
  assert.equal(quote(plan,custom).total,17704)
  assert.equal(quote(plan,order(plan,custom,'swivel',0)).total,13699)
  assert.equal(quote(plan,state).total,15450)
})
test('glazing may face a connected terrace without becoming a door',()=>{
  const enclosed=structuredClone(plan)
  enclosed.rooms[1].outdoor=true
  enclosed.openings.push({id:'glazing',room:'atelier',to:'salon',wall:'e',start:40,width:100,kind:'window'})
  assert.doesNotThrow(()=>validate(enclosed))
  assert.equal(passable(enclosed,459,98,460,98),false)
  enclosed.openings.splice(1,1)
  assert.throws(()=>validate(enclosed))
})
test('example baskets must fit all layouts and may not hide missing accessories',()=>{
  const candidate=structuredClone(plan)
  candidate.baskets=[{label:'Duo',note:'Zwei Möbel',cart:{swivel:1,cloud:1}}]
  assert.equal(validate(candidate),candidate)
  for(const cart of [{},{absent:1},{cloud:2},{paper:1,graphite:1}]) {
    const bad=structuredClone(candidate)
    bad.baskets[0].cart=cart
    assert.throws(()=>validate(bad))
  }
  candidate.catalog.find(p=>p.id==='cloud').requires=['shelves']
  assert.throws(()=>validate(candidate),/Incomplete basket/)
  candidate.baskets[0].cart.folio=1
  assert.doesNotThrow(()=>validate(candidate))
  candidate.catalog.find(p=>p.id==='folio').requires=['sofa']
  assert.throws(()=>validate(candidate),/circular/)
})

test('each decision offers up to four independent options and surfaces can return to their starting state',()=>{
  const data=structuredClone(plan)
  const {id}=data.surfaces.find(s=>s.kind==='paint')
  const paint=data.catalog.find(p=>p.target===id)
  const start=initial(data)
  const changed=variant(data,order(data,start,paint.id,1))
  assert.equal(quote(data,changed).total,quote(data,start).total+paint.price)
  assert.deepEqual(order(data,changed,paint.id,0),start)
  assert.throws(()=>variant(data,{...changed,placements:{[id]:{x:0,y:0,turn:0}}}))
  const tooMany=structuredClone(data)
  for(let n=0;n<4;n++)tooMany.catalog.push({...paint,id:'extra-'+n})
  assert.throws(()=>validate(tooMany),/four/)
  data.surfaces[0].room='unknown'
  assert.throws(()=>validate(data))
})

test('included components cannot be accidentally counted twice',()=>{
  const sample=structuredClone(plan)
  const a=sample.catalog.find(p=>p.id==='graphite'),b=sample.catalog.find(p=>p.id==='swivel')
  a.includes=[b.group]
  const state=order(sample,initial(sample),a.id,1)
  assert.equal(quote(sample,state).total,a.price)
  assert.throws(()=>variant(sample,{...state,cart:{...state.cart,swivel:1}}))
})

test('all pairs of distinct slots fit each supplied layout without enforcing a style',()=>{
  const choices=plan.catalog
  for(const [i,a] of choices.entries())for(const b of choices.slice(i+1)){
    if(a.group===b.group)continue
    for(const n of [0,1,2,3]){
      const state=layout(plan,initial(plan),n)
      const trial=order(plan,order(plan,state,a.id,1),b.id,1)
      assert.doesNotThrow(()=>variant(plan,trial),a.id+' / '+b.id)
    }
  }
})

test('a product can follow a drawing until the user positions its target',()=>{
  const data=structuredClone(plan)
  const seat=data.furniture.find(f=>f.id==='seat')
  const compact={...data.catalog.find(p=>p.id==='swivel'),id:'wood',size:[45,48,88],
    label:'Stuhl Feder',dimensions:'45 × 48 × 88 cm',url:'https://example.org/#wood',
    placement:{x:193,y:103,turn:90}}
  delete compact.starter
  data.catalog.push(compact)
  const base=initial(data)
  const current=s=>items(data,s).find(f=>f.id==='seat')
  assert.deepEqual(current(base),seat)
  const swapped=order(data,base,'wood')
  assert.deepEqual(footprint(current(swapped)),{x:169,y:80.5,w:48,d:45})
  assert.deepEqual(current(order(data,swapped,'wood',0)),seat)
  const user={x:200,y:127,turn:270}
  const moved={...swapped,placements:{seat:user}}
  assert.deepEqual(current(moved),{...seat,...user,w:45,d:48,h:88})
  assert.deepEqual(current(order(data,moved,'swivel')),{...seat,...user})
  validate(data)
  for(const custom of [
    {size:undefined},{placement:{...compact.placement,x:0}},{placement:{...compact.placement,turn:30}},
    {placement:{...compact.placement,x:246,y:215}},
    {model:{...compact.model,part:'slats'}},{multiple:true}
  ]){
    const sample=structuredClone(data)
    Object.assign(sample.catalog.at(-1),custom)
    assert.throws(()=>validate(sample))
  }
})

test('wall annotations describe the drawing without changing the model',()=>{
  const data=structuredClone(plan)
  const drawing={turn:90,walls:{w:{label:'A',cm:400},n:{label:'B',cm:460,approximate:true}}}
  data.rooms[0].drawing=drawing
  assert.deepEqual(items(validate(data),initial(data)),items(plan,initial(plan)))
  drawing.walls.s={label:'Hof',cm:458,excludeDoorways:true}
  const wall=inspect(validate(data),initial(data)).find(x=>x.measurement?.wall==='s')
  assert.ok(wall.soft)
  const gaps=data.openings.filter(o=>o.room==='atelier'&&o.wall==='s'&&o.kind!=='window')
  assert.equal(wall.measurement.difference,2-gaps.reduce((sum,o)=>sum+o.width,0))
  assert.equal(wall.measurement.length,458)
  drawing.turn=45
  assert.throws(()=>validate(data))
  drawing.turn=180
  drawing.walls.s={label:' ',cm:458}
  assert.throws(()=>validate(data))
  delete drawing.walls.s
  drawing.walls.back='Other'
  assert.throws(()=>validate(data))
})

test('a swing requires a real door, one hinge and an existing clear area',async()=>{
  const data=JSON.parse(readFileSync(new URL('../examples/walkup.json',import.meta.url)))
  const room=data.rooms[0]
  const link={opening:'books',hinge:'start'}
  assert.deepEqual(room.drawing.swings,[link])
  room.drawing.swings=[link]
  const clearance=data.constraints.pop()
  assert.throws(()=>validate(data),/clear area/)
  data.constraints.push(clearance)
  validate(data)
  const {explore}=await import('../src/world.mjs')
  const launch=(x,z)=>explore(data,initial(data),{room:room.id,x,z,yaw:0,pitch:0}).pose()
  assert.equal(launch(150,162).z,162)
  assert.notEqual(launch(150,104).z,104)
  link.hinge='end'
  validate(data)
  assert.notEqual(launch(150,207).z,207)
  assert.equal(launch(150,104).z,104)
  room.drawing.swings.push({...link,hinge:'start'})
  assert.throws(()=>validate(data),/once/)
  room.drawing.swings=[{opening:'entry',hinge:'end'}]
  assert.throws(()=>validate(data),/interior door/)
})
