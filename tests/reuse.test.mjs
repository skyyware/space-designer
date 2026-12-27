import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {studio} from '../web/studio.js'
import {productModel} from '../web/products.js'
import {validate,initial,quote,order,projectScene,inspect,items,explore,firstWorkspace,validWorkspace,visibleCatalog,findProducts} from '../src/index.mjs'
import * as geometry from '../src/plan.mjs'
import {comparisons} from '../src/advice.mjs'
import {shopPage} from '../web/shop.js'
import {browseHandovers} from '../src/search.mjs'
import {planMap} from '../web/plan-view.js'
import {catalogResults} from '../web/chat.js'

const fixture=()=>JSON.parse(readFileSync('examples/studio.json'))
const modular=(id='indigo')=>({
  id,target:'couch',group:'sofa',label:'Modul '+id,dimensions:'Stellprobe 198 × 136 cm',
  store:'Tauschbörse',reuse:true,price:null,note:'Verfügbarkeit und Maße prüfen.',priority:'later',
  size:[198,80,78],model:{part:'body',form:'sectional',color:'#536289',material:'Tuch',basis:'estimated',
    description:'Modell für die Stellprobe.',chaise:{side:'left',width:68,depth:136}}
})
const extended=()=>{
  const plan=fixture()
  plan.catalog.push(modular())
  return plan
}

test('unpriced items stay out of the start basket and show a subtotal until personally priced',()=>{
  const plan=validate(extended())
  const start=initial(plan)
  assert.deepEqual(start,initial(fixture()))
  const pending=order(plan,{...start,budget:90000,delivery:3100},'indigo')
  const result=quote(plan,pending)
  const row=result.lines.find(p=>p.id==='indigo')
  assert.deepEqual([row.unit,row.sum,result.unpriced,result.total,result.remaining],[null,null,1,null,null])
  assert.equal(result.subtotal,quote(plan,start).total+3100)
  for(const price of [0,4900]){
    const priced=quote(plan,{...pending,prices:{indigo:price}})
    assert.equal(priced.total,result.subtotal+price)
    assert.equal(priced.remaining,90000-priced.total)
  }
  assert.equal(quote(plan,order(plan,pending,'cloud')).total,result.subtotal+21500)
  assert.equal(quote(plan,pending).total,null)
  assert.deepEqual(findProducts(plan,'indigo bis 50 Euro').ids,[])
  assert.deepEqual(findProducts(plan,'indigo günstig').ids,[])
  assert.deepEqual(findProducts(plan,'indigo').ids,['indigo'])
})

test('secondhand searches resolve the actual decision even when a light shares the same desk',()=>{
  const plan=extended()
  plan.furniture.find(f=>f.id==='couch').label='Sofa'
  const desk=plan.catalog.find(p=>p.id==='paper')
  const {url,starter,...plain}=desk
  const used={...plain,id:'spare',price:null,reuse:true,label:'Werkbank',store:'Fundus'}
  plan.catalog.unshift({...plain,url,id:'lamp',label:'Leuchte',group:'lighting',
    model:{part:'light',form:'gooseneck',color:'#484253',basis:'synthetic',material:'Metall',description:'Schmale Strebe.'}})
  plan.catalog.push(used)
  validate(plan)
  assert.equal(initial(plan).cart.paper,starter)
  assert.equal(initial(plan).cart.spare,undefined)
  const sofas=findProducts(plan,'Sofas')
  assert.deepEqual(sofas.ids,['cloud','indigo'])
  assert.deepEqual(findProducts(plan,'nur gebraucht',sofas).ids,['indigo'])
  assert.deepEqual(findProducts(plan,'gebrauchte Sofas').ids,['indigo'])
  assert.deepEqual(findProducts(plan,'Schreibtisch').ids,['paper','graphite','spare'])
  assert.deepEqual(findProducts(plan,'gebrauchter Schreibtisch').ids,['spare'])
  assert.deepEqual(findProducts(plan,'Schreibtischleuchte').ids,['lamp'])
  assert.deepEqual(findProducts(plan,'Schreibtisch second hand unter 500 €').ids,[])
  assert.deepEqual(findProducts(plan,'Gebrauchte Schreibtischleuchte').ids,[])
})

test('a chair set wins a plural query while a task chair keeps its own decision',()=>{
  const plan=extended()
  const seat=plan.furniture.find(f=>f.id==='seat')
  seat.label='PC-Stuhl'
  const {url,starter,...chair}=plan.catalog.find(p=>p.id==='swivel')
  const option={...chair,price:null,reuse:true,store:'Fundus',size:[48,44,87]}
  for(const [id,x,y] of [['west',130,300],['east',188,300]]){
    plan.furniture.push({...seat,id,x,y,w:48,d:44,label:'Essplatz '+id})
  }
  plan.catalog.push({...option,id:'spare',label:'Bogen',model:{...chair.model,form:'task-chair'}},
    {...option,id:'pair',target:'west',label:'Esche',group:'pair',model:{...chair.model,form:'slat-chair'},multiple:true,companions:['east']})
  validate(plan)
  assert.deepEqual(findProducts(plan,'Stühle').ids,['pair'])
  assert.deepEqual(findProducts(plan,'PC-Stuhl').ids,['swivel','spare'])
  assert.deepEqual(findProducts(plan,'gebrauchter Schreibtischstuhl').ids,['spare'])
})

