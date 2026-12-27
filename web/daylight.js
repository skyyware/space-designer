import * as T from 'three'
import {decisions,edge,footprints,horizontal,items,portals} from '../src/plan.mjs'
import {curtainPanels} from './dressing.js'

const clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value))
const byte=v=>Math.round(255*clamp(v,0,1))
const angle=(x,y,d)=>Math.atan2(x*y,d*Math.sqrt(x*x+y*y+d*d))

function apertures(plan,room,finishes){
  return portals(plan,room).flatMap(o=>{
    if(o.kind!=='window'&&o.kind!=='glass')return []
    const adjacent=plan.rooms.find(r=>r.id===(room.id===o.to?o.room:o.to))
    if(adjacent&&!adjacent.outdoor)return []
    const cloth=finishes.find(f=>f.kind==='curtain'&&f.room===room.id&&f.opening===o.id)?.model
    const transmission=cloth?curtainPanels(o.width,cloth.form).transmission:1
    const {start,line}=edge(room,o.wall)
    const center=start+o.start+o.width/2
    const horizontalWall=horizontal(o.wall)
    return {
      x:horizontalWall?center:line,z:horizontalWall?line:center,horizontalWall,
      half:o.width/2,transmission,bottom:o.kind==='window'?o.sill??84:0,
      top:o.height??Math.min(214,room.h,adjacent?.h??Infinity)
    }
  })
}

export function daylightField(plan,finishes=[]){
  const indoors=plan.rooms.filter(r=>!r.outdoor)
  if(!indoors.length)return null
  const x0=Math.min(...plan.rooms.map(r=>r.x)),z0=Math.min(...plan.rooms.map(r=>r.y))
  const w=Math.max(...plan.rooms.map(r=>r.x+r.w))-x0
  const d=Math.max(...plan.rooms.map(r=>r.y+r.d))-z0
  const h=Math.max(...indoors.map(r=>r.h))
  if(Math.max(w,d)>3400||h>720)return null
  const width=Math.min(128,Math.ceil(w/10)),depth=Math.min(128,Math.ceil(d/10))
  const height=Math.min(24,Math.ceil(h/12))
  const cellX=w/width,cellY=h/height,cellZ=d/depth
  const base=new Uint8Array(width*height*depth*4)
  const index=(i,j,k)=>4*(i+width*(j+height*k))
  const range=(x,z,endX,endZ)=>[
    Math.max(0,Math.ceil((x-x0)/cellX-.5)),Math.max(0,Math.ceil((z-z0)/cellZ-.5)),
    Math.min(width,Math.ceil((endX-x0)/cellX-.5)),Math.min(depth,Math.ceil((endZ-z0)/cellZ-.5))
  ]
  for(const room of indoors){
    const windows=apertures(plan,room,finishes)
    const [xa,za,xb,zb]=range(room.x,room.y,room.x+room.w,room.y+room.d)
    for(let k=za;k<zb;k++)for(let i=xa;i<xb;i++){
      const x=x0+(i+.5)*cellX,z=z0+(k+.5)*cellZ
      const left=Math.min(x-room.x,room.x+room.w-x)
      const side=Math.min(z-room.y,room.y+room.d-z)
      const reach=(1-.25*Math.exp(-left/19))*(1-.25*Math.exp(-side/19))
      for(let j=0;j<height;j++){
        const y=(j+.5)*cellY
        if(y>room.h+cellY*.5)break
        let solidAngle=0,towardX=0,towardZ=0
        for(const opening of windows){
          const dx=opening.x-x,dz=opening.z-z
          const a=opening.horizontalWall?dx:dz
          const distance=Math.max(2,Math.abs(opening.horizontalWall?dz:dx))
          const x1=a-opening.half,x2=a+opening.half
          const y1=opening.bottom-y,y2=opening.top-y
          const omega=opening.transmission*(angle(x2,y2,distance)-angle(x2,y1,distance)-angle(x1,y2,distance)+angle(x1,y1,distance))
          const inv=omega/Math.max(1,Math.sqrt(dx*dx+dz*dz))
          solidAngle+=omega
          towardX+=dx*inv
          towardZ+=dz*inv
        }
        const offset=index(i,j,k)
        const divisor=Math.max(.001,solidAngle)
        base[offset]=byte(Math.sqrt(Math.max(0,solidAngle)/(2*Math.PI)))
        base[offset+1]=byte(reach*(1-.17*Math.exp(-Math.abs(room.h-y)/16)))
        base[offset+2]=byte(.5+.5*towardX/divisor)
        base[offset+3]=byte(.5+.5*towardZ/divisor)
      }
    }
  }
  const data=base.slice()
  function place(furniture){
    data.set(base)
    for(const f of furniture)for(const b of footprints(f)){
      const right=b.x+b.w,end=b.y+b.d
      const [xa,za,xb,zb]=range(b.x-40,b.y-40,right+40,end+40)
      const max=Math.min(height,Math.ceil((f.h+26)/cellY))
      const weight=['desk','table','chair','stool','bistro'].includes(f.kind)?.62:1
      for(let k=za;k<zb;k++)for(let i=xa;i<xb;i++){
        const x=x0+(i+.5)*cellX,z=z0+(k+.5)*cellZ
        const u=Math.max(0,b.x-x,x-right),v=Math.max(0,b.y-z,z-end)
        const coverage=weight*Math.exp(-(u*u+v*v)/420)
        if(coverage<.012)continue
        for(let j=0;j<max;j++){
          const offset=index(i,j,k)+1,y=(j+.5)*cellY
          const low=Math.max(0,1-y/(24+f.h*.34))
          const density=coverage*(.115+.55*low*low)*clamp((f.h-y+22)/30,0,1)
          data[offset]=Math.min(data[offset],Math.round(base[offset]*(1-density)))
        }
      }
    }
  }
  return {data,width,height,depth,step:[cellX,cellY,cellZ],origin:[x0,0,z0],extent:[w,h,d],place}
}

