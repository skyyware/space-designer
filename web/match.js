import {kickoff,drive,stick} from './league.js'
import {pitchPainter} from './pitch.js'
import {sprite} from './pixels.js'

const directions={
  ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],
  ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]
}

function mount({session:g,get,canvas,on,playing}){
  const pitch=pitchPainter(canvas)
  const area=get('.pc-world')
  const dpad=get('.pc-drive'),knob=dpad.firstElementChild,gas=get('.pc-nitro')
  const goal=get('.pc-goal'),score=get('.pc-score'),gauge=get('.pc-power')
  const keys=new Set()
  let steer,throttle,dx=0,dy=0,vertical=false,lastScore,remaining,show
  function key(code,pressed){
    if(!Object.hasOwn(directions,code)&&code!=='Space')return false
    if(pressed)keys.add(code)
    else keys.delete(code)
    return true
  }
  function move(e){
    if(e.pointerId!==steer||!playing())return
    const box=dpad.getBoundingClientRect()
    const size=box.width*.36
    const input=stick((e.clientX-box.x-box.width/2)/size,(e.clientY-box.y-box.height/2)/size)
    dx=input.x;dy=input.y
    knob.style.transform=`translate(${dx*size}px,${dy*size}px)`
  }
  on(dpad,'pointerdown',e=>{
    if(!playing()||steer!=null||e.button!==0)return
    e.preventDefault()
    dpad.setPointerCapture(e.pointerId)
    steer=e.pointerId
    move(e)
  })
  on(dpad,'pointermove',move)
  on(gas,'pointerdown',e=>{
    if(!playing()||throttle!=null||e.button!==0)return
    e.preventDefault()
    gas.setPointerCapture(e.pointerId)
    throttle=e.pointerId
  })
  const stop=()=>{dx=dy=0;steer=null;knob.style.transform=''}
  for(const event of ['pointercancel','lostpointercapture','pointerup']){
    on(dpad,event,e=>{if(steer===e.pointerId)stop()})
    on(gas,event,e=>{if(throttle===e.pointerId)throttle=null})
  }
  function reset(){
    keys.clear()
    stop()
    throttle=null
    gas.classList.remove('firing')
  }
  const step=()=>{
    let x=dx,y=dy
    for(const k of keys){
      if(!directions[k])continue
      x+=directions[k][0];y+=directions[k][1]
    }
    const input=stick(x,y,vertical)
    drive(g,{...input,boost:keys.has('Space')||throttle!=null})
  }
  const field=get('.pc-pitch')
  function fit(){
    const available=field.getBoundingClientRect()
    vertical=available.width<available.height
    const aspect=vertical?422/736:736/422
    const width=Math.min(available.width,available.height*aspect)
    canvas.style.width=width+'px'
    canvas.style.height=(width/aspect)+'px'
  }
  const observer=new ResizeObserver(()=>{fit();pitch(g,vertical)})
  observer.observe(field)
  let flip
  function draw(){
    const narrow=area.clientWidth<area.clientHeight
    if(flip!==narrow){flip=narrow;fit()}
    const number=g.score.join(' : ')
    if(lastScore!==number){
      lastScore=number
      score.textContent=number
    }
    if(show!==!!g.hold){
      show=!!g.hold
      goal.hidden=!show
      goal.textContent=g.scorer===0?'Tor!':'Gegentor'
    }
    const amount=Math.round(100*g.car.boost)
    if(remaining!==amount){
      remaining=amount
      gauge.setAttribute('aria-valuenow',String(amount))
      gauge.style.setProperty('--charge',amount+'%')
    }
    gas.classList.toggle('firing',g.car.firing&&playing())
    pitch(g,vertical)
  }
  return {step,draw,key,reset,dispose:()=>observer.disconnect()}
}

export const league={
  id:'league',title:'Raketenliga Kreisklasse',cue:'Anpfiff',start:kickoff,mount,
  instructions:()=>matchMedia('(pointer:coarse)').matches?
    'Schieß den Ball ins orange Tor. Lenke das türkise Auto mit dem linken Daumen. Halte Boost für mehr Tempo. 75 Sekunden.':
    'Schieß den Ball ins orange Tor. Lenke mit WASD oder den Pfeiltasten. Halte die Leertaste für den Boost. 75 Sekunden.',
  result:({score:[a,b]})=>[a===b?'Unentschieden':a>b?'Heimsieg!':'Auswärtssieg',a+' : '+b+' nach 75 Sekunden'],
  hud:'<div class="pc-team">Du</div><strong class="pc-score" role="status"></strong><div class="pc-team away">Gäste</div>',
  playfield:`<div class="pc-pitch"><canvas tabindex="0" aria-label="Autofußball, türkis gegen orange"></canvas>
    <strong class="pc-goal" hidden></strong></div>
    <div class="pc-drive" role="group" aria-label="Auto steuern"><i></i></div>
    <button type="button" class="pc-nitro" aria-label="Boost" aria-keyshortcuts="Space">
      ${sprite('boost')}<span>Boost</span><span class="pc-power" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" aria-label="Boost verfügbar"></span>
    </button>`
}
