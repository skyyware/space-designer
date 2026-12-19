import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'

export function overviewSpace(host){
  const {width,height}=host.getBoundingClientRect()
  const box=selector=>{
    const node=host.parentElement.querySelector(selector)
    if(node?.getClientRects().length)return node.getBoundingClientRect()
  }
  const panel=box('.info-panel')
  let top=box('.room-top')?.bottom??0
  let bottom=Math.min(height,box('.room-foot')?.top??height,box('.mood-dock')?.top??height)
  let left=0,right=width
  if(panel){
    if(panel.width>width*.55||height>width)bottom=Math.min(bottom,panel.top)
    else right=panel.left
  }
  const split=!!panel&&width<640&&height>width&&bottom-top>=170&&!host.classList.contains('expanded')
  host.classList.toggle('split-tools',split)
  const tools=box('.tools')
  if(split){
    left=box('.photo-tools')?.right??0
    right=box('[data-trip="expand"]')?.left??right
  }else if(tools){
    if(tools.width>tools.height)top=Math.max(top,tools.bottom)
    else right=Math.min(right,tools.left)
  }
  if(bottom-top<80||right-left<100)return
  return {width,height,top,bottom,left,right}
}

export function overviewFrame(plan,room,focus){
  const areas=focus?[focus]:room?[room]:plan.rooms
  const x=Math.min(...areas.map(o=>o.x)),z=Math.min(...areas.map(o=>o.y))
  const w=Math.max(...areas.map(o=>o.x+o.w))-x,d=Math.max(...areas.map(o=>o.y+o.d))-z
  const pieces=plan.furniture.filter(f=>!room||f.room===room.id)
  const ids=new Set(pieces.map(f=>f.id))
  const options=plan.catalog.filter(p=>ids.has(p.target)&&p.size)
  const height=focus?.h??Math.max(80,...pieces.map(f=>f.h),...options.map(p=>p.size[2]))
  const level=focus?.level??0
  const center=new T.Vector3(x+w/2,level+height*(focus ? .5 : .4),z+d/2)
  const angle=focus?.angle??(room ? .34 : 0),tilt=focus?.tilt??(room?1.02:1.22)
  const span=Math.max(340,Math.hypot(w,d))
  const corners=[]
  for(const a of [-w/2,w/2])for(const b of [-d/2,d/2])for(const y of [level-14,level+height]){
    const across=a*Math.cos(angle)-b*Math.sin(angle)
    const forward=a*Math.sin(angle)+b*Math.cos(angle)
    const vertical=(y-center.y)*Math.cos(tilt)-forward*Math.sin(tilt)
    const depth=forward*Math.cos(tilt)+(y-center.y)*Math.sin(tilt)
    corners.push({across,vertical,depth})
  }
  function apply(camera,yaw,pitch,zoom,space){
    let horizontal=.91,vertical=.78
    if(space){
      const {width,height,top,bottom,left=0,right}=space
      horizontal=Math.min(horizontal,.94*(right-left)/width)
      vertical=Math.min(vertical,.94*(bottom-top)/height)
      camera.setViewOffset(width,height,(width-right-left)/2,(height-top-bottom)/2,width,height)
    }else if(camera.view?.enabled)camera.clearViewOffset()
    const half=Math.tan(T.MathUtils.degToRad(camera.fov*.5))
    const fit=Math.max(...corners.map(p=>p.depth+Math.max(
      Math.abs(p.across)/(horizontal*camera.aspect),Math.abs(p.vertical)/vertical)/half))
    const radius=fit/zoom
    camera.near=Math.max(4,radius/180)
    camera.far=Math.max(22000,radius+span*2)
    camera.updateProjectionMatrix()
    camera.position.setFromSphericalCoords(radius,Math.PI/2-pitch,yaw).add(center)
    camera.lookAt(center)
  }
  return {center,span,angle,tilt,apply}
}

export function optics(renderer,scene,camera,walk){
  const basic={render:()=>renderer.render(scene,camera),dispose(){}}
  if(!renderer.extensions.has('EXT_color_buffer_float'))return basic
  const environment=new RoomEnvironment()
  const generator=new T.PMREMGenerator(renderer)
  const map=generator.fromScene(environment,.065,.1,100, {size:64})
  environment.dispose()
  generator.dispose()
  scene.environment=map.texture
  scene.environmentIntensity=.58
  const compact=matchMedia('(pointer:coarse)').matches
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(compact?0:2,renderer.capabilities.maxSamples)})
  const composer=new EffectComposer(renderer,target)
  const beauty=new RenderPass(scene,camera)
  const ao=new GTAOPass(scene,camera,1,1,undefined,
    {radius:walk?36:55,thickness:21,samples:8,scale:1.55,distanceExponent:1.8,distanceFallOff:1},
    {lumaPhi:8,depthPhi:9,normalPhi:5,samples:8,radius:5})
  const print=new OutputPass()
  const ambient=ao.render.bind(ao)
  ao.render=(...params)=>{
    const transparent=[]
    scene.traverseVisible(node=>{
      if(node.material?.transparent){node.visible=false;transparent.push(node)}
    })
    try{ambient(...params)}finally{for(const node of transparent)node.visible=true}
  }
  composer.addPass(beauty)
  composer.addPass(ao)
  composer.addPass(print)
  let width=0,height=0
  return {
    render(active){
      const canvas=renderer.domElement
      const w=canvas.width,h=canvas.height
      if(active||!w||!h||w*h>4800000){
        basic.render()
        return
      }
      if(w!==width||h!==height){
        const scale=Math.min(1,(compact?680:1080)/Math.max(w,h))
        composer.setSize(w,h)
        ao.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
        width=w;height=h
      }
      composer.render()
    },
    dispose(){
      beauty.dispose()
      ao.dispose()
      ao.gtaoMaterial.dispose()
      ao.blendMaterial?.dispose()
      print.dispose()
      composer.dispose()
      map.dispose()
    }
  }
}
