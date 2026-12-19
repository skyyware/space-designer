import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {studio} from '../web/studio.js'
import {productModel} from '../web/products.js'
import {shopPage} from '../web/shop.js'
import {initial,order,quote} from '../src/plan.mjs'

const plan=JSON.parse(readFileSync('examples/studio.json','utf8'))

test('a later alternative stays with its decision through filters and swaps',()=>{
  const keys=(state,filters)=>[...shopPage(plan,state,filters).matchAll(/data-product="([^"]+)"/g)].map(m=>m[1])
  const state=initial(plan)
  const ids=keys(state,{room:'atelier'})
  assert.deepEqual(ids.slice(0,2),['paper','graphite'])
  const next=structuredClone(state)
  delete next.cart.paper
  next.cart.graphite=1
  assert.deepEqual(keys(next,{room:'atelier'}),['graphite','paper',...ids.slice(2)])
  const essentials=keys(next,{priority:true})
  assert.ok(essentials.includes('paper')&&!essentials.includes('graphite'))
  const chosen=plan.catalog.find(p=>p.id==='cloud')
  assert.equal(keys(next,{focus:chosen.target})[0],chosen.id)
})

test('one card per decision, one selected item per line and separate parts for one bed',()=>{
  const data=structuredClone(plan)
  const bed={...data.furniture[0],id:'resting',kind:'bed',label:'Bett'}
  data.furniture.push(bed)
  data.catalog=['body','slats','mattress','mattress'].map((part,i)=>({
    ...plan.catalog[0],target:bed.id,id:'choice-'+i,group:part,model:{part},
    url:'https://example.org/items/'+i,starter:i===3?0:1,price:2000
  }))
  const current=order(data,initial(data),'choice-3',1)
  const html=shopPage(data,current,{})
  assert.equal((html.match(/<article /g)??[]).length,3)
  for(const name of ['Bettgestell','Lattenrost','Matratze'])assert.ok(html.includes('>'+name+'</h3>'))
  assert.match(html,/data-variants="mattress"[^>]+aria-expanded="false"/)
  assert.equal((html.match(/class="cart-line"/g)??[]).length,3)
  assert.ok(!html.includes('data-reveal="choice-2"'))
  assert.equal(quote(data,current).total,6000)
  assert.match(html,/Versand offen/)
  assert.doesNotMatch(shopPage(data,{...current,delivery:0},{}),/Versand offen/)
  data.catalog[0].includes=['slats']
  const bundled=order(data,current,'choice-0',1)
  assert.equal(quote(data,bundled).total,4000)
  const included=shopPage(data,bundled,{})
  assert.doesNotMatch(included,/data-add="choice-1"/)
  assert.match(included,/bereits enthalten/)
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
