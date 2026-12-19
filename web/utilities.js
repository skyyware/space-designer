import {planter} from './dressing.js'

const white=0xf6f5ef,black=0x232527
const palette={cream:0xeee7d6,white:0xf4f3ef,birch:0xbba282,slate:0x42494c}

export function utilities(g,f,s,products){
  const {w,d,h,kind,finishes}=f
  const {box,cylinder,oval,material,lit}=s
  const metal=material(0xbabbb9,{roughness:.24,metalness:.73})
  const screen=material(0x1f2c32,{metalness:.45,roughness:.19})
  const enamel=material(0xf0f0eb,{roughness:.38})
  const glass=material(0xaccdcd,{transparent:true,opacity:.27,depthWrite:false,roughness:.2})
  const b=(c,x,y,z,width,height,depth,r=0)=>box(g,c,x,y,z,width,height,depth,r)
  const post=(c,x,y,z,size,length)=>cylinder(g,c,x,y,z,size,length)
  const handle=(x,y,z,span)=>{
    for(const i of [-1,1])b(metal,x+i*span*.42,y,z+1,1.34,1.25,2.4,.51)
    b(metal,x,y,z+2.7,span,1.64,1.44,.68)
  }
  if(kind==='radiator'){
    const wide=w-13
    const front=finishes.heat==='column'
    if(!front)b(white,-4,h*.58,0,wide,h*.78,d*.46,1.2)
    const ribs=Math.ceil(wide/(front?5.8:3.7)),step=wide/ribs
    for(let i=0;i<ribs;i++){
      const x=-4-wide/2+step*(i+.5)
      b(white,x,h*.58,d*.226,step*(front?.81:.94),h*.773,d*.205,1.35)
    }
    b(enamel,-4,h*.969,0,wide+1,.75,d*.69,.28)
    for(let i=-wide/2+1;i<wide/2-1;i+=2.5)b(0x767675,i-4,h*.978,0,1.26,.41,d*.45,.19)
    for(const sign of [-1,1]){
      const x=-4+sign*wide*.46
      post(white,x,h*.114,-1,1.72,h*.23)
      post(metal,x,h*.15,-1,2.67,4.7)
      post(enamel,x,.55,-1,4.8,1.06)
    }
    const ex=-4+wide/2,y=h*.83
    post(metal,ex+1,y,0,3.8,6).rotation.z=Math.PI/2
    post(white,ex+7,y,0,5.3,7).rotation.z=Math.PI/2
    for(let n=0;n<6;n++)post(n===1?black:0xe9e9e3,ex+4.4+n,y,0,5.65,.43).rotation.z=Math.PI/2
    b(0x8c3424,ex+6,y+.87,2.62,.68,1.14,.33)
    return
  }
  if(kind==='shower'){
    b(enamel,0,6,0,w,12,d,3.3)
    b(0xe4e8e4,0,12,0,w-7,.5,d-7,.23)
    post(metal,0,12.4,-d*.29,8,.28)
    for(const i of [-1,1])for(const j of [-1,1])post(metal,i*w*.48,h/2,j*d*.48,2,h)
    for(const y of [14,h-3]){
      b(metal,0,y,-d*.48,w,2,2)
      b(metal,-w*.48,y,0,2,2,d)
    }
    b(glass,0,h/2,-d*.48,w,h,1)
    b(glass,-w*.48,h/2,0,1,h,d)
    post(metal,-w*.469,h*.51,d*.074,1.95,29)
    post(metal,0,h*.53,d*.444,2.7,h*.85)
    b(metal,0,h*.91,d*.316,2.6,2.6,d*.27,.79)
    post(metal,0,h*.9,d*.18,17,2)
    post(0x899093,0,h*.89,d*.18,15,.57)
    post(metal,0,100,d*.418,4.3,22).rotation.z=Math.PI/2
    b(metal,0,28,-d*.408,35,3.2,10,1)
    return
  }
  if(kind==='toilet'){
    oval(g,enamel,0,h*.29,1,w*.89,h*.64,d*.75)
    b(enamel,0,h*.615,-d*.36,w*.93,h*.765,d*.235,4.1)
    b(white,0,h-.6,-d*.36,w*.96,1.82,d*.255,.89)
    post(metal,0,h+.62,-d*.36,4.9,.55)
    cylinder(g,enamel,0,h*.581,d*.101,w,4,d*.69)
    cylinder(g,0x697477,0,h*.594,d*.101,w*.76,3.5,d*.52)
    cylinder(g,white,0,h*.628,d*.101,w*.98,2.6,d*.69)
    return
  }
  const compactSink=kind==='sink'&&d<55
  const front=palette[finishes.front]??white
  const worktop=finishes.worktop==='slate'?0x515555:finishes.worktop==='oak'?s.wood(0xaf845d):s.wood(0xc9ad89)
  const depth=d/2
  if(kind==='washer'){
    b(enamel,0,h/2,0,w,h,d-2,1.4)
    b(0xe1e0dc,0,h-8,depth-1,w-.5,13,1.5,.57)
    b(white,-w*.29,h-8,depth,w*.31,11,1.5,.5)
    b(black,-w*.29,h-8,depth+1,w*.26,.85,.67,.2)
    post(metal,0,h-8,depth+1,8,2).rotation.x=Math.PI/2
    b(screen,w*.24,h-8,depth,w*.28,7.4,1,.41)
    b(lit(0x85d7df),w*.235,h-8,depth+.53,4,.79,.25)
    post(metal,0,h*.445,depth,w*.71,3).rotation.x=Math.PI/2
    post(screen,0,h*.445,depth+1.9,w*.56,3).rotation.x=Math.PI/2
    post(glass,0,h*.445,depth+3.6,w*.472,1.2).rotation.x=Math.PI/2
    return
  }
  if(!compactSink){
    b(0x53504b,0,6,-3,w-3,12,d-9,.38)
    b(0x65615a,0,h/2+4,-1,w-.7,h-16,d-2,.46)
    b(worktop,0,h-2,0,w,4,d+1,.59)
    if(kind==='range'){
      b(0x454749,0,h*.49,depth-1,w-1,h-15,2,.81)
      b(screen,0,h*.44,depth+.26,w*.89,h*.49,1.1,.49)
      b(metal,0,h*.806,depth,w-.8,12,2,.5)
      for(let j=0;j<5;j++)post(black,j*10-20,h*.81,depth+1.5,4.1,2.5).rotation.x=Math.PI/2
      handle(0,h*.684,depth+1,w*.76)
      b(black,0,h+.5,0,w*.925,1.5,d*.914,.58)
      for(const i of [-1,1])for(const j of [-1,1]){
        const di=i===j?19:15
        post(0x7d7772,i*w*.22,h+1.32,j*d*.225,di,.28)
        post(0x343338,i*w*.22,h+1.49,j*d*.225,di-.78,.28)
      }
    }else{
      const n=kind==='kitchen'?3:1
      for(let j=0;j<n;j++){
        const dy=(h-16)/n,y=12+(j+.5)*dy
        b(front,0,y,depth-.8,w-.96,dy-.55,2,.44)
        handle(0,y+dy*.5-5,depth,Math.min(w*.44,22))
      }
    }
  }
  if(kind==='sink'){
    if(compactSink){
      post(metal,0,h-25,-5,4.5,47)
      b(metal,0,h-27,-d*.278,4.5,4.5,d*.53,1.5)
      b(enamel,0,h-7,1,w,14,d-2,6)
      b(metal,0,h+52,-depth+4,w-2,74,2,.91)
      b(s.material(0xbcced2,{metalness:.77,roughness:.16}),0,h+52,-depth+5.25,w-4,72,.72,.35)
      b(lit(0xffe6c6),0,h+90,-depth+9,w*.86,2.4,6,.86)
      b(white,0,h+13,-depth+10,w-2,2.5,14,.91)
      post(0x43736b,w*.323,h+7,2,5,14)
      post(metal,w*.323,h+15,2,1.7,4.6)
    }
    const basin=compactSink?enamel:metal
    b(basin,0,h+.7,2,w*.78,1.6,d*.67,.76)
    b(compactSink?0xd4dbdb:0x838b8b,0,h+1.6,2,w*.69,.45,d*.6,.21)
    post(metal,0,h+1.93,2,5,.24)
    post(metal,0,h+11,-d*.36,3.8,25)
    b(metal,0,h+23,-d*.195,3,3,d*.38,1.3)
    post(metal,0,h+21,-d*.018,2.4,4)
    b(metal,3,h+12,-d*.36,9,1.6,1.6,.68)
  }
  const appliance=products.find(p=>p.model?.part==='appliance')
  if(kind==='counter'&&appliance){
    const [aw,ad,ah]=appliance.model.dimensions
    const body=Number.parseInt(appliance.model.color.slice(1),16)
    b(body,0,h+ah/2,0,aw,ah,ad,2.7)
    b(screen,0,h+ah*.48,ad/2,aw-6,ah-10,1,.4)
    b(black,0,h+ah*.9,ad/2,aw*.72,2,1)
    b(lit(0x83cacc),aw*.213,h+ah*.9,ad/2+.63,3,.75,.32)
  }else if(kind==='counter'){
    planter(g,s,-w*.3,h,-d*.24,31,0xb47655)
    for(const i of [-1,1])post(enamel,w*.217+i*5,h+5,d*.07,8.7,10)
  }
  if(['kitchen','counter','sink','range'].includes(kind)&&f.fixed&&d>=55){
    const span=kind==='range'?43:67,base=h+128-span
    b(front,0,base+span/2,-d*.24,w-.76,span,d*.49,.67)
    const n=w>=69?2:1
    for(let i=0;i<n;i++){
      const x=(i-(n-1)*.5)*w/n
      b(front,x,base+span/2,1,w/n-.82,span-.53,2,.58)
      handle(x,base+5,2,Math.min(16,w/n*.62))
    }
    if(kind==='range')b(metal,0,base-3,-d*.09,w-1,6,d*.82,.87)
    b(lit(0xffd694),0,base-(kind==='range'?7:1),-d*.11,w-10,1.5,2)
  }
}
