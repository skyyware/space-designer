import {hasDetail,targets,initial,layout,order,variant,items,gapMeasures,inspect,serves,withCart,initialQuantity} from '../src/plan.mjs'
import {icon,esc,button,logo,options,roundNames,figure,setMarket,money} from './ui.js'
import {gapMarks,measurementTable} from './drawing.js'
import {roomPage,objectInfo,planMap} from './plan-view.js'
import {cover,discovery,moodDock,selection,results,complete} from './discover.js'
import {shopPage,basketOptions,compareBaskets,updateAmounts} from './shop.js'
import {firstWorkspace,panels,validWorkspace} from '../src/workspace.mjs'
import {findProducts,visibleCatalog,browseHandovers} from '../src/search.mjs'
import {albumController} from './album.js'
import {saveDesign} from './save.js'
import {openProfile,readAtStart} from './access.js'
import {homeButton,homesMenu,confirmShare,groupDetails,confirmProposal} from './group.js'
import {visit} from './visit.js'
import {anonymousView,webMenu,webConsent} from './publication.js'
import {chatPage,catalogResults,preferences,adviceText,localOnly,suggestions} from './chat.js'
import {resumeController,disclose,restorePanels,catalogPosition,restoreCatalog,scrollPositions,restoreScroll} from './resume.js'
const $=s=>document.querySelector(s)
const root=$('#app'),modal=$('#modal'),feedback=$('#feedback')
const demo=document.documentElement.dataset.demo==='true'
const entry=document.documentElement.hasAttribute('data-visitor')&&!demo
const visitor=()=>profile?.role==='visitor'
const sessionLock=fn=>navigator.locks?.request?navigator.locks.request('space-access',fn):fn()
let plan,profile,state,page='inspire',round=0,room,mode='walk',selected=null,scene=null
let pending=Promise.resolve(),generation=0,serial=0,reloadRequired=false,ballots=[],timer,opener,invalidSession=false
let filters={room:'',focus:null,priority:false,pickup:false}
let chat,question='',catalogQuery='',catalogHits,album,comparison
let chatActive=false,chatCheck=0,chatExpiry
let groupInfo,groupTicket=0,groupBusy=false,visiting=null
let closeDesktop,booting=false
let lastCatalog,previews,shoppingScroll
let panelSize
let productFocus=null,mapZoom=matchMedia('(max-width:650px)').matches
let view,resuming=false,resume,liveMood=false
const inRoom=()=>page==='room'||page==='inspire'&&liveMood
history.scrollRestoration='manual'
const historyStack=[]
const parts=new URLSearchParams(location.hash.slice(1))
const access=['owner','resume','join'].find(k=>parts.has(k))
const accessKey=parts.get(access)
if (location.hash) history.replaceState(null,'',location.pathname)
window.addEventListener('hashchange',async()=>{
  if (!demo && /^#(?:owner|resume|join)=/.test(location.hash)) {
    await pending
    if (!reloadRequired || invalidSession) location.reload()
  }
})

function notice(message,long=false) {
  clearTimeout(timer)
  feedback.textContent=message
  feedback.classList.toggle('show',!!message)
  timer=setTimeout(()=>feedback.classList.remove('show'),long?6000:2600)
}

function show(content,wide=false) {
  delete modal.dataset.panel
  delete modal.dataset.zoomed
  if(!modal.open)opener=document.activeElement
  modal.className=wide?'wide':''
  modal.innerHTML=`${button('close',icon('close'),'dialog-close','aria-label="Schließen"')}<div class="dialog-body">${content}</div>`
  if (!modal.open) modal.showModal()
  modal.scrollTop=0
}
function hide() {modal.close();modal.replaceChildren()}
function endSession(status){
  if(invalidSession)return
  invalidSession=reloadRequired=true
  clearTimeout(chatExpiry)
  comparison=undefined
  generation++
  resume?.forget()
  closeDesktop?.()
  visiting?.stop()
  visiting=null
  groupInfo=null
  album?.dispose()
  scene?.dispose()
  scene=null
  previews?.dispose()
  previews=null
  historyStack.length=ballots.length=0
  sessionStorage.removeItem('pending-invite')
  hide()
  notice('')
  const message=entry&&status===409?'Diese Ansicht ist nicht mehr aktuell.':
    'Dein Zugang hat sich geändert. Öffne deinen persönlichen Link erneut.'
  root.innerHTML=cover(false,message)
}
modal.addEventListener('click',event=>{if(event.target===modal) hide()})
modal.addEventListener('close',()=>{if(!modal.open&&opener?.isConnected)opener.focus({preventScroll:true})})
async function request(path,data,keepalive=false,signal) {
  const options=data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Space-Request':'1'},body:JSON.stringify(data)}
  if(profile?.session) options.headers={...options.headers,'X-Space-Session':profile.session}
  const response=await fetch(path,{cache:'no-store',keepalive,signal,...options})
  const body=await response.json()
  if (!response.ok) {
    if(profile?.session&&(response.status===401||path==='/api/me'&&response.status===409))endSession(response.status)
    throw Object.assign(Error(body.error||'Anfrage fehlgeschlagen'),{status:response.status})
  }
  return body
}

