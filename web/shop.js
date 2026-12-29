import {hasDetail,targets,initial,quote,initialQuantity} from '../src/plan.mjs'
import {opinion} from './group.js'
import {visibleCatalog,decisionTitle} from '../src/search.mjs'
export {decisionTitle}
import {icon,esc,button,money,figure} from './ui.js'
export function basketOptions(plan){
  return [{label:'Startkorb',note:'Die erste Auswahl für dieses Projekt.',cart:initial(plan).cart},...plan.baskets??[]]
}
export function compareBaskets(plan,state) {
  const entries=basketOptions(plan)
  return `<h2>Körbe vergleichen</h2>
    <p>Die Auswahl ersetzt die Artikel im Korb. Eigene Preise, Budget und Transportkosten bleiben erhalten.</p>
    <div class="compare">${entries.map((b,i)=>{
      const {lines,total}=quote(plan,{...state,cart:b.cart})
      return `<button data-basket="${i}"><strong>${esc(b.label)}</strong><b>${money(total)}</b>
        <span>${esc(b.note)}</span><small>${lines.map(p=>(p.quantity>1?p.quantity+' × ':'')+esc(p.label)).join(', ')}</small></button>`
    }).join('')}</div>
    <p class="hint">${state.delivery===null?'Ohne Transportkosten.':'Inklusive der eingetragenen Transportkosten.'} Mit „Zurück“ kannst du die Auswahl rückgängig machen.</p>`
}
export const symbol=(kind)=>{
  if(kind==='brewer')return '<svg class="object-symbol" viewBox="0 0 36 36" stroke="currentColor" fill="none" stroke-width="1.5" aria-hidden="true"><path d="M7 32V7h22v25zm0-18h22m-12 0v3m-5 4h10v3a5 5 0 0 1-10 0zm10 0h2a2 2 0 0 1 0 4h-2M11 10h4m9 0h1"/></svg>'
  if(kind==='audio')return '<svg class="object-symbol" viewBox="0 0 36 36" stroke="currentColor" fill="none" stroke-width="1.5" aria-hidden="true"><rect x="3" y="6" width="13" height="24" rx="2"/><rect x="20" y="6" width="13" height="24" rx="2"/><circle cx="9.5" cy="21" r="4"/><circle cx="26.5" cy="21" r="4"/><path d="M8 12h3m14 0h3"/></svg>'
  if(kind==='screen')return '<svg class="object-symbol" viewBox="0 0 36 36" stroke="currentColor" fill="none" stroke-width="1.5" aria-hidden="true"><path d="M2 7h32v20H2zm9 20-3 4m17-4 3 4"/></svg>'
  const shapes={
    bed:'M4 23V8h16v6m-15 0h19l9 9H13zm8 9v5m20-5v5M7 16h6l2 2H9zm8 0h6l2 2h-6zM4 23l9 5m0-5v5h20',
    desk:'M3 15 22 9l12 6-20 7ZM5 16v12M14 22v10m18-16v11M12 7l10-3v8l-10 3zm6 7v3',
    sofa:'M4 22V12l4-2 3 2v9l17-5v-6l4-1 2 2v12l-23 7-7-4zM11 21v9m0-5 23-7M9 10V7l15-4 5 3v5',
    chair:'M6 17V6l12-3 3 2v12l9 5-13 4-11-6ZM6 17l15-4m-3 13v5m-6 2 6-2 7 1',
    shelf:'M7 7 22 3l7 3v24l-15 4-7-4ZM14 10v24m0-24 15-4M7 7l7 3m0 8 15-4m-15 12 15-4',
    table:'M4 15 21 9l11 6-17 7ZM5 16v12m10-6v10m16-16v11m-9-9v11',
    lamp:'M9 30h18m-9-1V16M7 16l5-11h12l5 11Z',
    bistro:'M2 14h12v8H2zm1 8v9m10-9v9m9-17h12v8H22zm1 8v9m10-9v9M10 10h16m-8 0v19m-4 0h8',
    appliance:'M7 5h22v26H7zm0 6h22m-6-3h2m-2 13a5 5 0 1 1-10 0 5 5 0 1 1 10 0'
  }
  shapes.paint='M6 4h23v10H6zm23 5h4v11H17v4m-3 0h6v10h-6z'
  shapes.rug='M3 20 24 6l10 9L13 30zM8 21 24 10l5 4-16 11zM5 22l-2 2m6 1-2 2m6 2-2 2'
  shapes.curtain='M3 5h30M6 5v27h5l4-27m15 0v27h-5L21 5M12 5l-3 27m16-27 3 27'
  const key=({wardrobe:'shelf',tv:'shelf',cabinet:'shelf',stool:'table',counter:'appliance',light:'lamp'})[kind]||kind
  return `<svg class="object-symbol" viewBox="0 0 36 36" stroke="currentColor" fill="none" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${shapes[key]||shapes.table}"/></svg>`
}
const amount=n=>n===null?'':(n/100).toFixed(2).replace('.',',')
export function catalogGroups(plan,state,filters,shared=[]) {
  const {room,focus,priority,pickup}=filters
  const objects=new Map(targets(plan).map(f=>[f.id,f]))
  const groups=new Map()
  for(const p of visibleCatalog(plan,state,shared)){
    const target=objects.get(p.target)
    if(room&&room!==target.room||priority&&p.priority!=='first'||pickup&&!p.pickup||filters.reuse&&!p.reuse)continue
    if(!groups.has(p.group))groups.set(p.group,{id:p.group,item:target,options:[]})
    const {options}=groups.get(p.group)
    const same=options.findIndex(other=>other.url===p.url&&other.label===p.label)
    if(same<0)options.push(p)
    else if(state.cart[p.id])options[same]=p
  }
  for(const group of groups.values()){
    const current=plan.catalog.find(p=>p.group===group.id&&state.cart[p.id])
    group.current=current
    group.first=group.options.some(p=>p.priority==='first')
    group.options.sort((a,b)=>Number(b===current)-Number(a===current)||Number(a.priority!=='first')-Number(b.priority!=='first'))
  }
  return [...groups.values()].sort((a,b)=>Number(b.item.id===focus)-Number(a.item.id===focus)||Number(b.first)-Number(a.first))
}
function productRow(plan,state,p,{item,current},included,info){
  const selected=!!state.cart[p.id]
  const action=selected?'Entfernen':p.companions?initialQuantity(p)+(current?' tauschen':' hinzufügen'):current?'Tauschen':'Hinzufügen'
  const own=state.prices[p.id]!==undefined
  return `<div data-product="${p.id}" class="product-row">
    <div class="pict" aria-hidden="true">${symbol(hasDetail(p.model?.part)?p.model.part:p.kind??item.kind)}</div>
    <div class="p-main">
      <strong>${esc(p.label)}</strong>
      <div class="hint">${p.reuse?'Gebraucht · ':''}${esc(p.dimensions)}${p.companions?' · Stückpreis':''}</div>
      ${selected?`<span class="in-cart">${icon('check',15)} Im Warenkorb</span>`:''}
    </div>
    <div class="p-price"><strong>${money(state.prices[p.id]??p.price)}</strong>
      ${included?'':`<button class="compact ${selected?'text-btn':'secondary'}" data-add="${p.id}" aria-pressed="${selected}" aria-label="${action} · ${esc(p.label)}">${icon(selected?'minus':current?'rotate':'plus',16)} ${action}</button>`}
    </div>
    <div class="product-actions">
      <button class="text-btn" data-locate="${p.id}">${icon('room',16)} Im Raum</button>
      ${p.url?`<a class="text-btn" href="${esc(p.url)}" rel="noopener noreferrer" target="_blank">Zum Shop ${icon('external',15)}</a>`:''}
      <button class="text-btn" data-more="${p.id}" aria-controls="more-${p.id}" aria-expanded="false">Details ${icon('down',15)}</button>
      ${opinion(info,p.id)}
    </div>
    <div class="details" id="more-${p.id}" hidden>
      <div class="supplier">${p.pickup?`<a href="${esc(p.pickup)}" target="_blank" rel="noopener noreferrer">${esc(p.store)} ${icon('external',12)}</a> · Abholung prüfen`:esc(p.store)+(p.reuse?' · Übernahme klären':' · Online')}</div>
      <p>${esc(p.note)}</p>
      ${p.offer?`<p>${esc(p.offer.sku)} · ${esc(p.offer.shipping)} · Stand ${p.offer.checked.split('-').reverse().join('.')}</p>`:''}
      ${item.permission?`<p>${item.permission==='confirm'?'Erlaubnis prüfen. ':''}${esc(item.note)}</p>`:''}
      ${p.model?`<p>3D-Näherung · ${esc(p.model.material)}. ${esc(p.model.description)}</p>`:'<p>Die Raumansicht zeigt einen Platzhalter.</p>'}
      ${current&&!selected?`<p>Beim Tausch entfällt <b>${esc(current.label)}</b>.</p>`:''}
      <label>Eigener Stückpreis ${plan.building?.currency??''} <input class="amount" inputmode="decimal" maxlength="10" data-price="${p.id}" placeholder="${p.reuse?'offen':amount(p.price)}" value="${own?amount(state.prices[p.id]):''}"></label>
      <button class="text-btn" data-reset-price="${p.id}" ${own?'':'hidden'}>${p.reuse?'Eigenen Preis löschen':'Richtpreis '+money(p.price)+' nutzen'}</button>
    </div></div>`
}
function productCard(plan,state,group,focus,amounts,info){
  const {id,item,current,options}=group
  const [main,...alternatives]=options
  const room=plan.rooms.find(r=>r.id===item.room)
  const included=amounts.lines.find(p=>p.includes?.includes(id))
  const missing=amounts.required.some(p=>p.group===id)
  const title=decisionTitle(plan,main)
  return `<article class="product glass ${focus===item.id?'focused':''}" data-group="${id}" aria-labelledby="slot-${id}">
    <div class="slot-head">
      <div><div class="p-meta">${esc(room.label)}</div><h3 id="slot-${id}">${esc(title)}</h3></div>
      ${alternatives.length?`<button class="secondary compact" data-variants="${id}" aria-expanded="false" aria-controls="variants-${id}">${options.length} Varianten ${icon('down',15)}</button>`:''}
    </div>
    ${current&&!options.includes(current)?`<p class="hint">Im Warenkorb außerhalb des Filters · ${esc(current.label)}</p>`:''}
    ${included?`<p class="included">In ${esc(included.label)} bereits enthalten</p>`:''}
    ${missing?'<p class="included">Noch nötig, falls nicht vorhanden</p>':''}
    ${productRow(plan,state,main,group,included,info)}
    ${alternatives.length?`<div class="alternatives" id="variants-${id}" hidden>${alternatives.map(p=>productRow(plan,state,p,group,included,info)).join('')}</div>`:''}
  </article>`
}
function shipping(state){
  return state.delivery===null?'Versand offen':state.delivery===0?'Ohne Versandkosten':'Inkl. Versand'
}
const pending=count=>count+(count===1?' Preis offen':' Preise offen')
const priced=q=>q.unpriced===q.lines.length?null:q.goods
const known=q=>q.unpriced===q.lines.length&&!q.subtotal?null:q.total??q.subtotal
function balance(state,amounts) {
  const {unpriced,remaining}=amounts
  return `<div class="grand"><span>${unpriced||state.delivery===null?'Zwischensumme':'Gesamt'}</span><strong id="sum">${money(known(amounts))}</strong></div>
    ${unpriced?`<p class="hint">${pending(unpriced)} · Nur bekannte Beträge sind eingerechnet. Den Stückpreis kannst du unter „Details“ ergänzen.</p>`:''}
    ${remaining===null?'':`<p class="${remaining<0?'negative':'positive'}">${money(Math.abs(remaining))} ${remaining<0?'über Budget':'übrig'}${state.delivery===null?' vor Versand':''}</p>`}
    <p class="hint">${state.delivery===null?'Versand offen · Kosten noch nicht eingerechnet.':'Versandkosten berücksichtigt.'}</p>`
}
function summary(state,amounts){
  const note=amounts.unpriced?pending(amounts.unpriced)+' · ':''
  return `<strong>${money(known(amounts))}</strong><small>${note}${shipping(state)}</small>`
}
export function updateAmounts(plan,state,input) {
  const amounts=quote(plan,state)
  const id=input.dataset.price
  const value=id?state.prices[id]??null:state[input.id]
  input.value=input.defaultValue=amount(value)
  if(id){
    const article=input.closest('[data-product]')
    const price=value??plan.catalog.find(p=>p.id===id).price
    article.querySelector('.p-price strong').textContent=money(price)
    article.querySelector('[data-reset-price]').hidden=value===null
    const item=amounts.lines.find(p=>p.id===id)
    if(item){
      const line=document.querySelector('.cart-line [data-reveal="'+CSS.escape(id)+'"]')
      line.nextElementSibling.textContent=money(item.sum)
      if(item.quantity>1)line.lastElementChild.textContent=item.quantity+' × '+money(item.unit)
    }
  }
  document.querySelector('#goods').textContent=money(priced(amounts))
  document.querySelector('#goods-label').textContent=amounts.unpriced?'Bekannte Preise':'Warenwert'
  document.querySelector('#balance').innerHTML=balance(state,amounts)
  for(const display of document.querySelectorAll('.cart-summary'))display.innerHTML=summary(state,amounts)
}
function basket(plan,state) {
  const amounts=quote(plan,state)
  const {lines}=amounts
  const sum=lines.reduce((s,p)=>s+p.quantity,0)
  return `<div class="cart-header">
      <div><h2>Warenkorb</h2><span class="counter">${sum} Artikel</span></div>
      <span class="cart-summary">${summary(state,amounts)}</span>
    </div>
    <div class="cart-tools">${button('back-list',icon('back',15)+' Auswahl','text-btn')}
    ${plan.baskets?.length?button('compare','Körbe vergleichen '+icon('arrow',15),'text-btn'):''}
    </div><div class="cart-body">${lines.map(p=>`<div class="cart-line">
      <button class="line-name" data-reveal="${p.id}"><span>${esc(decisionTitle(plan,p))}</span>${esc(p.label)}${p.quantity>1?`<span>${p.quantity} × ${money(p.unit)}</span>`:''}</button><strong>${money(p.sum)}</strong>
      <button class="remove" data-remove="${p.id}" title="Entfernen" aria-label="${esc(p.label)} entfernen">${icon('close',16)}</button>
      ${p.multiple?`<div class="stepper"><button aria-label="Weniger" data-qty="${p.id}" data-by="-1">${icon('minus',13)}</button><span>${p.quantity}</span><button aria-label="Mehr" data-qty="${p.id}" data-by="1">${icon('plus',13)}</button></div>`:''}</div>`).join('')||'<p>Noch keine Artikel ausgewählt.</p>'}
    </div>
    <div class="totals">
      <div><span id="goods-label">${amounts.unpriced?'Bekannte Preise':'Warenwert'}</span><strong id="goods">${money(priced(amounts))}</strong></div>
      <label>Versand ${plan.building?.currency??''}<input id="delivery" class="amount" inputmode="decimal" maxlength="10" value="${amount(state.delivery)}" placeholder="offen"></label>
      <label>Budget ${plan.building?.currency??''}<input id="budget" class="amount" inputmode="decimal" maxlength="10" value="${amount(state.budget)}" placeholder="offen"></label>
      <section id="balance" aria-live="polite">${balance(state,amounts)}</section>
    </div>
    <p class="hint">Persönliche Planung · Keine Bestellung</p>
    <div class="row spread">${button('starter','Startkorb','text-btn')}${button('clear-cart','Korb leeren','text-btn',sum?'':'disabled')}${button('undo',icon('reset',15)+' Zurück','text-btn')}</div>`
}
export function shopPage(plan,state,filters,info,results='') {
  const {room,focus,priority,pickup}=filters
  const objects=targets(plan)
  const shared=info?.products.map(p=>p.id)??[]
  const rooms=plan.rooms.filter(r=>visibleCatalog(plan,state,shared).some(p=>objects.find(f=>f.id===p.target).room===r.id))
  const list=catalogGroups(plan,state,filters,shared)
  const amounts=quote(plan,state)
  return `<div class="shop-back">${figure(0,state.choices[0]??0)}</div>
    <div class="shop-head"><div><h1>Einkauf</h1>
      <p>${filters.reuse?'Stellproben · Maße, Preis und Übernahme klären':'Preise vom '+plan.priceDate.split('-').reverse().join('.')+' · Maße und Bestand prüfen'}</p></div>
      <form class="glass" role="search" id="catalog-search">
        <input id="catalog-query" type="search" maxlength="240" autocomplete="off" enterkeyhint="search" required aria-label="Katalog durchsuchen" placeholder="${results?'Suche verfeinern':'Katalog durchsuchen'}">
        <button type="submit" class="text-btn square" aria-label="Suchen">${icon('search',21)}</button>
      </form>
    </div>
    <div class="shop-grid"><div class="catalog">
    ${button('jump-cart',icon('shop')+'Warenkorb<span class="cart-summary">'+summary(state,amounts)+'</span>'+icon('arrow',17),'glass mobile-cart','aria-controls="basket"')}
    ${results?`<div class="filters">${button('clear-search',icon('back',16)+' Zum Katalog','text-btn')}</div>${results}`:`<div class="filters">
      <label class="picker glass"><select id="shop-room" aria-label="Raum filtern"><option value="">Alle Räume</option>${rooms.map(r=>`<option value="${r.id}" ${room===r.id?'selected':''}>${esc(r.label)}</option>`).join('')}</select>${icon('down',16)}</label>
      <label><input id="priority" type="checkbox" ${priority?'checked':''}> Nur das Nötigste</label>
      <label><input id="pickup" type="checkbox" ${pickup?'checked':''}> Abholung</label>
      ${plan.catalog.some(p=>p.reuse)?`<label><input id="reuse" type="checkbox" ${filters.reuse?'checked':''}> Gebraucht</label>`:''}
    </div>
    <div class="products">${list.map(group=>productCard(plan,state,group,focus,amounts,info)).join('')||`<p>Keine passenden Artikel. ${button('reset-filters','Filter zurücksetzen','text-btn')}</p>`}</div>`}
    </div><aside class="basket glass" id="basket" aria-label="Warenkorb">${basket(plan,state)}</aside></div>`
}
