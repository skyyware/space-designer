import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {explore} from '../src/world.mjs'
import {initial,items,layout,roomAt} from '../src/plan.mjs'

const plan=JSON.parse(readFileSync('examples/studio.json'))
const move=(player,n,input)=>{for(let i=0;i<n;i++)player.step(1/60,input)}
test('the entrance and glazing bound the walk. Passageways connect the actual rooms',()=>{
  const player=explore(plan,initial(plan))
  const walls=[[160,380,Math.PI],[248,21,0],[445,88,-Math.PI/2]]
  for (const [x,z,yaw] of walls) {
    Object.assign(player,{x,z,yaw})
    move(player,100,{forward:1,run:true})
    assert.equal(roomAt(plan,player.x,player.z)?.id,'atelier')
    assert.ok(player.z>=10 && player.z<=390 && player.x<=450)
    player.stop()
  }
  Object.assign(player,{x:422,z:206,yaw:-Math.PI/2})
  move(player,35,{forward:1})
  assert.equal(player.room,'salon')
  player.stop()
  move(player,35,{forward:-1})
  assert.equal(player.room,'atelier')
})
test('an outdoor area is reachable only through its defined door, never beyond its rail',()=>{
  const next=structuredClone(plan)
  next.rooms[1].outdoor=true
  next.openings[1].kind='glass'
  const player=explore(next,initial(next))
  Object.assign(player,{x:422,z:206,yaw:-Math.PI/2})
  move(player,160,{forward:1,run:true})
  assert.equal(player.room,'salon')
  assert.ok(player.x<=690 && player.x>670)
  player.yaw=Math.PI/2
  move(player,155,{forward:1,run:true})
  assert.equal(player.room,'atelier')
})
test('the studio chair and monitor face each other in each example placement',()=>{
  for(const state of [initial(plan),...plan.layouts.map((_,n)=>layout(plan,initial(plan),n))]){
    const p=explore(plan,state)
    const f=items(plan,state).find(item=>item.id==='work')
    assert.ok(p.guide(f.room,'seat',true))
    move(p,1200,{})
    assert.equal(p.seated,'seat')
    const dx=f.x-p.x,dz=f.y-p.z,a=f.turn*Math.PI/180
    assert.ok(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz>0)
    assert.ok(Math.sin(a)*dx-Math.cos(a)*dz>0)
  }
})
test('a tucked chair can be approached from behind when its forward side is blocked',()=>{
  const studio=structuredClone(plan)
  studio.catalog=[]
  studio.furniture=[
    {id:'stool',kind:'chair',room:'atelier',x:190,y:131,w:60,d:60,turn:270,h:75},
    {id:'counter',kind:'counter',room:'atelier',x:241,y:200,w:36,d:400,turn:0,h:95}
  ]
  const p=explore(studio,initial(studio),{room:'atelier',x:110,z:320,yaw:0,pitch:0})
  assert.ok(p.guide('atelier','stool',true))
  move(p,1200,{})
  assert.equal(p.seated,'stool')
  p.stand()
  assert.ok(p.canStand(p.x,p.z)&&p.x<223)
})
test('sit at eye level, look, then return to the last standing position without editing the plan',()=>{
  const snapshot=structuredClone(plan),state=initial(plan)
  const player=explore(plan,state)
  player.enter('atelier','couch')
  const {x,z}=player
  assert.equal(player.sit('work'),false)
  assert.equal(player.sit('couch'),true)
  assert.equal(player.seated,'couch')
  assert.ok(player.eye<135)
  assert.equal(player.x,334)
  move(player,45,{forward:1})
  assert.equal(player.x,334)
  player.stand()
  assert.equal(player.eye,154)
  assert.equal(player.x,x)
  assert.equal(player.z,z)
  assert.deepEqual(plan,snapshot)
  assert.deepEqual(state,initial(plan))
})
test('a moving viewer stops at furniture even after a stalled frame',()=>{
  const p=explore(plan,initial(plan))
  Object.assign(p,{x:334,z:210,yaw:0})
  for(let n=0;n<12;n++)p.step(.45,{forward:1,run:true})
  assert.ok(p.z>116 && p.z<148)
  p.stop()
  const z=p.z
  move(p,30,{})
  assert.equal(p.z,z)
})