async function start() {
  if (demo) {
    plan=await request('./studio.json')
    let saved,revision=0
    try {
      const current=JSON.parse(localStorage.getItem('space-studio-v1'))
      saved=variant(plan,current?.state??current)
      if(Number.isSafeInteger(current.revision))revision=current.revision
    }catch{}
    profile={role:'guest',name:'Demo',state:saved||initial(plan),revision}
  } else {
    let existing
    if(entry&&!access){
      sessionStorage.removeItem('pending-invite')
      existing=await sessionLock(()=>openProfile(request,true))
    }else existing=await openProfile(request)
    if (access==='owner' || access==='resume') {
      await sessionLock(()=>request('/api/join',{key:accessKey,name:''}))
      existing=await readAtStart(request,'/api/me')
    } else if (access==='join' && existing?.role!=='guest') {
      if (existing?.role==='owner') {
        root.innerHTML=cover(false,'Du bist hier als Projektleitung angemeldet. Öffne den Gastlink in einem privaten Browserfenster.')
        return
      }
      existing=null
      sessionStorage.setItem('pending-invite',accessKey)
    }
    const key=sessionStorage.getItem('pending-invite')
    if (!existing && key) {
      root.innerHTML=cover(true)
      $('#join-form').addEventListener('submit',async e=>{
        e.preventDefault()
        const control=$('[data-action="join"]')
        control.disabled=true
        try {
          await sessionLock(()=>request('/api/join',{key,name:$('#nickname').value.trim()}))
          sessionStorage.removeItem('pending-invite')
          await load(await readAtStart(request,'/api/me'))
        } catch(e) {
          control.disabled=false
          if ($('#sign-error')) $('#sign-error').textContent=e.message
        }
      })
      return
    }
    if(!existing&&entry)throw Error('Bitte erlaube Cookies für diese Seite und lade sie neu.')
    if (!existing) {root.innerHTML=cover(false);return}
    await load(existing)
    return
  }
  await begin()
}
async function load(existing) {
  sessionStorage.removeItem('pending-invite')
  profile=existing
  chatActive=existing.chatActive===true&&navigator.onLine
  plan=await readAtStart(request,'/api/v1/project')
  await begin()
  scheduleChatCheck()
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden||invalidSession)return
    updateGroup()
    checkChat()
  })
  window.addEventListener('offline',()=>{chatCheck++;setChat(false)})
  window.addEventListener('online',checkChat)
}
function scheduleChatCheck(){
  clearTimeout(chatExpiry)
  if(chatActive&&!invalidSession)chatExpiry=setTimeout(checkChat,30000)
}
function setChat(active){
  const changed=chatActive!==active
  chatActive=active
  scheduleChatCheck()
  if(!changed||invalidSession)return
  if(!chatActive){
    comparison=undefined
    chat=undefined
    question=''
    if(page==='chat'){
      if(visiting)page='shop'
      else navigate('shop')
      resume.touch()
      return
    }
  }
  const nav=$('header nav')
  if(nav&&!visiting){
    const lostFocus=nav.querySelector('[data-action=chat]:focus-visible')
    replaceControls(nav,navigation())
    if(lostFocus)nav.querySelector('[aria-current=page]')?.focus({preventScroll:true})
  }
}
async function checkChat(){
  if(demo||invalidSession||document.hidden)return false
  const ticket=++chatCheck
  let active=false
  try{
    const member=await request('/api/me',undefined,false,AbortSignal.timeout(5000))
    active=member.chatActive===true&&navigator.onLine
  }catch{
    if(!invalidSession&&ticket===chatCheck)notice('Zugang konnte nicht geprüft werden.',true)
  }
  if(ticket!==chatCheck||invalidSession)return false
  setChat(active)
  return active
}
function capture(){
  if(visiting||resuming||reloadRequired||JSON.stringify(profile.state)!==JSON.stringify(state))return null
  const camera=scene?.capture()??view
  if(camera.overview?.subject&&!state.cart[camera.overview.subject])camera.overview=null
  const ws={version:1,page,round,mode,room,selected,productFocus,mapZoom,liveMood,filters,
    view:camera,...catalogPosition(),...album?.capture(),...(chatActive&&chat?{chat}:{}),
    ...(page==='shop'&&catalogHits?{search:catalogHits}:{}),
    details:!!$('.item-note[open]'),dialog:modal.open&&modal.dataset.panel||null,
    zoomed:modal.open&&modal.dataset.zoomed!==undefined?Number(modal.dataset.zoomed):null}
  if(validWorkspace(plan,state,ws))return ws
  const reset={...ws,view:{...camera,pose:null,seat:null}}
  return validWorkspace(plan,state,reset)?reset:null
}
function enqueuePhoto(frame){
  const next=pending.then(()=>{
    if(reloadRequired)throw Object.assign(Error('Bitte lade zuerst den gespeicherten Entwurf.'),{status:409})
    frame.revision??=profile.revision
    return request('/api/photos',frame)
  })
  pending=next.catch(()=>{})
  return next
}
function takePhoto(){
  if(!scene||modal.open)return
  try{
    const frame=scene.photo()
    if(album)return album.take(frame)
    const link=document.createElement('a')
    link.href='data:image/jpeg;base64,'+frame.reference
    link.download='Space Designer.jpg'
    link.click()
  }catch(e){notice(e.message,true)}
}
async function begin() {
  setMarket(plan.building)
  state=profile.state
  resume=resumeController({plan,profile:()=>profile,demo,capture,edits:()=>pending,
    send:data=>request('/api/workspace',data,true),report:message=>notice(message,true)})
  const first=firstWorkspace(plan,{portrait:innerHeight>innerWidth})
  let ws=resume.saved??first
  if(ws.page==='chat'&&!chatActive)ws={...ws,page:'shop',dialog:null,zoomed:null,scroll:first.scroll,search:undefined}
  if(!demo){
    album=albumController({personal:visitor(),plan,modal,request,show,notice,enqueue:enqueuePhoto,touch:()=>resume.touch(),valid:()=>!invalidSession})
    if(ws.dialog!=='album')album.init()
    await readGroup().catch(()=>{if(!invalidSession)notice('Freigaben sind gerade nicht erreichbar.')})
    if(invalidSession)return
  }
  chat=chatActive?ws.chat:undefined
  catalogHits=ws.page==='shop'?ws.search:undefined
  question=''
  ;({view,room,page,mode,selected,round,filters,productFocus,liveMood}=ws)
  if(resume.saved)mapZoom=ws.mapZoom
  else {
    round=state.choices.findIndex(n=>n===null)
    if(round<0)round=2
  }
  resuming=!!resume.saved
  const ticket=generation+1
  await render()
  if(resuming&&generation===ticket)await restorePanels(ws,async key=>{
    if(key==='album')await album?.open(ws.album)
    else await action(key)
    if(modal.open)modal.dataset.panel=key
  },n=>clicked({dataset:{enlarge:String(n)}}),()=>generation!==ticket)
  resuming=false
  resume.enable()
  if(profile.adjustment)notice('Plan aktualisiert. Änderungen findest du im Profil.',true)
}
function saveStatus(status) {
  const el=$('#save-state')
  if (!el) return
  el.dataset.state=status
  el.textContent=status==='ready'?(demo?'Lokale Demo':'Gespeichert'):status==='saving'?'Speichert …':'Nicht gespeichert'
}
function remember() {
  historyStack.push(state)
  if(historyStack.length>40) historyStack.shift()
}
function commit(next,{action='save',record=true,refresh=true}={}) {
  if(visiting)return false
  if (reloadRequired) {notice('Bitte neu laden, um fortzufahren.'); return false}
  try {variant(plan,next)} catch(e) {notice(e.message,true);return false}
  if (record) remember()
  state=next
  const token=++serial
  const live=groupInfo?.mine.mode==='live'?groupInfo.mine.id:undefined
  if (refresh) {
    const position=page==='shop'?catalogPosition():null
    refreshView()
    if(position)restoreCatalog(position)
  }
  saveStatus('saving')
  pending=pending.then(async()=>{
    if (reloadRequired) return
    if (demo) {
      localStorage.setItem('space-studio-v1',JSON.stringify({state:next,revision:profile.revision+1}))
      profile={...profile,state:next,revision:profile.revision+1}
    } else {
      const member=profile
      profile=await saveDesign(request,member,{revision:member.revision,state:next,action,live},
        ()=>!reloadRequired&&profile===member)
    }
    if (token===serial) {
      saveStatus('ready')
      if (page==='inspire' && (action!=='save'||profile.vote)) refreshView()
      resume.touch()
    }
  }).catch(e=>{
    if(invalidSession)return
    reloadRequired=true
    saveStatus('error')
    const reason=e instanceof TypeError||e.name==='TimeoutError'?'Die Verbindung wurde unterbrochen.':e.message
    show(`<h2>Speichern pausiert</h2><p>${esc(reason)} Die letzte Änderung ist nicht bestätigt. Lade die gespeicherte Fassung neu.</p>${button('reload','Neu laden','primary')}`)
  })
  return true
}