test('a fabric or color narrows the options for a matching product type',()=>{
  const plan=extended()
  plan.catalog.at(-1).model.material='Weicher Stoff in Blau'
  plan.catalog.push({...modular('umbra'),model:{...modular().model,material:'Samt in Umbra'}})
  validate(plan)
  assert.deepEqual(findProducts(plan,'Ecksofas').ids,['indigo','umbra'])
  assert.deepEqual(findProducts(plan,'blaues Ecksofa').ids,['indigo'])
  assert.deepEqual(findProducts(plan,'Ecksofa aus Samt').ids,['umbra'])
})

test('a handover filter can open directly or by an unambiguous local source',()=>{
  const plan=extended()
  for(const query of ['Gebraucht','alle gebrauchten Möbel','Tauschbörse','Second-Hand','Nur gebraucht']){
    assert.ok(browseHandovers(plan,query),query)
  }
  assert.ok(!browseHandovers(fixture(),'Gebraucht'))
  assert.ok(!browseHandovers(plan,'Gebrauchtes Sofa'))
  assert.ok(!browseHandovers(plan,'https://example.org/gebraucht'))
  plan.catalog.push({...modular('ruby'),store:'Depot'})
  assert.ok(!browseHandovers(plan,'Tauschbörse'))
  assert.ok(browseHandovers(plan,'Gebraucht'))
})

test('reuse is opt-in, with no supplier URL, automatic assignment or offer',()=>{
  for(const change of [{price:0},{url:'https://example.org/'},{pickup:'https://example.org/'},{starter:1},{reuse:false}]){
    const plan=extended()
    Object.assign(plan.catalog.at(-1),change)
    assert.throws(()=>validate(plan))
  }
  const plan=extended()
  plan.baskets[0].cart={indigo:1}
  assert.throws(()=>validate(plan))
  for(const key of ['url','price']){
    const data=fixture()
    delete data.catalog[0][key]
    assert.throws(()=>validate(data))
  }
  const data=fixture()
  data.catalog[0].price=null
  assert.throws(()=>validate(data))
})

test('a replacement preserves prior choices while every selection shows up to four alternatives',()=>{
  const plan=extended()
  plan.catalog.push(modular('rose'),modular('ocean'),{...modular('iris'),supersedes:'indigo'})
  validate(plan)
  const active=state=>visibleCatalog(plan,state).filter(p=>p.group==='sofa').map(p=>p.id)
  assert.deepEqual(active(initial(plan)),['cloud','rose','ocean','iris'])
  const saved=order(plan,initial(plan),'indigo')
  assert.equal(active(saved).length,4)
  assert.ok(active(saved).includes('indigo')&&active(saved).includes('iris'))
  assert.deepEqual(findProducts(plan,'indigo').ids,[])
  assert.equal(quote(plan,saved).lines.at(-1).id,'indigo')
  for(const replacement of [undefined,'cloud','paper','unknown','iris']){
    const data=structuredClone(plan)
    data.catalog.at(-1).supersedes=replacement
    assert.throws(()=>validate(data))
  }
  plan.catalog.at(-2).supersedes='iris'
  assert.throws(()=>validate(plan))
})

test('one sofa return rotates exactly and blocks its occupied area only',()=>{
  const plan=validate(extended())
  const draft=order(plan,initial(plan),'indigo')
  const object=items(plan,draft).find(f=>f.id==='couch')
  const scene=projectScene(plan,draft).furniture.find(f=>f.id==='couch')
  assert.deepEqual(scene.chaise,modular().model.chaise)
  for(const [turn,x,y] of [[0,-65,68],[90,-68,-65],[180,65,-68],[270,68,65]]){
    const [main,tip]=geometry.footprints({...object,turn,x:0,y:0})
    assert.deepEqual([tip.x+tip.w/2,tip.y+tip.d/2],[x,y])
    assert.equal(geometry.overlaps(main,tip),false)
    assert.equal(tip.w*tip.d,68*56)
  }
  const view=explore(plan,draft)
  assert.equal(view.canStand(object.x-65,object.y+68),false)
  assert.equal(view.canStand(object.x+65,object.y+68),true)
  const probe={...object,id:'sample',label:'Block',kind:'stool',w:20,d:20,h:36,x:object.x-65,y:object.y+68}
  delete probe.chaise
  plan.furniture.push(probe)
  const collisions=()=>inspect(plan,draft).filter(issue=>issue.id==='sample'&&issue.other==='couch')
  assert.equal(collisions().length,1)
  probe.x=object.x+65
  assert.equal(collisions().length,0)
  plan.catalog.at(-1).model.chaise.side='right'
  assert.equal(collisions().length,1)
  assert.match(planMap(plan,draft,'couch','atelier'),/data-chaise="right"/)
  assert.equal(items(plan,order(plan,draft,'cloud')).find(f=>f.id==='couch').chaise,undefined)
})