const levels=[[25500,5400,4410],[17200,3200,1350],[32700,16400,6030]]

function roomLamps(r,objects,finishes){
  const bulb=finishes.find(f=>f.room===r.id&&f.kind==='light')?.model
  const head=[r.x+r.w/2,r.h-23,r.y+r.d/2]
  const gain=(bulb?bulb.lumens/806:-1)*(Math.min(r.w,r.d)<220?.55:1)
  const color=new T.Color(bulb?.color??0xffdec0)
  const task=objects.find(f=>f.room===r.id&&['desk','counter','lamp'].includes(f.kind))
  if(!task)return {head,gain,color,reading:[0,0,0,0]}
  const angle=task.turn*Math.PI/180
  const dx=task.kind==='desk'?-task.w*.29:0,dz=task.kind==='counter'?task.d*.38:0
  const x=task.x+Math.cos(angle)*dx-Math.sin(angle)*dz
  const z=task.y+Math.cos(angle)*dz+Math.sin(angle)*dx
  return {head,gain,color,reading:[x,task.h+35,z,1]}
}

export function lampField(plan,field){
  const {width,depth,step,origin}=field
  const data=new Float32Array(width*depth*12)
  const areas=plan.rooms.filter(r=>!r.outdoor).map(r=>{
    const col=x=>clamp(Math.ceil((x-origin[0])/step[0]-.5),0,width)
    const row=z=>clamp(Math.ceil((z-origin[2])/step[2]-.5),0,depth)
    return {r,lo:col(r.x),hi:col(r.x+r.w),start:row(r.y),end:row(r.y+r.d)}
  })
  function place(objects,finishes){
    for(const {r,lo,hi,start,end} of areas){
      const {head,gain,color,reading}=roomLamps(r,objects,finishes)
      const pixel=new Float32Array([...head,gain,...color.toArray(),0,...reading])
      for(let j=start;j<end;j++){
        for(let i=lo;i<hi;i++)data.set(pixel,(j*width+i)*12)
      }
    }
  }
  return {data,place}
}

function localLight(scene,plan){
  const overhead=new T.PointLight(0xffdaae,0,510,2)
  const practical=new T.PointLight(0xffbc79,0,288,2)
  scene.add(overhead,practical)
  let intensity=levels[0]
  return {
    set(day){intensity=levels[day]},
    refresh(){},
    focus(id,state){
      const room=plan.rooms.find(r=>r.id===id)
      if(!room||room.outdoor){overhead.intensity=practical.intensity=0;return}
      const {head,gain,color,reading}=roomLamps(room,items(plan,state),decisions(plan,state))
      overhead.position.fromArray(head)
      overhead.color.copy(color)
      overhead.intensity=Math.abs(gain)*intensity[gain<0?1:0]
      practical.position.fromArray(reading)
      practical.intensity=intensity[2]*reading[3]
    }
  }
}

const point=`
  #include <project_vertex>
  vec4 planVertex=vec4(transformed,1.0);
  #ifdef USE_INSTANCING
    planVertex=instanceMatrix*planVertex;
  #endif
  roomPoint=(modelMatrix*planVertex).xyz;
`

const uniformBlock=`
  varying vec3 roomPoint;
  uniform highp sampler3D roomVolume;
  uniform vec3 roomOrigin;
  uniform vec3 roomScale;
  uniform vec3 roomSky;
  uniform float roomGain;
  uniform highp sampler2D roomLamps;
  uniform vec3 roomLevels;
  uniform vec3 taskTint;

  float localIllumination(vec3 source,vec3 facing,float span){
    vec3 travel=source-roomPoint;
    float length2=max(16.0,dot(travel,travel));
    float receive=max(0.0,dot(facing,travel)*inversesqrt(length2));
    float fade=max(0.0,1.0-pow(length2/(span*span),2.0));
    return (.1+.9*receive)*fade*fade/max(460.0,length2);
  }
`

