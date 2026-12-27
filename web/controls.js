import {icon,esc} from './ui.js'
import {edge,footprints,horizontal} from '../src/plan.mjs'

export function controls(host,canvas,player,walk,handlers){
  const events=new AbortController()
  const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal:events.signal})
  const keys=new Set(),pointers=new Map()
  const hud=document.createElement('div')
  hud.className='controls'
  hud.innerHTML='<div class="tools">'+
    (handlers.photo?'<div class="photo-tools glass"><button data-trip="photo" aria-keyshortcuts="P" title="Foto aufnehmen (P)" aria-label="Foto aufnehmen">'+icon('camera',22)+'</button>'+
    (handlers.album?'<button data-trip="album" title="Album" aria-label="Album öffnen">'+icon('album',19)+'</button>':'')+'</div>':'')+
    (walk?'<button data-trip="map" aria-label="Minikarte" title="Minikarte" aria-pressed="false">'+icon('map')+'</button><button data-trip="light" title="Licht wechseln" aria-label="Licht wechseln, aktuell Abend">'+icon('sun')+'<span>Abend</span></button>':'<button data-trip="all">Alles zeigen</button>'+
      '<button data-trip="closer" aria-label="Vergrößern" title="Vergrößern">'+icon('plus')+'</button>'+
      '<button data-trip="farther" aria-label="Verkleinern" title="Verkleinern">'+icon('minus')+'</button>')+
    '<button data-trip="expand" title="Vollbild" aria-label="Vollbild">'+icon('expand')+'</button></div>'+
    (walk?'<div class="location" hidden><canvas width="336" height="230" aria-label="Position und Blickrichtung im Grundriss"></canvas><span></span></div>'+
      '<div class="stick" role="group" aria-label="Gehen"><i></i></div>'+
      '<button data-trip="fast" class="fast">Laufen</button>'+
      '<div class="stand" hidden><button data-trip="stand">Aufstehen</button>'+
      (handlers.computer?'<button data-trip="desk" aria-keyshortcuts="G" title="PC öffnen (G)" hidden>PC öffnen</button>':'')+'</div>'+
      '<button data-trip="stop" class="stop" hidden></button>'+
      '<button data-trip="look" class="mouse-look" title="Freier Blick mit der Maus" aria-label="Freier Blick mit der Maus" hidden>'+icon('pointer')+'</button>'+
      '<div class="aim" hidden></div><div class="target" hidden></div>':'')
  host.append(hud)
  canvas.tabIndex=0
  const find=name=>hud.querySelector('[data-trip="'+name+'"]')
  const map=hud.querySelector('.location'),ctx=map?.querySelector('canvas').getContext('2d')
  const stick=hud.querySelector('.stick')
  let stickId=null,forward=0,right=0,fast=false,over=null
  const stop=()=>{
    keys.clear();pointers.clear();fast=false
    forward=right=0;stickId=null
    if(stick)stick.querySelector('i').style.transform=''
    player.stop()
  }
  const lock=()=>document.pointerLockElement===canvas
  const unlock=()=>{if(lock())document.exitPointerLock()}
  const focus=()=>canvas.focus({preventScroll:true})
  const immersive=host.closest('#app')
  function setExpanded(active){
    host.classList.toggle('expanded',active)
    document.body.classList.toggle('immersive',active)
    find('expand').setAttribute('aria-label',active?'Vollbild beenden':'Vollbild')
    find('expand').title=find('expand').getAttribute('aria-label')
    find('expand').innerHTML=icon(active?'close':'expand')
    stop()
    if(!active){offer.remove();unlock()}
    handlers.resize()
    focus()
  }
  function expand(){
    const active=!host.classList.contains('expanded')
    setExpanded(active)
    if(active && document.fullscreenEnabled && !document.fullscreenElement){
      immersive.requestFullscreen({navigationUI:'hide'}).catch(()=>{})
    }else if(!active && document.fullscreenElement===immersive){
      document.exitFullscreen().catch(()=>{})
    }
  }
  listen(document,'fullscreenchange',()=>{
    if(document.fullscreenElement||!host.classList.contains('expanded'))return
    stop()
    handlers.resize()
    offerResume(false)
  })
  function hover(item){
    if(!walk||item?.id===over?.id)return
    over=item
    const hint=hud.querySelector('.target')
    hint.hidden=!item
    hint.innerHTML=item?esc(item.label)+' <kbd>E</kbd>':''
    canvas.classList.toggle('can-pick',!!item)
  }
  listen(find('expand'),'click',expand)
  if(handlers.photo)listen(find('photo'),'click',()=>{unlock();handlers.photo();stop()})
  if(handlers.album)listen(find('album'),'click',()=>{unlock();stop();handlers.album()})
  const offer=document.createElement('button')
  offer.className='resume'
  offer.textContent='Fortsetzen'
  let resumePointer=false
  function offerResume(pointer){
    resumePointer=pointer
    offer.title=pointer?'Maussteuerung fortsetzen':'Vollbild fortsetzen'
    hud.append(offer)
  }
  listen(offer,'click',()=>{
    if(host.classList.contains('expanded')&&document.fullscreenEnabled&&!document.fullscreenElement){
      immersive.requestFullscreen({navigationUI:'hide'}).catch(()=>{})
    }
    if(resumePointer&&walk)find('look')?.click()
    offer.remove()
    focus()
  })
  listen(host,'pointerdown',e=>{if(e.target!==offer)offer.remove()})
  listen(host,'keydown',e=>{if(e.key==='Escape')offer.remove()})
  function resume(view){
    if(walk&&view.minimap){
      map.hidden=false
      find('map').setAttribute('aria-pressed','true')
    }
    if(view.immersive)setExpanded(true)
    if(view.immersive||view.pointer)offerResume(view.pointer)
  }
  if(walk){
    find('light').querySelector('span').textContent=handlers.lightName
    find('light').setAttribute('aria-label','Licht wechseln, aktuell '+handlers.lightName)
    const showMap=enabled=>{
      map.hidden=!enabled
      find('map').setAttribute('aria-pressed',String(enabled))
      focus()
    }
    listen(find('map'),'click',()=>showMap(map.hidden))
    listen(find('light'),'click',()=>{
      const light=handlers.light()
      find('light').querySelector('span').textContent=light
      find('light').setAttribute('aria-label','Licht wechseln, aktuell '+light)
      focus()
    })
    if(handlers.computer)listen(find('desk'),'click',()=>{unlock();stop();handlers.play()})
    listen(find('stand'),'click',()=>{handlers.stand();focus()})
    listen(find('stop'),'click',()=>{stop();focus()})
    const mouse=find('look')
    hud.querySelector('.tools').append(mouse)
    if(canvas.requestPointerLock&&matchMedia('(pointer:fine)').matches){
      mouse.hidden=false
      listen(mouse,'click',async()=>{
        focus()
        try{await canvas.requestPointerLock()}catch{mouse.hidden=true}
      })
      listen(document,'pointerlockerror',()=>{mouse.hidden=true})
      listen(document,'pointerlockchange',()=>{
        stop()
        mouse.hidden=lock()
        hud.querySelector('.aim').hidden=!lock()
        hover(null)
      })
      listen(document,'mousemove',e=>{if(lock())handlers.look(e.movementX*.00235,e.movementY*.00235)})
    }
    function point(e){
      if(stickId!==e.pointerId)return
      const r=stick.getBoundingClientRect()
      const dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2
      const scale=Math.max(r.width*.32,Math.hypot(dx,dy))
      right=dx/scale;forward=-dy/scale
      stick.querySelector('i').style.transform='translate('+right*31+'px,'+-forward*31+'px)'
    }
    listen(stick,'pointerdown',e=>{
      if(stickId!==null)return
      stickId=e.pointerId
      stick.setPointerCapture(stickId)
      point(e)
    })
    listen(stick,'pointermove',point)
    listen(stick,'lostpointercapture',()=>{stickId=null;forward=right=0;stick.querySelector('i').style.transform=''})
    listen(find('fast'),'pointerdown',e=>{fast=true;e.currentTarget.setPointerCapture(e.pointerId)})
    listen(find('fast'),'lostpointercapture',()=>fast=false)
  }else{
    find('all').hidden=handlers.rooms.length<2
    listen(find('all'),'click',()=>handlers.all())
    listen(find('closer'),'click',()=>handlers.scale(1.25))
    listen(find('farther'),'click',()=>handlers.scale(.8))
  }
  const codes={ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d',KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',KeyQ:'left',KeyR:'right',PageUp:'up',PageDown:'down',ShiftLeft:'run',ShiftRight:'run'}
  listen(window,'keydown',e=>{
    if(document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey||e.target.closest('input,select,textarea,[contenteditable]'))return
    if(e.defaultPrevented)return
    if(e.key==='Escape'&&player.destination){e.preventDefault();return stop()}
    if(e.key==='Escape'&&host.classList.contains('expanded')&&!lock()){e.preventDefault();return expand()}
    if(e.code==='KeyF'&&!e.repeat)return expand()
    if(handlers.photo&&e.code==='KeyP'&&!e.repeat){e.preventDefault();return find('photo').click()}
    if(!walk){
      const direction={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.08],ArrowDown:[0,.08]}[e.code]
      if(direction){e.preventDefault();handlers.look(...direction)}
      if(['+','-','='].includes(e.key)){e.preventDefault();handlers.scale(e.key==='-'?.8:1.25)}
      return
    }
    if(e.code==='KeyG'&&handlers.computer&&player.seated===handlers.computer.seat&&!e.repeat)return find('desk').click()
    if(e.code==='Home'&&!e.repeat){e.preventDefault();stop();handlers.reset();return focus()}
    if(e.code==='KeyM'&&!e.repeat)return find('map').click()
    if(e.code==='KeyE'&&!e.repeat){
      if(player.seated)return handlers.stand()
      const target=over??handlers.target({x:0,y:0})
      if(target){unlock();handlers.select(target.id)}
      return
    }
    if(!Object.hasOwn(codes,e.code))return
    e.preventDefault()
    keys.add(codes[e.code])
  })
  listen(window,'keyup',e=>keys.delete(codes[e.code]))
  listen(window,'blur',stop)
  listen(document,'visibilitychange',stop)
  const distance=()=>{const [a,b]=pointers.values();return b?Math.hypot(a.x-b.x,a.y-b.y):0}
  const point=e=>{
    if(lock())return {x:0,y:0}
    const r=canvas.getBoundingClientRect()
    return {x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height}
  }
  listen(canvas,'pointerdown',e=>{
    focus()
    if(lock())return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0})
  })
  let lastHover=-Infinity
  listen(canvas,'pointerleave',()=>{if(!lock())hover(null)})
  listen(canvas,'pointermove',e=>{
    if(lock())return
    const p=pointers.get(e.pointerId)
    if(!p){
      if(walk&&e.pointerType==='mouse'&&e.timeStamp-lastHover>45){
        hover(handlers.target(point(e)))
        lastHover=e.timeStamp
      }
      return
    }
    hover(null)
    const before=distance(),dx=e.clientX-p.x,dy=e.clientY-p.y
    p.x=e.clientX;p.y=e.clientY;p.moved+=Math.hypot(dx,dy)
    if(before){
      if(!walk)handlers.scale(distance()/before)
      for(const q of pointers.values())q.moved=10
      return
    }
    const touch=e.pointerType==='touch'
    handlers.look(dx*(touch?.007:.005),dy*(touch?.005:.004))
  })
  listen(canvas,'pointerup',e=>{
    const p=pointers.get(e.pointerId)
    pointers.delete(e.pointerId)
    if(!lock()&&(!p||p.moved>6))return
    const target=handlers.target(point(e))
    if(target)unlock()
    handlers.select(target?.id)
  })
  listen(canvas,'pointercancel',e=>pointers.delete(e.pointerId))
  listen(canvas,'touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false})
  if(!walk)listen(canvas,'wheel',e=>{e.preventDefault();handlers.scale(Math.exp(-e.deltaY*.001))},{passive:false})
  function paintMap(){
    const areas=handlers.rooms
    const x=Math.min(...areas.map(r=>r.x)),z=Math.min(...areas.map(r=>r.y))
    const w=Math.max(...areas.map(r=>r.x+r.w))-x,d=Math.max(...areas.map(r=>r.y+r.d))-z
    const scale=Math.min(298/w,194/d)
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,336,230)
    ctx.translate(168,115)
    ctx.scale(scale,scale)
    ctx.translate(-x-w/2,-z-d/2)
    for(const r of areas){
      ctx.fillStyle=r.id===player.room?'#f7e4c7':'#9eaaa5'
      ctx.fillRect(r.x,r.y,r.w,r.d)
      ctx.strokeStyle='#273234'
      ctx.lineWidth=3/scale
      ctx.strokeRect(r.x,r.y,r.w,r.d)
    }
    for(const op of handlers.openings){
      if(!op.to||op.kind==='window')continue
      const {line,start}=edge(areas.find(r=>r.id===op.room),op.wall)
      const x=start+op.start
      const width=5/scale
      ctx.fillStyle='#f7e4c7'
      if(horizontal(op.wall))ctx.fillRect(x,line-width/2,op.width,width)
      else ctx.fillRect(line-width/2,x,width,op.width)
    }
    ctx.fillStyle='#62584d99'
    for(const f of handlers.items())for(const a of footprints(f)){
      ctx.fillRect(a.x,a.y,a.w,a.d)
    }
    ctx.translate(player.x,player.z)
    ctx.rotate(-player.yaw)
    ctx.scale(1/scale,1/scale)
    ctx.fillStyle='#dd4c19'
    ctx.strokeStyle='#fff'
    ctx.lineWidth=2.3
    ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(12,13);ctx.lineTo(0,8);ctx.lineTo(-12,13);ctx.closePath();ctx.fill();ctx.stroke()
    const label=areas.find(r=>r.id===player.room)?.label||''
    if(map.querySelector('span').textContent!==label)map.querySelector('span').textContent=label
  }
  let mapAt=-Infinity,lastSeat,lastDestination
  function display(now){
    if(!walk)return
    if(lastSeat!==player.seated){
      find('stand').parentElement.hidden=!player.seated
      if(handlers.computer)find('desk').hidden=player.seated!==handlers.computer.seat
      find('fast').hidden=stick.hidden=!!player.seated
      lastSeat=player.seated
    }
    if(lastDestination!==player.destination){
      lastDestination=player.destination
      find('stop').hidden=!lastDestination
      find('stop').textContent=lastDestination?'Stopp · '+handlers.rooms.find(r=>r.id===lastDestination).label:''
    }
    if(!map.hidden&&now-mapAt>48){paintMap();mapAt=now}
    if(lock()&&now-lastHover>80){hover(handlers.target({x:0,y:0}));lastHover=now}
  }
  const input=()=>({
    forward:forward+Number(keys.has('w'))-Number(keys.has('s')),
    right:right+Number(keys.has('d'))-Number(keys.has('a')),
    turn:Number(keys.has('right'))-Number(keys.has('left')),
    pitch:Number(keys.has('down'))-Number(keys.has('up')),
    run:fast||keys.has('run')
  })
  display(0)
  const capture=()=>({minimap:walk&&!map.hidden,immersive:host.classList.contains('expanded'),pointer:lock()})
  return {stop,input,display,hover,capture,resume,scope(room,subject){
    find('all').hidden=!subject&&handlers.rooms.length<2
    find('all').textContent=subject?'Raum':room===null?'Einzelraum':'Alles zeigen'
  },dispose(){
    document.body.classList.remove('immersive')
    if(document.fullscreenElement===immersive)document.exitFullscreen().catch(()=>{})
    unlock()
    events.abort()
    hud.remove()
  }}
}
