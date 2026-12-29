import {proposeButton} from './group.js'
import {hasDetail,targets} from '../src/plan.mjs'
import {findProducts,searchGuide} from '../src/search.mjs'
import {icon,esc,money,figure,button} from './ui.js'
import {decisionTitle,symbol} from './shop.js'

const date=value=>value.split('-').reverse().join('.')
const link=(url,title)=>`<a class="text-btn" href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(title)} ${icon('external',14)}</a>`
const quick=({label,query})=>`<button type="button" class="quick" data-query="${esc(query)}">${esc(label)} ${icon('arrow',15)}</button>`
export function suggestions(plan,value,previous){
  const hit=findProducts(plan,value,previous)
  if(hit.group){
    const selected=hit.ids.map(id=>plan.catalog.find(p=>p.id===id))
    const first=selected[0]??plan.catalog.find(p=>p.group===hit.group)
    const title=decisionTitle(plan,first)
    const prices=selected.map(p=>p.price).filter(Number.isInteger)
    const name=selected.length===1?first.label:title
    const count=selected.length>1?' · '+selected.length+' Modelle':''
    const price=prices.length===selected.length&&prices.length?' · '+(prices.length>1?'ab ':'')+money(Math.min(...prices)):''
    return quick({label:name+count+price,query:value})
  }
  return searchGuide(plan,value).choices.map(quick).join('')
}

function guide(plan,query,result){
  const {kind,choices,title,from,used,local,limit,keep,hello}=searchGuide(plan,query,result)
  if(!choices.length)return `<div class="guidance"><h2>Was möchtest du planen?</h2>
    <p>Für diesen Entwurf sind noch keine Angebote hinterlegt.</p>
    ${button('room','Raum ansehen','primary')}</div>`
  let prompt,detail=''
  if(kind==='filters'){
    prompt=title
    if(keep)detail='Mit diesen Vorgaben kommen andere Modelle infrage.'
    else if([limit,used,local].filter(Boolean).length>1)detail='Möchtest du die Modelle ohne Preis- und Bezugsfilter vergleichen?'
    else if(used)detail='Für diese Auswahl ist keine passende Übernahme vermerkt.'
    else if(local)detail='Für diese Auswahl ist keine Abholung zu den gewünschten Bedingungen belegt.'
    else if(from!=null)detail='Die Preise beginnen bei '+money(from)+'. Möchtest du auch teurere Modelle sehen?'
    else detail='Der Preis ist noch offen. Möchtest du das Angebot trotzdem ansehen?'
    choices[0].label=keep?'Andere Modelle zeigen':[limit,used,local].filter(Boolean).length>1?'Ohne Filter zeigen':used?'Auch Neuware zeigen':local?'Alle Angebote zeigen':'Alle Preise anzeigen'
  }else if(kind==='rooms'){
    prompt=hello?'Hallo! Welchen Raum möchtest du einrichten?':'Für welchen Raum suchst du etwas?'
    if(query&&!hello)detail='Ich kann die Auswahl über den Raum eingrenzen.'
  }else if(kind==='similar')prompt='Meinst du eine dieser Kategorien?'
  else if(kind==='relax'){
    prompt='Welche Kategorie soll ich dir zeigen?'
    detail='Die Vorschläge öffnen die Auswahl ohne deine bisherigen Filter.'
  }else{
    prompt=title?'Was brauchst du im Raum „'+title+'“?':'Was möchtest du vergleichen?'
    if(limit||local||used)detail='Diese Auswahl berücksichtigt '+[limit,local?'Abholung':'',used?'gebrauchte Artikel':''].filter(Boolean).join(' und ')+'.'
  }
  return `<div class="guidance"><h2>${esc(prompt)}</h2>${detail?`<p>${esc(detail)}</p>`:''}
    <div class="suggestions">${choices.map(quick).join('')}</div></div>`
}

function suggestion(plan,state,p,info){
  const current=plan.catalog.find(q=>q.group===p.group&&state.cart[q.id])
  const active=current===p
  const t=targets(plan).find(item=>item.id===p.target)
  const offer=p.offer,part=p.model?.part
  const shape=hasDetail(part)?part:t.kind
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

function matches(plan,state,result,canUndo,info,query){
  if(!result)return {topic:'',answer:''}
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
    guide(plan,query,result)
  return {topic,answer:`<section class="answers" tabindex="-1" aria-label="Suchergebnis">${answer}</section>`}
}

export function catalogResults(plan,state,result,canUndo,info,query){
  if(!result)return ''
  return matches(plan,state,result,canUndo,info,query).answer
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
  if(reply.phase==='waiting')return '<progress aria-label="Vergleich läuft"></progress><span>Ich vergleiche die Auswahl …</span>'
  if(reply.phase==='ready'){
    const product=plan.catalog.find(p=>p.id===reply.product)
    if(product)return '<strong>Meine Empfehlung · '+esc(product.label)+'</strong><p>'+esc(reply.advice)+'</p>'
  }
  return '<p>'+esc(reply.message||'Die Empfehlung ist gerade nicht verfügbar. Du kannst die Artikel direkt vergleichen.')+'</p>'+
    button('compare-again',reply.resume?'Status prüfen':'Erneut vergleichen','secondary compact')
}

export const localOnly=(plan,result)=>result?.ids.some(id=>plan.catalog.find(p=>p.id===id)?.reuse)

export function chatPage(plan,state,result,question,canUndo,info,reply){
  const entry=!result||!question&&!result.group&&!result.ids.length
  const {topic,answer}=matches(plan,state,entry?undefined:result,canUndo,info,question)
  const message=question||topic
  const found=result?.ids.length
  return `<div class="shop-back">${figure(0,state.choices[0]??0)}</div>
  <div class="conversation${entry?' empty':''}">
    ${entry?`<div class="chat-opening"><h1>Was suchst du?</h1>
      <p>Vergleiche Preise, Maße und Ausstattung.</p></div>`:
      `<div class="query-row">${button('clear-chat',icon('reset',17)+' Neue Suche','text-btn')}
        ${message?`<p>${esc(message)}</p>`:''}</div>
        ${found?`<div class="advice glass" role="status">${localOnly(plan,result)?'Gebrauchte Stücke vergleichst du hier direkt. Die Angaben bleiben in deiner Planung.':adviceText(plan,reply)}</div>`:''}${answer}`}
    <div class="composer">
      <form class="compose glass" role="search" id="search-form">
        <input id="query" type="text" maxlength="240" autocomplete="off" enterkeyhint="search" required aria-label="Produkt suchen" placeholder="${found?'Eingrenzen oder neu suchen':'Produkt, Modell oder Preisgrenze'}">
        <button type="submit" class="primary compact square" aria-label="Vergleichen" ${reply?.phase==='waiting'?'disabled':''}>${icon('send',22)}</button>
      </form>
      <div class="suggestions" aria-live="polite" aria-label="Suchvorschläge">${entry?suggestions(plan,''):''}</div>
    </div>
    ${entry?`<details class="chat-privacy hint"><summary>${icon('lock',14)} Deine Frage bleibt im Browser ${icon('down',14)}</summary>
      <p>Für den KI-Vergleich werden nur Produktnamen, Maße, Katalogpreise, Währung und passende Kriterien übermittelt. Dein Entwurf und deine eigenen Preise bleiben privat.</p></details>`:''}
  </div>`
}
