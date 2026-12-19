import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {studio} from '../web/studio.js'
import {productModel} from '../web/products.js'
import {shopPage} from '../web/shop.js'
import {initial,order,quote} from '../src/plan.mjs'
import {objectInfo,planMap} from '../web/plan-view.js'
import {projectScene} from '../src/scene.mjs'
import {validate} from '../src/validate.mjs'

const plan=JSON.parse(readFileSync('examples/studio.json','utf8'))

test('a set prices each chair once and assigns the selected finish to the requested count only',()=>{
  const data=structuredClone(plan)
  const seat=data.furniture.find(f=>f.id==='seat')
  const unit=data.catalog.find(p=>p.id==='swivel')
  data.furniture.push({...seat,id:'second',x:188,y:307,w:48,d:44})
  unit.multiple=true
  unit.companions=['second']
  unit.price=1800
  unit.model.form='ladder-back'
  unit.size=[44,48,88]
  validate(data)
  const first=initial(data)
  const both=order(data,first,unit.id)
  assert.match(shopPage(data,{...first,cart:{}},{}),/2 hinzufügen/)
  assert.equal(quote(data,both).lines.find(l=>l.id===unit.id).sum,3600)
  const extra=state=>projectScene(data,state).furniture.find(f=>f.id==='second')
  assert.equal(extra(both).w,44)
  assert.equal(extra(both).model.form,'ladder-back')
  assert.match(objectInfo(data,both,'second','atelier',true,null,'model'),/2 × /)
  assert.equal(extra(first).w,48)
  assert.match(objectInfo(data,both,'second','atelier',true,null,'model'),/swivel/)
  unit.companions=['seat']
  assert.throws(()=>validate(data),/companion/)
  unit.companions=['couch']
  assert.throws(()=>validate(data),/companion/)
})

test('a table extension changes the plan, collision envelope and scene until an actual model replaces it',()=>{
  const data=structuredClone(plan)
  const table=data.furniture.find(f=>f.id==='work')
  table.kind='table'
  table.extension=[table.w+10,table.d+4,table.h]
  const base={...initial(data),cart:{}}
  const {x,y,turn}=table
  const trial={...base,placements:{work:{x,y,turn,extended:true}}}
  const solid=state=>projectScene(data,state).furniture.find(f=>f.id==='work')
  assert.equal(solid(trial).w,table.w+10)
  assert.notEqual(planMap(data,trial,'work','atelier'),planMap(data,base,'work','atelier'))
  assert.match(objectInfo(data,trial,'work','atelier',true,null,'walk'),/Einklappen/)
  assert.doesNotMatch(objectInfo(data,order(data,trial,'paper',1),'work','atelier',true,null,'walk'),/Ausziehen|Einklappen/)
  const replacement=order(data,trial,'graphite',1)
  assert.equal(order(data,trial,'paper',1).placements.work.extended,undefined)
  assert.equal(solid(replacement).w,data.catalog[1].size[0])
  assert.equal(replacement.placements.work.extended,undefined)
  assert.deepEqual(trial.placements.work,{x,y,turn,extended:true})
  table.extension[1]=500
  assert.throws(()=>solid(trial))
  delete table.extension
  assert.throws(()=>solid(trial))
})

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
