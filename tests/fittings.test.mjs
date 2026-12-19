import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {studio} from '../web/studio.js'
import {utilities} from '../web/utilities.js'
import {curtain} from '../web/dressing.js'
import {bedding,pillows,throwCloth,welt} from '../web/upholstery.js'
import {ambientField,vanity} from '../web/light.js'
import {workstation} from '../web/workplace.js'
import {cutaway} from '../web/interior.js'
import {overviewFrame} from '../web/optics.js'

function fixture(t){
  const scene=new T.Scene()
  const s=studio(scene,()=>{})
  t.after(()=>s.dispose())
  s.photo=()=>s.material(0xffffff)
  return {scene,s}
}

test('default cutaways frame the floor and tallest alternative across aspect ratios',()=>{
  const room={id:'gallery',x:120,y:310,w:240,d:400}
  const plan={rooms:[room,{id:'office',x:360,y:310,w:390,d:260}],
    furniture:[{id:'case',room:'gallery',h:85}],catalog:[{target:'case',size:[120,40,208]}]}
  for(const scope of [room,null])for(const aspect of [360/780,820/1100,1366/820,780/360]){
    const lens=overviewFrame(plan,scope)
    const camera=new T.PerspectiveCamera(51,aspect)
    lens.apply(camera,lens.angle,lens.tilt,1)
    camera.updateMatrixWorld()
    for(const x of [120,scope?360:750])for(const z of [310,710])for(const y of [-14,208]){
      const position=new T.Vector3(x,y,z).project(camera)
      assert.ok(Math.abs(position.x)<.911&&Math.abs(position.y)<.781&&Math.abs(position.z)<1)
    }
  }
})

test('default views leave the selected item inside the available editing area',()=>{
  const room={id:'gallery',x:0,y:0,w:240,d:400}
  const plan={rooms:[room],furniture:[{id:'case',room:'gallery',h:188}],catalog:[]}
  const lens=overviewFrame(plan,room)
  const camera=new T.PerspectiveCamera(51,1)
  for(const space of [
    {width:360,height:780,top:116,bottom:400,right:302},
    {width:820,height:1100,top:140,bottom:672,right:820},
    {width:1366,height:820,top:145,bottom:735,right:890}
  ]){
    lens.apply(camera,lens.angle,lens.tilt,1,space)
    camera.updateMatrixWorld()
    for(const x of [0,240])for(const z of [0,400])for(const y of [-14,188]){
      const p=new T.Vector3(x,y,z).project(camera)
      const px=(1+p.x)*space.width/2,py=(1-p.y)*space.height/2
      assert.ok(px>=0&&px<space.right&&py>space.top&&py<space.bottom)
    }
  }
})

test('a narrow editor keeps the cutaway centered between the camera and the zoom controls',()=>{
  const room={id:'display',x:0,y:0,w:420,d:265}
  const frame=overviewFrame({furniture:[],catalog:[]},room)
  const camera=new T.PerspectiveCamera(51,360/780)
  const space={width:360,height:780,top:112,bottom:390,left:60,right:302}
  frame.apply(camera,frame.angle,frame.tilt,1,space)
  camera.updateMatrixWorld()
  const screen=p=>[(p.x+1)*180,(1-p.y)*390]
  const [u,v]=screen(frame.center.clone().project(camera))
  assert.ok(Math.abs(u-181)<.01&&Math.abs(v-251)<.01)
  for(const x of [0,room.w])for(const z of [0,room.d])for(const y of [-14,80]){
    const [a,b]=screen(new T.Vector3(x,y,z).project(camera))
    assert.ok(a>space.left&&a<space.right&&b>space.top&&b<space.bottom)
  }
})

test('a focused cutaway hides obstructing rooms from the view and from picking',t=>{
  const {scene,s}=fixture(t)
  const front=s.group(scene),back=s.group(scene)
  front.userData.room='near'
  back.userData.room='far'
  const screen=s.box(front,0x444444,0,20,50,80,40,2)
  const desk=s.box(back,0xeeddaa,0,20,0,90,6,40)
  scene.updateMatrixWorld(true)
  const ray=new T.Raycaster(new T.Vector3(2,20,120),new T.Vector3(0,0,-1))
  const pick=room=>ray.intersectObjects(cutaway(scene,room))[0].object
  assert.equal(pick(null),screen)
  assert.equal(pick('far'),desk)
  assert.ok(back.visible&&!front.visible)
  assert.equal(pick('near'),screen)
  assert.ok(front.visible&&!back.visible)
  assert.equal(pick(null),screen)
  assert.ok(front.visible&&back.visible)
  assert.equal(desk.position.z,0)
})

