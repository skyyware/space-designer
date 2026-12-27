import * as T from 'three'
import {workstation} from './workplace.js'
import {utilities} from './utilities.js'
import {planter} from './dressing.js'
import {bedding,pillows,sectional,throwCloth,welt} from './upholstery.js'

const black=0x26282a,white=0xf5f2e9,brass=0xc19a57
const color=hex=>Number.parseInt(hex.slice(1),16)
export function furnish(g,f,s,tones,products,isolated=false){
  const {w,d,h,kind,model}=f
  const form=model?.form
  const tone=model?.color?color(model.color):null
  const wood=s.wood(tone??tones.wood),walnut=s.wood(0x795437)
  const fabric=s.fabric(tone??tones.fabric),accent=s.fabric(tones.accent),detail=s.fabric(tones.detail)
  const {box,cylinder,shade,material,lit,group}=s
  const metal=material(0xada99d,{roughness:.27,metalness:.62})
  const b=(c,x,y,z,width,height,depth,r=0)=>box(g,c,x,y,z,width,height,depth,r)
  const post=(c,x,y,z,size,length)=>cylinder(g,c,x,y,z,size,length)
  const legs=(width,depth,height,size,finish)=>{
    for(const i of [-1,1])for(const j of [-1,1]){
      const x=width*.426*i,z=depth*.415*j
      post(finish,x,height/2,z,size,height)
      shade(g,x,z,size*3.4,size*3.4)
    }
  }
  shade(g,0,0,w*1.41,d*1.42)
  if(['desk','chair','tv'].includes(kind))workstation(g,f,s,products,tones,isolated)
  else if(kind==='sofa'&&(model?.chaise||f.chaise))sectional(g,s,f,fabric)
  else if(kind==='sofa'||kind==='bench'){
    const low=form==='unbroken',slim=form==='sleeper'
    const foot=low?10:slim?24:14
    const seat=low?43:slim?38:Math.min(46,h*.56)
    const arm=slim?0:low?Math.min(22,w*.14):w*.086
    const clear=w-arm*2
    legs(w,d,foot,low?4.6:slim?2.8:5.7,low?metal:slim?black:walnut)
    if(slim){
      for(const i of [-1,1])b(black,i*(w/2-2),foot-1,0,3.8,4,d-7,1.3)
      b(black,0,foot,0,w,5,d-3,1)
      b(fabric,0,seat-5,0,w,13,d,5.6)
      b(fabric,0,seat+(h-seat)*.42,-d*.366,w,h-seat+4,15,6).rotation.x=-.19
    }else{
      b(fabric,0,(foot+seat-4)/2,0,w-2,seat-foot-1,d-2,4.2)
      b(fabric,0,(h+foot)/2,-d*.398,w,h-foot,d*.204,4.8)
      welt(g,s,fabric,0,(h+foot)/2,-d*.5+.09,w-10,h-foot-10)
      for(const i of [-1,1]){
        const end=low?h:h*.79
        b(fabric,i*(w/2-arm/2),(end+foot)/2,0,arm,end-foot,d,Math.min(6.7,arm*.46))
        if(!low){
          b(fabric,i*clear*.25,seat-7,d*.102,clear*.497,14,d*.77,5.7)
          const trim=welt(g,s,fabric,i*clear*.25,seat-.085,d*.102,clear*.497-11.6,d*.77-11.6)
          if(trim)trim.rotation.x=-Math.PI/2
          const pad=group(g,i*clear*.25,seat+(h-seat)*.45,-d*.268)
          pad.rotation.x=-.17
          box(pad,fabric,0,0,0,clear*.494,h-seat+6,d*.226,6.6)
          welt(pad,s,fabric,0,0,d*.113-.1,clear*.494-13.4,h-seat-7.4)
        }
      }
      if(low)b(fabric,0,seat-8,d*.093,clear+2,15,d*.794,5)
    }
    if(f.dressing.includes('throw')){
      pillows(g,s,clear,d,seat,accent,detail)
      throwCloth(g,s,clear,d,seat+(slim?2:0),s.fabric(tones.wood))
    }
  }else if(kind==='bed'){
    const steel=form==='steel-frame',panel=form==='panel-frame'
    const frame=steel||panel?tone:wood
    const base=steel?22:panel?28:27
    const mattress=products.find(p=>p.model?.part==='mattress')?.model
    const mh=mattress?.dimensions?.[2]??16
    const linen=s.fabric(mattress?color(mattress.color):0xece9df)
    if(panel){
      b(frame,0,h*.5,-d*.476,w,h,7,.81)
      b(frame,0,20,d*.484,w,40,5,.9)
    }else if(!steel){
      for(const i of [-1,1]){
        b(frame,i*(w/2-2.2),h*.5,-d*.486,4.4,h,4.4,.4)
        b(frame,i*(w/2-2.2),15,d*.487,4.4,30,4.4,.4)
      }
      for(const y of [h-5,h-18])b(frame,0,y,-d*.484,w-6,9,2.1,.5)
      b(frame,0,25,d*.49,w-5,10,3,.4)
    }else legs(w,d,25,3,frame)
    for(const sign of [-1,1])b(frame,sign*(w/2-1.6),base-3,0,3.2,steel?7:panel?23:10,d,.58)
    if(products.some(p=>p.model?.part==='slats')||steel){
      for(let i=0;i<18;i++)b(s.wood(0xd2b088),0,base-1,-d*.446+i*d*.0525,w-6,2.6,6,.41)
    }
    if(isolated)return
    const y=base+mh
    const mw=Math.min(w-3,mattress?.dimensions?.[0]??w-5)
    b(linen,0,base+mh/2,1,mw,mh,d-8,Math.min(5,mh*.42))
    bedding(g,s,mw,d,y,s.fabric(tones.fabric),s.fabric(tones.detail),s.fabric(white))
  }else if(kind==='wardrobe'||kind==='cabinet'||kind==='shelf'){
    const front=tone??wood
    if(form==='cube-shelf'){
      const rim=3.6,web=1.6
      const cols=Math.max(1,Math.round(w/37)),rows=Math.max(1,Math.round(h/37))
      const cell=(h-2*rim-(rows-1)*web)/rows
      for(const sign of [-1,1]){
        b(front,sign*(w-rim)/2,h/2,0,rim,h,d,.48)
        b(front,0,h/2+sign*(h-rim)/2,0,w-rim*2,rim,d,.48)
      }
      for(let i=0;i<rows;i++){
        const y=rim+i*(cell+web)
        if(i)b(front,0,y-web/2,0,w-rim*2,web,d-.32,.29)
        for(let j=1;j<cols;j++)b(front,(w-2*rim+web)*(j/cols-.5),y+cell/2,0,web,cell,d-.5,.31)
      }
    }else if(form==='rack'){
      for(const sign of [-1,1]){
        const side=sign*(w/2-4)
        post(front,side,h*.5,0,2.7,h-1)
        b(front,side,7,0,3.4,3.4,d-2,1.4)
        for(const z of [-1,1])post(black,side,3,z*(d/2-4),5.9,3).rotation.z=Math.PI/2
      }
      post(front,0,h-2,0,2.5,w-4).rotation.z=Math.PI/2
      for(let i=-2;i<=2;i++)post(front,0,9,i*d*.195,1.9,w-6).rotation.z=Math.PI/2
      for(let j=-2;j<3;j++){
        const x=j*15
        post(metal,x,h-5,0,.7,7)
        for(const i of [-1,1])b(walnut,x,h-12,i*9,2,2,22,.86).rotation.x=i*.34
      }
    }else if(kind==='shelf'){
      const n=Math.max(1,Math.floor(h/34))
      for(const i of [-1,1])b(wood,i*(w/2-1),h/2,0,2,h,d,.5)
      for(let j=0;j<=n;j++){
        b(wood,0,1.5+j*(h-3)/n,0,w-3,3,d,.42)
        if(j===n||isolated)continue
        for(let k=0;k<8;k++){
          const height=(h/n-8)*(.57+(k*37+j*3)%9/20)
          b([tones.detail,white,tones.accent,black][(k+j)%4],-w*.39+k*w*.05,j*h/n+height/2+3,1,w*.047,height,d*.77,.42)
        }
        if(j%2===0)planter(g,s,w*.28,j*h/n+3,0,Math.min(24,h/n-6),tones.detail)
      }
    }else{
      b(front,0,h/2,-1.7,w,h,d-3.4,1)
      const n=form==='single-door'?1:2
      for(let i=0;i<n;i++){
        const slide=form==='sliding'
        const x=(i-(n-1)*.5)*w/n
        const z=d/2-1-(slide?i*1.68:0)
        b(front,x,h*.506,z,w/n-.35,h-5,1.7,.45)
        b(metal,slide?x*1.87:n===1?w*.356:(i?4:-4),h*.52,z+1.6,1.2,slide?54:15,1.4,.58)
      }
      if(form==='sliding')b(metal,0,3,d/2-2,w-.6,1,3)
    }
  }else if(kind==='stool'&&form==='triangle'){
    const shape=s.geometry('triangle',()=>{
      const contour=new T.Shape()
      contour.moveTo(0,-.5)
      contour.bezierCurveTo(.36,-.45,.62,-.13,.37,.31)
      contour.bezierCurveTo(.24,.56,-.24,.56,-.37,.31)
      contour.bezierCurveTo(-.62,-.13,-.36,-.45,0,-.5)
      return new T.ExtrudeGeometry(contour,{depth:1,bevelEnabled:false})
    })
    s.shape(g,shape,wood,0,h-2,0,w,40,2).rotation.x=-Math.PI/2
    for(let i=0;i<3;i++){
      const leg=group(g,0,0,0,i*Math.PI*2/3)
      box(leg,wood,0,h*.48,d*.344,5,h-2,2.35,.86).rotation.x=-.16
    }
  }else if(kind==='table'&&form==='drop-end'){
    const frame=5.4,outer=w/2-frame*.5
    for(const sign of [-1,1]){
      for(const side of [-1,1]){
        const x=sign*(outer-3.9),z=side*(d/2-4)
        b(wood,x,(h-3)/2,z,frame,h-3,frame,.64)
        shade(g,x,z,16,16)
      }
      b(wood,0,h-8,sign*(d/2-4.2),w-16,10,2.4,.38)
      b(wood,sign*(outer-4),h-8,0,2.5,10,d-9,.4)
      b(wood,sign*(w/2-1.45),h-3-d*.27,0,2.9,d*.54,d,1.25)
      for(const z of [-.3,.3])b(metal,sign*(outer-.27),h-3.7,d*z,1.4,2.5,4.5,.38)
    }
    for(let j=0;j<5;j++)b(wood,0,h-1.5,(j-2)*d/5,w,3,d/5-.09,.45)
    for(const [x,z] of [[-.35,.22],[.11,-.31],[.38,.03],[-.15,-.12]]){
      const knot=post(0x815533,w*x,h-.08,d*z,1.42,.2)
      knot.scale.x*=1.8
    }
  }else if(kind==='table'&&form==='lower-shelf'){
    const surface=tone??white
    b(surface,0,h-2,0,w,4,d,.68)
    b(surface,0,h*.36,0,w-3,1.65,d-3,.35)
    for(const a of [-1,1])for(const c of [-1,1]){
      const x=a*(w/2-2.65),z=c*(d/2-2.65)
      b(surface,x,(h-4)/2,z,5,h-4,5,.4)
      shade(g,x,z,16,15)
    }
  }else if(kind==='table'&&form==='shelf-table'){
    b(tone,0,h-1.6,0,w,3.2,d,.69)
    b(tone,0,4,0,w-2,3,d-1,.38)
    b(tone,0,h*.53,0,w-2,2.9,d-1,.46)
    for(const x of [-.47,.47])b(tone,w*x,h*.49,0,3.5,h-3,d-1,.53)
    b(tone,-w*.132,h*.74,0,2.4,h*.42,d-1,.29)
    b(tone,w*.132,h*.29,0,2.4,h*.45,d-1,.29)
  }else if(kind==='table'&&(form==='square-legs'||f.extension)){
    const surface=form==='square-legs'?tone:wood
    for(const i of [-1,1])for(const j of [-1,1]){
      const x=i*(w/2-5),z=j*(d/2-5)
      b(surface,x,(h-2)/2,z,3,h-2,3,.43)
      shade(g,x,z,14,14)
    }
    for(const i of [-1,1])b(surface,0,h-5,i*(d/2-5),w-10,6,2,.39)
    b(surface,0,h-1.1,0,w,2.2,d,.64)
    if(f.extended)for(const i of [-1,1])b(0x655549,6*i,h,0,.21,.08,d-.5)
  }else if(kind==='table'||kind==='stool'){
    const top=form==='gateleg'?tone:wood
    legs(w,d,h-4,4,top)
    b(top,0,h-2,0,w,4,d,1.5)
    if(kind==='table'&&w<d*.65){
      for(const i of [-1,1]){
        b(top,i*(w/2-1.3),h*.563,0,2.1,h*.804,d-1,.64)
        if(form==='drop-leaf')for(let j=0;j<3;j++){
          b(top,0,16+j*18,i*(d/2-2),w-6,17,2,.56)
          b(0x6d523a,0,22+j*18,i*(d/2-.8),6,1.9,.51,.23)
        }
      }
    }
  }else if(kind==='bistro'){
    const steel=form==='square-set',base=steel?tone:black,planks=steel?base:wood
    const [tw,td,th]=model?.dimensions??[55,54,70]
    const cw=steel?42:39,cd=steel?52:40
    for(let i=0;i<8;i++)b(planks,0,th-1.5,(i-3.5)*td/8,tw,3,td/8-.7,.7)
    for(const i of [-1,1]){
      const center=i*(w/2-cd/2)
      for(const j of [-1,1]){
        b(base,tw*.32*i,th*.48,0,2.5,th*1.035,2.6,.68).rotation.x=j*.42
        const brace=b(base,center,22,j*cw*.43,2.5,50,2.6,.7)
        brace.rotation.z=i*j*.46
        b(base,i*(w/2-3),57,j*cw*.436,2.5,40,2.4,.71)
      }
      for(let k=0;k<5;k++)b(planks,center+(k-2)*cd*.165,43,0,cd*.147,2.2,cw,.65)
      for(let k=0;k<3;k++)b(planks,i*(w/2-2),h-4-k*7,0,2.2,6,cw,.8)
    }
  }else if(kind==='lamp'){
    post(black,0,2,0,w*.8,4);post(brass,0,h*.45,0,3,h*.9)
    post(lit(0xffd49f),0,h*.86,0,w,h*.28)
  }else if(kind==='plant')planter(g,s,0,0,0,h,tones.detail)
  else utilities(g,f,s,products)
  g.traverse(o=>o.userData.id=f.id)
}