const sharedProducts=()=>groupInfo?.products.map(p=>p.id)??[]
function setGroup(next){
  if(invalidSession)return
  const was=groupInfo
  groupInfo=next
  if(visiting||!$('#content')||JSON.stringify(was)===JSON.stringify(next))return
  const switcher=$('.homes')
  if(switcher&&was?.mine.mode!==next.mine.mode)switcher.outerHTML=homeButton(next)
  if(page==='shop'||page==='chat'){
    if(document.activeElement?.matches('.amount,#query,#catalog-query'))return
    const saved=catalogPosition()
    const questionText=$('#query,#catalog-query')?.value
    refreshView()
    if(questionText)$('#query,#catalog-query').value=questionText
    if(page==='shop')restoreCatalog(saved)
    else restoreScroll(saved.scroll)
  }else if(inRoom()&&selected)refreshRoom()
}
async function readGroup(){
  if(demo||visitor()||groupBusy||invalidSession||visiting)return
  const ticket=++groupTicket
  const latest=await request('/api/group')
  if(ticket===groupTicket)setGroup(latest)
}
function updateGroup(){
  readGroup().catch(()=>{if(!invalidSession)notice('Freigaben konnten nicht aktualisiert werden.')})
}
async function sharingMenu(){
  await pending
  if(reloadRequired)return
  await readGroup()
  if(groupInfo&&!invalidSession&&!visiting)show(homesMenu(groupInfo,profile))
}
async function openVisit(id){
  const read=()=>request('/api/group/'+id)
  const shared=await read()
  return presentVisit(plan,shared,read)
}
async function presentVisit(project,shared,read,review){
  if(invalidSession||reloadRequired||visiting||!modal.open)return
  hide()
  await pending
  if(reloadRequired||visiting)return
  resume.flush(true)
  const saved=catalogPosition()
  generation++
  if(scene){
    view=scene.capture()
    scene.dispose()
    scene=null
  }
  previews?.dispose()
  previews=null
  visiting=visit(root,project,shared,read,async message=>{
    visiting=null
    if(invalidSession)return
    await render()
    if(page==='shop')restoreCatalog(saved)
    else restoreScroll(saved.scroll)
    updateGroup()
    if(message)notice(message,true)
    else if(review)review()
    else $('.homes')?.focus({preventScroll:true})
  })
}
let reviewReceipt,webBusy=false

async function webAction(key){
  if(!profile?.publication||webBusy||visiting||reloadRequired)return
  webBusy=true
  try{
    await pending
    if(reloadRequired||invalidSession||!modal.open)return
    if(key==='web-preview'){
      const preview=await request('/api/web/preview',{revision:profile.revision})
      const {revision,review,version}=preview
      const first={...preview,id:review,mode:'preview',name:'Web-Vorschau'}
      const check=async()=>{
        const me=await request('/api/me')
        if(me.revision!==revision||me.publication?.version!==version)throw Error()
        return first
      }
      return presentVisit(preview.plan,first,check,()=>{
        reviewReceipt={revision,review,version}
        show(webConsent(!!profile.publication.id))
      })
    }
    if(key==='web-approve'){
      const confirm=modal.querySelector('[name=confirm-web]')?.checked
      if(!confirm||!reviewReceipt)return
      profile.publication=await request('/api/web/publish',{...reviewReceipt,confirm})
    }else if(key==='web-stop'){
      profile.publication=await request('/api/web/revoke',profile.publication)
    }else if(key==='web-menu'){
      const me=await request('/api/me')
      if(me.revision!==profile.revision)throw Error('Neuere Fassung vorhanden. Bitte neu laden.')
      profile.publication=me.publication
    }else return
    reviewReceipt=null
    if(modal.open)show(webMenu(profile.publication))
  }finally{webBusy=false}
}

async function changeGroup(path,input){
  if(groupBusy||visiting||invalidSession)return
  groupBusy=true
  groupTicket++
  try{
    await pending
    if(reloadRequired)return
    const info=await request('/api/group/'+path,input)
    if(invalidSession)return
    setGroup(info)
    if(path==='share'){
      if(modal.open)show(homesMenu(info,profile))
      else notice(input.mode==='private'?'Freigabe beendet':'Mit Eingeladenen geteilt')
    }else if(path==='vote'){
      if(modal.open)show(groupDetails(plan,info,input.product))
    }else{
      hide()
      notice(input.active?'Der Gruppe vorgeschlagen':'Vorschlag zurückgezogen')
    }
    resume.touch()
  }finally{groupBusy=false}
}

