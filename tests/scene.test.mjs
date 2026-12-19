import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validate} from '../src/validate.mjs'
import {initial,layout,order,quote} from '../src/plan.mjs'
import {projectScene} from '../src/scene.mjs'
import {openProject} from '../src/agent.mjs'

const read=name=>JSON.parse(readFileSync('examples/'+name+'.json'))
test('dates and room scope resolve a building independently of the planning variant',()=>{
  const plan=validate(read('walkup'))
  const scene=projectScene(plan)
  assert.equal(scene.market.currency,'USD')
  const [foyer,library,studio]=scene.rooms
  assert.equal(foyer.finishes.frame,'wood')
  assert.equal(foyer.finishes.floorPattern,'herringbone')
  assert.equal(library.finishes.frame,'steel')
  assert.equal(library.finishes.joinery,'walnut')
  assert.equal(studio.finishes.frame,'white')
  assert.equal(studio.finishes.worktop,'slate')
  assert.deepEqual(studio.layers.map(l=>l.year),[1910,1966,1999])
  assert.deepEqual(library.layers.map(l=>l.year),[1910,1966])
  assert.ok(scene.openings.every(p=>p.from.length===3&&p.toPoint.length===3))
  const invalid=read('walkup')
  invalid.building.layers[2].year=1965
  assert.throws(()=>validate(invalid),/chronological/)
  invalid.building.layers[2].year=2000
  invalid.building.layers[1].rooms=['missing']
  assert.throws(()=>validate(invalid),/layer/)
  const unknown=read('studio')
  delete unknown.building
  const bare=projectScene(validate(unknown))
  assert.equal(bare.market,null)
  assert.ok(bare.rooms.every(r=>r.layers.length===0))
})

test('a painted guardrail is a layer choice and never a building default',()=>{
  const plan=read('walkup')
  plan.building.layers[2].finishes.rail='white'
  const scene=projectScene(validate(plan))
  assert.equal(scene.rooms.find(r=>r.id==='studio').finishes.rail,'white')
  assert.equal(scene.rooms.find(r=>r.id==='foyer').finishes.rail,undefined)
})

test('one projection carries exact placement, product, appearance and cost through the agent and the app',()=>{
  const p=validate(read('studio')),state=initial(p),original=structuredClone(p)
  const draft=order(p,layout(p,{...state,choices:[2,3,0]},0),'graphite',1)
  const agent=openProject({file:'examples/studio.json'})
  const result=agent.scene(draft)
  assert.deepEqual(result,projectScene(p,draft))
  const work=result.furniture.find(f=>f.id==='work')
  assert.deepEqual(work.position,[56,0,195])
  assert.equal(work.rotationY,-3*Math.PI/2)
  assert.deepEqual(work.size,[150,76,76])
  assert.equal(work.model.form,'trestle')
  assert.equal(work.products[0].id,'graphite')
  assert.deepEqual(result.choices,draft.choices)
  assert.equal(result.quote.total,quote(p,draft).total)
  assert.notDeepEqual(projectScene(p).palette,result.palette)
  assert.throws(()=>agent.scene({...state,cart:{unknown:1}}))
  assert.deepEqual(p,original)
})

test('the profile rejects mismatched currency units and openings above a ceiling',()=>{
  const p=read('walkup')
  p.building.currency='JPY'
  assert.throws(()=>validate(p))
  p.building.currency='USD'
  p.openings[0].height=810
  assert.throws(()=>validate(p),/height/)
})
