import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validate} from '../src/validate.mjs'
import {initial,order,quote} from '../src/plan.mjs'
import {firstWorkspace,resumableWorkspace,validWorkspace} from '../src/workspace.mjs'
import {catalogGroups} from '../web/shop.js'
import {objectInfo} from '../web/plan-view.js'
import {findProducts} from '../src/search.mjs'

const source=JSON.parse(readFileSync('examples/studio.json'))
function fixture(){
  const p=structuredClone(source)
  for(const [id,form,price] of [['drip','Kompakt',16500],['dial','Kanne',24900],['hot','Automatik',30500],['steam','Dampf',40600]]){
    const summary=form+' mit Sieb'
    p.catalog.push({id,target:'work',group:'tea',label:'L’Orbe · '+form,price,
      dimensions:'20 × 32 × 30 cm',store:'Studio',url:'https://example.org/'+id,
      ...(id==='hot'?{pickup:'https://example.org/market'}:{}),
      priority:'later',note:summary,offer:{category:'Teemaschine',sku:'T-'+id,terms:['Tee','Küchengerät',form],
        summary,shipping:'Lieferung offen',checked:'2025-03-19',sources:['https://example.org/docs/'+id]}})
  }
  return p
}
test('search resolves a decision, handles follow ups, a price ceiling and pickup without selecting anything',()=>{
  const plan=validate(fixture())
  const state=initial(plan)
  const query=findProducts(plan,'Such mir eine gute L’Orbe-Teemaschine')
  assert.equal(query.group,'tea')
  assert.deepEqual(query.ids,['drip','dial','hot','steam'])
  assert.deepEqual(findProducts(plan,"L'Orbe Teemaschine bis 249,00 €").ids,['drip','dial'])
  assert.deepEqual(findProducts(plan,'Nur bis 180 Euro',query).ids,['drip'])
  assert.deepEqual(findProducts(plan,'Unter 165 €',query).ids,[])
  assert.deepEqual(findProducts(plan,'Vor Ort abholen',query).ids,['hot'])
  assert.deepEqual(findProducts(plan,'Küchengerät Automatik').ids,['hot'])
  assert.deepEqual(findProducts(plan,'Tee mit Dampf').ids,['steam'])
  assert.deepEqual(findProducts(plan,'fremder Suchbegriff').ids,[])
  assert.deepEqual(findProducts(plan,'https://example.org/test').ids,[])
  assert.deepEqual(state,initial(plan))
})
test('one target keeps each decision reachable without mixing its alternatives',()=>{
  const plan=validate(fixture()),base=initial(plan)
  const detail=(state,focus)=>objectInfo(plan,state,'work','atelier',true,focus,'model')
  assert.doesNotMatch(detail(base,null),/Teemaschine/)
  const next=order(plan,base,'hot')
  const html=detail(next,'hot')
  assert.match(html,/id="part"/)
  assert.match(html,/Teemaschine/)
  assert.match(html,/value="hot" selected/)
  assert.doesNotMatch(html.split('id="swap"').at(-1),/value="graphite"/)
  assert.match(detail(next,'paper'),/id="swap"[^]*value="graphite"/)
})
test('a search result only creates a personal card on addition, then a different selection replaces that line',()=>{
  const plan=validate(fixture()),base=initial(plan)
  const ws=firstWorkspace(plan)
  const groups=state=>catalogGroups(plan,state,ws.filters).filter(g=>g.id==='tea')
  assert.equal(groups(base).length,0)
  const first=order(plan,base,'hot')
  assert.equal(groups(first)[0].current.id,'hot')
  assert.equal(groups(first)[0].options.length,4)
  const next=order(plan,first,'steam')
  assert.equal(groups(next).length,1)
  assert.equal(groups(next)[0].current.id,'steam')
  assert.equal(quote(plan,next).total-quote(plan,base).total,40600)
  assert.deepEqual(order(plan,next,'steam',0),base)
  assert.equal(groups(base).length,0)
})
test('a previous chat keeps the workspace and basket but drops its matches and scroll target',()=>{
  const plan=validate(fixture()),state=order(plan,initial(plan),'hot')
  const view={...firstWorkspace(plan),page:'chat',dialog:'account'}
  view.scroll.modal.top=32
  view.filters.priority=true
  view.view.day=2
  const legacy={...structuredClone(view),chat:findProducts(plan,'Tee')}
  legacy.scroll.document={top:900,left:0,anchor:'p-hot',offset:12}
  assert.ok(validWorkspace(plan,state,legacy))
  const saved=resumableWorkspace(legacy)
  assert.deepEqual(saved,view)
  assert.ok(validWorkspace(plan,state,saved))
  assert.deepEqual(resumableWorkspace(saved),saved)
  assert.equal(state.cart.hot,1)
  const shop={...legacy,page:'shop',search:legacy.chat}
  const resumedShop=resumableWorkspace(shop)
  assert.equal(Object.hasOwn(resumedShop,'chat'),false)
  assert.deepEqual(resumedShop.search,legacy.chat)
  assert.equal(resumedShop.scroll.document.anchor,'p-hot')
})
test('legacy hits and shop searches validate IDs and require reviewed https destinations',()=>{
  const plan=validate(fixture()),state=initial(plan)
  const ws={...firstWorkspace(plan),page:'chat',chat:findProducts(plan,'Tee')}
  assert.ok(validWorkspace(plan,state,ws))
  const shop={...firstWorkspace(plan),page:'shop',search:ws.chat}
  assert.ok(validWorkspace(plan,state,shop))
  for(const chat of [{...ws.chat,query:'raw message'}, {...ws.chat,ids:['paper']},{...ws.chat,ids:['dial','dial']},{...ws.chat,ids:['missing']}]){
    assert.equal(validWorkspace(plan,state,{...ws,chat}),false)
    assert.equal(validWorkspace(plan,state,{...shop,search:chat}),false)
  }
  const offer=plan.catalog.at(-1).offer
  offer.sources=['http://example.org']
  assert.throws(()=>validate(plan))
  offer.sources=['https://user:pw@example.org']
  assert.throws(()=>validate(plan))
  offer.sources=[]
  offer.checked='2026-02-31'
  assert.throws(()=>validate(plan))
  offer.checked='2026-03-04'
  offer.sku=plan.catalog.at(-2).offer.sku
  assert.throws(()=>validate(plan))
})