function navigation(){
  const nav=[['inspire','Stil'],['room','Raum'],['shop','Einkauf']]
  if(chatActive)nav.push(['chat','Chat'])
  return nav.map(([key,title])=>button(key,icon(key,17)+title,page===key?'current':'',page===key?'aria-current="page"':'')).join('')
}
function render() {
  root.dataset.page=page
  root.innerHTML=`<header><div class="header-in">
    ${demo||visitor()?button('plan-note',logo,'identity','aria-label="Projekt und Maße" title="'+esc(plan.title)+'"'):homeButton(groupInfo)}
    <nav class="glass" aria-label="Ansichten">${navigation()}</nav>
    <div class="account">
      <span id="save-state" data-state="ready" role="status"></span>
      ${profile.role==='owner'?button('results',icon('vote',17)+'<span>Ergebnisse</span>','glass','aria-label="Ergebnisse" title="Ergebnisse"'):''}
      ${button('account',`<span>${esc(Array.from(profile.name)[0].toUpperCase())}</span>`,'glass avatar',`aria-label="Profil ${esc(profile.name)}" title="Profil"`)}
    </div>
    </div></header>
    <main id="content" class="shell ${page}"></main>`
  saveStatus(reloadRequired?'error':profile.state===state||JSON.stringify(profile.state)===JSON.stringify(state)?'ready':'saving')
  return refreshView()
}
function navigate(view) {
  if(view==='chat'&&!chatActive)return
  if (modal.open) hide()
  if(!reloadRequired)feedback.classList.remove('show')
  if(page==='shop')lastCatalog=catalogPosition()
  page=view
  render()
  if(page==='shop'||page==='chat'||page==='room')updateGroup()
  if(page==='shop'&&lastCatalog)restoreCatalog(lastCatalog)
  else window.scrollTo({top:0,behavior:'instant'})
}
function replaceControls(scope,markup) {
  const active=document.activeElement
  let selector
  if(scope.contains(active)&&active.matches(':focus-visible')){
    const key=['id','data-action','data-pick','data-add','data-qty','data-take'].find(attr=>active.hasAttribute(attr))
    if(key)selector='['+key+'="'+CSS.escape(active.getAttribute(key))+'"]'
    if(key==='data-qty')selector+='[data-by="'+CSS.escape(active.dataset.by)+'"]'
  }
  scope.innerHTML=markup
  if(selector)scope.querySelector(selector)?.focus({preventScroll:true})
}
function refreshView() {
  panelSize?.disconnect()
  const content=$('#content')
  const ticket=++generation
  closeDesktop?.()
  if (scene) {view={...scene.capture(),immersive:false,pointer:false};scene.dispose();scene=null}
  content.classList.toggle('room',inRoom())
  if (page==='inspire'&&!liveMood) replaceControls(content,discovery(state,round,profile,demo))
  if(page==='shop'||page==='chat'){
    const canUndo=historyStack.length>0
    replaceControls(content,page==='shop'?
      shopPage(plan,state,filters,groupInfo,catalogResults(plan,state,catalogHits,canUndo,groupInfo,catalogQuery)):
      chatPage(plan,state,chat,question,canUndo,groupInfo,comparison?.reply))
    if(previews)previews.show(content)
    else if('IntersectionObserver' in window)import('./walk.js').then(({sketches})=>{
      if(ticket!==generation)return
      previews=sketches(plan)
      previews.show(content)
    }).catch(()=>{})
  }else if(previews){
    previews.dispose()
    previews=null
  }
  if (inRoom()) {
    if(mode==='walk'){
      room=view.pose?.room??plan.start?.room??plan.entry
      if(selected&&!targets(plan).some(f=>f.id===selected&&f.room===room))selected=null
    }
    const dock=page==='inspire'?moodDock(state,round,historyStack.length>0):''
    replaceControls(content,roomPage(plan,state,selected,room,mode,historyStack.length>0,productFocus,mapZoom,dock,sharedProducts(),profile.computer))
    if (mode==='map') bindMap()
    else return mountScene(ticket)
  }
}
function refreshRoom(update=false) {
  const keep=update?scrollPositions():null
  const details=update&&!!$('.item-note[open]')
  replaceControls($('#inspector'),objectInfo(plan,state,selected,room,historyStack.length>0,productFocus,mode,sharedProducts(),profile.computer,mapZoom))
  $('#room-select').value=room
  if($('.mood-dock'))replaceControls($('.mood-dock'),moodDock(state,round,historyStack.length>0))
  if (mode==='map') {
    $('#viewport').innerHTML=planMap(plan,state,selected,room,mapZoom)
    bindMap()
  } else if (scene) {
    if (update) scene.update(state)
    scene.highlight(selected)
  }
  if(details&&$('.item-note'))$('.item-note').open=true
  if(keep)restoreScroll(keep)
}
function selectItem(id,look=false) {
  if(selected!==id)productFocus=null
  selected=id||null
  const f=targets(plan).find(x=>x.id===selected)
  if (f) room=f.room
  refreshRoom()
  if (look&&f) scene?.focus(id)
}
async function openDesktop(){
  const current=scene
  const atDesk=()=>current&&current===scene&&profile.computer&&!visiting&&!invalidSession&&!modal.open&&
    current.capture().seat?.id===profile.computer.seat
  if(closeDesktop||booting||!atDesk())return
  booting=true
  try{
    const {desktop}=await import('./desk.js')
    if(!atDesk())return
    closeDesktop=desktop(root,()=>{
      closeDesktop=null
      if(atDesk())$('#viewport canvas[data-render]')?.focus({preventScroll:true})
    })
  }catch{if(atDesk())notice('PC konnte nicht starten. Versuche es noch einmal.',true)}
  finally{booting=false}
}
async function mountScene(ticket) {
  try {
    const {createWalk}=await import('./walk.js')
    if (ticket!==generation) return
    scene=createWalk($('#viewport'),plan,state,mode,room,{
      computer:profile.computer,play:openDesktop,
      notice,photo:takePhoto,album:album?()=>album.open():null,
      view:()=>resume?.touch(),
      pick:id=>selectItem(id),
      activeRoom:()=>room,
      lost:()=>{
        if(ticket!==generation)return
        mode='map'
        refreshView()
        notice('3D wurde unterbrochen. Deine Positionen bleiben im Plan.',true)
      },
      room:id=>{
        if(!targets(plan).some(f=>f.id===selected&&f.room===id))selected=null
        room=id
        refreshRoom()
      }
    },view)
    album?.refreshControls()
    if(selected)scene.highlight(selected)
    else if(mode==='walk'&&scene.position().room!==room){
      room=scene.position().room
      refreshRoom()
    }
  } catch(e) {
    if (ticket!==generation) return
    mode='map'
    refreshView()
    notice('3D ist hier nicht verfügbar. Im Grundriss kannst du weiterplanen.',true)
  }
}
function positioned(current,change) {
  const {id,x,y,turn}=current
  const placements={...state.placements,[id]:{x,y,turn,...(current.extended?{extended:true}:{}),...change}}
  if(change.extended===false)delete placements[id].extended
  return {...state,placements}
}
function move(id,change) {
  const current=items(plan,state).find(o=>o.id===id)
  if (!current||current.fixed) {notice('Feste Position');return false}
  if (!commit(positioned(current,change),{refresh:false})) return false
  selected=id;room=current.room
  refreshRoom(true)
  return true
}
function swap(product,remove=false) {
  const item=plan.catalog.find(p=>p.id===product&&serves(p,selected))
  if(!item)return
  if(commit(order(plan,state,product,remove?0:undefined),{refresh:false})){
    productFocus=remove?null:item.id
    notice('')
    feedback.textContent=remove?'Ausgangszustand wiederhergestellt':'Raum und Korb aktualisiert'
    refreshRoom(true)
  }else refreshRoom()
  $('#swap')?.focus({preventScroll:true})
}
function bindMap() {
  const map=$('#map')
  const axis=map.querySelector('[data-axis]')
  const measurements=axis.querySelector('[data-distances]')
  const panel=$('#object-info')
  panelSize?.disconnect()
  if(panel){
    const resize=()=>map.style.setProperty('--map-editor',Math.ceil(panel.getBoundingClientRect().height)+'px')
    panelSize=new ResizeObserver(resize)
    panelSize.observe(panel)
    resize()
  }
  let drag=null
  function point(e) {return new DOMPoint(e.clientX,e.clientY).matrixTransform(axis.getScreenCTM().inverse())}
  map.addEventListener('pointerdown',e=>{
    if (!e.isPrimary) return
    const node=e.target.closest('[data-object]')
    if (!node) {
      const area=e.target.closest('[data-room-id]')
      if (area) {room=area.dataset.roomId;selected=null;refreshRoom()}
      return
    }
    const f=items(plan,state).find(o=>o.id===node.dataset.object)
    map.setPointerCapture(e.pointerId)
    drag={node,f,origin:point(e),base:node.getAttribute('transform'),id:e.pointerId}
  })
  map.addEventListener('pointermove',e=>{
    if (!drag||drag.id!==e.pointerId||drag.f.fixed) return
    const p=point(e),dx=Math.round((p.x-drag.origin.x)/5)*5,dy=Math.round((p.y-drag.origin.y)/5)*5
    if(drag.change?.x===drag.f.x+dx&&drag.change.y===drag.f.y+dy)return
    drag.change={x:drag.f.x+dx,y:drag.f.y+dy}
    if(measurements){
      const current=plan.rooms.find(r=>r.id===drag.f.room)
      const pending=positioned(drag.f,drag.change)
      measurements.innerHTML=gapMarks(current,gapMeasures(plan,current,pending),drag.f.id)
    }
    drag.node.setAttribute('transform',`translate(${dx} ${dy}) `+drag.base)
    drag.node.setAttribute('opacity','.76')
  })
  map.addEventListener('pointerup',e=>{
    if (!drag||drag.id!==e.pointerId) return
    const {f,change}=drag
    drag=null
    if (change && (change.x!==f.x||change.y!==f.y)) {
      if(!move(f.id,change)) selectItem(f.id)
    } else selectItem(f.id)
  })
  map.addEventListener('pointercancel',()=>{drag=null;refreshRoom()})
  map.addEventListener('keydown',e=>{
    const f=e.target.closest('[data-object]')
    if (f&&['Enter',' '].includes(e.key)) {e.preventDefault();selectItem(f.dataset.object)}
  })
}
function account() {
  const change=profile.adjustment
  const review=change?`<section><h3>Geänderter Plan</h3>
    ${change.removed.map(p=>`<p>${esc(p.label)} · ${p.quantity} × ${money(p.unit)} · entfällt</p>`).join('')}
    ${change.moved.map(name=>`<p>${esc(name)} · mit der Aufstellung verschoben</p>`).join('')}
    ${change.unplaced.map(({label,placement:p})=>`<p>${esc(label)} · Position prüfen. Bisher ${p.x} / ${p.y} cm, ${p.turn}°</p>`).join('')}
    <p>Mit deiner nächsten Änderung speicherst du die angepasste Fassung.</p></section>`:''
  show(`<h2>${esc(profile.name)}</h2><p>${demo?'Die lokale Demo speichert deine Änderungen nur in diesem Browser.':visitor()?'Du planst für dich. Deine Auswahl und Fotos bleiben privat. Erstelle einen persönlichen Link, um deinen Entwurf auf einem anderen Gerät zu öffnen.':profile.role==='owner'?'Du entscheidest über die finale Fassung. Bewahre deinen Zugang separat auf.':'Deine Variante ist an diesen Browser gebunden. Ein persönlicher Link öffnet sie auf einem anderen Gerät. Nur für dich behalten.'}</p>
   ${profile.role!=='owner'&&!demo?button('recovery','Persönlichen Link erstellen','secondary')+'<p class="hint">Ersetzt deinen bisher erstellten persönlichen Link.</p>':''}
   ${demo||visitor()?'':button('homes',icon('people',17)+' Entwürfe und Freigabe','secondary')}
   ${profile.publication?button('web-menu',icon('external',16)+(profile.publication.id?' Web-Freigabe aktiv':' Öffentlich im Web'),'secondary'):''}
   ${album?button('album',icon('album',19)+' Fotos und Album','secondary'):''}
   ${review}
   <fieldset class="appearance"><legend>Bedienflächen</legend>
     ${[['system','System'],['glass','Glas'],['solid','Deckend']].map(([value,label])=>`<label><input type="radio" name="surface" value="${value}" ${(document.documentElement.dataset.surface||'system')===value?'checked':''}>${label}</label>`).join('')}
   </fieldset>
   ${plan.figure?'<label class="row"><input type="checkbox" name="reflections" '+(document.documentElement.dataset.reflections==='off'?'':'checked')+'>Spiegelungen in 3D</label>':''}
   ${button('plan-note',icon('info',17)+' Projekt und Maße','secondary')}
   <div class="row wrap">${button('logout',demo?'Demo zurücksetzen':'Abmelden','text-btn')}<a class="text-btn" href="./licenses.txt" target="_blank" rel="noopener noreferrer">Lizenzen ${icon('external',15)}</a></div>`)
}