test('offers a continuous, reversible walk through openings and allows manual interruption',()=>{
  const state=initial(plan)
  const p=explore(plan,state)
  assert.ok(Math.abs(p.x-160)<3&&p.z>=345&&Math.abs(p.yaw)<.01)
  for(const id of ['salon','atelier']){
    let lastX=p.x,lastZ=p.z,frames=0
    assert.ok(p.guide(id))
    while(p.destination&&frames++<1300){
      p.step(1/60)
      assert.ok(Math.hypot(p.x-lastX,p.z-lastZ)<3.2)
      if((p.x>=460)!==(lastX>=460))assert.ok(p.z>=172&&p.z<=251)
      assert.ok(p.canStand(p.x,p.z))
      lastX=p.x;lastZ=p.z
    }
    assert.ok(frames>50&&frames<1300)
    assert.equal(p.room,id)
  }
  assert.ok(p.guide('salon'))
  move(p,9,{right:1})
  assert.equal(p.destination,null)
  const snapshot=p.pose()
  const restored=explore(plan,state,snapshot)
  assert.deepEqual(restored.pose(),snapshot)
  assert.equal(p.guide('missing'),false)
  for (const delta of [4,-12]){
    restored.look(.18,delta)
    assert.ok(Math.abs(restored.pitch)<Math.PI/2)
  }
  assert.ok(restored.pitch< -1.2)
  assert.notEqual(restored.yaw,snapshot.yaw)
})

test('never crosses a window or a blocked passage to meet a route request',()=>{
  const closed=structuredClone(plan)
  closed.openings[1].kind='window'
  const p=explore(closed,initial(closed))
  const origin=p.pose()
  assert.equal(p.guide('salon'),false)
  assert.deepEqual(p.pose(),origin)
  const blocked=structuredClone(plan)
  blocked.furniture.push({id:'stop',room:'salon',kind:'shelf',x:476,y:210,w:32,d:190,h:180,turn:0})
  assert.equal(explore(blocked,initial(blocked)).guide('salon'),false)
})

test('a shallow approach to a door clears the jamb at different frame intervals',()=>{
  const studio=structuredClone(plan)
  studio.furniture=[]
  studio.catalog=[]
  studio.openings=[{...studio.openings[1],start:273,width:82}]
  const start={room:'atelier',x:283.29,z:280,yaw:-Math.PI/2,pitch:0}
  for(const dt of [.006,.008,.016,.024,.05,.166,.2]){
    const player=explore(studio,initial(studio),start)
    assert.ok(player.guide('salon'))
    for(let i=0;i<1300&&player.destination;i++){
      const {x,z}=player
      player.step(dt)
      assert.ok(player.canStand(player.x,player.z))
      assert.ok(Math.hypot(player.x-x,player.z-z)<=150*dt+.001)
      if(player.x>=448&&player.x<472)assert.ok(player.z>=285&&player.z<=343)
    }
    assert.equal(player.room,'salon')
    assert.equal(player.destination,null)
  }
})

test('a shortcut grazing the corner of a rotated sofa stays clear at variable frame rates',()=>{
  for(const dt of [.008,.025,.166]){
    const p=explore(plan,layout(plan,initial(plan),3))
    assert.ok(p.guide('salon'))
    for(let i=0;i<1500&&p.destination;i++)p.step(dt)
    assert.equal(p.room,'salon')
    assert.equal(p.destination,null)
  }
})

test('a configured hero pose applies once and a safe last pose takes precedence',()=>{
  const tenant={...plan,start:{x:165,z:315,room:'atelier',yaw:1.425,pitch:-.33}}
  const state=initial(plan)
  const first=explore(tenant,state)
  assert.deepEqual(first.pose(),tenant.start)
  first.look(.7,.47)
  move(first,15,{forward:1})
  assert.deepEqual(explore(tenant,state,first.pose()).pose(),first.pose())
  assert.deepEqual(explore(tenant,state,{...first.pose(),x:1200}).pose(),tenant.start)
  assert.deepEqual(explore(tenant,state,{...first.pose(),yaw:NaN}).pose(),tenant.start)
})

test('a stopped camera does not drift after the last visible frame',()=>{
  const p=explore(plan,initial(plan))
  move(p,25,{forward:1})
  move(p,49,{})
  const visible=p.pose()
  move(p,125,{})
  assert.deepEqual(p.pose(),visible)
})
