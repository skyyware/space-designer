import {button,esc,icon} from './ui.js'

export function webMenu({id}){
  const href=id?location.origin+'/show-'+id:''
  return `<div class="eyebrow">Öffentlich im Web</div>
    <h2>${id?'Rundgang veröffentlicht':'Keine öffentliche Ansicht'}</h2>
    <p>Wer den Link hat, sieht den freigegebenen Grundriss und die Einrichtung ohne Anmeldung. Die Ansicht zeigt einen festen Stand. Spätere Änderungen bleiben privat.</p>
    ${id?`<a class="web-link" rel="noopener noreferrer" href="${esc(href)}" target="_blank">${esc(href)} ${icon('external',15)}</a>
      ${button('web-stop','Öffentlichen Link abschalten','secondary')}`:''}
    ${button('web-preview',id?'Neue Fassung prüfen':'Vorschau prüfen','primary')}
    <p class="hint">Nur für deinen eigenen Entwurf. Die Freigabe für Eingeladene bleibt davon unabhängig.</p>`
}

export function webConsent(replacing){
  return `<div class="eyebrow">Öffentlich im Web</div>
    <h2>Diese Ansicht veröffentlichen?</h2>
    <p>Alle mit dem Link können den Rundgang öffnen und weitergeben. Rechner und Suchdienste können Kopien behalten.${replacing?' Der bisherige Link wird ungültig.':''}</p>
    <label class="row"><input type="checkbox" name="confirm-web" required>Ich darf diese Räume zeigen. Ich habe den Grundriss und erkennbare Details geprüft.</label>
    ${button('web-approve','Öffentlich freigeben','primary','disabled')}
    ${button('web-menu','Abbrechen','secondary')}`
}

export async function anonymousView(root,id,visit){
  const check=async(path,method)=>{
    const result=await fetch(path+id,{method,cache:'no-store',credentials:'omit',redirect:'error'})
    if(!result.ok)throw Object.assign(Error(),{status:result.status})
    return result
  }
  try{
    const first=await (await check('/api/web/','GET')).json()
    const active=async()=>{
      await check('/show-','HEAD')
      return first
    }
    return visit(root,first.plan,{...first,name:'Öffentliche Ansicht'},active,null)
  }catch{
    root.innerHTML='<main class="closed-visit"><h1>Rundgang nicht verfügbar</h1></main>'
  }
}
