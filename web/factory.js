const ink='#171831',iron='#425269',mint='#55f6d2',red='#ff5a47',gold='#fdce63'

function pit(b,w,h,x0,x1,lanes){
  const {rect,oval,path}=b
  rect(0,0,w,h,'#34283d')
  const rise=Math.floor(h*.22)
  const dusk=['#364275','#874c73','#c86360','#fa8b5a','#ffaa5d']
  dusk.forEach((v,i)=>rect(0,i*rise/5,w,rise/5+1,v))
  oval(w*.77,rise*.52,rise*.36,rise*.36,'#ffe9a8')
  for(let n=0;n<21;n++)rect((n*17.91)%w,(n*11)%rise,w*.09,1,'#ffb47599')
  for(let i=0;i<w;i+=7){
    const y=rise-4-((i*149)%17)
    rect(i,y,12,rise-y,'#753953')
    if(i%5===3){
      rect(i+1,y-12,5,16,'#60374e')
      rect(i+1,y-7,5,3,'#9b6165')
    }
    for(let n=0;n<2;n++)rect(i+3+n*5,y+4,2,2,'#ffd174')
  }
  for(const x of [w*.4,w*.88]){
    const y=rise*.27
    path([x-9,rise,x,y,x+10,rise,x-6,rise-12,x+6,rise-12,x-9,rise],ink,2)
    rect(x-17,y,38,3,ink)
    rect(x+12,y,1,13,ink)
    rect(x+10,y+11,5,4,'#ffe7a4')
  }
  rect(0,rise-5,w,13,'#22223d')
  rect(0,rise+1,w,1,'#bd6f69')
  for(let i=5;i<w;i+=11)rect(i,rise-2,3,2,i%3?iron:gold)
  for(let n=0;n<480;n++){
    const x=(193*n+n%11)%w,y=rise+10+(83*n+n%17)%(h-rise-12)
    rect(x,y,1+n%5,1,n%6?'#543448':'#191e34')
  }
  const span=h*.079
  for(const y of lanes){
    rect(x0-10,y-span-4,w,span*2+9,ink)
    rect(x0-10,y-span,w,span*2,'#3b4361')
    for(let x=x0;x<w;x+=18){
      rect(x,y-span,1,span*2,'#22223d')
      rect(x+4,y-span+3,10,1,'#697799')
      rect(x+5,y+span-4,9,2,'#292944')
      if(x%2)rect(x+5,y,6,1,'#ac8a7f')
    }
    for(const dy of [-1,1]){
      rect(x0-4,y+dy*span-1,w,2,'#636d87')
      rect(x1-3,y+dy*span+dy*4,w-x1+6,3,red)
    }
    for(let x=x1-10;x<w-5;x+=9)path([x+4,y-4,x,y,x+4,y+4],'#e08265',2)
  }
  rect(x0-19,h*.825,w*.64,h*.13,ink)
  rect(x0-19,h*.841,w*.64,h*.095,'#283249')
  for(let n=0;n<23;n++)rect(x0+n*w*.023,h*.858,3,h*.064,'#43445c')
  for(let i=0;i<36;i++){
    const x=w*.79+(i*19)%Math.floor(w*.16),y=h*.907-(i*11)%Math.floor(h*.11)
    const outer=6+i%4
    rect(x-1,y-2,outer+1,outer,ink)
    rect(x,y,outer-1,outer-2,['#7a5a62','#bc7252','#88849b','#eb9354'][i%4])
    rect(x+2,y,4,1,'#f8c88b')
    if(i%6===0){
      oval(x,y,7,7,iron)
      oval(x,y,4,4,ink)
    }
  }
}

function garage(b,x,y){
  const {rect,oval,path}=b
  oval(x,y+24,33,8,'#110e23ba')
  rect(x-24,y-19,50,45,ink)
  rect(x-21,y-17,44,41,'#61748e')
  rect(x-21,y+5,44,19,iron)
  rect(x-26,y-25,54,10,ink)
  rect(x-23,y-23,48,4,gold)
  for(let i=0;i<5;i++){
    const dx=x-20+i*9
    path([dx,y-23,dx+5,y-23,dx+2,y-19,dx-3,y-19],ink)
  }
  rect(x-16,y-10,32,34,ink)
  for(let n=0;n<3;n++)rect(x-14,y-8+n*4,28,3,'#367176')
  rect(x-12,y+6,24,1,mint)
  rect(x-18,y+21,36,3,'#758598')
  rect(x-16,y+25,32,2,mint)
  rect(x-23,y-36,4,12,ink)
  rect(x-24,y-38,6,4,red)
  for(let i=0;i<2;i++){
    rect(x+i*7,y-42,6,17,iron)
    rect(x+i*7,y-38,6,3,'#df7c5e')
    rect(x+i*7,y-42,6,2,ink)
  }
}