test('photo surfaces keep a shared shader as colour and relief arrive',async t=>{
  const pending=new Map()
  let updates=0
  const s=studio(new T.Scene(),()=>updates++,{loadAsync:file=>new Promise(resolve=>pending.set(file,resolve))})
  t.after(()=>s.dispose())
  const fabric=s.fabric(0xcc9977)
  const floor=s.photo('wooden_floor_02',3,2)
  const second=s.fabric(0x7799cc)
  const key=fabric.customProgramCacheKey()
  assert.equal(pending.size,4)
  assert.ok(fabric.map&&fabric.normalMap)
  assert.equal(floor.customProgramCacheKey(),key)
  const uniforms=m=>{
    const graph={uniforms:{},fragmentShader:'#include <map_fragment>'}
    m.onBeforeCompile(graph)
    return graph.uniforms
  }
  assert.notDeepEqual(uniforms(fabric),uniforms(floor))
  const diffuse=new T.Texture()
  pending.get('./rough_linen.jpg')(diffuse)
  pending.get('./rough_linen_normal.jpg')(new T.Texture())
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(fabric.map.source,diffuse.source)
  assert.equal(fabric.map.source,second.map.source)
  assert.equal(fabric.customProgramCacheKey(),key)
  assert.ok(updates>=1)
  s.dispose()
  const flushed=updates
  pending.get('./wooden_floor_02.jpg')(new T.Texture())
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(updates,flushed)
})

test('one reflection follows only a present mirror in the occupied room',t=>{
  const {scene,s}=fixture(t)
  const camera=new T.PerspectiveCamera()
  const instrument=vanity(camera,scene,s,256)
  const mount=s.group(scene,83,0,31,Math.PI/2)
  utilities(mount,{room:'wet',w:56,d:46,h:85,kind:'sink',finishes:{worktop:'slate'}},s,[])
  s.compact(mount)
  instrument.connect(mount)
  instrument.focus('hall')
  const mirror=scene.children.find(o=>o.isReflector)
  assert.equal(mirror.visible,false)
  instrument.focus('wet')
  assert.equal(mirror.visible,true)
  assert.equal(mirror.scale.x,52)
  assert.equal(mirror.position.y,141)
  assert.ok(mirror.position.x>65&&mirror.position.x<66)
  assert.ok(mirror.position.distanceTo(new T.Vector3(65.68,141,31))<.2)
  assert.equal(mirror.getRenderTarget().width,256)
  instrument.connect(new T.Group())
  instrument.focus('wet')
  assert.equal(mirror.visible,false)
})

test('illumination changes without adding a walkable or selectable background',t=>{
  const {scene,s}=fixture(t)
  const setField=ambientField(scene,s)
  setField(0xffcc88,0xaccfee,new T.Vector3(-3,4,0))
  const dome=scene.children[0]
  assert.equal(dome.material.depthWrite,false)
  assert.equal(dome.castShadow,false)
  assert.equal(dome.material.uniforms.mid.value.getHex(),0xffcc88)
  assert.ok(dome.material.uniforms.direction.value.distanceTo(new T.Vector3(-.6,.8,0))<.0001)
  setField(0x630042,0x110b1c)
  assert.equal(dome.material.uniforms.mid.value.getHex(),0x630042)
  assert.equal(dome.material.uniforms.top.value.getHex(),0x110b1c)
  assert.equal(scene.children.length,1)
  assert.equal(dome.userData.id,undefined)
})

for(const [w,d,h] of [[60,60,90],[56,46,85]]){
  test('the '+d+' cm wash area has a recessed drain and a clear rim',t=>{
    const {scene,s}=fixture(t)
    utilities(scene,{w,d,h,kind:'sink',fixed:true,finishes:{worktop:'slate'}},s,[])
    scene.updateMatrixWorld()
    const height=(x,z)=>{
      const ray=new T.Raycaster(new T.Vector3(x,h+6,z),new T.Vector3(0,-1,0))
      return ray.intersectObject(scene)[0].point.y
    }
    const lip=height(w*.46,0)
    assert.ok(Math.abs(lip-h)<1)
    assert.ok(height(0,2)<lip-8)
    if(d<55){
      assert.ok(height(0,-5)<lip-7)
      assert.ok(height(w*.34,2)<lip+1)
      assert.ok(height(w*.34,-d*.352)>lip-1)
    }
    assert.ok(height(w*.16,3)<lip-7)
    assert.ok(height(0,-d*.43)>lip-1)
  })
}

