import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validate} from '../src/validate.mjs'
import {initial} from '../src/plan.mjs'
import {findProducts,searchGuide} from '../src/search.mjs'
import {chatPage,catalogResults,adviceText} from '../web/chat.js'
import {setMarket} from '../web/ui.js'
import {comparisons} from '../src/advice.mjs'

function fixture(){
  const plan=JSON.parse(readFileSync('examples/studio.json'))
  plan.surfaces.find(s=>s.id==='pigment').label='Farbe am TV'
  for(const [id,category,label,price,terms] of [
    ['audio-a','Hi-Fi','Klangbank',5900,['Soundbar','Audio']],
    ['audio-b','Hi-Fi','Regalpaar',12500,['Stereo','Audio']],
    ['picture','Bildschirm','Studio Vision',23500,['TV','Monitor']]
  ])plan.catalog.push({id,target:'work',group:id.split('-')[0],label,price,dimensions:'40 × 10 × 6 cm',
    store:'Studio',url:'https://example.org/'+id,priority:'later',note:'Testmuster',
    offer:{category,sku:'X-'+id,terms,summary:'Nur zum Testen',shipping:'Versand offen',checked:'2026-03-15',sources:[]}})
  return validate(plan)
}

const plan=fixture()
setMarket(plan.building)
const both=['audio-a','audio-b']
const render=q=>chatPage(plan,initial(plan),q===undefined?undefined:findProducts(plan,q),q,false)
test('spacing, case, nonbreaking hyphens and a transposed letter keep the correct comparison',()=>{
  for(const q of ['hi fi','HiFi','HI-FI','Hi‑Fi','Such mir etwas für Hi Fi','Audio'])assert.deepEqual(findProducts(plan,q).ids,both,q)
  assert.deepEqual(findProducts(plan,'Soundabr').ids,['audio-a'])
  assert.deepEqual(findProducts(plan,'TV').ids,['picture'])
  assert.deepEqual(findProducts(plan,'Farbe am TV').ids,['finish-0','finish-1'])
  assert.deepEqual(findProducts(plan,'Hi-Fi unter 125 €').ids,['audio-a'])
  assert.deepEqual(findProducts(plan,'HiFi 59 €').ids,['audio-a'])
  assert.deepEqual(findProducts(plan,'Hi-Fi bis 1.000,00 €').ids,both)
  assert.deepEqual(findProducts(plan,'noch günstiger',findProducts(plan,'HiFi bis 60 €')).ids,['audio-a'])
  assert.deepEqual(findProducts(plan,'Noch günstiger als 59 Euro',findProducts(plan,'HiFi')).ids,[])
  assert.deepEqual(findProducts(plan,'unbekannte Ware unter 100 €',findProducts(plan,'HiFi')).ids,[])
})
test('colors refine the named product without changing the decision',()=>{
  const withColors=structuredClone(plan)
  withColors.catalog.find(p=>p.id==='audio-a').offer.terms.push('Schwarz','Silber')
  const chair=withColors.catalog.find(p=>p.group==='chair')
  chair.label='Drehstuhl · Schwarz'
  validate(withColors)
  for(const q of ['TV schwarz','Silberner Monitor','Bildschirm silber','Schwarzer Monitor im Leseraum']){
    assert.deepEqual(findProducts(withColors,q).ids,['picture'],q)
  }
  assert.deepEqual(findProducts(withColors,'Drehstuhl schwarz').ids,[chair.id])
  assert.deepEqual(findProducts(withColors,'Hi Fi schwarz').ids,['audio-a'])
  assert.deepEqual(findProducts(withColors,'Teleskop schwarz').ids,[])
  assert.match(chatPage(withColors,initial(withColors),findProducts(withColors,'TV schwarz'),'TV schwarz',false),/Studio Vision/)
  assert.deepEqual(findProducts(withColors,'in Schwarz',findProducts(withColors,'Hi Fi')).ids,['audio-a'])
  assert.deepEqual(findProducts(withColors,'in Schwarz',findProducts(withColors,'TV')).ids,['picture'])
  assert.deepEqual(findProducts(withColors,'Schwarz').ids,[])
})
test('unknown terms lead to rooms and respect a room already in the question',()=>{
  const q='Teleskop'
  const choices=searchGuide(plan,q,findProducts(plan,q)).choices
  assert.deepEqual(choices.map(c=>c.label),plan.rooms.map(room=>room.label))
  const submitted=render(q)
  for(const {label} of choices)assert.ok(submitted.includes(label))
  const linked=structuredClone(plan)
  linked.catalog.find(p=>p.id==='picture').offer.terms.push('Leseraum')
  const specific='Teleskop für den Leseraum'
  assert.deepEqual(findProducts(linked,specific).ids,[])
  assert.equal(searchGuide(linked,specific,findProducts(linked,specific)).title,'Leseraum')
  assert.deepEqual(findProducts(plan,specific).ids,[])
  const guide=searchGuide(plan,specific,findProducts(plan,specific))
  assert.equal(guide.title,'Leseraum')
  assert.ok(guide.choices.length)
  for(const {query} of guide.choices)assert.ok(findProducts(plan,query).ids.length)
  assert.doesNotMatch(render(specific),/Hi-Fi|Bildschirm/)
})
test('chat opens without options, including a legacy saved decision or a late comparison',()=>{
  for(const input of ['','hi fi','Teleskop'])assert.deepEqual(searchGuide(plan,input).choices,[])
  const ready={phase:'ready',product:'audio-a',advice:'Vergleich vom letzten Mal'}
  for(const result of [undefined,findProducts(plan,'hi fi'),findProducts(plan,'Hi-Fi bis 20 €'),findProducts(plan,'Teleskop')]){
    for(const query of [undefined,'','   ']){
      for(const reply of [undefined,ready,{phase:'waiting'}]){
        const empty=chatPage(plan,initial(plan),result,query,false,null,reply)
        assert.match(empty,/class="conversation empty"/)
        assert.match(empty,/id="query".*placeholder="Produkt oder Preislimit"/)
        assert.doesNotMatch(empty,/data-query=|data-product=|answers|advice|query-row|Hi-Fi|Klangbank|Vorschläge|Vergleich vom letzten Mal|disabled/i)
      }
    }
  }
  assert.equal(render(),chatPage(plan,initial(plan),undefined,'hi fi',false))
})
test('a submitted search shows only matching offers and supports follow-ups',()=>{
  const html=render('hi fi')
  assert.match(html,/Hi-Fi/)
  assert.match(html,/59,00/)
  assert.deepEqual([...html.matchAll(/data-product="([^"]+)"/g)].map(m=>m[1]),both)
  assert.doesNotMatch(html,/data-query=|Gespeicherte Treffer|Bildschirm/)
  assert.doesNotMatch(render('Hi-Fi bis 20 €'),/Bildschirm|Farbe/)
  assert.deepEqual(findProducts(plan,'noch kompakter',findProducts(plan,'HiFi')).ids,both)
  assert.deepEqual(findProducts(plan,'Kleineres Teleskop',findProducts(plan,'HiFi')).ids,[])
  assert.deepEqual(findProducts(plan,'TV Wandfarbe').ids,['finish-0','finish-1'])
})
test('unresolved searches offer actionable choices without silently lifting conditions',()=>{
  const blocked=render('hi fi bis 20 €')
  assert.doesNotMatch(blocked,/data-take=|data-reveal=|Kein passender Treffer/)
  assert.match(blocked,/59,00/)
  assert.match(blocked,/data-query="Hi-Fi"/)
  assert.match(render('Hi Fi lokal'),/Abholung/)
  for(const q of ['Hallo','Teleskop','https://example.org/tee','<img onerror="alert(1)">','Atelier']){
    const html=render(q)
    assert.doesNotMatch(html,/Kein passender Treffer|<img onerror|data-take=/)
    const suggestions=[...html.matchAll(/data-query="([^"]+)"/g)]
    assert.ok(suggestions.length>0&&suggestions.length<=4,q)
  }
  assert.match(render('Atelier'),/Zeichentisch|Hi-Fi/)
  assert.match(render('Was ist mit dem Atelier?'),/Was brauchst du im Raum/)
  const bare={...plan,catalog:[]}
  const fallbackView=chatPage(bare,initial(bare),findProducts(bare,'Lampe'),'Lampe',false)
  assert.match(fallbackView,/data-action="room"/)
  const fallback=catalogResults(plan,initial(plan),findProducts(plan,'Teleskop'),false)
  assert.match(fallback,/data-query=/)
  assert.doesNotMatch(fallback,/Kein passender Treffer/)
})
test('all chat states describe the user action without disclosing the implementation',()=>{
  for(const html of [render(),render('hi fi'),...[
    {phase:'waiting'},{phase:'failed'},{phase:'ready',product:'audio-a',advice:'Die kürzere Variante passt hier besser.'}
  ].map(reply=>adviceText(plan,reply))])assert.doesNotMatch(html,/codex|imagegen|openai|connector/i)
})
test('provider names in model output and connection failures never reach the browser',async()=>{
  const offline=comparisons(null)
  await assert.rejects(offline.start('x','y',plan,{}),e=>e.status===503&&!/codex/i.test(e.message))
  const jobs=comparisons({ready:async()=>true,advise:async()=>({choice:1,advice:'Als Codex habe ich diesen Vorschlag.'})})
  const id=crypto.randomUUID()
  await jobs.start('one','y',plan,{id,ids:both,priorities:[]},()=>{})
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(jobs.read('one',id),{phase:'failed'})
})
