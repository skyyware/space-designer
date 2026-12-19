import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validate} from '../src/validate.mjs'
import {PerspectiveCamera,Scene} from 'three'
import {studio} from '../web/studio.js'
import {reflection} from '../web/light.js'

const plan=JSON.parse(readFileSync('examples/studio.json'))
const figure=[
  {part:'head',shape:'oval',center:[0,-6,0],size:[16,14,18],color:'#805340'},
  {part:'body',shape:'oval',center:[0,-30,0],size:[32,35,18],color:'#336699'},
  {part:'left',shape:'pill',center:[-19,-30,0],size:[6,31,6],color:'#aaaaaa'}
]

test('a reflection is bounded scene data without external assets or scripts',()=>{
  validate({...plan,figure})
  for(const part of [{url:'https://example.org'},{center:[0,0]},{size:[20,0,-1]},{color:'blue'},{shape:'unknown'}]){
    assert.throws(()=>validate({...plan,figure:[{...figure[0],...part}]}))
  }
  assert.throws(()=>validate({...plan,figure:Array(33).fill(figure[0])}))
})

test('the figure follows the real camera only during the mirror pass and always hides again',()=>{
  const scene=new Scene(),s=studio(scene,()=>{}),camera=new PerspectiveCamera()
  const paint=reflection(scene,s,figure)
  const [actor]=scene.children
  assert.ok(!actor.visible)
  camera.position.set(1,151,7)
  const draw=()=>{
    assert.ok(actor.visible)
    assert.deepEqual(actor.position.toArray(),[1,151,7])
    assert.equal(actor.children[0].children.length,1)
  }
  paint(camera,0,draw)
  assert.ok(!actor.visible)
  camera.rotation.set(-.3,1.2,0,'YXZ')
  assert.throws(()=>paint(camera,26,()=>{
    draw()
    assert.ok(actor.children[0].rotation.x>0)
    assert.ok(Math.abs(actor.rotation.y-Math.PI-1.2)<.00001)
    throw Error('render')
  }),/render/)
  assert.ok(!actor.visible)
  s.dispose()
})
