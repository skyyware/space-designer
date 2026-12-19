import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gapMeasures,initial,inspect,validate,wallMeasures} from '../src/index.mjs'
import {gapMarks,measurementTable} from '../web/drawing.js'
import {objectInfo,planMap} from '../web/plan-view.js'

const base=JSON.parse(readFileSync('examples/studio.json'))
const refs=[
  {item:'seat',side:'n',cm:97},
  {item:'work',side:'e',other:'seat',cm:51,approximate:true},
  {opening:'light',side:'e',cm:90}
]
function example(gaps=refs){
  const plan=structuredClone(base)
  plan.rooms[0].drawing={turn:90,walls:{n:{cm:460,label:'B'}},gaps}
  return validate(plan)
}

test('drawing gaps follow the actual outer edges on either axis',()=>{
  const plan=example()
  const room=plan.rooms[0]
  const source=structuredClone(plan)
  const gaps=gapMeasures(plan,room)
  assert.deepEqual(gaps.map(m=>[m.cm,m.model,m.difference]),[[97,97,0],[51,52,1],[90,90,0]])
  assert.equal(gaps[1].approximate,true)
  assert.ok(gaps.every(m=>!m.blocked))
  assert.deepEqual(gaps[0].start,[201,97])
  assert.deepEqual(gaps[0].end,[201,0])
  assert.equal(gaps[2].start[0],370)
  assert.equal(gaps[2].end[0],460)
  const changed={...initial(plan),placements:{seat:{x:201,y:115,turn:90}}}
  const moved=gapMeasures(plan,room,changed)
  assert.equal(moved[0].model,87)
  assert.equal(moved[0].difference,-10)
  const changes=inspect(plan,changed).filter(m=>m.gap)
  assert.ok(changes.every(m=>m.soft))
  assert.deepEqual(changes.map(m=>m.gap.difference),[-10,1])
  assert.deepEqual(plan,source)
})

test('a change of size or orientation can shift or block a span without inventing a clearance',()=>{
  const plan=example()
  const room=plan.rooms[0]
  const state=initial(plan)
  const measure=placements=>gapMeasures(plan,room,{...state,placements})
  assert.equal(measure({seat:{x:201,y:125,turn:0}})[0].model,98)
  assert.equal(measure({seat:{x:201,y:300,turn:90}})[1].model,null)
  const inverted=measure({work:{x:260,y:191,turn:270}})
  assert.equal(inverted[1].model,null)
  assert.equal(inverted[1].difference,null)
  const blocked=measure({seat:{x:201,y:320,turn:90},work:{x:201,y:114,turn:270}})
  assert.ok(blocked[0].blocked)
  assert.equal(blocked[0].model,292)
  const resized=structuredClone(plan)
  resized.furniture.find(f=>f.id==='seat').w=43
  assert.equal(gapMeasures(resized,room,state)[0].model,103.5)
})

test('measurements do not cross rooms or alias an opening with furniture',()=>{
  for(const gap of [
    {item:'work',side:'n',other:'shelf',cm:4},
    {item:'shelf',side:'n',cm:5},
    {item:'work',side:'e',other:'work',cm:7},
    {opening:'missing',side:'s',cm:7},
    {opening:'light',side:'n',cm:7},
    {item:'work',opening:'light',side:'e',cm:4},
    {opening:'light',other:'work',side:'e',cm:5},
    {item:'seat',side:'w',cm:-2},
    {item:'seat',side:'l',cm:10}
  ])assert.throws(()=>example([gap]))
  assert.throws(()=>example([refs[0],{...refs[0],cm:101}]))
  assert.throws(()=>example([refs[1],{item:'seat',side:'w',other:'work',cm:28}]))
  assert.deepEqual(gapMeasures(base,base.rooms[0]),[])
})

test('selecting a piece isolates its measurements without intercepting drag or taps',()=>{
  const plan=example()
  const room=plan.rooms[0]
  const gaps=gapMeasures(plan,room)
  const first=gapMarks(room,gaps,null)
  assert.match(first,/pointer-events="none"/)
  assert.ok(first.includes('>97<')&&first.includes('>52<')&&first.includes('>90<'))
  const active=gapMarks(room,gaps,'seat')
  assert.ok(active.includes('>97<')&&active.includes('>52<')&&!active.includes('>90<'))
  assert.equal(gapMarks(room,[{...gaps[1],blocked:true},{...gaps[0],model:null}],'seat'),'')
  assert.equal(gapMarks(room,gaps,'couch'),'')
})