test('counter cups have an open top and a solid foot',t=>{
  const {scene,s}=fixture(t)
  utilities(scene,{w:60,d:60,h:90,kind:'counter',fixed:true,finishes:{worktop:'slate'}},s,[])
  scene.updateMatrixWorld()
  for(const i of [-1,1]){
    const ray=new T.Raycaster(new T.Vector3(60*.217+i*5,110,60*.07+i*3),new T.Vector3(0,-1,0))
    const bottom=ray.intersectObject(scene)[0].point.y
    assert.ok(bottom>90.35&&bottom<92)
  }
})

test('a folded throw turns over the seat edge without splitting the fabric',t=>{
  const {scene,s}=fixture(t)
  const wool=s.material(0xffcc88)
  for(const [w,d,y] of [[146,88,43],[120,78,38]]){
    const cloth=throwCloth(scene,s,w,d,y,wool)
    const folds=cloth.geometry.getAttribute('position')
    const ranges=new T.Box3().setFromObject(cloth,true)
    assert.ok(ranges.max.y>y&&ranges.max.y<y+6)
    assert.ok(ranges.min.y>4&&ranges.min.y<y*.6)
    assert.ok(ranges.min.z<6&&ranges.max.z>d*.5)
    assert.ok(ranges.min.x>-w*.5&&ranges.max.x<0)
    const p=new T.Vector3(),q=new T.Vector3()
    const index=cloth.geometry.index.array
    for(let i=0;i<index.length;i+=3){
      p.fromBufferAttribute(folds,index[i])
      for(const j of [1,2])assert.ok(p.distanceTo(q.fromBufferAttribute(folds,index[i+j]))<10)
    }
    assert.equal(wool.side,T.FrontSide)
  }
})

test('loose pillows fit between the arms over the seat',t=>{
  const {scene,s}=fixture(t)
  pillows(scene,s,146,88,43,0xbbaa88,0x443399)
  const range=new T.Box3().setFromObject(scene,true)
  assert.ok(range.min.x>-73&&range.max.x<73)
  assert.ok(range.min.y>37&&range.min.y<45)
  assert.ok(range.max.y<88&&range.max.y>74)
  assert.ok(range.max.z<20&&range.min.z>-40)
})

test('dining chairs stand on four feet and stay inside their plan, with no central swivel',t=>{
  const {scene,s}=fixture(t)
  s.shade=()=>{}
  s.wood=()=>s.material(0xf1edeb)
  s.pattern=()=>s.material(0x444444)
  s.fabric=()=>s.material(0x756963)
  const w=46,d=52,h=89
  workstation(scene,{w,d,h,kind:'chair',model:{color:'#eeeedd',form:'ladder-back'}},s,[],{})
  const bounds=new T.Box3().setFromObject(scene,true)
  assert.ok(bounds.min.z>=-d/2&&bounds.max.z<=d/2)
  assert.ok(bounds.min.x>=-w/2&&bounds.max.x<=w/2)
  assert.ok(Math.abs(bounds.max.y-h)<.1)
  const feet=[]
  scene.traverse(m=>{
    if(!m.isMesh)return
    const b=new T.Box3().setFromObject(m,true)
    if(b.min.y<1)feet.push(b.getCenter(new T.Vector3()))
  })
  assert.equal(feet.length,4)
  assert.ok(feet.every(p=>Math.abs(p.x)>15&&Math.abs(p.z)>16))
})

test('mesh backs curve around the seat within the chair footprint',t=>{
  for(const [w,d,h,form] of [[70,70,113,'short-mesh'],[64,61,138,'tall-mesh']]){
    const {scene,s}=fixture(t)
    s.shade=()=>{}
    s.pattern=()=>s.material(0x444444)
    s.fabric=()=>s.material(0x232323)
    s.wood=()=>s.material(0xaf9137)
    const model={form,color:'#242628'}
    workstation(scene,{w,d,h,kind:'chair',model},s,[],{})
    const bounds=new T.Box3().setFromObject(scene,true)
    assert.ok(bounds.min.z>=-d/2&&bounds.max.z<=d/2)
    assert.ok(bounds.min.x>=-w/2&&bounds.max.x<=w/2)
    assert.ok(bounds.max.y<=h+1&&bounds.max.y>=h-6)
    let panel
    scene.traverse(m=>{if(m.material?.alphaTest)panel=m.geometry})
    panel.computeBoundingBox()
    const box=panel.boundingBox
    assert.ok(box.max.z-box.min.z>4)
    assert.ok(box.max.x-box.min.x>30)
  }
})

