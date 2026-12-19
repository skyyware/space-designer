import {DoubleSide} from 'three'
import {planter} from './dressing.js'

const black=0x212429
const white=0xeeeae3
const accent=0x89e0da
const color=hex=>Number.parseInt(hex.slice(1),16)
function display(s,night=false){
  return s.pattern(night?'tv':'studio',768,432,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,w,h)
    gradient.addColorStop(0,night?'#192025':'#413b70')
    gradient.addColorStop(.58,night?'#11161b':'#126682')
    gradient.addColorStop(1,night?'#202629':'#3e2f65')
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h)
    if(!night){
      ctx.fillStyle='#ffb68a'
      ctx.beginPath();ctx.arc(464,186,95,0,Math.PI*2);ctx.fill()
      for(let j=0;j<6;j++){
        ctx.fillStyle=['#486883','#224361','#234054','#1f2947','#202434','#10192a'][j]
        ctx.beginPath();ctx.moveTo(0,h)
        for(let x=0;x<=w+14;x+=12)ctx.lineTo(x,208+j*36+Math.sin(x*.014+j)*33+Math.cos(x*.023+j)*21)
        ctx.lineTo(w,h);ctx.fill()
      }
      for(let n=0;n<11;n++){ctx.fillStyle=n%2?'#eea265':'#e1cfc3';ctx.fillRect(232+n*28,401,15,15)}
    }
    const reflection=ctx.createLinearGradient(0,0,w*.7,0)
    reflection.addColorStop(0,night?'#a1afbe55':'#f1ffff22')
    reflection.addColorStop(1,'#ffffff00')
    ctx.fillStyle=reflection
    for(let n=0;n<3;n++)ctx.fillRect(n*168,25,151,275)
  })
}

