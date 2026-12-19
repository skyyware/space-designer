import {targets,initial,quote} from '../src/plan.mjs'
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
const symbol=(kind)=>{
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
function productCard(plan,state,p,focus){
  const item=targets(plan).find(f=>f.id===p.target)
  const room=plan.rooms.find(r=>r.id===item.room)
  const selected=state.cart[p.id]
  const current=plan.catalog.find(q=>q.group===p.group&&state.cart[q.id])
  const action=selected?'Aus Korb':current?'Tauschen':'In den Korb'
  const own=state.prices[p.id]!==undefined
  return `<article data-product="${p.id}" class="product glass ${focus===item.id?'focused':''}">
    <div class="pict" aria-hidden="true">${symbol(p.kind??item.kind)}</div>
    <div class="p-main">
      <div class="p-meta">${esc(room.label)} <span>·</span> <span class="${p.priority==='first'?'important':''}">${p.priority==='first'?'Zuerst':'Kann warten'}</span></div>
      <h3>${esc(p.label)}</h3>
      <div class="hint">${esc(p.dimensions)}</div>
      <div class="supplier">${p.pickup?`<a href="${esc(p.pickup)}" target="_blank" rel="noopener noreferrer">${esc(p.store)} ${icon('external',12)}</a>`:esc(p.store)} · ${p.pickup?'Abholung prüfen':'Online'}</div>
    </div>
    <div class="p-price"><strong>${money(state.prices[p.id]??p.price)}</strong>
      <button class="compact ${selected?'selected':'secondary'}" data-add="${p.id}" aria-pressed="${!!selected}">${icon(selected?'check':current?'rotate':'plus',16)} ${action}</button></div>
    <div class="product-actions">
      <button class="text-btn" data-locate="${p.id}">${icon('room',16)} Im Raum</button>
      <a class="text-btn" href="${esc(p.url)}" rel="noopener noreferrer" target="_blank">Zum Shop ${icon('external',15)}</a>
      <button class="text-btn" data-more="${p.id}" aria-expanded="${focus===item.id}">Details ${icon('down',15)}</button>
    </div>
    <div class="details" id="more-${p.id}" ${focus===item.id?'':'hidden'}>
      <p>${esc(p.note)}</p>
      ${item.permission?`<p>${item.permission==='confirm'?'Erlaubnis prüfen. ':''}${esc(item.note)}</p>`:''}
      ${p.model?`<p>3D-Näherung · ${esc(p.model.material)}. ${esc(p.model.description)}</p>`:'<p>Die Raumansicht zeigt einen Platzhalter.</p>'}
      ${current&&!selected?`<p>Beim Tausch entfällt <b>${esc(current.label)}</b>.</p>`:''}
      <label>Eigener Stückpreis ${plan.building?.currency??''} <input class="amount" inputmode="decimal" maxlength="10" data-price="${p.id}" placeholder="${amount(p.price)}" value="${own?amount(state.prices[p.id]):''}"></label>
      <button class="text-btn" data-reset-price="${p.id}" ${own?'':'hidden'}>Richtpreis ${money(p.price)} nutzen</button>
    </div></article>`
}
function balance(state,{total,remaining}) {
  return `<div class="grand"><span>${state.delivery===null?'Zwischensumme':'Gesamt'}</span><strong id="sum">${money(total)}</strong></div>
    ${remaining===null?'':`<p class="${remaining<0?'negative':'positive'}">${money(Math.abs(remaining))} ${remaining<0?'über Budget':'übrig'}</p>`}
    <p class="hint">${state.delivery===null?'Transportkosten fehlen noch. ':''}Eigene Preise unter „Details“ eintragen. Was du leihst oder schon hast, kannst du entfernen.</p>`
}
export function updateAmounts(plan,state,input) {
  const amounts=quote(plan,state)
  const id=input.dataset.price
  const value=id?state.prices[id]??null:state[input.id]
  input.value=input.defaultValue=amount(value)
  if(id){
    const article=input.closest('article')
    const price=value??plan.catalog.find(p=>p.id===id).price
    article.querySelector('.p-price strong').textContent=money(price)
    article.querySelector('[data-reset-price]').hidden=value===null
    const item=amounts.lines.find(p=>p.id===id)
    if(item)document.querySelector('.cart-line [data-reveal="'+CSS.escape(id)+'"] + strong').textContent=money(item.sum)
  }
  document.querySelector('#goods').textContent=money(amounts.goods)
  document.querySelector('#balance').innerHTML=balance(state,amounts)
  document.querySelector('.mobile-cart span').textContent='Korb · '+money(amounts.total)
}
function basket(plan,state) {
  const amounts=quote(plan,state)
  const {lines,required,goods}=amounts
  const sum=lines.reduce((s,p)=>s+p.quantity,0)
  return `<div class="cart-header"><h2>Dein Korb</h2><span class="counter">${sum}</span></div>
    <p class="hint">Beispiel zum Anpassen. Keine Bestellung.</p>
    ${plan.baskets?.length?button('compare','Körbe vergleichen '+icon('arrow',15),'text-btn'):''}
    <div class="cart-body">${lines.map(p=>`<div class="cart-line">
      <button class="line-name" data-reveal="${p.id}">${esc(p.label)}</button><strong>${money(p.sum)}</strong>
      <button class="remove" data-remove="${p.id}" title="Entfernen" aria-label="${esc(p.label)} entfernen">${icon('close',16)}</button>
      ${p.multiple?`<div class="stepper"><button aria-label="Weniger" data-qty="${p.id}" data-by="-1">${icon('minus',13)}</button><span>${p.quantity}</span><button aria-label="Mehr" data-qty="${p.id}" data-by="1">${icon('plus',13)}</button></div>`:''}</div>`).join('')||'<p>Noch keine Artikel ausgewählt.</p>'}
    </div>
    ${required.map(p=>`<button class="caution" data-reveal="${p.id}">${icon('info',15)} Noch nötig oder schon da? ${esc(p.label)}</button>`).join('')}
    <div class="totals">
      <div><span>Artikel</span><strong id="goods">${money(goods)}</strong></div>
      <label>Lieferung / Abholung ${plan.building?.currency??''}<input id="delivery" class="amount" inputmode="decimal" maxlength="10" value="${amount(state.delivery)}" placeholder="offen"></label>
      <label>Budget ${plan.building?.currency??''}<input id="budget" class="amount" inputmode="decimal" maxlength="10" value="${amount(state.budget)}" placeholder="offen"></label>
      <section id="balance" aria-live="polite">${balance(state,amounts)}</section>
    </div>
    <div class="row spread">${button('starter','Startkorb','text-btn')}${button('clear-cart','Korb leeren','text-btn',sum?'':'disabled')}${button('undo',icon('reset',15)+' Zurück','text-btn')}</div>`
}
function shopPage(plan,state,filters) {
  const {room,focus,priority,pickup}=filters
  const inRoom=id=>targets(plan).find(f=>f.id===id).room
  const rooms=plan.rooms.filter(r=>plan.catalog.some(p=>inRoom(p.target)===r.id))
  const entries=plan.catalog.filter(p=>(!room||room===inRoom(p.target))&&(!priority||p.priority==='first')&&(!pickup||p.pickup))
  entries.sort((a,b)=>Number(b.target===focus)-Number(a.target===focus)||Number(a.priority!=='first')-Number(b.priority!=='first'))
  const groups=new Map()
  for(const entry of entries){
    if(!groups.has(entry.group))groups.set(entry.group,[])
    groups.get(entry.group).push(entry)
  }
  const list=[...groups.values()].flat()
  return `<div class="shop-back">${figure(0,state.choices[0]??0)}</div>
    <div class="shop-head"><div><div class="eyebrow">${esc(plan.title)}</div><h1>Einkauf</h1>
    <p>Preisstand ${plan.priceDate.split('-').reverse().join('.')} · Modellskizzen · Bestand und Maße prüfen</p></div>
    ${button('jump-cart',icon('shop')+'<span>Korb · '+money(quote(plan,state).total)+'</span>','primary mobile-cart')}</div>
    <div class="shop-grid"><div>
    <div class="filters">
      <label class="picker glass"><select id="shop-room" aria-label="Raum filtern"><option value="">Alle Räume</option>${rooms.map(r=>`<option value="${r.id}" ${room===r.id?'selected':''}>${esc(r.label)}</option>`).join('')}</select>${icon('down',16)}</label>
      <label><input id="priority" type="checkbox" ${priority?'checked':''}> Nur das Nötigste</label>
      <label><input id="pickup" type="checkbox" ${pickup?'checked':''}> Abholung</label>
    </div>
    <div class="products">${list.map(p=>productCard(plan,state,p,focus)).join('')||`<p>Keine passenden Artikel. ${button('reset-filters','Filter zurücksetzen','text-btn')}</p>`}</div>
    </div><aside class="basket glass" id="basket">${basket(plan,state)}</aside></div>`
}
export {shopPage}
