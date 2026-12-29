import {CatmullRomCurve3,DoubleSide,PlaneGeometry,TubeGeometry,Vector3} from 'three'
import {planter} from './dressing.js'
import {mediaLayout} from '../src/plan.mjs'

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

function backrest(back,s,w,h,mesh,tall){
  const profile=(x,y)=>{
    const side=1-.12*Math.sin(y*Math.PI)-.095*(2*y-1)**8
    const half=w*.427*side
    const curve=Math.exp(-((y-.24)**2)/.032)
    const roll=x**2*(3.74+.75*curve)
    return new Vector3(x*half,h*(.12+y*.85)+(1.6-3.2*y)*x**4,curve*3.15+roll-(tall?y*1.25:0))
  }
  const suffix=[w,h,tall].join('-')
  const screen=s.geometry('back-'+suffix,()=>{
    const sheet=new PlaneGeometry(2,1,16,24)
    const points=sheet.getAttribute('position')
    for(let i=0;i<points.count;i++){
      const {x,y,z}=profile(points.getX(i),points.getY(i)+.5)
      points.setXYZ(i,x,y,z)
    }
    sheet.computeVertexNormals()
    return sheet
  })
  const loop=s.geometry('back-rim-'+suffix,()=>{
    const points=[]
    for(let i=0;i<40;i++){
      const v=i/10,t=v%1
      points.push(v<1?profile(-1,t):v<2?profile(2*t-1,1):v<3?profile(1,1-t):profile(1-2*t,0))
    }
    return new TubeGeometry(new CatmullRomCurve3(points,true),88,1.56,8,true)
  })
  s.shape(back,screen,mesh,0,0,0)
  s.shape(back,loop,black,0,0,0)
}

export function readingLamp(g,s,tone){
  const post=(x,y,width,height)=>s.cylinder(g,tone,x,y,0,width,height)
  post(0,1,12,2)
  post(0,19,1.5,37)
  const bend=s.geometry('lamp-stem',()=>new TubeGeometry(new CatmullRomCurve3(
    Array.from({length:11},(_,i)=>{
      const a=i/10*Math.PI*.72
      return new Vector3(11-11*Math.cos(a),37+11*Math.sin(a),0)
    })
  ),18,.74,8))
  s.shape(g,bend,tone,0,0,0)
  post(19.5,44.3,4.5,11).rotation.z=.45
  s.cylinder(g,s.lit(0xffcc89,1.25),21.9,39.2,0,4.3,.5).rotation.z=.45
}

export function audioSet(root,s,model,{speakerX=model.dimensions[0]*.68,speakerZ=0}={},level=0){
  const [w,d,h]=model.dimensions
  const pair=model.form==='stereo-pair'
  for(const x of pair?[-speakerX,speakerX]:[0]){
    const g=s.group(root,x,level,speakerZ)
    g.name='speaker'
    const front=pair ? .32 : .52
    s.box(g,color(model.color),0,h/2,-front/2,w,h,d-front,Math.min(h*.21,.8))
    if(pair){
      const size=Math.min(w,h*.66)
      for(const [y,diameter] of [[h*.34,size*.82],[h*.79,size*.37]]){
        const disc=(c,k,z,t)=>s.cylinder(g,c,0,y,d/2-z,diameter*k,t).rotation.x=Math.PI/2
        disc(0x101113,1,.25,.22)
        disc(0x47484a,.83,.15,.12)
        disc(0x1b1c20,.46,.08,.16)
      }
    }else{
      s.box(g,0x16191c,0,h*.5,(d-front-.02)/2,w-.5,h-.38,front-.02,.24)
      s.box(g,s.lit(0xa6dfd4,.45),0,h*.37,d/2-.02,.44,.11,.04)
      for(const x of [-1,0,1])s.box(g,0x141519,x*1.25,h-.04,0,.75,.08,.52,.04)
    }
  }
}

export function panel(g,s,model){
  const [w,d,h]=model.dimensions
  const shell=color(model.color)
  const foot=h-w*9/16
  const slim=Math.min(3.2,d*.33)
  for(const i of [-1,1]){
    s.box(g,shell,i*w*.316,foot*.5,0,2.4,foot,3,.44)
    s.box(g,shell,i*w*.316,.54,0,2,1.08,d,.47)
  }
  s.box(g,shell,0,h-(h-foot)/2,0,w,h-foot,slim,.69)
  s.box(g,shell,0,foot+(h-foot)*.33,-slim*.69,w*.66,(h-foot)*.58,slim,.45)
  s.box(g,display(s,true),0,h-(h-foot)/2,slim*.53,w-1.6,h-foot-1.8,.24,.1)
  s.box(g,s.lit(0xc64739,.63),w*.42,foot+.43,slim*.54,.64,.21,.23)
}

