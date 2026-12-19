import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {studio} from '../web/studio.js'
import {productModel} from '../web/products.js'
import {shopPage} from '../web/shop.js'
import {initial} from '../src/plan.mjs'

const plan=JSON.parse(readFileSync('examples/studio.json','utf8'))

test('a later alternative stays with its decision through filters and swaps',()=>{
  const keys=(state,filters)=>[...shopPage(plan,state,filters).matchAll(/data-product="([^"]+)"/g)].map(m=>m[1])
  const state=initial(plan)
  const ids=keys(state,{room:'atelier'})
  assert.deepEqual(ids.slice(0,2),['paper','graphite'])
  const next=structuredClone(state)
  delete next.cart.paper
  next.cart.graphite=1
  assert.deepEqual(keys(next,{room:'atelier'}),ids)
  const essentials=keys(next,{priority:true})
  assert.ok(essentials.includes('paper')&&!essentials.includes('graphite'))
  const chosen=plan.catalog.find(p=>p.id==='cloud')
  assert.equal(keys(next,{focus:chosen.target})[0],chosen.id)
})

test('the desk drawing uses the selected envelope without selling the monitor',t=>{
  for(const id of ['paper','graphite']){
    const product=plan.catalog.find(p=>p.id===id)
    const scene=new T.Scene()
    const s=studio(scene,()=>{})
    t.after(()=>s.dispose())
    const tint=c=>s.material(c)
    const root=s.group(scene)
    productModel(root,{...s,wood:tint,fabric:tint,shade(){}},plan,product)
    root.rotation.set(0,0,0)
    const {x,y,z}=new T.Box3().setFromObject(root,true).getSize(new T.Vector3())
    const desk=plan.furniture.find(f=>f.id===product.target)
    const [w,d,h]=product.size??[desk.w,desk.d,desk.h]
    assert.ok(Math.abs(x-w)<.1)
    assert.ok(Math.abs(y-h)<.1)
    assert.ok(Math.abs(z-d)<.1)
  }
})
