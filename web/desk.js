import {sprite,wallpaper} from './pixels.js'
import {league} from './match.js'
import {workshop,town} from './strategy.js'

const programs=[league,workshop,town]
const pad=value=>String(value).padStart(2,'0')
const clock=seconds=>pad(Math.floor(seconds/60))+':'+pad(seconds%60)
const tool=(key,label,icon)=>`<button type="button" class="pc-tool" data-pc="${key}" title="${label}" aria-label="${label}">${sprite(icon)}</button>`

function tones(){
  let context,volume
  const stop=()=>{
    if(!context)return
    volume.gain.value=0
    context.close().catch(()=>{})
    context=volume=null
  }
  const play=kind=>{
    if(!context||context.state!=='running')return
    const tune={hit:[132],goal:[330,495,660],end:[523,392,262],buy:[440,556],load:[294,349]}[kind]
    if(!tune)return
    tune.forEach((hz,i)=>{
      const start=context.currentTime+i*.088
      const voice=context.createOscillator(),gain=context.createGain()
      voice.type=kind==='hit'?'triangle':'square'
      voice.frequency.setValueAtTime(hz,start)
      const length=kind==='hit'?.065:.13
      gain.gain.setValueAtTime(.42,start)
      gain.gain.exponentialRampToValueAtTime(.0001,start+length)
      voice.connect(gain);gain.connect(volume)
      voice.start(start);voice.stop(start+length)
    })
  }
  function toggle(){
    if(context){stop();return false}
    if(!globalThis.AudioContext)return false
    try{
      context=new AudioContext()
      volume=context.createGain()
      volume.gain.value=.12
      volume.connect(context.destination)
      context.resume().then(()=>play('load')).catch(stop)
      return true
    }catch{stop();return false}
  }
  return {toggle,stop,play}
}

