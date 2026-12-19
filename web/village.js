const soil='#663c32',bark='#673730',peel='#ec432b',lime='#bfd865',cream='#fff0c1',slate='#302e40'

function apple({rect},x,y){
  rect(x-2,y,5,4,'#a62422')
  rect(x-2,y-1,4,4,peel)
  rect(x-1,y-1,1,1,cream)
  rect(x,y-3,1,2,bark)
}

function tree(b,x,y,ripe,small=false){
  const {rect,oval,path}=b
  const crown=small?8:14
  oval(x+3,y+1,crown+3,4,'#40593780')
  rect(x-2,y-17,5,18,bark)
  path([x-9,y-14,x,y-6,x+9,y-16],bark,3)
  rect(x+1,y-10,1,9,'#b57644')
  for(const [dx,dy] of [[-1,0],[1,0],[0,-.63]]){
    const l=x+dx*crown*.64,t=y-17+dy*crown
    oval(l+1,t,crown,crown-1,'#245640')
    oval(l,t-2,crown-1,crown-2,'#548a38')
    oval(l-3,t-6,crown*.65,crown*.42,'#8dbc3d')
    oval(l-4,t-8,crown*.35,2,lime)
  }
  if(ripe)for(const [dx,dy] of [[-13,-15],[8,-13],[1,-28],[-5,-20],[14,-22]])apple(b,x+dx,y+dy)
}

function fence({rect},x,y,w){
  rect(x,y-6,w,2,'#e0b872')
  rect(x,y-2,w,2,soil)
  for(let n=0;n<w;n+=10){
    rect(x+n,y-9,3,12,soil)
    rect(x+n,y-10,3,9,'#ffd695')
  }
}

function country(b,w,h,sites){
  const {rect,path,oval}=b
  rect(0,0,w,h,'#90b847')
  const sky=['#57abc3','#7bced3','#a0e3db','#d4e8c1','#ffedb2']
  sky.forEach((v,n)=>rect(0,h*n*.057,w,h*.06+1,v))
  oval(w*.695,h*.097,h*.058,h*.058,'#fff2a1')
  for(const [x,y] of [[.13,.101],[.4,.056],[.84,.113]]){
    for(let i=0;i<4;i++)oval(w*x+i*10,h*y-i%2*4,11+i,4+i%2*3,cream)
    rect(w*x-15,h*y+4,62,3,'#daeedc')
  }
  for(const [n,tone] of ['#619386','#3b7863','#579947','#bbce48'].entries()){
    for(let i=0;i<w;i+=3){
      const offset=11*Math.sin(i/(18+n*4)+n*5)+6*Math.cos(n+i/(n*3+12))
      const y=h*(.177+n*.043)+offset
      rect(i,y,3,h*.37-y+3,tone)
    }
  }
  for(let n=0;n<12;n++){
    const x=(n*43+11)%w,y=h*.345-(n%4)*2
    tree(b,x,y,false,true)
  }
  for(let i=0;i<340;i++){
    const x=(i*313+i%37)%w
    const y=h*.352+(i*59+i%51)%Math.floor(h*.55)
    rect(x,y,2+i%4,1,i%4?'#b9d257':'#658d39')
    if(i%13===0){
      rect(x-1,y+1,2,3,'#54932d')
      rect(x-2,y-1,2,2,i%5?cream:'#ffbd53')
    }
  }
  for(let x=0;x<w;x++){
    const shore=h*.9+4*Math.sin(x*.036)+2*Math.cos(x*.062)
    rect(x,shore,1,h-shore+1,'#8b603d')
    rect(x,shore+4,1,h-shore,'#3a8b92')
    rect(x,shore+7,1,h-shore,'#50b3b0')
    if(x%11===1)rect(x,shore+8,5,1,'#ace7c2')
  }
  const route=sites.flatMap(([x,y])=>[x,y+5])
  for(const [size,color] of [[20,'#719543'],[16,'#daa348'],[13,'#f5cb74']]){
    path([0,sites[0][1]+5,...route,w,sites[2][1]+5],color,size)
    path([w*.8,sites[2][1]+6,w*.83,h*.9],color,size)
  }
  fence(b,0,h*.84,w*.58)
  fence(b,w*.89,h*.84,w*.1)
  for(let i=0;i<8;i++){
    rect(w*.83-17,h*.86+i*5,36,5,bark)
    rect(w*.83-16,h*.86+i*5,34,4,'#cc8d52')
  }
  for(const sign of [-1,1]){
    rect(w*.83-1+sign*16,h*.83,4,h*.18,bark)
    rect(w*.83+sign*16,h*.83,2,h*.18,'#d49962')
  }
}

