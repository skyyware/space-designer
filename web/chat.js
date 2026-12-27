import {proposeButton} from './group.js'
import {targets} from '../src/plan.mjs'
import {icon,esc,money,figure,button} from './ui.js'
import {decisionTitle,symbol} from './shop.js'

const date=value=>value.split('-').reverse().join('.')
const link=(url,title)=>`<a class="text-btn" href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(title)} ${icon('external',14)}</a>`
const quick=value=>`<button type="button" class="secondary compact" data-query="${esc(value)}">${esc(value)}</button>`

function suggestion(plan,state,p,info){
  const current=plan.catalog.find(q=>q.group===p.group&&state.cart[q.id])
  const active=current===p
  const t=targets(plan).find(item=>item.id===p.target)
  const offer=p.offer,part=p.model?.part
  const shape=['brewer','screen'].includes(part)?part:t.kind
  const changed=Object.hasOwn(state.prices,p.id)
  const handover=p.model?.basis==='estimated'?'Maße geschätzt':p.store==='Gebraucht'?'':'Gebraucht'
  const detail=p.reuse?handover:'Stand '+date(offer?.checked??plan.priceDate)
  return `<article class="offer glass" data-product="${p.id}">
    <div class="pict" aria-hidden="true">${symbol(shape)}</div>
    <div class="offer-name"><h3>${esc(p.label)}</h3>
      ${offer?`<span class="hint">${esc(offer.sku)}</span>`:''}
      <strong>${money(p.price)}${p.multiple?' je Stück':''}</strong>
    </div>
    <div class="offer-info">
      <p>${esc(offer?.summary??p.note)}</p>
      <p class="hint">${esc(p.dimensions)} · ${esc(p.reuse?'Übernahme klären':offer?.shipping??'Versand offen')}</p>
      ${changed?`<p class="in-cart">Dein Preis · ${money(state.prices[p.id])}</p>`:''}
    </div>
    <div class="offer-actions">
      ${active?`<span class="in-cart">${icon('check',16)} Im Warenkorb</span>
      <button type="button" class="secondary compact" data-reveal="${p.id}">Zum Artikel ${icon('arrow',15)}</button>`:
      `${current?`<span class="hint">Ersetzt ${esc(current.label)}</span>`:''}
      <button type="button" class="primary compact" data-take="${p.id}">${icon(current?'rotate':'plus',16)} ${current?'Im Einkauf tauschen':'Zu meinem Einkauf'}</button>`}
    </div>
    ${proposeButton(info,p.id)}
    <div class="offer-links">${p.url?link(p.url,p.store):esc(p.store)}
      ${p.pickup?link(p.pickup,'Abholung prüfen'):''}
      ${offer?.sources.map(url=>link(url,new URL(url).hostname.replace(/^www\./,''))).join('')??''}
      ${detail?`<small>${detail}</small>`:''}
    </div>
  </article>`
}

function matches(plan,state,result,canUndo,info){
  const results=result?.ids.map(id=>plan.catalog.find(p=>p.id===id))??[]
  const item=plan.catalog.find(p=>p.group===result?.group)
  const topic=item?decisionTitle(plan,item):''
  const hint=results.every(p=>p.reuse)?
    'Den vereinbarten Preis kannst du im Einkauf unter „Details“ bei „Eigener Stückpreis“ eintragen.':
    'Bestand, Maße und Versand vor dem Kauf prüfen. Im Warenkorb gibst du die gesamten Versandkosten selbst an.'
  const answer=results.length?`<div class="answer-head"><h2>${esc(topic)}</h2>
      ${canUndo?button('undo',icon('reset',16)+' Rückgängig','text-btn'):''}</div>
    ${info?.mine.mode==='live'?'<p class="hint">Dein Entwurf ist live. Eingeladene sehen neu gewählte Produkte mit deinem Namen.</p>':''}
    <div class="offer-list">${results.map(p=>suggestion(plan,state,p,info)).join('')}</div>
    <p class="hint">${hint}</p>`:
    `<h2>Kein passender Treffer</h2><p>${topic?'Versuche es ohne Preisgrenze oder Abholwunsch.':'Nenne eine Produktart oder ein Modell aus dem Katalog.'}</p>`
  return {topic,answer:`<section class="answers" tabindex="-1" aria-label="Suchergebnis">${answer}</section>`}
}