export function workstation(g,f,s,products,tones,isolated=false){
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
    const pedestal=form==='pedestal-desk'
    const drawers=form==='drawers'
    const apron=form==='apron-drawers'
    const top=apron?1.8:equipment?3.5:3.4
    b(finish,0,h-top/2,equipment?5:0,w,top,equipment?d-10:d,.73)
    const legs=drawers?white:model?base:black
    for(const i of [-1,1]){
      if(pedestal&&i===1){
        const span=Math.min(w*.29,39),center=w/2-span/2-1
        const height=h-top-6
        b(finish,center,height/2+2,0,span,height,d-4,1.1)
        for(let n=0;n<3;n++){
          const y=2+(n+.5)*height/3
          b(base,center,y,d/2-1.35,span-.65,height/3-.68,2.05,.51)
          b(0x524d4a,center,y+height/6-1.6,d/2-.27,span*.39,2,.36,.16)
        }
        for(const a of [-1,1])for(const side of [-1,1]){
          const x=center+a*(span/2-3),z=side*(d/2-5)
          post(chrome,x,h-top-2,z,3.6,4)
          post(black,x,1,z,3.3,2)
        }
      }else if(apron){
        const x=i*(w/2-2)
        for(const z of [-1,1])b(base,x,h/2,z*(d/2-2),2,h-1,2,.34)
        b(base,x,1.3,0,2,2,d-2,.32)
        b(base,i*(w-6)/4,h-6.9,d/2-1,w/2-3.6,9.3,1.9,.55)
        b(0xa6a19a,i*(w-6)/4,h-4,d/2-.05,10,1.9,.3,.14)
        b(base,i*(w/2-3.5),h-6,0,1.5,10,d-3,.35)
      }else if(equipment){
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
    if(isolated)return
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
    if(lamp||!model)readingLamp(group(g,-w*.394,h,-d*.29),s,lamp?color(lamp.model.color):black)
    for(const i of [0,1,2]){
      b(i===1?tones.detail:tones.accent,-w*.39+i*.6,h+.56+i*1.1,3,14,1.1,21,.29).rotation.y=(i-1)*.07
    }
  }else if(kind==='chair'&&form==='spindle'){
    const wood=s.wood(base)
    const seat=h*.5
    const back=-d*.43
    for(const side of [-1,1]){
      const x=side*(w*.5-2.2)
      b(wood,x,seat*.5,d*.36,3.3,seat,3.3,.46)
      b(wood,x,h*.5,back,3.2,h,3.3,.46)
      b(wood,x,seat-4.9,-1,2.4,6,d*.78,.24)
      b(wood,x,16,-1,2,3,d*.78,.35)
      for(const foot of [back,d*.36])shade(g,x,foot,10,10)
    }
    b(wood,0,seat-1,d*.12,w,2,d*.76,.8)
    for(const z of [back,d*.36])b(wood,0,seat-4.9,z,w-4,6,2.5,.4)
    for(const n of [-2,-1,0,1,2])b(wood,n*w*.144,(seat+h-4)/2,back+1.1,2.5,h-seat,1.35,.49)
    b(wood,0,h-3,back,w-1,6,2.9,.75)
  }else if(kind==='chair'&&form==='slat-chair'){
    const wood=s.wood(base),seat=Math.min(43,h*.48),back=-d/2+2.1
    for(const i of [-1,1]){
      const x=i*(w/2-2.4)
      b(wood,x,h/2,back,3.4,h,3.8,.63)
      b(wood,x,seat/2,d/2-3.1,3.5,seat,3.6,.52)
      b(wood,x,seat-4,0,2.6,6,d-4,.5)
      b(wood,x,16,0,2.3,3.5,d-4,.55)
      b(wood,0,seat-4,i*(d/2-3.2),w-5,5,2.6,.49)
    }
    b(wood,0,h-4,back,w,7,3,.8)
    for(let i=-2;i<=2;i++)b(wood,i*(w-8)/6,(h+seat-7)/2,back,2.8,h-seat-6,1.7,.46)
    b(wood,0,seat,1.4,w,2.8,d-4,.9)
    b(s.fabric(0xebe0cd),0,seat+3.2,1.6,w-1.6,4.5,d-5.2,2)
  }else if(kind==='chair'&&form==='ladder-back'){
    const seat=Math.min(45,h*.51)
    const rail=Math.min(3.2,w*.085)
    const back=-d/2+rail*.6
    for(const i of [-1,1]){
      const x=i*(w/2-rail*.67)
      for(const z of [back,d*.39]){
        const high=z===back?h:seat-2
        b(finish,x,high/2,z,rail,high,rail,.42)
        shade(g,x,z,12,12)
      }
      b(finish,x,seat-5,0,2.4,6,d*.84,.38)
      b(finish,x,17,0,2.3,3.8,d*.86,.36)
    }
    b(finish,0,seat-1,1.8,w,2,d-4,.95)
    for(const y of [seat-5,seat+(h-seat)*.42,h-4])b(finish,0,y,y<seat?d*.39:back,w-6,6.6,2.3,.42)
    for(const i of [-1,0,1])b(finish,i*w*.204,seat+(h-seat)*.675,back,2.8,(h-seat)*.47,1.55,.47)
  }else if(kind==='chair'){
    const shell=form==='shell-seat'
    const arms=form!=='short-mesh'&&!shell
    const fabric=s.fabric(model?.color?base:tones.fabric)
    const seat=Math.min(48,h*.5)
    const stand=shell?base:black
    post(chrome,0,23,0,4.7,38)
    post(stand,0,15,0,7.3,19)
    for(let i=0;i<5;i++){
      const leg=group(g,0,0,0,i*Math.PI*2/5)
      box(leg,stand,0,9,d*.201,4.1,3.4,d*.413,1.25).rotation.x=.095
      for(const sign of [-1,1])cylinder(leg,black,sign*1.48,3.6,d*.397,7.2,2.2).rotation.z=Math.PI/2
      shade(leg,0,d*.397,16,15)
    }
    const sw=Math.min(51,w*.84)
    if(shell){
      b(base,0,seat-3,0,sw-4,5,d*.61,2.35)
      b(base,0,seat,0,sw,3,d*.67,1.4)
      const back=group(g,0,seat-1,-d*.264)
      back.rotation.x=-.14
      backrest(back,s,sw,h-seat,s.material(base,{side:DoubleSide}),false)
      return
    }
    b(black,0,seat-4,0,sw-2,7,d*.64,3)
    b(fabric,0,seat,0,sw,9,d*.73,4.35)
    const back=group(g,0,seat-1,-d*.313)
    back.rotation.x=-.071
    const bh=h-seat
    box(back,black,0,bh*.124,-1,6.2,bh*.37,4.2,1.79)
    for(const i of [-1,1])if(arms){
      post(black,i*sw*.498,seat+8,0,3,22)
      b(black,i*sw*.498,seat+20,0,6,4,d*.5,1.89)
    }
    b(black,sw*.343,seat-8,d*.12,5,2.2,14,.91).rotation.z=.085
    post(chrome,sw*.23,seat-8,d*.12,1.33,sw*.27).rotation.z=Math.PI/2
    if(form==='task-chair'){
      box(back,black,0,bh*.52,-1.7,sw*.88,bh*.98,4,1.75)
      box(back,fabric,0,bh*.53,1.15,sw*.9,bh*.94,7.2,3.4)
      box(back,fabric,0,bh*.26,4.15,sw*.8,bh*.36,5.6,2.75)
      for(const i of [-1,1])b(fabric,i*sw*.498,seat+22,0,5.9,3,d*.47,1.46)
    }else if(model){
      const mesh=s.pattern('mesh'+base,128,128,(ctx,w,h)=>{
        ctx.fillStyle='#'+base.toString(16).padStart(6,'0')
        for(let x=0;x<w;x+=5)ctx.fillRect(x,0,3,h)
        for(let y=0;y<h;y+=5)ctx.fillRect(0,y,w,2)
      })
      mesh.alphaTest=.45
      mesh.side=DoubleSide
      backrest(back,s,sw,bh,mesh,form==='tall-mesh')
      box(back,fabric,0,bh*.25,1.4,sw*.72,8.6,3,1.45)
      if(form==='tall-mesh')box(back,fabric,0,bh*.88,2.1,sw*.85,20,7,3.4)
    }else box(back,fabric,0,bh*.56,1,sw*.83,bh*.88,7,3.2)
  }else{
    const shelf=model?.color?base:s.wood(tones.wood)
    const thin=form==='low-shelf'
    const thick=thin?4.3:2
    b(shelf,0,h-thick/2,0,w,thick,d,.62)
    b(shelf,0,thin?12:3,0,w-2,thick,d-1,.52)
    const dividers=thin?[-.46,.46]:w>159?[-.49,-1/6,1/6,.49]:[-.49,0,.49]
    for(const x of dividers)b(shelf,x*w,h/2,0,thick,h-1,d-1,.63)
    if(!thin)b(shelf,0,h*.5,-d*.483,w-2,h-5,1.2)
    if(isolated)return
    b(black,-w*.25,thin?17:8,1,31,5,23,1.4)
    for(let i=0;i<4;i++)b([tones.accent,white,tones.detail,0x617675][i],w*.26,(thin?15:6)+i*2.4,4,26-i*2,2.3,21,.6)
    const screen=products.find(p=>p.model?.part==='screen')?.model
    const audio=products.find(p=>p.model?.part==='audio')?.model
    const layout=mediaLayout(f,screen,audio)
    const {sw,screenZ}=layout
    const tv=group(g,0,h,screenZ)
    tv.name='screen'
    if(screen)panel(tv,s,screen)
    else{
      for(const i of [-1,1])box(tv,black,i*sw*.31,2.3,0,2,4.6,18,.81).rotation.y=i*.26
      box(tv,black,0,sw*.28+4.5,0,sw,sw*.56,3,1.1)
      box(tv,display(s,true),0,sw*.28+4.5,1.61,sw-1.64,sw*.56-1.64,.26)
      box(tv,lit(0xbd4938,.5),sw*.43,4.9,1.55,.56,.27,.25)
    }
    if(audio)return audioSet(g,s,audio,layout,h)
    if(w-sw>43&&f.dressing.includes('plant'))planter(g,s,-w*.422,h,d*.22,31,0xb05a3f)
    b(black,w*.3,h+.75,d*.32,4,1.5,14,.62).rotation.y=-.54
  }
}
