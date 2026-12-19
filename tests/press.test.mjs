import test from 'node:test'
import assert from 'node:assert/strict'
import {orchard,build,trade,cost} from '../web/press.js'

const play=(g,frames,act=()=>{})=>{
  for(let n=0;n<frames&&!g.done;n++){
    act(g,n)
    trade(g)
  }
  return g
}

test('the first crate travels from tree to press and reaches the stall before a sale',()=>{
  const g=orchard()
  assert.equal(g.order,16)
  assert.ok(build(g,'grove'))
  assert.ok(build(g,'mill'))
  assert.ok(build(g,'stall'))
  assert.equal(g.coins,0)
  assert.ok(!build(g,'mill')&&!build(g,'repair'))
  play(g,60)
  assert.equal(g.sold,0)
  play(g,180)
  assert.ok(g.apples>0||g.mill>0)
  assert.equal(g.sold,0)
  play(g,510)
  assert.ok(g.sold>0)
  assert.ok(g.coins>=2)
  assert.ok(g.apples<=g.limit&&g.juice<=g.storage)
})

test('lack of a press fills storage and a single press remains the bottleneck',()=>{
  const fruit=orchard()
  build(fruit,'grove')
  build(fruit,'stall')
  play(fruit,1850)
  assert.equal(fruit.apples,fruit.limit)
  assert.equal(fruit.sold,0)
  assert.equal(fruit.problem,'mill')
  assert.ok(fruit.coins>=cost(fruit,'mill'))
  build(fruit,'mill')
  play(fruit,5000)
  assert.ok(fruit.done&&fruit.sold<fruit.order)
})

test('a fair round can be won by expansion, including a late first tap',()=>{
  for(const start of [0,150,360]){
    const g=play(orchard(),4800,(g,n)=>{
      if(n===start)build(g,'grove')
      if(n===start+80)build(g,'mill')
      if(n===start+190)build(g,'stall')
      if(n%45)return
      if(g.levels.stall){
        for(const site of ['mill','grove','stall'])if(g.levels[site]<2&&build(g,site))break
        if(g.levels.mill===2)build(g,'rush')
      }
    })
    assert.equal(g.sold,g.order)
    assert.ok(g.done&&g.left>0&&g.coins>=0)
    const snapshot=structuredClone(g)
    trade(g)
    assert.equal(build(g,'stall'),false)
    assert.deepEqual(g,snapshot)
  }
})

test('reserve the cost of the missing buildings and rate-limit the press boost',()=>{
  const g=orchard()
  assert.ok(!build(g,'rush'))
  for(const site of ['stall','grove','mill']){
    assert.ok(build(g,site))
    assert.ok(!build(g,site))
  }
  assert.ok(build(g,'rush'))
  assert.ok(!build(g,'rush'))
  play(g,1010)
  assert.ok(build(g,'rush'))
  play(g,2400,(g,n)=>{
    if(!(n%40))for(const site of ['grove','stall','mill'])build(g,site)
    assert.ok(g.apples>=0&&g.juice>=0&&g.coins>=0)
    assert.ok(Object.values(g.levels).every(n=>n<=3))
  })
})
