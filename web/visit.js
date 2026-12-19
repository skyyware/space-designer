import {initial} from '../src/plan.mjs'
import {firstWorkspace} from '../src/workspace.mjs'
import {icon,esc} from './ui.js'
import {planMap} from './plan-view.js'

export function visit(root,plan,first,fetchScene,close){
  const events=new AbortController()
  const {signal}=events
  const working=firstWorkspace(plan,{portrait:innerHeight>innerWidth})
  let view=working.view,room=working.room,mode='walk',scene,timer,deadline,round=0,mount=0
  let latest=first,design={...initial(plan),...first.design}
  const preview=first.mode==='preview'
  const status=first.mode==='live'?'Live':preview?'Privat':'Momentaufnahme'
  root.dataset.page='visit'
  root.innerHTML=`<main class="room visiting" aria-label="Rundgang">
    <div class="viewport walk" id="viewport"></div>
    <div class="visit-bar">
      <div class="glass visit-person"><strong>${esc(first.name)}</strong><small>${status}${close&&first.mode!=='snapshot'?' · Nur ansehen':''}</small></div>
      ${close?`<button class="glass back-home">${preview?'Weiter':icon('reset',16)+' Mein Entwurf'}</button>`:''}
    </div>
    <div class="room-foot">
      <div class="switcher glass">
        ${[['walk','eye','Begehen'],['model','room','Modell'],['map','map','Grundriss']].map(([key,i,label])=>`<button type="button" data-visit-mode="${key}" aria-label="${label}">${icon(i,16)}<span>${label}</span></button>`).join('')}
      </div>
    </div>
  </main>`
  const host=root.querySelector('#viewport')
  const main=root.querySelector('main')
  const controls=[...main.querySelectorAll('[data-visit-mode]')]
  function stop(){
    if(signal.aborted)return
    events.abort()
    clearTimeout(timer)
    clearTimeout(deadline)
    scene?.dispose()
    scene=null
    root.replaceChildren()
  }
  function finish(message=''){
    if(signal.aborted)return
    stop()
    if(close)close(message)
    else root.innerHTML=`<main class="closed-visit"><h1>${esc(message)}</h1></main>`
  }
  function map(){
    host.innerHTML=planMap(plan,design,null,room,false,true)
  }
  async function render(next){
    const token=++mount
    if(scene){
      view={...scene.capture(),pointer:false,immersive:false}
      scene.dispose()
      scene=null
    }
    mode=next
    for(const button of controls){
      const on=button.dataset.visitMode===mode
      button.classList.toggle('current',on)
      button.setAttribute('aria-pressed',String(on))
    }
    main.dataset.version=String(latest.version)
    host.className='viewport '+mode
    if(mode==='map')return map()
    host.innerHTML='<div class="loading">3D wird geladen …</div>'
    try{
      const {createWalk}=await import('./walk.js')
      if(signal.aborted||token!==mount)return
      scene=createWalk(host,plan,design,mode,room,{
        readOnly:true,pick:()=>{},view:()=>{},notice:()=>{},activeRoom:()=>room,
        room:id=>{room=id},lost:()=>{if(!signal.aborted&&token===mount)render('map')}
      },view)
    }catch{
      if(!signal.aborted&&token===mount)render('map')
    }
  }
  async function check(){
    const token=++round
    clearTimeout(timer)
    clearTimeout(deadline)
    if(document.hidden||signal.aborted)return
    deadline=setTimeout(()=>finish('Freigabe nicht erreichbar.'),7000)
    try{
      const other=await fetchScene()
      if(signal.aborted||token!==round)return
      clearTimeout(deadline)
      if(other.id!==latest.id||other.version<latest.version)return finish('Freigabe beendet.')
      if(other.version!==latest.version){
        latest=other
        design={...initial(plan),...other.design}
        if(mode==='map')map()
        else scene?.update(design)
        main.dataset.version=String(latest.version)
      }
      main.style.visibility=''
      timer=setTimeout(check,2200)
    }catch(e){
      if(!signal.aborted&&token===round)finish(e.status===404?'Freigabe beendet.':'Freigabe nicht erreichbar.')
    }
  }
  function suspend(){
    round++
    clearTimeout(timer)
    clearTimeout(deadline)
    main.style.visibility='hidden'
  }
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():check(),{signal})
  window.addEventListener('pagehide',suspend,{signal})
  window.addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden)check()},{signal})
  main.querySelector('.back-home')?.addEventListener('click',()=>finish(),{signal})
  for(const button of controls)button.addEventListener('click',()=>{
    if(button.dataset.visitMode!==mode)render(button.dataset.visitMode)
  },{signal})
  if(close)window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.defaultPrevented&&!host.classList.contains('expanded')&&!document.pointerLockElement)finish(preview?'Vorschau beendet.':'')
  },{signal})
  render(mode)
  if(document.hidden)suspend()
  else timer=setTimeout(check,2200)
  return {stop}
}
