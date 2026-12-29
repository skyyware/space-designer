import * as T from 'three'
import {targets,initial} from '../src/plan.mjs'
import {palette} from '../src/scene.mjs'
import {studio} from './studio.js'
import {furnish} from './furnish.js'
import {rug,curtain} from './dressing.js'
import {audioSet,panel,readingLamp} from './workplace.js'
import {brewer,countertopAppliance} from './utilities.js'

export function productModel(root,s,plan,p){
  const target=targets(plan).find(item=>item.id===p.target)
  const {model}=p
  if(!target||!model)return
  const tone=Number.parseInt(model.color.slice(1),16)
  const tones=palette(initial(plan))
  if(model.part==='body'){
    const [w,d,h]=p.size??[target.w,target.d,target.h]
    const item={...target,w,d,h,model,finishes:{},dressing:[]}
    furnish(root,item,s,tones,[p],true)
  }else if(model.part==='brewer'){
    brewer(root,s,model)
  }else if(model.part==='screen'){
    panel(root,s,model)
  }else if(model.part==='audio'){
    audioSet(root,s,model)
  }else if(model.part==='appliance'){
    countertopAppliance(root,s,model)
  }else if(model.part==='light'){
    readingLamp(root,s,tone)
  }else if(model.part==='mattress'){
    const [w,d,h]=model.dimensions
    s.box(root,tone,0,h/2,0,w,h,d,Math.min(5,h*.42))
    for(const side of [-1,1])s.box(root,0xe6e1d8,0,h*.45,side*d/2,w-5,.9,.72,.24)
  }else if(model.part==='slats'){
    const [w,d,h]=model.dimensions
    for(const side of [-1,1])s.box(root,0x826b50,w*.422*side,.5,0,2,1,d)
    for(let i=0;i<18;i++)s.box(root,tone,0,h/2,(i-8.5)*d/18,w,h*.5,d/28,.54)
  }else if(target.kind==='rug'){
    rug(root,s,{...target,x:0,y:0,turn:0,model},tones)
  }else if(target.kind==='curtain'){
    const opening=plan.openings.find(op=>op.id===target.opening)
    const room=plan.rooms.find(r=>r.id===target.room)
    curtain(root,s,{...target,model},0,0,0,opening.width,Math.min((opening.height??214)+14,room.h-6))
  }else if(target.kind==='paint'){
    const finish=s.keep(new T.MeshBasicMaterial({color:tone}))
    s.box(root,0xf6f4ee,0,0,-.8,72,80,1.3,.57)
    s.box(root,finish,0,3.8,0,66,66,.66,.27)
  }else if(target.kind==='light'){
    const metal=s.material(0xa6a198)
    s.oval(root,s.lit(tone,.45),0,8.6,0,6.3,6.3,6.3)
    s.oval(root,tone,0,6.3,0,5.47,6.5,5.47)
    s.cylinder(root,metal,0,2,0,2.7,3.2)
    s.cylinder(root,0x414044,0,.22,0,1.27,.44)
    for(let y=.6;y<3.4;y+=.56)s.cylinder(root,metal,0,y,0,3.13,.37)
  }
  root.rotation.set(target.kind==='rug'?.93:target.kind==='paint'?.04:.36,
    target.kind==='paint'?-.13:target.kind==='curtain'?-.23:-.58,0)
}

function drawingBoard(plan){
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
  if(!context)return
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,50000)
  const s=studio(scene,()=>{})
  const study={...s,shade:()=>{},wood:c=>s.material(c),fabric:c=>s.material(c),
    photo:(_,u,v,c)=>s.keep(s.material(c).clone())}
  const fill=new T.HemisphereLight(0xfffaff,0xdbcab7,1.86)
  const key=new T.DirectionalLight(0xfff7f1,1.94)
  const rim=new T.DirectionalLight(0xe4eeff,.92)
  key.position.set(-5,8,4)
  rim.position.set(1,2,-3)
  scene.add(fill,key,rim)
  const width=252,height=224
  renderer.setSize(width,height,false)
  const root=s.group(scene)
  return {
    render(p){
      productModel(root,study,plan,p)
      const bounds=new T.Box3().setFromObject(root,true)
      if(bounds.isEmpty())return
      const center=bounds.getCenter(new T.Vector3())
      const size=bounds.getSize(new T.Vector3())
      const radius=.56*Math.max(size.x*height/width,size.y)
      camera.position.copy(center)
      camera.position.z+=20000
      camera.left=-(camera.right=radius*width/height)
      camera.bottom=-(camera.top=radius)
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      const image=document.createElement('canvas')
      image.width=width;image.height=height
      image.getContext('2d').drawImage(canvas,0,0)
      s.release(root)
      return image
    },
    dispose(){
      s.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}

export function sketches(plan){
  const products=new Map(plan.catalog.map(p=>[p.id,p]))
  const cache=new Map(),pending=new Set()
  let task,board,disabled=false
  const id=node=>node.closest('[data-product]').dataset.product
  function next(){
    task=undefined
    const node=pending.values().next().value
    if(!node||disabled)return
    pending.delete(node)
    if(node.isConnected){
      const product=products.get(id(node))
      if(product?.model){
        try{
          board??=drawingBoard(plan)
          if(!board){disabled=true;return}
          const image=board.render(product)
          if(image){
            cache.set(product.id,image)
            node.replaceChildren(image)
          }
        }catch{
          disabled=true
          board?.dispose()
          board=null
        }
      }
    }
    if(pending.size)task=requestAnimationFrame(next)
  }
  const watch=new IntersectionObserver(entries=>{
    for(const {isIntersecting,target} of entries){
      if(isIntersecting&&target.isConnected){
        pending.add(target)
        watch.unobserve(target)
      }
    }
    if(!task&&pending.size)task=requestAnimationFrame(next)
  },{rootMargin:'180px'})
  function stop(){
    watch.disconnect()
    cancelAnimationFrame(task)
    task=undefined
    pending.clear()
  }
  return {
    show(container){
      stop()
      for(const node of container.querySelectorAll('.pict')){
        const image=cache.get(id(node))
        if(image)node.replaceChildren(image)
        else if(!disabled)watch.observe(node)
      }
    },
    dispose(){
      stop()
      cache.clear()
      board?.dispose()
    }
  }
}
