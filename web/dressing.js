import * as T from 'three'

const css=color=>'#'+color.toString(16).padStart(6,'0')
const number=hex=>Number.parseInt(hex.slice(1),16)
export function picture(s,tones){
  const c=[tones.accent,tones.detail,tones.wood]
  return s.pattern('print-'+c.join('-'),512,672,(ctx,w,h)=>{
    ctx.fillStyle='#efe1ca'
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#e2d0b1'
    ctx.fillRect(35,35,w-70,h-70)
    ctx.fillStyle=css(c[0])
    ctx.beginPath();ctx.arc(230,260,164,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#333331'
    ctx.fillRect(85,300,146,265)
    ctx.fillStyle=css(c[1])
    ctx.beginPath();ctx.arc(323,445,115,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle='#e4cfaf'
    ctx.lineWidth=4
    for(let i=0;i<5;i++){
      ctx.beginPath();ctx.arc(405,234,119+i*15,.19,2.4);ctx.stroke()
    }
  })
}
export function curtainPanels(width,form){
  const lined=form==='lined'
  const span=width*(lined?.465:.24)
  const center=(width-span)/2+7
  const covered=Math.min(1,Math.max(0,span-7)*2/width)
  return {span,center,lined,transmission:1-covered*(lined?.92:.48)}
}

export function curtain(parent,s,surface,x,z,angle,width,top){
  if(!surface?.model)return
  const {model,id}=surface
  const panel=s.group(parent,x,0,z,angle)
  const {lined,span,center:offset}=curtainPanels(width,model.form)
  const color=number(model.color)
  const cloth=s.photo('rough_linen',lined?2.45:1.8,4,color,.28)
  const material=s.material(0x7d7a70,{roughness:.31,metalness:.7})
  const rail=24
  const rod=s.cylinder(panel,material,0,top,rail,2.4,width+29)
  rod.rotation.z=Math.PI/2
  const wave=s.geometry('wave',()=>{
    const mesh=new T.PlaneGeometry(1,1,80,10)
    const p=mesh.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+.5,v=p.getY(i)+.5
      const t=u*12*Math.PI
      const depth=Math.cos(t+Math.sin(v*Math.PI)*.21)*3.2+Math.cos(2*t)*.46
      p.setXYZ(i,(u-.5)*(1+.09*(1-v)),v-.5+.0027*Math.sin(t)*(1-v),depth)
    }
    mesh.computeVertexNormals()
    return mesh
  })
  cloth.side=T.DoubleSide
  if(!lined){cloth.transparent=true;cloth.opacity=.73;cloth.depthWrite=false}
  const ring=s.geometry('curtain-ring',()=>new T.TorusGeometry(2.42,.24,6,16))
  for(const sign of [-1,1]){
    const center=sign*offset
    s.shape(panel,wave,cloth,center,top/2+.5,rail,span,top-5,1)
    const bracket=sign*(width/2+10)
    s.cylinder(panel,material,bracket,top-1,4.7,5.2,1.8).rotation.x=Math.PI/2
    s.cylinder(panel,material,bracket,top-1,(rail+5)/2,1.4,rail-5).rotation.x=Math.PI/2
    for(let n=0;n<6;n++){
      const hook=center+span*((n+.25)/6-.5)
      s.shape(panel,ring,material,hook,top-.62,rail).rotation.y=Math.PI/2
    }
    s.oval(panel,material,sign*(width/2+16),top,rail,5,4,4)
  }
  panel.traverse(o=>o.userData.id=id)
}

function matCover(s,model){
  const tufted=model.form==='tufted'
  return s.pattern(model.form+'-'+model.color,360,240,(ctx,w,h)=>{
    ctx.fillStyle=model.color
    ctx.fillRect(0,0,w,h)
    let seed=547
    const random=()=>((seed=seed*16807%2147483647)/2147483647)
    const gap=tufted?8:3
    ctx.fillStyle=tufted?'#52331f33':'#2c27220e'
    ctx.fillRect(5,5,w-10,h-10)
    for(let y=9;y<h-6;y+=gap)for(let x=9;x<w-6;x+=gap){
      const u=x+random()*1.75,v=y+random()*1.75
      const angle=Math.PI*(.18+random()*.46)
      for(const [dy,c] of [[1,'#412f2425'],[0,model.color],[-1,'#ffffff3d']]){
        ctx.fillStyle=c
        ctx.beginPath()
        ctx.ellipse(u,v+dy,gap*(dy<0?.29:.48),gap*(tufted?.39:.44),angle,0,Math.PI*2)
        ctx.fill()
      }
    }
    ctx.lineWidth=1.5
    ctx.setLineDash([3,2])
    ctx.strokeStyle='#5e4d372e'
    ctx.strokeRect(4,4,w-8,h-8)
  })
}

export function rug(parent,s,slot,tones){
  if(!slot?.model)return
  const {x,y,turn,model,id}=slot
  const [w,d,h]=model.dimensions
  const g=s.group(parent,x,0,y,-turn*Math.PI/180)
  const color=number(model.color)
  if(model.form==='terry'||model.form==='tufted'){
    s.box(g,color,0,h*.5,0,w,h,d,Math.min(.6,h*.49))
    s.floor(g,matCover(s,model),0,h+.025,0,w-.6,d-.6)
    g.traverse(o=>o.userData.id=id)
    return
  }
  const woven=model.form==='woven'
  const cloth=s.photo('rough_linen',w/20,d/20,color,woven?.46:.9)
  s.box(g,cloth,0,h*.5,0,w,h,d,Math.min(.5,h*.45))
  const edge=s.fabric(woven?0x47443d:tones.wood)
  for(const side of [-1,1]){
    for(const n of woven?[3,4,8,11]:[4]){
      s.box(g,edge,side*(w/2-n),h+.04,0,n===8?1.7:.6,.08,d-.4)
    }
    if(!woven)s.box(g,edge,0,h+.04,side*(d/2-4),w-8,.08,.42)
  }
  if(woven)for(let i=-d*.49;i<d*.5;i+=2.6){
    for(const side of [-1,1])s.box(g,cloth,side*(w/2+.92),h*.43,i,2,.48,1.3,.22)
  }
  g.traverse(o=>o.userData.id=id)
}

export function ceilingLamp(parent,s,slot,r,x,z){
  const fixture=s.group(parent,x,r.h,z)
  const glow=slot?.model?.color?number(slot.model.color):0xffe7be
  const finish=s.material(0x635444,{metalness:.64,roughness:.27})
  const broad=Math.min(r.w,r.d)>290
  const radius=broad?42:25
  const light=s.lit(glow,broad?.46:.66)
  s.cylinder(fixture,finish,0,-1.7,0,13,3)
  s.cylinder(fixture,finish,0,-7,0,1.35,11)
  s.cylinder(fixture,s.fabric(0xdac6a8),0,-13,0,radius,10)
  s.cylinder(fixture,light,0,-18.05,0,radius-1,.44)
  s.cylinder(fixture,finish,0,-18.25,0,3,.6)
  fixture.traverse(o=>{o.castShadow=false;if(slot)o.userData.id=slot.id})
}

export function planter(parent,s,x,y,z,height,detail){
  const root=s.group(parent,x,y,z)
  const w=height*.36
  const clay=s.material(detail,{roughness:.48})
  s.cylinder(root,clay,0,height*.135,0,w,height*.27)
  s.cylinder(root,clay,0,height*.25,0,w*1.04,height*.061)
  s.cylinder(root,0x443626,0,height*.28,0,w*.9,.4)
  for(let n=0;n<13;n++){
    const leaf=s.group(root,0,height*.28,0,n*2.39)
    const h=height*(.18+(n%5)*.084)
    s.cylinder(leaf,0x405d38,h*.125,h*.46,0,.4,h).rotation.z=-.26
    s.oval(leaf,[0x4c603c,0x657a48,0x8c975e][n%3],h*.45,h,0,height*.14,height*.4,height*.062).rotation.z=-.97
  }
  return root
}