function projectNote() {
  const warnings=inspect(plan,state)
  show(`<div class="eyebrow">${plan.provisional?'Maße vorläufig':'Projekt'}</div><h2>${esc(plan.title)}</h2>
    <p>${esc(plan.note)}</p>
    ${plan.building?`<details class="evidence"><summary>${esc(plan.building.typology)} · ${esc(plan.building.region)}</summary>
    ${plan.building.layers.map(l=>`<p><b>${l.year} · ${({construction:'Bau',renovation:'Umbau',observation:'Befund'})[l.kind]} · ${({synthetic:'Beispiel',documented:'belegt',measured:'gemessen',reported:'angegeben',assumed:'geschätzt'})[l.evidence]}</b><br>${esc(l.note)}</p>`).join('')}</details>`:''}
    ${plan.area?`<p><b>${String(plan.area).replace('.',',')} m²</b> ${plan.provisional?'zur Orientierung':'Gesamtfläche'}</p>`:''}
    <div class="room-list">${plan.rooms.map(r=>`<div><strong>${esc(r.label)}</strong><span>${r.w} × ${r.d} cm</span></div>`).join('')}</div>
    ${warnings.map(w=>`<p class="caution">${icon('info',15)} ${esc(w.message)}</p>`).join('')}
    ${button('room','Zum Raumplan '+icon('arrow'),'primary')}`)
}
function layoutPicker() {
  show(`<h2>Raum aufteilen</h2><p>Eine Variante ersetzt deine Möbelpositionen. Mit „Zurück“ kannst du die Änderung rückgängig machen.</p>
    <div class="layouts">${options[2].map(([title],i)=>`<button data-layout="${i}">${figure(2,i)}<strong>${title}</strong></button>`).join('')}</div>`)
}
function samePlacement(other) {
  return Object.keys(state.placements).length===Object.keys(other).length &&
    Object.entries(other).every(([key,p])=>['x','y','turn'].every(k=>state.placements[key]?.[k]===p[k]))
}
function applyRoom(i) {
  const next=layout(plan,{...state,choices:[state.choices[0],state.choices[1],i]},i)
  if ((samePlacement(next.placements)&&state.choices[2]===i)||commit(next,{refresh:false})) {
    mode='walk'
    room=view.pose?.room??plan.start?.room??plan.entry
    selected=null
    if (modal.open) hide()
    navigate('room')
  }
}
function review() {
  show(`<h2>Meine Auswahl</h2>${selection(state.choices)}
    <p>Die Bilder zeigen Stil und Aufteilung. Im Raum gelten die Maße des Plans. Eigene Möbelpositionen kannst du behalten.</p>
    <div class="row wrap">${button('apply-room','In 3D ansehen '+icon('arrow'),'primary')}
    ${!demo&&profile.role==='guest'?button('vote',profile.vote?'Stimme aktualisieren':'Abstimmen','secondary'):''}</div>
    ${!demo&&profile.role==='guest'?'<p class="hint">Mit der Stimme teilst du Rufname und Entwurf mit Korb und Budget mit der Projektleitung.</p>':''}`)
}
function reveal(id) {
  catalogHits=undefined
  const product=plan.catalog.find(p=>p.id===id)
  const f=targets(plan).find(o=>o.id===product.target)
  filters={room:f.room,focus:f.id,priority:false,pickup:false}
  lastCatalog=null
  if (page==='shop') refreshView()
  else navigate('shop')
  const row=document.querySelector(`[data-product="${id}"]`)
  if(!row)return
  if(row.closest('.alternatives'))disclose(row.closest('article').querySelector('[data-variants]'),true)
  const button=row.querySelector('[data-more]')
  disclose(button,true)
  row.scrollIntoView({block:'start'})
  button.focus({preventScroll:true})
}