export function catalogResults(plan,state,result,canUndo,info){
  if(!result)return ''
  return matches(plan,state,result,canUndo,info).answer
}

export function preferences(input){
  const criteria=[
    ['value',/preis|günstig|billig|sparsam|budget|wenig geld|unter \d/i],
    ['compact',/schmal|klein|kompakt|platz|kurz|eng\b|wenig raum/i],
    ['comfort',/komfort|bequem|gemütlich/i],
    ['simple',/einfach|unkompliziert|pflegeleicht/i],
    ['durable',/stab[iu]l|dauerhaft|robust|langlebig/i],
    ['milk',/milch|latte|cappuccino/i],
    ['quiet',/leise|ruhig/i],
    ['versatile',/flexibel|vielseitig|auszieh|klappbar/i]
  ]
  return criteria.filter(([,pattern])=>pattern.test(input)).map(([tag])=>tag).slice(0,4)
}

export function adviceText(plan,reply){
  if(!reply)return '<span class="hint">Gespeicherte Treffer</span>'+button('compare-again','Erneut vergleichen','secondary compact')
  if(reply.phase==='waiting')return '<progress aria-label="Vergleich läuft"></progress><span>Codex vergleicht die Artikel …</span>'
  if(reply.phase==='ready'){
    const product=plan.catalog.find(p=>p.id===reply.product)
    if(product)return '<strong>Codex empfiehlt '+esc(product.label)+'</strong><p>'+esc(reply.advice)+'</p>'
  }
  return '<p>'+esc(reply.message||'Der Vergleich ist fehlgeschlagen.')+'</p>'+
    button('compare-again',reply.resume?'Status prüfen':'Erneut vergleichen','secondary compact')
}

export const localOnly=(plan,result)=>result?.ids.some(id=>plan.catalog.find(p=>p.id===id)?.reuse)

export function chatPage(plan,state,result,question,canUndo,info,reply){
  const {topic,answer}=matches(plan,state,result,canUndo,info)
  const options=[...new Set([...plan.catalog.filter(p=>p.offer),...plan.catalog].map(p=>decisionTitle(plan,p)))].slice(0,3)
  const entry=!result
  const message=question||topic
  const found=result?.ids.length
  return `<div class="shop-back">${figure(0,state.choices[0]??0)}</div>
  <div class="conversation${entry?' empty':''}">
    ${entry?`<div class="chat-opening"><h1>Was möchtest du vergleichen?</h1>
      <p>Codex vergleicht bis zu vier Artikel aus dem Katalog.</p></div>`:
      `<div class="query-row">${button('clear-chat',icon('reset',17)+' Neue Suche','text-btn')}
        ${message?`<p>${esc(message)}</p>`:''}</div>
        ${found?`<div class="advice glass" role="status">${localOnly(plan,result)?'Gebrauchte Stücke bleiben im Katalog. Codex erhält diese Auswahl nicht.':adviceText(plan,reply)}</div>`:''}${answer}`}
    ${!found?`<div class="suggestions">${(topic?[topic]:options).map(quick).join('')}</div>`:''}
    <form class="compose glass" role="search" id="search-form">
      <input id="query" type="text" maxlength="240" autocomplete="off" enterkeyhint="search" required aria-label="Produkt suchen" placeholder="${found?'Eingrenzen oder neu suchen':'Produkt, Modell oder Preisgrenze'}">
      <button type="submit" class="primary compact square" aria-label="Vergleichen" ${reply?.phase==='waiting'?'disabled':''}>${icon('send',21)}</button>
    </form>
    ${entry?`<p class="chat-privacy hint">${icon('lock',14)} Deine Frage bleibt im Browser. Codex erhält Produktnamen, Maße, Katalogpreise und erkannte Wünsche.</p>`:''}
  </div>`
}