export function workstation(g,f,s,products,tones){
  const {box,cylinder,oval,shade,group,lit}=s
  const {w,d,h,kind,model}=f
  const form=model?.form
  const base=model?.color?color(model.color):tones.wood
  const finish=model?.color&&form!=='drawers'?base:s.wood(base)
  const b=(c,x,y,z,width,height,depth,r=0)=>box(g,c,x,y,z,width,height,depth,r)
  const post=(c,x,y,z,width,height)=>cylinder(g,c,x,y,z,width,height)
  const chrome=s.material(0xa6a7a5,{roughness:.26,metalness:.7})
  if(kind==='desk'){
    const equipment=form==='trestle'
    const drawers=form==='drawers'
    const top=equipment?3.5:3.4
    b(finish,0,h-top/2,equipment?5:0,w,top,equipment?d-10:d,.73)
    const legs=drawers?white:model?base:black
    for(const i of [-1,1]){
      if(equipment){
        for(const j of [-1,1]){
          b(legs,i*(w/2-9),(h-top)/2,j*d*.34,5.6,h-top,4.5,.9)
          b(0x171719,i*(w/2-9),2.1,j*d*.34,4.1,4,3.8,.7)
        }
        b(legs,i*(w/2-9),4,0,5.5,4,d*.78,.8)
        b(legs,i*(w/2-9),h-6,0,5.5,5,d*.78,.8)
        b(chrome,i*(w/2-12),h-14,0,.7,1.4,d*.64,.21)
      }else if(drawers&&i===-1){
        const x=-w/2+19
        b(white,x,(h-4)/2,0,36,h-4,d-3,.6)
        for(let n=0;n<5;n++){
          const y=n*(h-5)/5+(h-5)/10
          b(0xfaf8f4,x,y,d/2-.4,35,(h-5)/5-.55,1.8,.5)
          b(0x635e57,x,y+(h-5)/10-1,d/2+.63,13,2,.6,.35)
        }
      }else for(const j of [-1,1]){
        const x=i*(w/2-8),z=j*(d/2-8)
        post(legs,x,(h-top)/2,z,4.3,h-top)
        post(chrome,x,1,z,4.2,2)
        post(legs,x,h-4,z,8,1.4)
        shade(g,x,z,19,17)
      }
    }
    if(equipment){
      b(black,0,h-4,-d/2+5,w,2,10)
      for(let i=0;i<34;i++)b(0x45464a,(i-16.5)*(w-4)/34,h-1.6,-d/2+5,1.2,1.1,9.3)
      b(black,0,h-15,-d*.4,w-16,6,9,1)
    }
    const monitor=Math.min(w*.57,73)
    b(black,0,h+1,-d*.26,25,1.85,18,.84)
    post(black,0,h+15,-d*.30,4,29)
    b(black,0,h+30,-d*.23,monitor,monitor*.565,3.3,1.15)
    const wallpaper=display(s)
    wallpaper.emissiveMap=wallpaper.map
    wallpaper.emissive.set(0xffffff)
    wallpaper.emissiveIntensity=.54
    b(wallpaper,0,h+30,-d*.23+1.72,monitor-1.7,monitor*.565-1.62,.21)
    b(lit(accent),monitor*.41,h+30-monitor*.277,-d*.23+1.78,.6,.3,.2)
    b(s.fabric(0x2d3034),0,h+.25,d*.19,w*.55,.5,d*.48,.18)
    b(black,-6,h+1.27,d*.16,38,1.74,13,.85)
    for(let row=0;row<5;row++)for(let key=0;key<16;key++){
      if(row===4&&key>=4&&key<10)continue
      const x=-22.59+key*2.22
      b(key===0&&row===0?tones.accent:0x585965,x,h+2.55,d*.16-4.64+row*2.32,2.01,.92,2.11,.22)
    }
    b(0x777779,-8.17,h+2.55,d*.16+4.64,13.07,.92,2.11,.22)
    oval(g,white,22,h+2.3,d*.17,6.4,4,10.3)
    b(black,22,h+4.2,d*.17-1.4,.74,.62,2.12,.23)
    const side=w*.404
    b(black,side,h+20.4,-d*.115,17,40.5,34,1.6)
    b(0x3a4249,side-8.5,h+20,-d*.115,.27,36.4,30,.12)
    for(const y of [8,20.2,32.4]){
      post(0x373c40,side,h+y,-d*.115+17.1,11.5,.6).rotation.x=Math.PI/2
      post(lit(0x63acbe,.29),side,h+y,-d*.115+17.5,9.8,.6).rotation.x=Math.PI/2
      post(0x252930,side,h+y,-d*.115+17.9,8.5,.35).rotation.x=Math.PI/2
      for(let i=0;i<7;i++){
        const angle=i*Math.PI*2/7
        b(0x3b4146,side+Math.cos(angle)*2.65,h+y+Math.sin(angle)*2.65,-d*.115+18.19,3.1,1.26,.3,.14).rotation.z=angle+.34
      }
    }
    b(lit(accent),side,h+39.7,-d*.115+17.4,3,.43,.45)
    const lamp=products.find(p=>p.model?.part==='light')
    if(lamp||!model){
      const x=-w*.394
      const light=lamp?color(lamp.model.color):black
      post(light,x,h+1,-d*.29,12,2)
      post(light,x,h+19,-d*.29,1.5,37)
      for(let i=0;i<10;i++){
        const a=i/9*Math.PI*.72
        const part=post(light,x+11-11*Math.cos(a),h+37+11*Math.sin(a),-d*.29,1.48,3.3)
        part.rotation.z=-a
      }
      post(light,x+19.5,h+44.3,-d*.29,4.5,11).rotation.z=.45
      post(lit(0xffcc89,1.25),x+21.9,h+39.2,-d*.29,4.3,.5).rotation.z=.45
    }
    for(const i of [0,1,2]){
      b(i===1?tones.detail:tones.accent,-w*.39+i*.6,h+.56+i*1.1,3,14,1.1,21,.29).rotation.y=(i-1)*.07
    }
  }else if(kind==='chair'){
    const arms=form!=='short-mesh'
    const fabric=s.fabric(model?.color?base:tones.fabric)
    const seat=Math.min(48,h*.5)
    post(chrome,0,23,0,4.7,38)
    post(black,0,15,0,7.3,19)
    for(let i=0;i<5;i++){
      const leg=group(g,0,0,0,i*Math.PI*2/5)
      box(leg,black,0,9,d*.201,4.1,3.4,d*.413,1.25).rotation.x=.095
      for(const sign of [-1,1])cylinder(leg,black,sign*1.48,3.6,d*.397,7.2,2.2).rotation.z=Math.PI/2
      shade(leg,0,d*.397,16,15)
    }
    const sw=Math.min(51,w*.84)
    b(black,0,seat-4,0,sw-2,7,d*.64,3)
    b(fabric,0,seat,0,sw,9,d*.73,4.35)
    const back=group(g,0,seat-2,-d*.334)
    back.rotation.x=-.088
    const bh=h-seat
    box(back,black,0,bh*.5,0,5,bh-2,6,1.7)
    for(const i of [-1,1]){
      box(back,black,i*(sw*.43-1.2),bh*.52,0,2.4,bh*.93,3,1.1)
      if(arms){
        post(black,i*sw*.498,seat+8,0,3,22)
        b(black,i*sw*.498,seat+20,0,6,4,d*.5,1.89)
      }
    }
    box(back,black,0,bh*.958,0,sw*.87,5,4,1.9)
    box(back,black,0,bh*.122,0,sw*.87,5,4,1.9)
    if(model){
      const mesh=s.pattern('mesh'+base,128,128,(ctx,w,h)=>{
        ctx.fillStyle='#'+base.toString(16).padStart(6,'0')
        for(let x=0;x<w;x+=5)ctx.fillRect(x,0,3,h)
        for(let y=0;y<h;y+=5)ctx.fillRect(0,y,w,2)
      })
      mesh.alphaTest=.45
      mesh.side=DoubleSide
      box(back,mesh,0,bh*.545,1.1,sw*.815,bh*.83,.45)
      box(back,fabric,0,bh*.25,1.8,sw*.72,9.6,4,1.85)
      if(form==='tall-mesh')box(back,fabric,0,bh*.88,3.1,sw*.85,20,7,3.4)
    }else box(back,fabric,0,bh*.56,1,sw*.83,bh*.88,7,3.2)
  }else{
    const shelf=model?.color?base:s.wood(tones.wood)
    const thin=form==='low-shelf'
    const thick=thin?4.3:2
    b(shelf,0,h-thick/2,0,w,thick,d,.62)
    b(shelf,0,thin?12:3,0,w-2,thick,d-1,.52)
    for(const x of (thin?[-.46,.46]:[-.49,0,.49]))b(shelf,x*w,h/2,0,thick,h-1,d-1,.63)
    if(!thin)b(shelf,0,h*.5,-d*.483,w-2,h-5,1.2)
    b(black,-w*.25,thin?17:8,1,31,5,23,1.4)
    for(let i=0;i<4;i++)b([tones.accent,white,tones.detail,0x617675][i],w*.26,(thin?15:6)+i*2.4,4,26-i*2,2.3,21,.6)
    const sw=Math.min(w*.81,103)
    for(const i of [-1,1])b(black,i*sw*.31,h+2.3,0,2,4.6,18,.81).rotation.y=i*.26
    b(black,0,h+sw*.28+4.5,0,sw,sw*.56,3,1.1)
    b(display(s,true),0,h+sw*.28+4.5,1.61,sw-1.64,sw*.56-1.64,.26)
    b(lit(0xbd4938,.5),sw*.43,h+4.9,1.55,.56,.27,.25)
    if(f.dressing.includes('plant'))planter(g,s,-w*.422,h,d*.22,31,0xb05a3f)
    b(black,w*.3,h+.75,d*.32,4,1.5,14,.62).rotation.y=-.54
  }
}