const deltas={north:[0,-10],south:[0,10],west:[-10,0],east:[10,0]}
async function action(key) {
  if (key==='join') return
  if (key==='close') return hide()
  if (key==='reload') return location.reload()
  if (key==='account') return account()
  if (key.startsWith('web-')) return webAction(key)
  if(key==='homes'&&!demo&&!visitor())return sharingMenu()
  if (key==='album') return album?.open()
  if (key==='unselect') {
    selectItem(null)
    const active=$('canvas[data-render]')??$('#furniture')
    active?.focus({preventScroll:true})
    return
  }
  if(key==='drawing'){
    selected=null
    productFocus=null
    mapZoom=true
    mode='map'
    navigate('room')
    return
  }
  if (key==='room-info') {
    const r=plan.rooms.find(r=>r.id===room)
    const open=r.drawing&&!(mode==='map'&&mapZoom)
    const buttonLabel=icon('map',17)+' Stellprobe öffnen'
    const sides=r.drawing?.turn%180?[r.d,r.w]:[r.w,r.d]
    return show(`<h2>${esc(r.label)}</h2><p>${sides.join(' × ')} × ${r.h} cm${plan.provisional?' · Maße vorläufig':''}</p>
      ${open?button('drawing',buttonLabel,'primary'):''}${measurementTable(plan,r,state)}
      <p>${esc(r.note||plan.note)}</p>${button('plan-note','Alle Maße','secondary')}`)
  }
  if (key==='guide') return show(`<h2>Steuerung</h2>
    <p>Ziehe das Bild zum Umsehen. Gehe mit dem linken Daumen, den Pfeiltasten oder WASD. Halte „Laufen“ oder die Umschalttaste für schnelle Schritte.</p>
    <p>Tippe auf ein Möbelstück oder wähle es unter „Objekt“. Im Grundriss kannst du es ziehen. Mit den Pfeilen verschiebst du es um 10 cm.</p>
    <p>Im Modell drehst du die Ansicht mit einem Finger oder den Pfeiltasten. Zwei Finger, die Zoomtasten oder das Mausrad ändern die Größe.</p>
    <p>Ziehe nach oben oder unten, um den Blick zu heben oder zu senken. Q und R drehen den Blick. Bild auf und Bild ab ändern die Neigung.</p>
    <p>Wähle ein Zimmer, um dorthin zu gehen. Ein eigener Schritt stoppt den Weg. E wählt ein Objekt aus oder lässt dich aufstehen. M öffnet die Minikarte, F das Vollbild. P fotografiert den aktuellen 3D-Ausschnitt. Escape schließt die aktive Ansicht.</p>
    ${mode==='walk'?button('reset-view','Zurück zum Eingang','secondary'):''}
    ${historyStack.length?button('undo','Rückgängig','secondary'):''}`)
  if (key==='plan-note') return projectNote()
  if (key==='reset-view') {hide();scene?.reset();return}
  if (key==='recovery') {
    const {key}=await request('/api/recovery',{})
    const url=location.origin+'/#resume='+key
    show(`<h2>Dein persönlicher Link</h2><p>Wer diesen Link hat, kann deine Variante bearbeiten. Nur für dich behalten.</p><input readonly id="recovery" aria-label="Persönlicher Link" value="${esc(url)}">${button('copy',icon('copy')+' Kopieren','primary')}`)
    return
  }
  if (key==='copy') {
    $('#recovery').select()
    try {await navigator.clipboard.writeText($('#recovery').value);hide();notice('Link kopiert')}
    catch {$('#recovery').focus();$('#recovery').select()}
    return
  }
  if (key==='logout') {
    await pending
    resume.forget()
    if (demo) localStorage.removeItem('space-studio-v1')
    else await sessionLock(()=>request('/api/logout',{}))
    if(entry){
      endSession()
      root.innerHTML=cover(false,'','Abgemeldet')
    }else location.replace(location.pathname)
    return
  }
  if(key==='clear-search'&&page==='shop'){
    const keyboard=document.activeElement.matches(':focus-visible')
    catalogHits=undefined
    refreshView()
    if(keyboard)$('#shop-room').focus({preventScroll:true})
    resume.touch()
    return
  }
  if(key==='compare-again'&&chatActive&&page==='chat'&&chat?.ids.length){
    if(comparison?.reply.phase==='waiting')return
    const retry=comparison?.reply.resume?comparison.payload:undefined
    return compareProducts(retry)
  }
  if(key==='clear-chat'&&chatActive&&page==='chat'){
    comparison=undefined
    chat=undefined
    question=''
    refreshView()
    $('#query').focus()
    resume.touch()
    return
  }
  if (['inspire','room','shop','chat'].includes(key)) {
    if(key==='inspire'&&page!==key)liveMood=false
    if(key===page&&!modal.open)return
    if(key==='chat'){
      const current=page
      if(!chatActive||!await checkChat()||page!==current||visiting||modal.open)return
    }
    return navigate(key)
  }
  if(key==='live-mood'){
    liveMood=!liveMood
    selected=productFocus=null
    return refreshView()
  }
  if (['prev','next'].includes(key)) {
    const keyboard=document.activeElement.matches(':focus-visible')
    round=Math.max(0,Math.min(2,round+(key==='next'?1:-1)))
    if(inRoom())refreshRoom()
    else refreshView()
    window.scrollTo(0,0)
    if(keyboard)$('[data-pick="'+(state.choices[round]??0)+'"]')?.focus()
    return
  }
  if (key==='review') return review()
  if (key==='vote'||key==='withdraw') {
    if (modal.open) hide()
    if (commit(state,{record:false,action:key})) {
      await pending
      if (!reloadRequired) notice(key==='vote'?'Stimme gespeichert':'Stimme zurückgezogen')
    }
    return
  }
  if (key==='results') {
    await pending
    if (reloadRequired) return
    ballots=(await request('/api/results')).ballots
    show(results(ballots,profile),true)
    return
  }
  if (key==='decide') {
    show(`<h2>Entwurf festlegen?</h2>${selection(state.choices)}
      <p>Die Möbelpositionen, deine Bildauswahl und der Korb werden zusammen gesichert. Eine frühere Festlegung wird ersetzt. Weitere Stimmen verändern diese Fassung nicht.</p>
      ${button('confirm-final','Ja, festlegen','primary')}`)
    return
  }
  if (key==='confirm-final') {
    await pending
    if (reloadRequired) return
    profile=await request('/api/final',{revision:profile.revision})
    hide()
    notice('Fassung festgelegt')
    return
  }
  if (key==='restore-final' && profile.final) {
    hide()
    if (commit(profile.final)) notice('Fassung als Entwurf geladen')
    return
  }
  if (key==='apply-room') {
    if (!complete(state.choices)) return
    mode='walk'
    if (Object.keys(state.placements).length && !samePlacement(plan.layouts[state.choices[2]])) {
      show(`<h2>Aufstellung übernehmen?</h2><p>Deine aktuelle Aufstellung kann erhalten bleiben. Die Farben werden in beiden Fällen übernommen.</p>
        <div class="row wrap">${button('room','Positionen behalten','secondary')}<button class="primary" data-layout="${state.choices[2]}">Vorschlag anwenden</button></div>`)
      return
    }
    return applyRoom(state.choices[2])
  }
  if (key==='sit') {
    const seat=profile.computer?.desk===selected?profile.computer.seat:selected
    if(scene?.sit(seat)){selected=null;refreshRoom()}
    return
  }
  if (key==='layout') return layoutPicker()
  if (key==='map-zoom') {mapZoom=!mapZoom;refreshRoom();return}
  if (key==='compare') return show(compareBaskets(plan,state))
  if (key==='undo') {
    if(modal.open)hide()
    const previous=historyStack.pop()
    if (previous) {
      if (commit(previous,{record:false,refresh:!inRoom()}) && inRoom()) refreshRoom(true)
    } else notice('Keine frühere Änderung in dieser Sitzung')
    return
  }
  if (['walk','map','model'].includes(key)) {
    if(mode===key)return
    mode=key;refreshView();return
  }
  if (Object.hasOwn(deltas,key)||key==='rotate'||key==='extend') {
    const f=items(plan,state).find(i=>i.id===selected)
    if (!f) return
    if (key==='extend')return move(f.id,{extended:!f.extended})
    if (key==='rotate') return move(f.id,{turn:(f.turn+90)%360})
    const [dx,dy]=deltas[key]
    return move(f.id,{x:f.x+dx,y:f.y+dy})
  }
  if (key==='catalog-item') {
    const list=visibleCatalog(plan,state,sharedProducts()).filter(p=>serves(p,selected))
    const product=list.find(p=>p.id===productFocus)||list.find(p=>state.cart[p.id])||list[0]
    if (product) reveal(product.id)
    return
  }
  if (key==='jump-cart') {
    shoppingScroll=catalogPosition().scroll
    $('#basket').scrollIntoView({block:'start'})
    if(document.activeElement.matches(':focus-visible'))[...document.querySelectorAll('#basket button:not(:disabled),#basket input')].find(el=>el.getClientRects().length)?.focus()
    return
  }
  if (key==='back-list') {
    if(shoppingScroll)restoreScroll(shoppingScroll)
    else $('.filters').scrollIntoView({block:'start'})
    if(document.activeElement.matches(':focus-visible'))$('[data-action="jump-cart"]').focus({preventScroll:true})
    return
  }
  if (key==='reset-filters') {filters={room:'',focus:null,pickup:false,priority:false};refreshView();return}
  if (key==='starter') return commit(withCart(plan,state,initial(plan).cart))
  if (key==='clear-cart') return commit({...state,cart:{}})
}