function rig(p,x,y,type,frame,carrying=false){
  const {rect,oval}=p
  const enemy=type==='rival'||type==='heavy'
  const crawler=type==='loader'
  const main=enemy?(type==='heavy'?red:'#ec814b'):crawler?gold:'#38baa9'
  const light=enemy?'#ffee98':crawler?'#fff5ce':mint
  const track=enemy?-1:1
  oval(x,y+6,14,4,'#10142a99')
  for(const i of [-1,1]){
    rect(x+i*6-6,y+2,12,7,ink)
    rect(x+i*6-5,y+4,10,2,iron)
    rect(x+i*6-3+frame,y+4,3,2,'#8097a0')
  }
  rect(x-10,y-8,20,12,ink)
  rect(x-8,y-7,16,8,main)
  rect(x-5,y-9,11,3,light)
  rect(x-6,y-5,13,5,ink)
  rect(x+track*2-2,y-4,6,2,light)
  if(crawler){
    rect(x-4,y-14,6,6,ink)
    rect(x-9,y-16,16,3,main)
    if(carrying){
      rect(x-6,y-22,10,6,'#cf7d5f')
      rect(x-5,y-21,6,2,'#fee39d')
    }
  }else if(enemy){
    rect(x-14,y-5,5,9,main)
    rect(x-14,y+3,4,3,'#ffd268')
    if(type==='heavy'){
      rect(x-9,y-14,18,6,ink)
      rect(x-7,y-13,14,4,red)
      rect(x-5,y-13,4,4,light)
    }
  }else{
    rect(x+6,y-2,11,5,ink)
    rect(x+8,y-1,9,2,'#94d6cf')
    rect(x+16,y-3,3,7,mint)
  }
}

export function paintYard(base,p,w,h){
  const {rect,oval,path,progress}=p
  const x0=Math.round(w*.22),x1=Math.round(w*.94),mid=h*.506
  const lanes=[h*.371,h*.644]
  const guards=[[x0+7,mid-6],[x0+36,lanes[0]+5],[x0+36,lanes[1]-4]]
  const along=t=>x0+(x1-x0)*t/100
  pit(base,w,h,x0,x1,lanes)
  garage(base,x0-29,mid)
  return (g,calm)=>{
    const step=calm?0:Math.floor(g.ticks/5)%3
    const here=lanes[g.lane]
    rect(x0-8,here-h*.08,w-x0,h*.16,'#1cc49922')
    for(const v of [-1,1])rect(x0-5,here+v*h*.079-1,w-x0+5,2,mint)
    for(const y of lanes){
      const on=y===here
      oval(x0-12,y,7,7,ink)
      oval(x0-12,y,4,4,on?mint:'#5d667c')
    }
    if(g.signal){
      const y=lanes[g.signal.lane]
      const x=x1-4+step
      for(const p of [x,x-9])path([p+5,y-7,p,y,p+5,y+7],gold,3)
      rect(x1-8,y-13,12,2,red)
    }
    g.loaders.forEach((bot,n)=>{
      const x=along(8+(1-Math.abs(1-bot.cycle/150))*67)
      rig(p,x,h*.886+(n?6:-4),'loader',step,bot.cycle>=150)
    })
    g.guards.forEach((bot,n)=>{
      const [x,y]=guards[n]
      rig(p,x,y,'guard',step)
      for(let k=0;k<4;k++)rect(x-7+4*k,y+10,3,2,k<bot.charge?mint:ink)
    })
    for(const r of g.rivals){
      const x=along(r.x),y=lanes[r.lane]
      rig(p,x,y,r.health>9?'heavy':'rival',step)
      progress(x,y-20,22,r.hp/r.health,red)
    }
    for(const f of g.flashes){
      const [a,b]=guards[f.index]
      const x=along(f.x),y=lanes[f.lane]
      if(f.age<8)path([a+16,b,x,y],mint,2)
      if(!calm&&f.hit)for(let n=0;n<9;n++){
        const angle=n*2.39
        rect(x+Math.cos(angle)*f.age,y+Math.sin(angle)*f.age,3,3,n%2?red:gold)
      }
    }
    progress(x0-29,mid+33,47,g.hull/g.max,g.hull<6?red:mint)
    if(g.damage&&!calm)rect(0,0,4,h,red)
    if(g.salvage)progress(w*.85,h*.957,48,1-g.salvage/195,gold)
  }
}