test('the folds of both curtain weights clear a projecting sill',t=>{
  for(const form of ['lined','sheer']){
    const {scene,s}=fixture(t)
    const surface={id:'fabric',model:{form,color:'#d9c8b7'}}
    curtain(scene,s,surface,0,0,0,174,226)
    scene.updateMatrixWorld()
    const panels=[]
    scene.traverse(node=>{
      if(node.isMesh&&node.geometry.type==='PlaneGeometry')panels.push(node)
    })
    assert.equal(panels.length,2)
    for(const panel of panels){
      assert.equal(panel.userData.id,surface.id)
      const cloth=new T.Box3().setFromObject(panel,true)
      assert.ok(cloth.min.z>18)
      assert.ok(cloth.min.y>0&&cloth.min.y<6)
    }
  }
})

test('linen follows its mattress, joins around both faces and forms real folds',t=>{
  for(const [width,depth] of [[85,196],[153,203],[198,216]]){
    const room=new T.Group()
    const s=studio(room,()=>{})
    t.after(()=>s.dispose())
    const {cover,runner,pillows}=bedding(room,s,width,depth,44,0xd4cabd,0xcd9948,0xfffcf7)
    assert.equal(pillows.length,width<125?1:2)
    const bounds=new T.Box3().setFromObject(room)
    assert.ok(bounds.min.x>=-width/2-2&&bounds.max.x<=width/2+2)
    assert.ok(bounds.min.z>=-depth/2&&bounds.max.z<=depth/2)
    assert.ok(bounds.min.y>20&&bounds.max.y<73)
    for(const cloth of [cover,runner]){
      const {geometry}=cloth
      const points=geometry.attributes.position
      assert.ok(points.count>=400&&points.count<=11000)
      assert.ok(Array.from(points.array).every(Number.isFinite))
      const half=points.count/2
      let min=Infinity,max=-Infinity
      for(let i=0;i<half;i++){
        const level=points.getY(i)
        assert.ok(level>points.getY(i+half))
        if(Math.abs(points.getX(i))<width*.34){
          min=Math.min(min,level)
          max=Math.max(max,level)
        }
      }
      assert.ok(max-min>1.5)
      const edge=new Map()
      const index=geometry.index.array
      for(let i=0;i<index.length;i+=3)for(let k=0;k<3;k++){
        const a=index[i+k],b=index[i+(k+1)%3]
        const id=Math.min(a,b)*points.count+Math.max(a,b)
        edge.set(id,(edge.get(id)??0)+1)
      }
      assert.ok(Array.from(edge.values()).every(n=>n===2))
    }
    const second=bedding(room,s,width,depth,44,0xddf0ff,0xd2c189,0xffffff)
    assert.equal(cover.geometry,second.cover.geometry)
    assert.notEqual(cover.material,second.cover.material)
  }
})

test('welt follows the edge of a long or narrow upholstered panel',t=>{
  const room=new T.Group()
  const s=studio(room,()=>{})
  t.after(()=>s.dispose())
  for(const [w,h] of [[190,52],[61,40],[70,13],[25,7]]){
    const seam=welt(room,s,0xa06c34,0,0,0,w,h)
    const bounds=new T.Box3().setFromObject(seam)
    const size=bounds.getSize(new T.Vector3())
    assert.ok(size.x>=w&&size.x<w+1)
    assert.ok(size.y>=h&&size.y<h+1)
    assert.ok(size.z<.7&&size.z>.45)
  }
  assert.equal(welt(room,s,0xfefefe,0,0,0,4,8),undefined)
})

test('the quilt covers the foot and the pillow seams settle near the mattress',t=>{
  const room=new T.Group()
  const s=studio(room,()=>{})
  t.after(()=>s.dispose())
  const {cover,pillows}=bedding(room,s,175,200,44,0xd4cabd,0xcd9948,0xfffcf7)
  room.updateMatrixWorld()
  const p=new T.Vector3()
  const upper=cover.geometry.attributes.position
  for(let i=0;i<upper.count/2;i++){
    p.fromBufferAttribute(upper,i).applyMatrix4(cover.matrixWorld)
    if(Math.abs(p.x)<85&&p.z>=89)assert.ok(p.y>=45,'the mattress must stay below the cover')
  }
  for(const pillow of pillows){
    const bounds=new T.Box3().setFromObject(pillow)
    assert.ok(bounds.max.y>58&&bounds.min.y<=45&&bounds.min.y>42)
    const points=pillow.geometry.attributes.position
    let edge=[]
    for(let i=0;i<points.count;i++){
      p.fromBufferAttribute(points,i).applyMatrix4(pillow.matrixWorld)
      if(p.z>bounds.max.z-2)edge.push(p.y)
    }
    assert.ok(edge.length>5&&Math.max(...edge)<50)
  }
})