function press(b,x,y,n,tick){
  const {rect,path,oval}=b
  oval(x+7,y,36,8,'#32402870')
  rect(x-24,y-35,46,36,soil)
  rect(x-22,y-33,42,32,cream)
  rect(x+4,y-50,9,24,bark)
  rect(x+4,y-49,3,21,'#bb6941')
  rect(x+2,y-53,13,5,slate)
  path([x-29,y-29,x-4,y-53,x+29,y-29],bark)
  path([x-27,y-32,x-5,y-54,x+29,y-32],peel)
  path([x-26,y-33,x-4,y-53,x+27,y-33],'#ff8951',3)
  rect(x-26,y-32,53,4,'#b34227')
  rect(x-18,y-25,20,25,soil)
  rect(x-16,y-23,16,23,'#442e35')
  for(let k=0;k<2;k++){
    rect(x+5+k*7,y-23,5,9,'#77c1c6')
    rect(x+5+k*7,y-23,5,3,'#28515b')
  }
  rect(x+3,y-14,15,2,bark)
  const dy=Math.sin(tick/14)*2
  rect(x-10,y-23,4,11+dy,'#d79453')
  rect(x-15,y-15+dy,14,4,'#f5c46d')
  rect(x-15,y-9,14,8,'#bd6630')
  rect(x-15,y-7,14,2,'#ffd17f')
  if(n>1){
    oval(x+22,y-5,11,11,bark)
    oval(x+22,y-5,8,8,'#ffb541')
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4+tick*.036
      path([x+22,y-5,x+22+Math.cos(a)*9,y-5+Math.sin(a)*9],soil,2)
    }
    rect(x+20,y-7,5,5,cream)
  }
  if(n===3)for(let k=0;k<2;k++)crate(b,x-26,k*5+y-4)
}

function crate({rect},x,y){
  rect(x-6,y-5,12,9,soil)
  rect(x-5,y-5,10,7,'#efab52')
  rect(x-5,y-2,10,2,'#b05a35')
  rect(x-3,y-6,5,1,'#fce5a2')
}

function stall(b,x,y,n){
  const {rect,oval,path}=b
  oval(x+4,y,31,7,'#31513f77')
  rect(x-23,y-20,44,19,bark)
  rect(x-21,y-20,40,9,'#784335')
  rect(x-24,y-3,48,3,'#9b592d')
  rect(x-24,y-9,48,7,'#e69740')
  for(let i=-1;i<2;i++)crate(b,x+i*13,y-12)
  for(const sign of [-1,1])rect(x+sign*21-1,y-31,3,21,bark)
  for(let i=0;i<9;i++){
    const tone=i%2?'#fbf2cc':'#da4538'
    const a=x-18+i*4
    path([a,y-34,a+4,y-34,x-21+i*6,y-22,x-27+i*6,y-22],tone)
    oval(x-24+i*6,y-21,3,4,i%2?'#ffe098':'#ad2e2f')
  }
  if(n>1){
    rect(x+23,y-41,2,42,bark)
    path([x+25,y-41,x+34,y-35,x+25,y-31],peel)
  }
  if(n===3){
    rect(x-27,y-14,3,14,bark)
    rect(x-35,y-18,15,11,'#fac564')
    apple(b,x-28,y-14)
  }
}

export function paintOrchard(base,p,w,h){
  const sites=[[w*.17,h*.635],[w*.5,h*.512],[w*.826,h*.655]]
  country(base,w,h,sites)
  const {rect,oval,progress}=p
  return (g,calm)=>{
    const t=calm?0:g.ticks
    for(let n=0;n<8;n++){
      const x=(n*79+Math.floor(t/7))%w
      if(Math.abs(x-w*.83)<24)continue
      rect(x,h*.96+(n%2)*2,6+n%3,1,'#d3f3c0')
    }
    const names=['grove','mill','stall']
    sites.forEach(([x,y],index)=>{
      const name=names[index],level=g.levels[name]
      if(!level){
        oval(x,y-5,28,12,'#bb8d41')
        oval(x,y-6,25,10,'#edc16e')
        rect(x-2,y-19,4,13,bark)
        rect(x-10,y-32,20,17,soil)
        rect(x-9,y-31,18,14,cream)
        rect(x-6,y-25,12,3,soil)
        rect(x-1,y-29,3,11,soil)
        return
      }
      if(index===0){
        if(level>1)tree(p,x-13,y-21,true,true)
        if(level>2)tree(p,x+16,y-17,true,true)
        tree(p,x,y,true)
      }else if(index===1)press(p,x,y,level,g.mill&&g.apples?t:0)
      else stall(p,x,y,level)
      const active=g.last?.site===name&&g.ticks-g.last.since<45
      const color=g.problem===name?'#ffe8a0':'#81ecdd'
      progress(x,y+18,44,g[name]/[168,336,222][index],color,active?'#ce472a':slate)
      for(let n=0;n<3;n++)rect(x-9+n*7,y+24,5,3,n<level?cream:soil)
    })
    for(const c of g.cargo){
      const index=c.site==='grove'?0:1
      const [a,b]=sites[index],[x,y]=sites[index+1],k=1-c.time/48
      const dx=a+(x-a)*k,dy=b+(y-b)*k+4
      oval(dx,dy+5,9,3,'#80623390')
      crate(p,dx,dy)
      if(!index){
        apple(p,dx-3,dy-8)
        apple(p,dx+3,dy-8)
      }else{
        rect(dx-3,dy-12,6,6,'#c06421')
        rect(dx-2,dy-14,4,3,cream)
      }
    }
    if(g.levels.stall){
      const x=w*.83,y=h*.71+(calm?0:Math.sin(t/20)*3)
      oval(x,y+7,6,3,'#80623390')
      rect(x-4,y-3,8,10,'#42678c')
      rect(x-3,y-9,7,6,'#f6b57d')
      rect(x-6,y-10,11,2,soil)
      rect(x-4,y-12,8,2,'#fcde78')
      if(g.stall<48&&g.sold)oval(x+11,y-13,4,4,'#ffef7a')
    }
  }
}
