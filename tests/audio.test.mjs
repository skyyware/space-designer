import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {validate} from '../src/validate.mjs'
import {initial,order,variant,quote} from '../src/plan.mjs'
import {firstWorkspace,validWorkspace} from '../src/workspace.mjs'
import {projectScene} from '../src/scene.mjs'
import {findProducts} from '../src/search.mjs'
import {studio} from '../web/studio.js'
import {workstation} from '../web/workplace.js'
import {productModel} from '../web/products.js'

function fixture(){
  const p=JSON.parse(readFileSync('examples/studio.json'))
  Object.assign(p.furniture.find(f=>f.id==='shelf'),{kind:'tv',label:'TV-Bank',h:38})
  const base=p.catalog.find(c=>c.id==='folio')
  base.size=[120,34,38]
  for(const [id,part,form,dimensions] of [
    ['display','screen','flat-panel',[90,21,56]],
    ['bars','audio','soundbar',[68,8,5]],
    ['pair','audio','stereo-pair',[10,14,17]]
  ]){
    const category=part==='audio'?'Hi-Fi':'Bildschirm'
    p.catalog.push({...base,id,group:part,label:'Studio '+id,price:5000,url:'https://example.org/'+id,size:undefined,
      offer:{category,sku:'A-'+id,summary:'Mustergerät',shipping:'Versand offen',terms:[form],checked:'2025-01-12',sources:[]},
      model:{...base.model,part,form,dimensions}})
  }
  return JSON.parse(JSON.stringify(p))
}
test('a single purchase replaces soundbar and stereo pair without replacing the support or screen',()=>{
  const p=validate(fixture()),state=initial(p)
  const start=order(p,order(p,state,'display'),'folio')
  const next=variant(p,order(p,order(p,start,'bars'),'pair'))
  assert.deepEqual(findProducts(p,'Hi Fi').ids,['bars','pair'])
  assert.equal(quote(p,next).total,quote(p,start).total+5000)
  assert.deepEqual(Object.keys(next.cart).sort(),[...Object.keys(start.cart),'pair'].sort())
  const shelf=projectScene(p,next).furniture.find(f=>f.id==='shelf')
  assert.deepEqual(shelf.size,[120,38,34])
  assert.deepEqual(shelf.products.map(f=>f.id),['folio','display','pair'])
  const view=firstWorkspace(p)
  view.view.overview={subject:'pair',room:'salon',angle:0,tilt:.41,zoom:1}
  assert.ok(validWorkspace(p,next,view))
  assert.ok(!validWorkspace(p,start,view))
})
test('a speaker must fit with each display on every available support',()=>{
  for(const [id,key,value] of [['bars','dimensions',[66,15,8]],['pair','dimensions',[16,13,18]],
    ['bars','form','flat-panel'],['bars','part','body'],['bars','color',undefined],['bars','dimensions',undefined]]){
    const plan=fixture()
    plan.catalog.find(p=>p.id===id).model[key]=value
    assert.throws(()=>validate(plan))
  }
  const p=fixture()
  p.catalog.find(c=>c.id==='bars').target='work'
  assert.throws(()=>validate(p))
})
test('3D previews and placed speakers keep the measured envelope and clear the TV feet',t=>{
  const p=validate(fixture())
  const root=new T.Scene(),s=studio(root,()=>{})
  t.after(()=>s.dispose())
  const paint=c=>s.material(c)
  const kit={...s,wood:paint,fabric:paint,pattern:()=>paint(0x212226),shade(){}}
  const get=id=>p.catalog.find(q=>q.id===id)
  for(const id of ['bars','pair']){
    const item=get(id),[w,d,h]=item.model.dimensions
    const preview=s.group(root)
    productModel(preview,kit,p,item)
    preview.rotation.set(0,0,0)
    const bounds=g=>new T.Box3().setFromObject(g,true)
    const measurement=bounds(preview).getSize(new T.Vector3())
    assert.ok(Math.abs(measurement.y-h)<.01&&Math.abs(measurement.z-d)<.01)
    assert.ok(id==='bars'?Math.abs(measurement.x-w)<.01:measurement.x>2*w)
    for(const choice of [true,false]){
      const stand={...p.furniture.find(f=>f.id==='shelf'),model:get('folio').model,w:120,dressing:[]}
      const g=s.group(root)
      workstation(g,stand,kit,choice?[item,get('display')]:[item],{accent:0xcd6434,detail:0x685646},false)
      const audio=g.children.filter(c=>c.name==='speaker')
      assert.equal(audio.length,id==='pair'?2:1)
      const screen=bounds(g.children.find(c=>c.name==='screen'))
      for(const speaker of audio){
        const box=bounds(speaker)
        assert.ok(box.min.x>=-stand.w/2&&box.max.x<=stand.w/2&&box.min.z>=-stand.d/2&&box.max.z<=stand.d/2)
        assert.ok(Math.abs(box.min.y-stand.h)<.01)
        assert.ok(!box.intersectsBox(screen))
      }
    }
  }
})