export function desktop(root,onExit){
  const events=new AbortController(),{signal}=events
  const panel=document.createElement('dialog')
  panel.className='retro'
  panel.setAttribute('aria-label','Schreibtisch-PC')
  root.append(panel)
  const sound=tones()
  const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal})
  const get=selector=>panel.querySelector(selector)
  const control=action=>get('[data-pc="'+action+'"]')
  const muted=()=>{
    sound.stop()
    const mute=control('sound')
    if(mute){
      mute.innerHTML=sprite('silent')
      mute.setAttribute('aria-pressed','false')
      mute.setAttribute('aria-label','Ton einschalten')
      mute.title='Ton einschalten'
    }
  }
  let release,frame,app,session,active,phase,previous,steps,elapsed,stage
  function unload(){
    cancelAnimationFrame(frame)
    active?.dispose?.()
    release?.abort()
    release=null
    active=null
    muted()
  }
  function exit(){
    if(signal.aborted)return
    events.abort()
    unload()
    panel.close()
    panel.remove()
    onExit()
  }
  function home(){
    unload()
    phase='home'
    panel.dataset.screen=phase
    panel.innerHTML=`<div class="pc-bureau">
      <canvas class="pc-sunset" aria-hidden="true"></canvas>
      <div class="pc-icons">${programs.map(p=>`<button type="button" data-pc="${p.id}">${sprite(p.id)}<span>${p.title}</span></button>`).join('')}</div>
      <div class="pc-dock">
        <button type="button" data-pc="exit">${sprite('exit')} Zurück ins Zimmer</button>
        <span>Schreibtisch</span><time></time>
      </div>
    </div>`
    wallpaper(get('.pc-sunset'))
    get('time').textContent=new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})
    control(app?.id??programs[0].id).focus({preventScroll:true})
  }
  function resume(){
    if(!['paused','ready'].includes(phase)||document.hidden)return
    stage.hidden=true
    get('.pc-world').inert=false
    phase='playing'
    control('pause').disabled=false
    panel.dataset.screen=phase
    get('canvas').focus({preventScroll:true})
    previous=performance.now()
    frame=requestAnimationFrame(loop)
  }
  function overlay(title,subject,action,label){
    stage.hidden=false
    get('.pc-world').inert=true
    stage.innerHTML=`<div class="pc-paper"><h2>${title}</h2><p>${subject}</p>
      <div class="pc-decide"><button type="button" data-pc="${action}">${label}</button><button type="button" data-pc="home">Zum Desktop</button></div></div>`
    control(action).focus({preventScroll:true})
  }
  function pause(){
    if(phase!=='playing')return
    cancelAnimationFrame(frame)
    phase='paused'
    panel.dataset.screen=phase
    muted()
    active.reset()
    control('pause').disabled=true
    overlay('Pause',app.instructions(),'resume','Weiterspielen')
  }
  function finish(){
    phase='done'
    panel.dataset.screen=phase
    control('pause').disabled=true
    active.reset()
    const [title,message]=app.result(session)
    overlay(title,message,'again','Noch eine Runde')
  }
  function loop(now){
    if(phase!=='playing')return
    steps+=Math.min(.2,Math.max(0,(now-previous)/1000))
    previous=now
    while(steps>=1/60&&!session.done){
      active.step()
      if(session.sound)sound.play(session.sound)
      steps-=1/60
    }
    const seconds=Math.ceil(session.left/60)
    if(seconds!==elapsed){
      elapsed=seconds
      get('.pc-time').textContent=clock(seconds)
    }
    active.draw()
    if(session.done)return finish()
    frame=requestAnimationFrame(loop)
  }
  function launch(program){
    unload()
    release=new AbortController()
    app=program
    phase='ready'
    session=app.start()
    panel.dataset.screen=phase
    panel.innerHTML=`<div class="pc-window">
      <div class="pc-title">${sprite(app.id)}<h1>${app.title}</h1>
        ${tool('sound','Ton einschalten','silent')}${tool('pause','Pause','pause')}${tool('exit','Zurück ins Zimmer','close')}</div>
      <div class="pc-hud"><time class="pc-time"></time>${app.hud}</div>
      <div class="pc-world ${app.id}">${app.playfield}</div>
      <div class="pc-overlay"></div>
    </div>`
    stage=get('.pc-overlay')
    const canvas=get('canvas')
    const on=(target,type,fn)=>target.addEventListener(type,fn,{signal:release.signal})
    const playing=()=>phase==='playing'
    active=app.mount({session,get,canvas,on,playing})
    if(!globalThis.AudioContext)control('sound').disabled=true
    control('sound').setAttribute('aria-pressed','false')
    steps=elapsed=0
    control('pause').disabled=true
    get('.pc-time').textContent=clock(session.left/60)
    active.draw()
    overlay(app.title,app.instructions(),'resume',app.cue)
  }
  const suspend=()=>{pause();muted()}
  listen(window,'blur',suspend)
  listen(window,'pagehide',exit)
  listen(window,'resize',()=>active?.draw())
  listen(document,'visibilitychange',()=>{if(document.hidden)suspend()})
  listen(panel,'cancel',e=>{e.preventDefault();exit()})
  listen(panel,'close',exit)
  listen(window,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation()
      exit()
    }else if(active&&e.code==='KeyP'&&!e.repeat){
      e.preventDefault()
      if(phase==='paused')resume()
      else pause()
    }else if(phase==='playing'&&active?.key(e.code,true,e.repeat)){
      e.preventDefault()
    }
  },{capture:true})
  listen(window,'keyup',e=>{
    if(phase==='playing'&&active?.key(e.code,false,false))e.preventDefault()
  },{capture:true})
  listen(panel,'click',e=>{
    const action=e.target.closest('button[data-pc]')?.dataset.pc
    if(!action)return
    if(action==='exit')return exit()
    if(action==='home')return home()
    if(action==='pause')return pause()
    if(action==='resume')return resume()
    if(action==='again'){launch(app);return resume()}
    if(action==='sound'){
      const audible=sound.toggle()
      const label=audible?'Ton ausschalten':'Ton einschalten'
      const button=control('sound')
      button.setAttribute('aria-pressed',String(audible))
      button.setAttribute('aria-label',label)
      button.innerHTML=sprite(audible?'sound':'silent')
      button.title=label
      return
    }
    const program=programs.find(p=>p.id===action)
    if(program)launch(program)
  })
  panel.showModal()
  home()
  return exit
}
