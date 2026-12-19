import * as T from 'three'
import {explore} from '../src/world.mjs'
import {studio} from './studio.js'
import {decisions,items,targets} from '../src/plan.mjs'
import {interior,cutaway} from './interior.js'
import {controls} from './controls.js'
import {optics,overviewFrame,overviewSpace} from './optics.js'
import {ambientField,vanity} from './light.js'
export {sketches} from './products.js'

const clamp=T.MathUtils.clamp
export function createWalk(host,plan,state,mode,room,events,view={}){
  const walk=mode==='walk',renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  const canvas=renderer.domElement,scene=new T.Scene(),camera=new T.PerspectiveCamera(walk?73:51,1,walk?2.5:12,22000)
  const player=explore(plan,state,view.pose),house=new T.Group(),ray=new T.Raycaster()
  let dirty=true,invalid=true,disposed=false,pickRoots,current=null,travel=null,settling=false
  let zoom=1,angle,tilt,frame,space,panel,modelRoom=null,subject=null
  let lastRoom=player.room,previous=0,day=view.day??0
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const maxRatio=Math.min(1.65,devicePixelRatio)
  let ratio=maxRatio,activeRatio=maxRatio,lastMotion=-Infinity
  canvas.dataset.render=mode
  canvas.setAttribute('aria-label',walk?'3D-Rundgang':'Drehbares Modell')
  host.replaceChildren(canvas)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  scene.background=new T.Color(walk?0xcbdfe6:0xeee9df)
  const sun=new T.DirectionalLight(),fill=new T.HemisphereLight(),direction=new T.Vector3()
  const light=walk?new T.AmbientLight(0xffdfbd,.31):new T.AmbientLight(0xfff0d7,.54)
  sun.castShadow=true
  const shadowSize=matchMedia('(pointer:coarse)').matches?1024:2048
  sun.shadow.mapSize.set(shadowSize,shadowSize)
  sun.shadow.normalBias=.64
  sun.shadow.bias=-.000075
  sun.shadow.radius=4
  scene.add(sun,sun.target,fill,light,house)
  const overhead=new T.PointLight(0xffdaae,0,510,2)
  const practical=new T.PointLight(0xffbc79,0,288,2)
  scene.add(overhead,practical)
  const lens=optics(renderer,scene,camera,walk)
  let detailAt=performance.now()+240
  const s=studio(scene,()=>{dirty=true;detailAt=performance.now()+170})
  const field=walk&&ambientField(scene,s)
  const mirror=walk&&document.documentElement.dataset.reflections!=='off'&&renderer.extensions.has('EXT_color_buffer_float')?
    vanity(camera,scene,s,shadowSize/4,plan.figure,player):null
  const marker=new T.Group()
  const brass=s.keep(new T.MeshBasicMaterial({color:0xff9a62,depthWrite:false}))
  for(const a of [-1,1])for(const b of [-1,1]){
    s.box(marker,brass,a*.44,0,b*.5,.135,.85,.016)
    s.box(marker,brass,a*.5,0,b*.44,.012,.85,.128)
  }
  marker.traverse(m=>{m.castShadow=false;m.receiveShadow=false})
  marker.visible=false
  scene.add(marker)
  function lighting(){
    const [name,sky,ground,beam,intensity,exposure,background]=[
      ['Abend',0xd8e7ff,0xc49776,0xffc683,4.35,.86,0xfff3df],
      ['Tag',0xd6edff,0xedd2b5,0xfff0d8,3.66,.97,0xe2ecf2],
      ['Dämmerung',0x818eda,0xc57a76,0xff895d,.72,.83,0x777589]
    ][day]
    fill.color.set(sky);fill.groundColor.set(ground)
    fill.intensity=day===2?.92:walk?1.74:2.08
    light.intensity=day===2?.26:walk?.36:.54
    sun.color.set(beam);sun.intensity=intensity
    direction.set(day===1?-2800:-4200,walk?[1950,4700,920][day]:5600,walk?[990,3400,1440][day]:-1300)
    renderer.toneMappingExposure=exposure
    if(walk){
      scene.background.set(background)
      field(background,sky,direction)
    }
    invalid=dirty=true
    return name
  }
  function localLight(){
    const r=plan.rooms.find(r=>r.id===player.room)
    if(!walk||r.outdoor){overhead.intensity=practical.intensity=0;return}
    overhead.position.set(r.x+r.w/2,r.h-23,r.y+r.d/2)
    const small=Math.min(r.w,r.d)<220
    const bulb=decisions(plan,state).find(s=>s.room===r.id&&s.kind==='light')?.model
    overhead.color.set(bulb?.color??0xffdec0)
    overhead.intensity=(bulb?[23000,16100,27900][day]*bulb.lumens/806:[3900,2500,14700][day])*(small?.55:1)
    const desk=items(plan,state).find(f=>f.room===r.id&&(f.kind==='desk'||f.kind==='counter'||f.kind==='lamp'))
    practical.intensity=0
    if(desk){
      const a=desk.turn*Math.PI/180
      const dx=desk.kind==='desk'?-desk.w*.29:0,dz=desk.kind==='counter'?desk.d*.38:0
      practical.position.set(desk.x+Math.cos(a)*dx-Math.sin(a)*dz,desk.h+35,desk.y+Math.cos(a)*dz+Math.sin(a)*dx)
      practical.intensity=[4410,1350,6030][day]
    }
  }
  function shadows(){
    localLight()
    mirror?.focus(player.room)
    const span=walk?820:frame.span
    const size=Math.max(800,span)
    sun.target.position.set(walk?player.x:frame.center.x,0,walk?player.z:frame.center.z)
    sun.position.copy(sun.target.position).add(direction)
    Object.assign(sun.shadow.camera,{left:-size,right:size,bottom:-size,top:size,near:1,far:Math.max(13000,span*3)})
    sun.shadow.camera.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate=true
    invalid=false
  }
  function frameFor(r,productId){
    const p=productId&&plan.catalog.find(p=>p.id===productId&&state.cart[p.id])
    const f=p&&items(plan,state).find(item=>item.id===p.target&&item.room===r?.id)
    if(!f||!['screen','brewer'].includes(p.model?.part)){
      subject=null
      return overviewFrame(plan,r)
    }
    const [w,d,h]=p.model.dimensions
    const width=(f.turn%180?d:w)+10,depth=(f.turn%180?w:d)+10
    subject=p.id
    return overviewFrame(plan,r,{x:f.x-width/2,y:f.y-depth/2,w:width,d:depth,h:h+6,level:f.h-3,
      angle:-f.turn*Math.PI/180+.22,tilt:p.model.part==='screen' ? .28 : .26})
  }
  function model(r,productId){
    modelRoom=r?.id??null
    pickRoots=cutaway(house,modelRoom)
    canvas.dataset.cutaway=modelRoom??''
    space=null
    frame=frameFor(r,productId)
    ui.scope(modelRoom,subject)
    angle=frame.angle
    tilt=frame.tilt
    zoom=1;invalid=dirty=true
  }
  function update(next){
    state=next
    player.update(state)
    s.release(house)
    interior(house,plan,state,s,walk)
    pickRoots=walk?[house]:cutaway(house,modelRoom)
    if(subject){
      const group=plan.catalog.find(p=>p.id===subject).group
      const next=plan.catalog.find(p=>p.group===group&&state.cart[p.id])
      const r=plan.rooms.find(o=>o.id===modelRoom)
      if(next)frame=frameFor(r,next.id)
      else model(r)
    }
    mirror?.connect(house)
    highlight(current)
    invalid=dirty=true
  }
  function highlight(id){
    current=id
    if(!walk){
      const next=host.parentElement.querySelector('.info-panel')
      if(panel!==next){
        if(panel)observer.unobserve(panel)
        if(next)observer.observe(next)
        panel=next
      }
      space=null
    }
    const f=items(plan,state).find(item=>item.id===id)
    marker.visible=!!f
    if(f){
      marker.scale.set(f.w+6,1,f.d+6)
      marker.position.set(f.x,1.3,f.y)
      marker.rotation.y=-f.turn*Math.PI/180
    }
    dirty=true
  }
  function enter(id,target,seat=false){
    travel=null
    if(!walk){
      if(modelRoom!==id||subject)model(plan.rooms.find(o=>o.id===id))
      return true
    }
    ui.stop()
    const found=player.guide(id,target,seat)
    if(!found)events.notice('Der Weg ist blockiert. Im Grundriss kannst du den Durchgang prüfen.')
    canvas.focus({preventScroll:true})
    invalid=dirty=true
    return found
  }
  function reset(){
    travel=null
    player.enter(plan.entry)
    events.pick(null)
    changed()
    canvas.focus({preventScroll:true})
  }
  function changed(){
    if(player.room!==lastRoom){
      lastRoom=player.room
      events.room(lastRoom)
    }
    invalid=dirty=true
  }
  function resize(){
    space=null
    camera.aspect=host.clientWidth/Math.max(1,host.clientHeight)
    camera.fov=walk?camera.aspect<1?82:73:51
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(ratio)
    renderer.setSize(host.clientWidth,host.clientHeight,false)
    dirty=true
  }
  function target(point){
    if(events.readOnly)return null
    ray.setFromCamera(point,camera)
    const hit=ray.intersectObjects(pickRoots).find(h=>!h.object.userData.passThrough)
    return targets(plan).find(f=>f.id===hit?.object.userData.id)
  }
  function select(id){
    player.stop()
    if(id&&id===events.computer?.desk&&player.seated===events.computer.seat)return events.play()
    if(id&&player.seated)stand()
    events.pick(id??null)
  }
  function transition(){
    if(!reduce)travel={start:performance.now(),from:camera.position.clone(),orientation:camera.quaternion.clone()}
    dirty=true
  }
  function stand(){
    player.stand()
    transition()
  }
  const lightName=lighting()
  const observer=new ResizeObserver(resize)
  update(state)
  if(walk&&view.seat&&player.sit(view.seat.id)){
    player.yaw=view.seat.yaw
    player.pitch=view.seat.pitch
  }
  const ui=controls(host,canvas,player,walk,{
    play:events.play,computer:events.computer,
    target,select,stand,reset,resize,lightName,photo:events.photo,album:events.album,rooms:plan.rooms,openings:plan.openings,items:()=>items(plan,state),
    all:()=>model(modelRoom===null||subject?plan.rooms.find(r=>r.id===events.activeRoom()):null),
    light(){day=(day+1)%3;return lighting()},
    scale(n){zoom=clamp(zoom*n,.15,4);dirty=true},
    look(dx,dy){
      lastMotion=performance.now()
      if(walk)player.look(dx,dy)
      else{angle-=dx;tilt=clamp(tilt-dy,.17,1.55)}
      dirty=true
    }
  })
  if(!walk){
    const saved=view.overview?.room&&view.overview.room!==room?null:view.overview
    model(plan.rooms.find(o=>o.id===(saved?saved.room:room)),saved?.subject)
    if(saved)({angle,tilt,zoom}=saved)
  }
  observer.observe(host)
  ui.resume(view)
  resize()
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    if(!disposed)events.lost()
  })
  let slow=0,fast=0
  function adapt(dt,active){
    if(!active){
      if(ratio!==maxRatio){ratio=maxRatio;resize()}
      return
    }
    if(dt>.045){slow++;fast=0}
    else if(dt<.024){fast++;slow=0}
    if(slow>=3&&activeRatio>.55){activeRatio=Math.max(.55,activeRatio*.76);slow=0}
    if(fast>=75&&activeRatio<maxRatio){activeRatio=Math.min(activeRatio+.12,maxRatio);fast=0}
    if(ratio!==activeRatio){ratio=activeRatio;resize()}
  }
  renderer.setAnimationLoop(time=>{
    const dt=previous?Math.max(0,(time-previous)*.001):0
    previous=time
    if(document.hidden||document.querySelector('dialog[open]')){ui.stop();return}
    if(settling&&time-lastMotion>325&&time>=detailAt){dirty=true;settling=false}
    if(walk){
      const input=ui.input()
      if(input.turn||input.pitch)player.look(input.turn*Math.min(.12,dt)*1.84,input.pitch*Math.min(.12,dt)*1.22)
      const guiding=!!player.destination
      const moving=player.pace>0
      const seated=player.seated
      player.step(dt,input)
      if(!seated&&player.seated){transition();events.pick(null)}
      if(lastRoom!==player.room)changed()
      const motion=player.pace>.04||input.turn||input.pitch||guiding
      if(motion){lastMotion=time;ui.hover(null)}
      adapt(dt,time-lastMotion<380)
      ui.display(time)
      if(!dirty&&!motion&&!travel&&!moving)return
      const {x,z,yaw,pitch,distance,pace}=player
      canvas.dataset.room=player.room
      canvas.dataset.pose=[x,z,yaw,pitch].map(v=>v.toFixed(3)).join(' ')
      canvas.dataset.headingFor=player.destination??''
      if(Math.hypot(x-sun.target.position.x,z-sun.target.position.z)>480)invalid=true
      const sway=reduce?0:Math.min(1,pace/138)
      camera.position.set(x,player.eye+Math.sin(distance/12)*.76*sway,z)
      camera.rotation.set(-pitch,yaw,.003*sway*Math.sin(distance/24),'YXZ')
      if(travel){
        const fraction=clamp((time-travel.start)/380,0,1)
        const ease=1-fraction*fraction*(3-2*fraction)
        camera.position.lerp(travel.from,ease)
        camera.quaternion.slerp(travel.orientation,ease)
        if(fraction===1)travel=null
      }
    }else{
      if(!dirty)return
      canvas.dataset.orbit=[angle,tilt,zoom].map(v=>v.toFixed(5)).join(' ')
      space??=overviewSpace(host)
      frame.apply(camera,angle,tilt,zoom,space)
    }
    if(invalid)shadows()
    settling=time-lastMotion<=325||time<detailAt
    lens.render(settling)
    events.view()
    dirty=false
  })
  function capture(){
    const {pointer,immersive,minimap}=ui.capture()
    const seat=player.seated?{id:player.seated,yaw:player.yaw,pitch:player.pitch}:null
    const overview=walk?view.overview:{room:modelRoom,angle,tilt,zoom,...subject?{subject}:{}}
    return {pose:player.pose(),day,overview,seat:walk?seat:view.seat,immersive,pointer,minimap:walk?minimap:view.minimap}
  }
  function photo(){
    if(disposed||renderer.getContext().isContextLost()||!canvas.width||!canvas.height)throw Error('3D ist noch nicht bereit.')
    const visible=marker.visible
    marker.visible=false
    const still=document.createElement('canvas')
    try{
      const scale=Math.min(1,1600/Math.max(canvas.width,canvas.height))
      const width=still.width=Math.round(canvas.width*scale)
      const height=still.height=Math.round(canvas.height*scale)
      const frozen={mode,room:walk?player.room:modelRoom,day,width,height,position:camera.position.toArray(),
        rotation:camera.quaternion.toArray(),projection:camera.projectionMatrix.toArray()}
      if(invalid)shadows()
      lens.render(false)
      still.getContext('2d',{alpha:false}).drawImage(canvas,0,0,width,height)
      for(const quality of [.93,.85,.74,.62]){
        const data=still.toDataURL('image/jpeg',quality)
        if(data.startsWith('data:image/jpeg;base64,')&&data.length<=1600023)return {camera:frozen,reference:data.split(',')[1]}
      }
      throw Error('Aufnahme zu groß. Verkleinere das Bild und versuche es erneut.')
    }finally{
      marker.visible=visible
      dirty=true
      still.width=still.height=0
    }
  }
  return {enter,reset,update,highlight,photo,position:()=>player.pose(),capture,detail(id){
    if(walk)return
    const p=plan.catalog.find(p=>p.id===id)
    if(!p||!subject&&(!state.cart[id]||!['screen','brewer'].includes(p.model?.part)))return
    const f=targets(plan).find(o=>o.id===p.target)
    model(plan.rooms.find(o=>o.id===f.room),id)
  },sit(id){
    if(!walk)return false
    return enter(player.room,id,true)
  },focus(id){
    const f=targets(plan).find(o=>o.id===id)
    if(!walk&&modelRoom===null)return
    if(f?.permission&&walk&&f.room===player.room)return
    if(f)enter(f.room,id)
  },dispose(){
    disposed=true;observer.disconnect();renderer.setAnimationLoop(null)
    ui.dispose();s.dispose();sun.shadow.dispose();lens.dispose();renderer.dispose();renderer.forceContextLoss()
  }}
}
