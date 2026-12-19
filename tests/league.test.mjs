import test from 'node:test'
import assert from 'node:assert/strict'
import {kickoff,drive,arena,stick} from '../web/league.js'

const wait=(round,frames,action={})=>{
  for(let n=0;n<frames;n++)drive(round,action)
}
const boost={x:1,y:0,boost:true}

test('driving in either orientation aims at the same net and diagonal speed is bounded',()=>{
  assert.deepEqual(stick(1,0,false),stick(0,-1,true))
  assert.deepEqual(stick(0,1,false),stick(1,0,true))
  const {x,y}=stick(1,1,false)
  assert.ok(Math.abs(Math.hypot(x,y)-1)<1e-8)
  const a=kickoff(),b=kickoff()
  wait(a,15,{x:1})
  wait(b,15,boost)
  assert.ok(b.car.x>a.car.x+10)
  assert.ok(b.car.boost<1)
  const charge=b.car.boost
  wait(b,60)
  assert.ok(b.car.boost>charge)
})

test('thumb jitter leaves the car still and allows a straight shot on a narrow phone',()=>{
  assert.deepEqual(stick(.025,-.03),{x:0,y:0})
  assert.deepEqual(stick(.028,-.97,true),{x:.97,y:0})
  assert.ok(stick(.16,-.87,true).y>0)
})

test('the first boost can win the kickoff, one score resets the ball and both nets count',()=>{
  const game=kickoff()
  const signals=new Set()
  for(let i=0;i<145&&game.score[0]===0;i++){
    drive(game,boost)
    signals.add(game.sound)
  }
  assert.ok(signals.has('hit')&&signals.has('goal'))
  assert.deepEqual(game.score,[1,0])
  assert.ok(game.hold>0)
  wait(game,game.hold)
  assert.equal(game.ball.x,arena.w/2)
  assert.equal(game.ball.y,arena.h/2)
  Object.assign(game.ball,{x:arena.left+2,vx:-400})
  wait(game,4)
  assert.deepEqual(game.score,[1,1])
  wait(game,5)
  assert.deepEqual(game.score,[1,1])
})

test('sidelines and the boards beside the goals rebound instead of scoring',()=>{
  const game=kickoff()
  Object.assign(game.ball,{y:arena.top+game.ball.r+.5,vy:-448})
  drive(game,{})
  assert.ok(game.ball.vy>0)
  Object.assign(game.ball,{x:arena.right-game.ball.r-.5,y:arena.top+45,vx:576,vy:0})
  drive(game,{})
  assert.ok(game.ball.vx<0)
  assert.deepEqual(game.score,[0,0])
})

test('a round lasts 75 seconds, has a real opponent and stops until a rematch',()=>{
  const game=kickoff()
  wait(game,75*60-1)
  assert.equal(game.done,false)
  assert.ok(game.score[1]>0)
  drive(game,{})
  assert.ok(game.done)
  assert.equal(game.left,0)
  const finished=structuredClone(game)
  wait(game,500,boost)
  assert.deepEqual(game,finished)
  assert.deepEqual(kickoff().score,[0,0])
})

test('cars cannot leave the pitch and contacts stay finite during direction changes',()=>{
  const game=kickoff()
  for(let i=0;i<75*60;i++){
    drive(game,{x:Math.sin(i/15),y:Math.cos(i/25),boost:i%90<43})
    for(const c of [game.car,game.opponent]){
      assert.ok(c.x>=arena.left+c.r&&c.x<=arena.right-c.r)
      assert.ok(c.y>=arena.top+c.r&&c.y<=arena.bottom-c.r)
      assert.ok(c.boost>=0&&c.boost<=1)
      assert.ok([c.angle,c.vx,c.vy].every(Number.isFinite))
    }
    assert.ok(game.ball.x>=0&&game.ball.x<=arena.w)
    assert.ok(game.ball.y>=arena.top+game.ball.r&&game.ball.y<=arena.bottom-game.ball.r)
  }
  assert.ok(game.done)
})

test('the rounded banks release a ball squeezed into a corner',()=>{
  const game=kickoff()
  Object.assign(game.ball,{x:arena.right-13,y:arena.bottom-14,vx:260,vy:94})
  drive(game,{})
  assert.ok(game.ball.vx<0&&game.ball.vy<0)
  assert.ok(game.ball.x<arena.right-18&&game.ball.y<arena.bottom-18)
  let still=0
  for(let n=0;n<75*60;n++){
    const {x,y}=game.ball
    const action={x:Math.sign(x-game.car.x),y:Math.abs(y-game.car.y)>26?Math.sign(y-game.car.y):0,boost:n%120<60}
    drive(game,action)
    still=Math.hypot(game.ball.x-x,game.ball.y-y)<.2?still+1:0
    assert.ok(still<6*60)
  }
})
