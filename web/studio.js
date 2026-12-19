import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export function studio(scene,refresh,loader=new T.TextureLoader()){
  const pool=new Set(),surfaces=new Map(),shapes=new Map(),images=new Map(),patterns=new Map()
  let disposed=false
  const keep=value=>{pool.add(value);return value}
  const cube=keep(new T.BoxGeometry()),tube=keep(new T.CylinderGeometry(.5,.5,1,18))
  const sphere=keep(new T.SphereGeometry(.5,16,10)),flat=keep(new T.PlaneGeometry())
  function material(color,options={}){
    if(color?.isMaterial)return color
    const key=JSON.stringify([color,options])
    if(!surfaces.has(key)){
      const {roughness=.76,metalness=0,...matte}=options
      surfaces.set(key,keep(roughness<.55||metalness>.15?
        new T.MeshStandardMaterial({color,roughness,metalness,...matte}):
        new T.MeshLambertMaterial({color,...matte})))
    }
    return surfaces.get(key)
  }
  function lit(color,intensity=.7){
    return material(color,{emissive:color,emissiveIntensity:intensity})
  }
  function canvas(w,h,draw){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    draw(c.getContext('2d'),w,h)
    const texture=keep(new T.CanvasTexture(c))
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=4
    return texture
  }
  function pattern(name,w,h,draw){
    if(!patterns.has(name))patterns.set(name,keep(new T.MeshLambertMaterial({map:canvas(w,h,draw)})))
    return patterns.get(name)
  }
  const averages={
    wooden_floor_02:[.7207,.5344,.3839],rough_linen:[.5698,.6708,.8054],
    white_plaster_02:[.5557,.5306,.48],white_oak_veneer:[.5643,.4748,.3861],
    concrete_pavement:[.4996,.4563,.4017]
  }
  const normals={wooden_floor_02:.45,rough_linen:.38,white_plaster_02:.19}
  const swatches=new Map()
  function swatch(name){
    if(!swatches.has(name)){
      const rgb=averages[name]?.map(n=>Math.round(n*255))??[128,128,255]
      const texture=keep(new T.DataTexture(new Uint8Array([...rgb,255]),1,1))
      if(averages[name])texture.colorSpace=T.SRGBColorSpace
      texture.needsUpdate=true
      swatches.set(name,texture)
    }
    return swatches.get(name)
  }
  function photo(name,x,z,tint=0xffffff,strength=normals[name]??0){
    const key=[name,x,z,tint,strength].join('-')
    if(surfaces.has(key))return surfaces.get(key)
    const m=keep(new T.MeshLambertMaterial({color:tint,map:swatch(name),normalMap:strength?swatch('normal'):null}))
    surfaces.set(key,m)
    const [red,green,blue]=averages[name]
    const baseColor=new T.Color(red,green,blue).convertSRGBToLinear()
    const contrast={white_plaster_02:.19,wooden_floor_02:.56,white_oak_veneer:.65,rough_linen:.78,concrete_pavement:.76}[name]
    const intensity=name==='white_plaster_02'?.68:.84
    m.color.multiply(new T.Color(intensity/baseColor.r,intensity/baseColor.g,intensity/baseColor.b))
    m.normalScale.setScalar(strength)
    m.onBeforeCompile=shader=>{
      shader.uniforms.reflectance={value:new T.Vector4(...baseColor.toArray(),contrast)}
      shader.fragmentShader='uniform vec4 reflectance;\n'+shader.fragmentShader.replace('#include <map_fragment>',
        'vec3 baseReflectance=diffuseColor.rgb*reflectance.rgb;\n#include <map_fragment>\ndiffuseColor.rgb=mix(baseReflectance,diffuseColor.rgb,reflectance.a);')
    }
    m.customProgramCacheKey=()=>'photo'
    function attach(file,slot){
      if(!images.has(file))images.set(file,loader.loadAsync('./'+file+'.jpg'))
      images.get(file).then(base=>{
        if(disposed)return
        const texture=keep(base.clone())
        texture.wrapS=texture.wrapT=T.RepeatWrapping
        texture.repeat.set(x,z)
        texture.anisotropy=4
        if(slot==='map')texture.colorSpace=T.SRGBColorSpace
        m[slot]=texture
        refresh()
      }).catch(()=>{})
    }
    attach(name,'map')
    if(strength)attach(name+'_normal','normalMap')
    return m
  }
  const wood=tone=>photo('white_oak_veneer',1,.67,tone)
  const fabric=tone=>photo('rough_linen',2,1.3,tone)
  function herringbone(w,d){
    const material=pattern('chevron-'+w+'-'+d,1024,1024,ctx=>{
      ctx.fillStyle='#77563f'
      ctx.fillRect(0,0,1024,1024)
      for(let y=-3;y<16;y++)for(let x=-3;x<16;x++){
        const k=(x+y+8)%8
        if(k!==0&&k!==4)continue
        ctx.save()
        ctx.translate(64*x,64*y)
        if(k===4){ctx.translate(64,0);ctx.rotate(Math.PI/2)}
        let seed=((x+16)%16)*911+((y+16)%16)*1111+7
        const random=()=>((seed=seed*16807%2147483647)/2147483647)
        ctx.fillStyle='hsl('+(26+random()*5)+' 39% '+(51+random()*12+'%')+')'
        ctx.fillRect(.55,.55,254.9,62.9)
        for(let i=0;i<75;i++){
          ctx.fillStyle=i%2?'#441e0915':'#fff4d51a'
          ctx.fillRect(1+random()*150,2+random()*60,15+random()*90,.2+random()*.8)
        }
        ctx.restore()
      }
    })
    material.map.wrapS=material.map.wrapT=T.RepeatWrapping
    material.map.repeat.set(w/128,d/128)
    return material
  }
  function geometry(id,create){
    if(!shapes.has(id))shapes.set(id,keep(create()))
    return shapes.get(id)
  }
  function tile(name,color){
    return pattern(name+'-'+color,512,512,(ctx,w,h)=>{
      ctx.fillStyle='#'+color.toString(16).padStart(6,'0')
      ctx.fillRect(0,0,w,h)
      let n=257
      for(let i=0;i<11000;i++){
        n=n*16807%2147483647
        ctx.fillStyle=i%2?'#ffffff14':'#1c130512'
        ctx.fillRect(n%512,n/512%512,2+i%4,1+i%3)
      }
      ctx.strokeStyle='#51494288'
      ctx.lineWidth=7
      ctx.strokeRect(0,0,w,h)
      ctx.strokeStyle='#ffffffe0'
      ctx.lineWidth=2
      ctx.strokeRect(5,5,w-10,h-10)
    })
  }
  function grid(name,color,u,v){
    const key=[name,color,u,v].join('-')
    if(!patterns.has(key)){
      const m=keep(tile(name,color).clone())
      m.map=keep(m.map.clone())
      m.map.wrapS=m.map.wrapT=T.RepeatWrapping
      m.map.repeat.set(u,v)
      m.map.anisotropy=4
      patterns.set(key,m)
    }
    return patterns.get(key)
  }
  function group(parent,x=0,y=0,z=0,turn=0){
    const g=new T.Group()
    g.position.set(x,y,z)
    g.rotation.y=turn
    parent.add(g)
    return g
  }
  function shape(parent,geo,tone,x,y,z,w=1,h=1,d=1){
    const obj=new T.Mesh(geo,material(tone))
    obj.position.set(x,y,z)
    obj.scale.set(w,h,d)
    obj.castShadow=!obj.material.transparent
    obj.receiveShadow=true
    parent.add(obj)
    return obj
  }
  function box(g,c,x,y,z,w,h,d,r=0){
    if(!r)return shape(g,cube,c,x,y,z,w,h,d)
    const key=[w,h,d,r].join(',')
    if(!shapes.has(key))shapes.set(key,keep(new RoundedBoxGeometry(w,h,d,r<3?1:2,r)))
    return shape(g,shapes.get(key),c,x,y,z)
  }
  const cylinder=(g,c,x,y,z,w,h,d=w)=>shape(g,tube,c,x,y,z,w,h,d)
  const oval=(g,c,x,y,z,w,h,d)=>shape(g,sphere,c,x,y,z,w,h,d)
  function floor(g,c,x,y,z,w,d){
    const plane=shape(g,flat,c,x,y,z,w,d,1)
    plane.rotation.x=-Math.PI/2
    plane.castShadow=false
    return plane
  }
  function slab(parent,x,z,w,d){
    const shell=geometry('open-slab',()=>{
      const shape=cube.clone()
      const up=shape.getAttribute('normal')
      shape.setIndex(Array.from(shape.index.array).filter(vertex=>up.getY(vertex)<.5))
      shape.clearGroups()
      return shape
    })
    return shape(parent,shell,0x958876,x,-7,z,w,14,d)
  }
  let contact
  const shade=(g,x,z,w,d,y=.55)=>{
    if(!contact){
      const map=canvas(128,128,(ctx,w,h)=>{
        const fade=ctx.createRadialGradient(64,64,12,64,64,64)
        fade.addColorStop(0,'rgba(40,22,10,0.64)')
        fade.addColorStop(.54,'rgba(42,27,19,0.32)')
        fade.addColorStop(1,'rgba(32,20,10,0)')
        ctx.fillStyle=fade;ctx.fillRect(0,0,w,h)
      })
      contact=keep(new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
    }
    const o=floor(g,contact,x,y,z,w,d)
    o.userData.passThrough=true
    return o
  }
  function compact(parent){
    parent.updateWorldMatrix(true,true)
    const inverse=parent.matrixWorld.clone().invert()
    const batches=new Map()
    parent.traverse(node=>{
      if(!node.isMesh)return
      const k=[node.geometry.uuid,node.material.uuid,node.castShadow,node.receiveShadow,node.userData.passThrough,node.userData.id].join()
      if(!batches.has(k))batches.set(k,[])
      batches.get(k).push(node)
    })
    for(const nodes of batches.values()){
      if(nodes.length<2)continue
      const first=nodes[0],mesh=keep(new T.InstancedMesh(first.geometry,first.material,nodes.length))
      mesh.castShadow=first.castShadow
      mesh.userData={...first.userData}
      mesh.receiveShadow=first.receiveShadow
      for(const [i,node] of nodes.entries()){
        mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,node.matrixWorld))
        node.removeFromParent()
      }
      mesh.computeBoundingSphere()
      parent.add(mesh)
    }
  }
  function release(root){
    root.traverse(node=>{
      if(node.isInstancedMesh&&pool.delete(node))node.dispose()
    })
    root.clear()
  }
  function dispose(){
    disposed=true
    for(const resource of pool)resource.dispose()
    images.forEach(p=>p.then(t=>t.dispose()).catch(()=>{}))
    pool.clear()
  }
  return {keep,material,lit,canvas,pattern,photo,wood,fabric,herringbone,geometry,grid,group,shape,box,cylinder,oval,floor,slab,shade,compact,release,dispose}
}