const indirect=`
  #include <lights_fragment_end>
  vec3 wallNormal=inverseTransformDirection(normal,viewMatrix);
  vec3 sampleAt=(roomPoint+wallNormal*5.0-roomOrigin)*roomScale;
  vec4 field=texture(roomVolume,sampleAt);
  vec3 toward=vec3(field.b*2.0-1.0,.22,field.a*2.0-1.0);
  float reception=1.0+.37*dot(wallNormal,toward);
  vec3 bounced=vec3(.54,.51,.48)+roomSky*(field.r*reception);
  float indoor=smoothstep(.12,.42,field.g);
  vec3 tint=mix(vec3(1.),bounced*field.g,indoor*roomGain);
  reflectedLight.indirectDiffuse*=tint;
  reflectedLight.indirectSpecular*=mix(vec3(1.),tint,.56);
  ivec2 extent=textureSize(roomLamps,0)/ivec2(3,1);
  ivec2 cell=ivec2(clamp(sampleAt.xz*vec2(extent),vec2(0.),vec2(extent-1)));
  cell.x*=3;
  vec4 centre=texelFetch(roomLamps,cell,0);
  vec3 bulb=texelFetch(roomLamps,cell+ivec2(1,0),0).rgb;
  vec4 reading=texelFetch(roomLamps,cell+ivec2(2,0),0);
  float power=abs(centre.w)*(centre.w<0.0?roomLevels.y:roomLevels.x);
  float ceiling=localIllumination(centre.xyz,wallNormal,510.);
  float desk=localIllumination(reading.xyz,wallNormal,288.);
  vec3 source=ceiling*power*bulb+desk*reading.w*roomLevels.z*taskTint;
  vec3 incident=source*RECIPROCAL_PI*roomGain*indoor*(.33+.67*field.g);
  #ifdef STANDARD
    reflectedLight.directDiffuse+=incident*material.diffuseContribution;
  #else
    reflectedLight.directDiffuse+=incident*material.diffuseColor;
  #endif
`

function covers(plan,state){
  const fabric=state?decisions(plan,state).filter(f=>f.kind==='curtain'&&f.model):[]
  const id=fabric.map(f=>f.opening+'='+f.model.form).join('|')
  return {fabric,id}
}

export function windowLight(s,plan,walk,initial,scene){
  let current=covers(plan,initial)
  let field=daylightField(plan,current.fabric)
  if(!field)return walk&&scene?localLight(scene,plan):{set(){},refresh(){}}
  const {data,width,height,depth}=field
  const map=s.keep(new T.Data3DTexture(data,width,height,depth))
  map.magFilter=map.minFilter=T.LinearFilter
  map.unpackAlignment=1
  const lamps=lampField(plan,field)
  const lights=s.keep(new T.DataTexture(lamps.data,width*3,depth,T.RGBAFormat,T.FloatType))
  const sky=new T.Vector3(),strength=new T.Vector3()
  const uniforms={
    roomLamps:{value:lights},roomLevels:{value:strength},taskTint:{value:new T.Color(0xffbc79)},
    roomVolume:{value:map},roomOrigin:{value:new T.Vector3(...field.origin)},
    roomScale:{value:new T.Vector3(...field.extent.map(n=>1/n))},
    roomSky:{value:sky},roomGain:{value:walk?1:.45}
  }
  const touched=new WeakSet()
  function apply(material){
    if(!material||touched.has(material)||material.transparent||!(material.isMeshLambertMaterial||material.isMeshStandardMaterial))return
    const base=material.onBeforeCompile
    const signature=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>signature+'|daylight'
    material.onBeforeCompile=function(shader,renderer){
      base.call(this,shader,renderer)
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader='varying vec3 roomPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',point)
      shader.fragmentShader=uniformBlock+shader.fragmentShader.replace('#include <lights_fragment_end>',indirect)
    }
    touched.add(material)
  }
  function set(day){
    strength.fromArray(levels[day])
    sky.fromArray([[2.15,1.91,1.74],[1.73,1.97,2.14],[.58,.85,1.48]][day])
  }
  set(0)
  return {
    set,
    refresh(root,state){
      root.traverse(node=>apply(node.material))
      const next=covers(plan,state)
      if(next.id!==current.id){
        current=next
        field=daylightField(plan,next.fabric)
        map.image.data=field.data
      }
      const pieces=items(plan,state)
      field.place(pieces)
      lamps.place(pieces,decisions(plan,state))
      lights.needsUpdate=map.needsUpdate=true
    }
  }
}