test('the same distance appears in the focused drawing, walking and overview inspectors',()=>{
  const plan=example()
  const state={...initial(plan),placements:{seat:{x:201,y:115,turn:90}}}
  const map=zoom=>planMap(plan,state,'seat','atelier',zoom)
  assert.ok(map(true).includes('>87<'))
  assert.ok(!map(false).includes('gap-size'))
  for(const mode of ['walk','map','model']){
    const info=objectInfo(plan,state,'seat','atelier',true,null,mode)
    assert.ok(info.includes('Wand B · <b>87 cm</b> · Skizze 97 cm'))
    assert.ok(info.includes('Zeichentisch · <b>52 cm</b> · Skizze ca. 51 cm'))
    assert.ok(!info.includes('Fenster'))
  }
  plan.furniture.find(f=>f.id==='work').label='A & B'
  const table=measurementTable(plan,plan.rooms[0],state)
  assert.ok(table.includes('A &amp; B – '))
  assert.ok(table.includes('>97</td><td>87<'))
  assert.ok(table.includes('>ca. 51</td><td>52<'))
  assert.ok(table.includes('Fenster 300 cm – Ostwand'))
})

test('the room comparison shows net wall measurements and furniture explicitly without extra clicks',()=>{
  const plan=example()
  const room=plan.rooms[0]
  room.drawing.walls.s={label:'Hof',cm:352,excludeDoorways:true,approximate:true}
  const chart=measurementTable(plan,room,initial(plan))
  assert.match(chart,/Hof ohne Durchgang<\/th><td>ca\. 352<\/td><td>360</)
  assert.match(chart,/Wand B/)
  assert.ok(chart.includes('Maß in cm'))
  assert.doesNotMatch(chart,/details|summary/)
  assert.equal(measurementTable(base,base.rooms[0],initial(base)),'')
})

test('net length can match a drawing while two shorter wall pieces limit placement',()=>{
  const plan=validate(JSON.parse(readFileSync('examples/walkup.json')))
  const room=plan.rooms.find(r=>r.id==='foyer')
  const measure=()=>wallMeasures(plan,room).find(m=>m.wall==='e')
  assert.equal(measure().difference,0)
  assert.deepEqual(measure().segments,[{from:0,to:102,span:102},{from:208,to:320,span:112}])
  const rows=()=>measurementTable(plan,room,initial(plan))
  assert.match(rows(),/Bibliothek ohne Durchgang<\/th><td>214<\/td><td>214<\//)
  assert.match(rows(),/Wandstücke im Entwurf[\s\S]*102 cm[\s\S]*112 cm/)
  room.drawing.walls.e.cm=112
  assert.match(rows(),/112<\/td><td>214<\//)
  const issue=inspect(plan,initial(plan)).find(x=>x.measurement?.wall==='e')
  assert.match(issue.message,/214 cm im Modell .*102 \+ 112 cm/)
  assert.equal(issue.measurement.difference,102)
})

test('wall pieces follow the room side, order multiple openings and ignore windows and empty ends',()=>{
  const room={id:'a',x:0,y:0,w:612,d:340,drawing:{turn:90,walls:{s:{cm:344,excludeDoorways:true}}}}
  const other={id:'b',x:100,y:340,w:380,d:300}
  const plan={rooms:[room,other],openings:[
    {room:'a',wall:'s',start:524,width:88,kind:'door'},
    {room:'b',wall:'n',start:208,width:98,kind:'passage',to:'a'},
    {room:'a',wall:'s',start:121,width:166,kind:'window'},
    {room:'a',wall:'s',start:0,width:82,kind:'entrance'}
  ]}
  const raw=structuredClone(plan)
  const measure=wallMeasures(plan,room).find(m=>m.wall==='s')
  assert.deepEqual(measure.segments,[{from:82,to:308,span:226},{from:406,to:524,span:118}])
  assert.equal(measure.model,344)
  assert.deepEqual(plan,raw)
  delete room.drawing.walls.s.excludeDoorways
  assert.deepEqual(wallMeasures(plan,room)[2].segments,[{from:0,to:612,span:612}])
})

test('choosing a replacement previews its gap without moving the furniture or changing the price',()=>{
  const plan=example()
  const state=initial(plan)
  const before=structuredClone(state)
  const selector=()=>objectInfo(plan,state,'work','atelier',true,null,'model')
  const graphite=()=>selector().split('value="graphite"')[1].split('</option>')[0]
  assert.ok(graphite().includes('50 cm'))
  assert.deepEqual(state,before)
  state.placements.seat={x:211,y:125,turn:90}
  assert.ok(graphite().includes('60 cm'))
  state.placements.seat={x:201,y:125,turn:90}
  state.placements.work={x:137,y:125,turn:270}
  assert.ok(!graphite().includes(' cm'))
})
