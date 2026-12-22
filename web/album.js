import {icon,esc,button} from './ui.js'

const phaseText={original:'3D-Aufnahme',queued:'Im Auftragseingang',rendering:'ImageGen erstellt das Bild',failed:'Bild konnte nicht erstellt werden',ready:'Bild ist fertig'}
const busy=photo=>['queued','rendering'].includes(photo?.phase)
const controls=(key,label,style='secondary',extra='')=>`<button type="button" class="${style}" data-photo="${key}" ${extra}>${label}</button>`
const path=(id,reference=false)=>'/api/photos/'+id+(reference?'/reference':'')
const empty={mine:'Mit dem Kameraknopf im Raum speicherst du deine erste Aufnahme.',shared:'Bisher hat niemand ein Foto mit dir geteilt.'}
const date=new Intl.DateTimeFormat('de-DE',{dateStyle:'medium',timeStyle:'short'})

export function albumController({personal=false,plan,modal,request,show,notice,enqueue,touch,valid}){
  let category='curated',selected=null,reference=false,confirm='',message=''
  let data={connected:false,mine:[],shared:[],curated:[]}
  let version=0,timer,sending=false,checking=false,loaded=false,waiting=null,broken=false
  const room=id=>plan.rooms.find(r=>r.id===id)?.label??'Gesamtansicht'
  const opened=()=>modal.open&&modal.dataset.panel==='album'
  const current=()=>data[category].find(p=>p.id===selected)
  const tabs=()=>[...data.curated.length?[['curated','Galerie']]:[],['mine','Mein Album'],...personal?[]:[['shared','Geteilt']]]
  const name=p=>p.label??room(p.room)
  function status(photo){
    if(photo.phase==='original'&&!data.connected)return '3D-Aufnahme gespeichert · ImageGen nicht verbunden'
    if(busy(photo)&&(!data.connected||broken))return 'Auftrag gespeichert · Verbindung unterbrochen'
    return phaseText[photo.phase]
  }
  function refreshControls(){
    const running=data.mine.some(busy)
    const photo=document.querySelector('[data-trip=photo]')
    if(photo){
      photo.title=data.connected?'Foto mit ImageGen aufnehmen (P)':'3D-Foto aufnehmen (P) · ImageGen nicht verbunden'
      photo.setAttribute('aria-description',photo.title)
    }
    const album=document.querySelector('[data-trip=album]')
    if(album){
      album.classList.toggle('processing',running)
      album.setAttribute('aria-label',running?'Album öffnen, Bild in Arbeit':'Album öffnen')
    }
  }
  function panel(html,retain=false){
    if(!valid())return
    const focus=document.activeElement?.dataset.photo
    const top=modal.scrollTop
    show(html,true)
    modal.className='wide photos'
    modal.dataset.panel='album'
    if(retain){
      modal.scrollTop=top
      if(focus)modal.querySelector('[data-photo="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true})
    }
    touch()
  }
  function grid(){
    const caption={
      curated:'Visualisierungen der Stellprobe. Maße, Materialien und Licht sind angenähert.',
      mine:data.connected?'Neue Fotos werden mit ImageGen aus deiner 3D-Ansicht erstellt. Du entscheidest, welche du teilst.':'ImageGen ist nicht verbunden. Deine 3D-Aufnahmen bleiben in deinem persönlichen Album.',
      shared:'Hier siehst du Fotos, die andere für Eingeladene dieser Wohnung freigegeben haben.'
    }
    const list=data[category]
    const cards=list.map(p=>controls(p.id,`<img loading="lazy" decoding="async" alt="" src="${path(p.id)}/thumb">
      <span>${esc(name(p))}</span>${p.phase?`<small>${p.shared?'Geteilt · ':''}${busy(p)||p.phase==='failed'?status(p):date.format(p.created)}</small>`:''}`,'album-tile')).join('')
    return `<h2>Fotos</h2><div class="photo-tabs switcher glass" aria-label="Alben">${tabs().map(([k,v])=>controls(k,v,k===category?'current':'','aria-pressed="'+(k===category)+'"')).join('')}</div>
      <p class="album-caption">${caption[category]}</p>
      ${cards?'<div class="album-grid">'+cards+'</div>':'<p>'+empty[category]+'</p>'}`
  }
  function operations(p){
    if(category!=='mine')return ''
    if(confirm==='share')return `<section class="share-photo"><h3>Mit allen Eingeladenen teilen?</h3>
      <p>Alle in dieser Wohnung können das Bild ansehen und herunterladen. Dein Name, der private Entwurf und die Kameradaten bleiben verborgen. Bereits gespeicherte Kopien bleiben auch nach einem Widerruf erhalten.</p>
      <div class="row wrap">${controls('accept','Für Eingeladene teilen','primary')}${controls('cancel','Abbrechen')}</div></section>`
    if(confirm==='remove')return `<section class="share-photo"><h3>Diese Aufnahme aus deinem Album löschen?</h3>
      <div class="row wrap">${controls('delete','Foto löschen','primary')}${controls('cancel','Abbrechen')}</div></section>`
    return `<div class="album-status" role="status" data-phase="${p.phase}">${busy(p)?'<progress aria-label="Bildauftrag läuft"></progress>':''}${status(p)}${p.shared?' · Für Eingeladene geteilt':''}</div>
      <div class="row wrap photo-actions">
       ${p.phase==='ready'?controls('compare',reference?'Ergebnis zeigen':'3D-Vorlage zeigen'):''}
       ${p.phase==='failed'||p.phase==='original'&&data.connected&&!p.shared?controls('retry',p.phase==='failed'?'Erneut versuchen':'Mit ImageGen erstellen','primary',data.connected?'':'disabled'):''}
       ${busy(p)&&(broken||!data.connected)?controls('check','Status prüfen'):''}
       ${personal?'':p.shared?controls('revoke','Freigabe widerrufen'):!reference&&['ready','original'].includes(p.phase)?controls('share','Teilen'):''}
       ${!busy(p)&&!p.shared?controls('remove','Löschen','text-btn'):''}
      </div>`
  }
  function detail(p){
    const list=data[category]
    const index=list.indexOf(p)
    const line=p.note??(category==='mine'?date.format(p.created)+' · '+(p.mode==='walk'?'Rundgang':'Modell'):p.kind==='ready'?'Visualisierung':'3D-Aufnahme')
    const src=path(p.id,reference)
    return `<div class="photo-nav">${controls('grid',icon('back',17)+' '+tabs().find(([k])=>k===category)[1],'text-btn')}
      ${list.length>1?`<div class="row">${controls('prev',icon('back',18),'glass square','aria-label="Voriges Bild"')}<span>${index+1} / ${list.length}</span>${controls('next',icon('arrow',18),'glass square','aria-label="Nächstes Bild"')}</div>`:''}</div>
      <img class="photo-full" data-image="${p.id}" alt="${esc(name(p))}" src="${src}">
      <div class="photo-meta"><div><h2>${esc(name(p))}</h2><p>${esc(line)}</p></div>
        <a class="text-btn" download="Space Designer.jpg" href="${src}">${icon('download',18)}Herunterladen</a></div>
      ${operations(p)}`
  }
  function render(retain=false){
    if(!opened())return
    if(!data.curated.length&&category==='curated')category='mine'
    const p=current()
    if(!p)selected=null
    panel((p?detail(p):grid())+(message?`<p role="alert">${esc(message)}</p>`:''),retain)
  }
  function schedule(){
    clearTimeout(timer)
    if(!valid()||document.hidden)return
    if(data.mine.some(busy)&&!broken&&data.connected)timer=setTimeout(check,2400)
    else if(opened()&&category==='shared')timer=setTimeout(check,3500)
  }
  async function load(){
    const n=++version
    const reply=await request('/api/photos')
    if(n!==version||!valid())return false
    const changed=!loaded||JSON.stringify(reply)!==JSON.stringify(data)
    loaded=true
    data=reply
    refreshControls()
    schedule()
    return changed
  }
  async function check(){
    if(checking||!valid())return
    checking=true
    try{
      const prior=data.mine.find(busy)
      const wasBroken=broken
      broken=prior?!(await request('/api/photos/sync',{})).ok:false
      const changed=await load()
      if(prior&&!opened()){
        const next=data.mine.find(p=>p.id===prior.id)
        if(next&&!busy(next))notice(status(next)+' · Mein Album')
      }
      if(changed||wasBroken!==broken)render(true)
    }catch{
      broken=true
      if(opened()&&category==='shared')data.shared=[]
      message='Verbindung unterbrochen. Öffne das Album erneut.'
      render(true)
    }finally{checking=false;schedule()}
  }
  async function open(saved){
    category=personal?'mine':saved?.category??'curated'
    selected=saved?.selected??null
    reference=false
    confirm=message=''
    panel('<h2>Fotos</h2><p role="status">Album wird geladen …</p>')
    try{
      await load()
      render()
    }catch{
      if(opened())panel('<h2>Album nicht erreichbar</h2>'+button('album','Erneut versuchen'))
    }
  }
  async function save(){
    if(!waiting||sending)return
    sending=true
    const frame=waiting
    panel('<h2>Foto</h2><p role="status">Aufnahme wird gespeichert …</p>')
    try{
      const result=await enqueue(frame)
      waiting=null
      if(!valid())return
      category='mine'
      selected=result.id
      reference=broken=false
      message=confirm=''
      data.mine=[result,...data.mine.filter(p=>p.id!==result.id)]
      render()
      if(!opened())notice('Foto im persönlichen Album gespeichert')
      refreshControls()
      if(busy(result))await check()
      else schedule()
    }catch(e){
      if(!valid())return
      const retry=!e.status||e.status>=500
      if(!retry)waiting=null
      if(opened())panel(`<h2>Speichern nicht bestätigt</h2><p role="alert">${esc(e.status?e.message:'Prüfe die Verbindung. Beim Wiederholen bleibt es dieselbe Aufnahme.')}</p>${retry?controls('again','Erneut versuchen','primary'):''}${button('album','Album öffnen')}`)
      else notice('Speichern nicht bestätigt. Öffne das Album.',true)
    }finally{sending=false}
  }
  async function handle(key){
    const p=current()
    if(!opened()||sending)return
    message=''
    if(key==='again')return save()
    if(key==='check')return check()
    if(['mine','curated','shared'].includes(key)){
      category=key
      selected=null
    }else if(key==='grid')selected=null
    else if(key==='compare'&&p?.phase==='ready'){
      reference=!reference
      confirm=''
      return render(true)
    }else if(key==='prev'||key==='next'){
      const list=data[category]
      if(!list.length)return
      selected=list[(list.indexOf(p)+(key==='next'?1:-1)+list.length)%list.length].id
    }else if(data[category].some(x=>x.id===key))selected=key
    else if(p&&category==='mine'){
      if(key==='share'||key==='remove'){
        confirm=key
        render()
        modal.querySelector('[data-photo=cancel]')?.focus()
        return
      }
      if(key!=='cancel'){
        const {id,attempt}=p
        const update=key==='accept'&&confirm==='share'?['share',{id,shared:true}]:
          key==='revoke'?['share',{id,shared:false}]:key==='delete'&&confirm==='remove'?['remove',{id}]:
          key==='retry'?['retry',{id,attempt}]:null
        if(!update)return
        sending=true
        try{
          await request('/api/photos/'+update[0],update[1])
          if(key==='retry')broken=false
          await load()
          if(key==='delete')selected=null
        }catch(e){
          message=e.status?e.message:'Keine Bestätigung. Öffne das Album erneut.'
          await load().catch(()=>{})
        }finally{sending=false}
      }
    }
    confirm=''
    reference=false
    render()
    schedule()
  }
  modal.addEventListener('keydown',e=>{
    if(!opened()||!current()||confirm||!['ArrowRight','ArrowLeft'].includes(e.key))return
    e.preventDefault()
    handle(e.key==='ArrowRight'?'next':'prev')
  })
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&valid()&&(opened()||data.mine.some(busy)))check()
    else clearTimeout(timer)
  })
  return {
    handle,open,refreshControls,
    init:()=>load().catch(()=>{}),
    capture:()=>opened()?{album:{category,selected}}:{},
    take(frame){
      if(sending)return
      if(waiting)return panel('<h2>Vorige Aufnahme nicht bestätigt</h2>'+controls('again','Erneut versuchen','primary')+controls('discard','Verwerfen'))
      waiting={...frame,request:crypto.randomUUID(),render:data.connected}
      return save()
    },
    discard(){waiting=null},
    dispose(){version++;clearTimeout(timer);waiting=null;data={mine:[],curated:[],shared:[]}}
  }
}