test('procedural previews fit their reviewed envelopes on either side of the sofa',t=>{
  const scene=new T.Scene()
  const studioKit=studio(scene,()=>{})
  const tint=c=>studioKit.material(c)
  const kit={...studioKit,wood:tint,fabric:tint,shade(){}}
  t.after(()=>studioKit.dispose())
  const plan=extended()
  for(const [kind,form,w,d,h] of [
    ['wardrobe','cube-shelf',110,36,182],['desk','pedestal-desk',142,67,79],['chair','task-chair',63,60,115],
    ['chair','slat-chair',48,51,89],['table','drop-end',135,83,72],['table','lower-shelf',105,55,36],
    ['sofa','soft-corner',198,80,78],['sofa','sectional',198,80,78]
  ]){
    const product=modular()
    const f=plan.furniture.find(f=>f.id===product.target)
    f.kind=kind
    product.size=[w,d,h]
    product.model.form=form
    if(kind!=='sofa')delete product.model.chaise
    for(const side of kind==='sofa'?['left','right']:['']){
      if(side)product.model.chaise.side=side
      const group=kit.group(scene)
      productModel(group,kit,plan,product)
      group.rotation.set(0,0,0)
      const bounds=new T.Box3().setFromObject(group,true)
      const size=bounds.getSize(new T.Vector3())
      const depth=product.model.chaise?.depth??d
      assert.ok(size.x>=w*.85&&size.x<=w+.3&&size.y>=h*.9&&size.y<h+1&&size.z>=depth*.8&&size.z<=depth+.3,
        form+' has size '+size.toArray().join(','))
      if(side){
        const x=w/2-30,z=depth-d/2-20
        const mesh=(x,z)=>new T.Raycaster(new T.Vector3(x,160,z),new T.Vector3(0,-1,0)).intersectObject(group).length
        group.updateMatrixWorld()
        assert.ok(mesh(side==='left'?-x:x,z))
        assert.equal(mesh(side==='left'?x:-x,z),0)
      }
      scene.remove(group)
    }
  }
})

test('invalid extensions and invalid storage metadata are rejected before rendering',()=>{
  for(const patch of [{width:199},{depth:79},{side:'front'},{depth:8000},{width:-1}]){
    const plan=extended()
    Object.assign(plan.catalog.at(-1).model.chaise,patch)
    assert.throws(()=>validate(plan))
  }
  for(const patch of [{target:'seat',group:'chair'},{size:undefined}]){
    const plan=extended()
    Object.assign(plan.catalog.at(-1),patch)
    assert.throws(()=>validate(plan))
  }
  const data=extended()
  delete data.catalog.at(-1).model.chaise
  assert.throws(()=>validate(data))
})

test('a secondhand result labels estimated dimensions once and explains whose price to enter',()=>{
  const plan=extended()
  const item=plan.catalog.at(-1)
  item.store='Gebraucht'
  const results=()=>catalogResults(validate(plan),initial(plan),findProducts(plan,'indigo'),false)
  const html=results()
  assert.equal(html.match(/Gebraucht/g)?.length,1)
  assert.match(html,/Maße geschätzt/)
  assert.match(html,/Eigener Stückpreis/)
  assert.doesNotMatch(html,/vor dem Kauf|Versandkosten/)
  item.model.basis='synthetic'
  assert.doesNotMatch(results(),/Maße geschätzt|<small>Gebraucht/)
  item.store='Tauschbörse'
  assert.match(results(),/Tauschbörse\s*<small>Gebraucht/)
  const shop=catalogResults(plan,initial(plan),{group:'sofa',ids:[plan.catalog.find(p=>p.group==='sofa'&&!p.reuse).id]},false)
  assert.match(shop,/Stand /)
  assert.match(shop,/Versandkosten/)
  assert.doesNotMatch(shop,/Maße geschätzt/)
})

test('saved filters and search distinguish handovers from priced shop listings',async()=>{
  const plan=validate(extended())
  const start=initial(plan)
  const ws=firstWorkspace(plan)
  assert.ok(validWorkspace(plan,start,ws))
  ws.filters.reuse=true
  assert.ok(validWorkspace(plan,start,ws))
  const page=shopPage(plan,order(plan,start,'indigo'),ws.filters)
  assert.match(page,/1 Preis offen/)
  assert.match(page,/Gebraucht/)
  assert.match(page,/Zwischensumme/)
  assert.doesNotMatch(page,/Zum Shop|href="(?:undefined|null)"|Im Online-Shop|0,00\s*€/u)
  ws.filters.reuse=1
  assert.ok(!validWorkspace(plan,start,ws))
  const result=catalogResults(plan,start,findProducts(plan,'indigo'),false)
  assert.match(result,/Preis offen/)
  assert.doesNotMatch(result,/href="(?:null|undefined)"/)
  let requests=0
  const adapter=comparisons({ready:()=>true,advise:()=>{requests++}})
  await assert.rejects(adapter.start('test','local',plan,{id:crypto.randomUUID(),ids:['indigo'],priorities:[]},()=>{}),{status:422})
  assert.equal(requests,0)
})