function choose(i) {
  const choices=[...state.choices]
  choices[round]=choices[round]===i?null:i
  const useLayout=round===2 && (!Object.keys(state.placements).length || (state.choices[2]!==null && samePlacement(plan.layouts[state.choices[2]])))
  const placements=useLayout?structuredClone(plan.layouts[choices[2]]??{}):state.placements
  if (commit({...state,choices,placements},{refresh:!inRoom()})) {
    if(inRoom())refreshRoom(true)
    $(`[data-pick="${i}"]`)?.focus({preventScroll:true})
  }
}
async function compareProducts(payload){
  if(localOnly(plan,chat))return
  const turn={
    payload:payload??{id:crypto.randomUUID(),ids:chat.ids,priorities:preferences(question)},
    reply:{phase:'waiting'}
  }
  comparison=turn
  const current=()=>comparison===turn&&!invalidSession&&chatActive
  const update=()=>{
    const status=$('.advice')
    if(!current()||!status||visiting||page!=='chat')return
    status.innerHTML=adviceText(plan,turn.reply)
    $('#search-form button').disabled=turn.reply.phase==='waiting'
  }
  update()
  try{
    const deadline=AbortSignal.timeout(60000)
    let reply=await request('/api/chat',turn.payload,false,deadline)
    let delay=500
    while(reply.phase==='waiting'&&current()){
      await new Promise(done=>setTimeout(done,delay))
      if(!current())return
      delay=Math.min(2000,delay+300)
      reply=await request('/api/chat/'+turn.payload.id,undefined,false,deadline)
    }
    if(!current())return
    turn.reply=reply
    if(reply.phase==='failed')await checkChat()
  }catch(e){
    if(!current())return
    if(e.status===409){endSession(e.status);return}
    turn.reply={phase:'failed',message:e.status===429?e.message:'Vergleich gerade nicht erreichbar.',resume:!e.status}
    if(e.status===503)await checkChat()
  }
  update()
}
async function search(input){
  const query=input.trim()
  if(!query)return
  if(page==='shop')catalogQuery=query
  if(page==='shop'&&browseHandovers(plan,query)){
    catalogHits=undefined
    filters={room:'',focus:null,priority:false,pickup:false,reuse:true}
  }else if(page==='shop')catalogHits=findProducts(plan,query,catalogHits)
  else if(page==='chat'&&chatActive){
    if(comparison?.reply.phase==='waiting')return
    if(!await checkChat()||page!=='chat'||visiting||comparison?.reply.phase==='waiting')return
    question=query
    chat=findProducts(plan,query,chat)
    comparison=undefined
  }else return
  refreshView()
  window.scrollTo({top:0,behavior:'instant'})
  if(catalogHits===undefined&&page==='shop'){
    for(const node of document.querySelectorAll('[data-variants]'))disclose(node,true)
    $('#reuse')?.focus({preventScroll:true})
  }else $('.answers')?.focus({preventScroll:true})
  if(page==='chat'&&chat?.ids.length)compareProducts()
  resume.touch()
}
document.addEventListener('input',event=>{
  if(event.target.id!=='query'||!chatActive||page!=='chat'||visiting)return
  const value=event.target.value.trim()
  const target=$('.composer .suggestions')
  target.innerHTML=value||$('.conversation.empty')?suggestions(plan,value,chat):''
})
document.addEventListener('submit',event=>{
  if(!['search-form','catalog-search'].includes(event.target.id))return
  event.preventDefault()
  search(event.target.querySelector('input').value)
})
async function clicked(b) {
  const d=b.dataset
  if(visiting)return
  if(!demo&&groupInfo&&!groupBusy){
    if(d.visit)return openVisit(d.visit)
    if(d.confirmShare)return show(confirmShare(d.confirmShare,profile))
    if(d.publish)return changeGroup('share',{mode:d.publish,version:groupInfo.mine.version,revision:profile.revision,confirm:true})
    if(d.propose)return show(confirmProposal(plan,d.propose))
    if(d.confirmProposal||d.unpropose)return changeGroup('propose',{product:d.confirmProposal||d.unpropose,active:!!d.confirmProposal})
    if(d.opinion){
      await readGroup()
      if(!invalidSession&&!visiting)show(groupDetails(plan,groupInfo,d.opinion))
      return
    }
    if(d.chooseVote)return changeGroup('vote',{product:d.chooseVote,active:!groupInfo.products.find(p=>p.id===d.chooseVote)?.voted})
  }
  if(d.photo==='discard'){album?.discard();return hide()}
  if(d.photo)return album?.handle(d.photo)
  if(d.query&&(page==='shop'||page==='chat'&&chatActive))return search(d.query)
  const hits=page==='shop'?catalogHits:page==='chat'&&chatActive?chat:null
  if(d.take&&hits?.ids.includes(d.take)){
    if(state.cart[d.take])return
    const keyboard=b.matches(':focus-visible')
    if(commit(order(plan,state,d.take))){
      if(keyboard)$('[data-reveal="'+d.take+'"]')?.focus({preventScroll:true})
      notice('Im persönlichen Warenkorb')
    }
    return
  }
  if (d.action){
    await action(d.action)
    if(modal.open&&panels.includes(d.action))modal.dataset.panel=d.action
    return
  }
  if (d.round!==undefined) {round=+d.round;refreshView();return}
  if (d.pick!==undefined) return choose(+d.pick)
  if (d.restoreItem)return swap(d.restoreItem,true)
  if (d.enlarge!==undefined) {
    const n=+d.enlarge
    show(`<div class="zoomed">${figure(round,n)}</div><div class="row spread"><h3>${options[round][n][0]}</h3><button data-zoom-pick="${n}" class="primary compact">${state.choices[round]===n?'Abwählen':'Auswählen'}</button></div>`,true)
    modal.dataset.zoomed=String(n)
    return
  }
  if (d.zoomPick!==undefined) {hide();choose(+d.zoomPick);return}
  if (d.layout!==undefined) return applyRoom(+d.layout)
  if (d.basket!==undefined) {
    const basket=basketOptions(plan)[Number(d.basket)]
    hide()
    if(commit(withCart(plan,state,basket.cart))){
      notice(basket.label+' übernommen')
      $('#basket').scrollIntoView({block:'start'})
    }
    return
  }
  if (d.adopt!==undefined) {
    const other=ballots[+d.adopt]
    hide()
    if (commit(other.state)) notice('Als eigenen Entwurf geladen. Noch nicht festgelegt.',true)
    return
  }
  if (d.add || d.remove || d.qty) {
    const id=d.add||d.remove||d.qty
    const n=d.qty?Math.min(99,Math.max(0,state.cart[id]+Number(d.by))):d.remove||state.cart[id]?0:initialQuantity(plan.catalog.find(p=>p.id===id))
    const line=b.closest('.cart-line')
    const index=line&&!n&&b.matches(':focus-visible')?[...line.parentElement.children].indexOf(line):-1
    const wasAlternative=!!b.closest('.alternatives')
    const result=commit(order(plan,state,id,n))
    if(result&&wasAlternative)document.querySelector(`[data-product="${id}"]`)?.closest('article').scrollIntoView({block:'start'})
    if(result&&index>=0){
      const names=document.querySelectorAll('.cart-line .line-name')
      const next=names[Math.min(index,names.length-1)]??$('#delivery')
      next.focus()
    }
    if(result){
      notice('')
      feedback.textContent=n>0?'Warenkorb aktualisiert':'Artikel entfernt'
    }
    return
  }
  if (d.reveal) return reveal(d.reveal)
  if (d.locate) {
    const product=plan.catalog.find(p=>p.id===d.locate)
    const f=items(plan,state).find(o=>o.id===product.target)??targets(plan).find(o=>o.id===product.target)
    productFocus=d.locate
    if(state.cart[product.id]&&hasDetail(product.model?.part)){
      view.overview={room:f.room,subject:product.id,angle:-f.turn*Math.PI/180+.22,tilt:.28,zoom:1}
    }else if(view.overview?.room!==f.room||view.overview.subject)view.overview=null
    selected=f.id;room=f.room;mode='model'
    navigate('room')
    return
  }
  if (d.more||d.variants)disclose(b,b.getAttribute('aria-expanded')!=='true')
  if (d.resetPrice) {
    const prices={...state.prices}
    delete prices[d.resetPrice]
    const input=b.closest('.details').querySelector('.amount')
    const keyboard=b.matches(':focus-visible')
    if(commit({...state,prices},{refresh:false})){
      updateAmounts(plan,state,input)
      if(keyboard)input.focus()
    }
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if (button && !button.disabled) clicked(button).catch(err=>{
    if(invalidSession)return
    if (modal.open) hide()
    notice(err.message,true)
  })
})
document.addEventListener('change',e=>{
  const el=e.target
  if(el.name==='confirm-web'){
    modal.querySelector('[data-action=web-approve]').disabled=!el.checked
  } else if(el.name==='surface'){
    document.documentElement.dataset.surface=el.value
    try {localStorage.setItem('space-surface',el.value)} catch {}
  } else if(el.name==='reflections'){
    const value=el.checked?'on':'off'
    document.documentElement.dataset.reflections=value
    try {localStorage.setItem('space-reflections',value)} catch {}
    if(scene&&mode==='walk')refreshView()
  } else if (el.id==='room-select') {
    if(mode==='walk'){
      const target=el.value
      selected=null
      refreshRoom()
      scene?.enter(target)
      return
    }
    room=el.value;selected=null
    scene?.enter(room)
    refreshRoom()
  } else if (el.id==='furniture') selectItem(el.value,true)
  else if(el.id==='part'){
    productFocus=el.value
    scene?.detail(productFocus)
    refreshRoom()
    $('#part')?.focus({preventScroll:true})
  }
  else if(el.id==='swap'){
    const active=$('[data-restore-item]')?.dataset.restoreItem
    swap(el.value||active,!el.value)
  }
  else if (['priority','shop-room','pickup','reuse'].includes(el.id)) {
    const reuse=$('#reuse')?.checked&&(el.id==='reuse'||el.id==='shop-room')
    filters={room:$('#shop-room').value,focus:null,priority:!reuse&&$('#priority').checked,pickup:!reuse&&$('#pickup').checked,...reuse?{reuse:true}:{}}
    refreshView()
    if(reuse)for(const node of document.querySelectorAll('[data-variants]'))disclose(node,true)
    $('#'+el.id)?.focus({preventScroll:true})
  } else if (el.matches('.amount')) {
    const value=el.value.trim().replace(',','.')
    if (value && (!/^\d{1,7}(?:\.\d{1,2})?$/.test(value) || Number(value)>1000000)) {
      notice('Bitte einen Betrag mit höchstens zwei Nachkommastellen eintragen.',true)
      el.value=el.defaultValue
      return
    }
    const cents=value?Math.round(Number(value)*100):null
    let next
    if (el.dataset.price) {
      const prices={...state.prices}
      if (cents===null) delete prices[el.dataset.price]
      else prices[el.dataset.price]=cents
      next={...state,prices}
    } else next={...state,[el.id]:cents}
    if(commit(next,{refresh:false}))updateAmounts(plan,state,el)
    else el.value=el.defaultValue
  }
})
document.addEventListener('keydown',e=>{
  if(visiting)return
  if(e.key==='Enter'&&e.target.matches('.amount')) e.target.blur()
  if(e.key==='Escape'&&inRoom()&&selected&&!modal.open&&!document.pointerLockElement&&!document.body.classList.contains('immersive')){
    e.preventDefault()
    action('unselect')
  }
})
try {
  if(localStorage.getItem('space-reflections')==='off')document.documentElement.dataset.reflections='off'
  const preference=localStorage.getItem('space-surface')
  if(['glass','solid'].includes(preference))document.documentElement.dataset.surface=preference
}catch{}
const publicId=location.pathname.match(/^\/show-([a-f0-9-]{36})$/)?.[1]
if(publicId&&!demo)anonymousView(root,publicId,visit).then(v=>{visiting=v})
else start().catch(e=>{
  const lost=!plan&&(e instanceof TypeError||e.name==='TimeoutError')
  const message=lost?'Verbindung unterbrochen. Bitte öffne die Planung erneut.':e.message
  root.innerHTML=cover(false,e.status===403?'Der Link ist ungültig oder abgelaufen.':message)
})
