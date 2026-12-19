import {icon,esc,button,logo} from './ui.js'

const labels={private:'Privat',snapshot:'Momentaufnahme',live:'Live für Eingeladene'}
const find=(info,id)=>info.products.find(item=>item.id===id)??{votes:0,picked:[]}
const control=(key,id,label,style='secondary')=>`<button type="button" class="${style}" data-${key}="${esc(id)}">${label}</button>`
const voices=n=>n+(n===1?' Stimme':' Stimmen')
const picks=n=>n+(n===1?' Entwurf':' Entwürfe')

export function homeButton(info){
  const mode=info?.mine.mode
  const label=mode==='live'?'Live für Eingeladene':mode==='snapshot'?'Momentaufnahme geteilt':'Mein Entwurf'
  return button('homes',logo+`<span class="home-label">${label}</span>`+icon('down',15),'identity homes glass',`aria-label="${label} · Entwürfe und Freigabe" title="${label}" data-sharing="${mode??'pending'}"`)
}

function visits(homes,own){
  return homes.map(h=>control('visit',h.id,`<span>${esc(h.name)}${h.id===own?' · Du':''}<small>${labels[h.mode]}</small></span>${icon('eye',19)}`,'secondary visit-entry')).join('')
}
export function homesMenu(info,profile){
  const {mine,homes}=info
  const published=mine.mode!=='private'
  return `<div class="eyebrow">${esc(profile.name)}</div>
    <h2>Mein Entwurf</h2>
    <div class="sharing-menu">
      <div class="row spread wrap"><strong>${icon(published?'people':'lock',16)} ${labels[mine.mode]}</strong>
        ${published?control('publish','private','Freigabe beenden','secondary compact'):''}</div>
      <p class="hint">${mine.mode==='live'?'Eingeladene sehen auch neue gespeicherte Änderungen.':mine.mode==='snapshot'?'Neuere Änderungen bleiben bei dir.':'Keine Freigabe für Eingeladene.'}</p>
      <div class="row wrap">
        ${mine.mode!=='live'?control('confirm-share','live','Live freigeben'):''}
        ${control('confirm-share','snapshot',mine.mode==='snapshot'?'Momentaufnahme aktualisieren':'Momentaufnahme teilen')}
      </div>
    </div>
    <h3>Geteilte Entwürfe</h3>
    ${visits(homes,mine.id)||'<p class="hint">Noch keine Freigaben</p>'}
    ${profile.publication?.id?button('web-menu',icon('external',16)+' Separate Web-Freigabe aktiv','secondary'):''}
    ${button('plan-note',icon('info',17)+' Projekt und Maße','text-btn')}`
}
export function confirmShare(mode,profile){
  const live=mode==='live'
  return `<div class="eyebrow">Nur für Eingeladene</div><h2>${live?'Live freigeben?':'Momentaufnahme teilen?'}</h2>
    <p>Alle Eingeladenen sehen deinen Entwurf und deine gewählten Produkte unter dem Namen <b>${esc(profile.name)}</b>. Sie können durch die Räume gehen.</p>
    <p>${live?'Jede gespeicherte Änderung wird sichtbar, auch eine neue Produktauswahl.':'Nur der jetzige Stand wird sichtbar. Du kannst ihn später ersetzen.'}</p>
    <p class="hint">Budget, eigene Preise, Fotos, Suche und Blickrichtung sind von dieser Freigabe ausgenommen. Die Freigabe ersetzt eine frühere und lässt sich jederzeit beenden.</p>
    <div class="row wrap">${control('publish',mode,live?'Für Eingeladene live':'Jetzt teilen','primary')}${button('homes','Abbrechen')}</div>`
}

export function proposeButton(info,id){
  if(!info)return ''
  const item=find(info,id)
  if(item.suggested)return control('opinion',id,icon('people',16)+' Vorgeschlagen','text-btn group-choice')
  if(item.proposed||item.picked.length)return opinion(info,id)
  return control('propose',id,icon('people',16)+' Der Gruppe vorschlagen','text-btn group-choice')
}
export function opinion(info,id){
  if(!info)return ''
  const item=find(info,id)
  const label=item.votes||item.picked.length?voices(item.votes)+' · '+picks(item.picked.length):item.proposed?'Vorschlag · Abstimmen':'Abstimmen'
  return control('opinion',id,icon(item.voted?'check':'people',16)+label,'text-btn group-choice'+(item.voted?' voted':''))
}

export function groupDetails(plan,info,id){
  const product=plan.catalog.find(p=>p.id===id)
  const item=find(info,id)
  const other=plan.catalog.find(p=>p.group===product.group&&find(info,p.id).voted&&p.id!==id)
  const homes=info.homes.filter(h=>item.picked.includes(h.id))
  return `<div class="eyebrow">${item.proposed?'Gruppenvorschlag':'Stimmungsbild'}</div><h2>${esc(product.label)}</h2>
    <strong>${voices(item.votes)}</strong>
    <p>${other?`Deine Stimme wechselt von ${esc(other.label)} zu diesem Produkt.`:'Du hast eine Stimme für diese Position. Sie ändert deinen Einkauf nicht.'}</p>
    <div class="row wrap">${control('choose-vote',id,item.voted?'Stimme zurückziehen':other?'Stimme wechseln':'Dafür stimmen',item.voted?'secondary':'primary')}
    ${item.suggested?control('unpropose',id,'Vorschlag zurückziehen','text-btn'):''}</div>
    <p class="hint">Alle Eingeladenen sehen die Stimmenzahl. Stimmen und gewählte Produkte zählen getrennt.</p>
    <h3>In geteilten Entwürfen</h3>
    ${visits(homes,info.mine.id)||'<p class="hint">Bisher nicht enthalten</p>'}`
}
export function confirmProposal(plan,id){
  const product=plan.catalog.find(p=>p.id===id)
  return `<div class="eyebrow">Vorschlag für Eingeladene</div><h2>${esc(product.label)}</h2>
    <p>Alle Eingeladenen können dieses Produkt im Einkauf vergleichen. Deine Suche bleibt privat. Alle entscheiden selbst, was sie in den Warenkorb legen.</p>
    <div class="row wrap">${control('confirm-proposal',id,'Jetzt vorschlagen','primary')}${button('close','Abbrechen')}</div>`
}
