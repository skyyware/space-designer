import test from 'node:test'
import assert from 'node:assert/strict'
import {defend,command,yard} from '../web/scrapyard.js'

const play=(g,frames,act=()=>{})=>{
  for(let n=0;n<frames&&!g.done;n++){
    act(g,n)
    defend(g)
  }
  return g
}

test('recycling is rate limited and assembly spends only available parts',()=>{
  const g=yard()
  assert.equal(g.scrap,6)
  assert.ok(command(g,'salvage'))
  assert.ok(!command(g,'salvage'))
  assert.equal(g.scrap,8)
  assert.ok(command(g,'loader'))
  assert.ok(command(g,'tower'))
  assert.equal(g.scrap,0)
  assert.equal(g.loaders.length,1)
  assert.equal(g.guards.length,1)
  assert.ok(!command(g,'tower'))
  assert.ok(!command(g,'invalid'))
  assert.equal(g.scrap,0)
  play(g,330)
  assert.ok(g.scrap>=3)
  assert.ok(command(g,'salvage'))
})

test('the first wave is telegraphed, lane orders change priority and hits leave the field',()=>{
  const g=yard()
  command(g,'tower')
  play(g,200)
  assert.ok(g.signal&&g.signal.lane===0)
  assert.equal(g.rivals.length,0)
  play(g,170)
  assert.ok(g.rivals.length>0)
  const rival=g.rivals[0]
  command(g,'lane',1)
  assert.equal(g.lane,1)
  assert.ok(!command(g,'lane',4))
  command(g,'lane')
  assert.equal(g.lane,0)
  play(g,480)
  assert.ok(!g.rivals.includes(rival))
  assert.ok(g.hits>0)
  assert.equal(g.hull,g.max)
})

test('idling loses the workshop and a mixed crew can hold it for one full round',()=>{
  const idle=play(yard(),60*70)
  assert.ok(idle.done&&idle.left>0&&idle.hull===0)
  const g=play(yard(),60*70,(g,n)=>{
    if(n%45)return
    if(g.rivals.length)command(g,'lane',g.rivals[0].lane)
    command(g,'salvage')
    if(g.loaders.length<1)command(g,'loader')
    if(g.guards.length<3)command(g,'tower')
    else command(g,'loader')
  })
  assert.ok(g.done&&g.hull>0)
  assert.equal(g.left,0)
  assert.ok(g.guards.length<=3&&g.loaders.length<=2)
  assert.ok(g.hits>10)
  const end=structuredClone(g)
  assert.ok(!command(g,'salvage'))
  defend(g)
  assert.deepEqual(g,end)
  assert.deepEqual(yard().guards,[])
})

test('only the focus lane gets a full shot and another loader pays for sustained fire',()=>{
  const compare=lane=>{
    const g=yard()
    command(g,'tower')
    command(g,'lane',lane)
    g.rivals=[{lane:0,x:59,hp:8,health:8,pace:.03}]
    g.guards[0].wait=0
    defend(g)
    return g.rivals[0].hp
  }
  assert.ok(compare(0)<compare(1))
  const g=yard()
  command(g,'salvage')
  command(g,'tower')
  play(g,2450)
  assert.ok(g.scrap>=0&&g.scrap<3)
})
