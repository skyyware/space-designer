import {arena} from './league.js'

const {w,h,left,right,top,bottom,goal,corner}=arena
const ink='#0b1528',aqua='#44ffe3',orange='#ff885c'
function box(c,x,y,width,height,color,radius=0,line=0){
  c.beginPath()
  c.roundRect(x,y,width,height,radius)
  if(line){c.lineWidth=line;c.strokeStyle=color;c.stroke()}
  else{c.fillStyle=color;c.fill()}
}
function circle(c,x,y,r,color,line=0,start=0,end=Math.PI*2){
  c.beginPath()
  c.arc(x,y,r,start,end)
  if(line){c.strokeStyle=color;c.lineWidth=line;c.stroke()}
  else{c.fillStyle=color;c.fill()}
}
function line(c,x,y,u,v,color,width){
  c.beginPath()
  c.moveTo(x,y)
  c.lineTo(u,v)
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke()
}
function stand(c){
  box(c,0,0,w,h,ink)
  for(const flip of [false,true]){
    c.save()
    if(flip){c.translate(w,h);c.rotate(Math.PI)}
    for(let i=0;i<36;i++){
      const index=i*16+84
      box(c,index,1,14,18,'#202947')
      for(let j=0;j<3;j++){
        const color=[aqua,'#5274a0','#1b3964','#ffe179','#865590',orange,'#313961'][(i*5+j*4+Number(flip))%7]
        box(c,index+j*4+1,4+(j+i)%2*6,3,7,color)
      }
    }
    for(let i=0;i<12;i++){
      box(c,89+i*47,17,43,9,'#354567',2)
      box(c,93+i*47,19,35,3,i%3===0?'#d7f0ff':'#708bb0',1)
    }
    for(let i=0;i<3;i++){
      box(c,43+i*7,7,5,21,'#ffd688')
      box(c,43+i*7,7,5,5,'#fff6dd')
    }
    c.restore()
  }
}
function ground(){
  const turf=document.createElement('canvas')
  turf.width=w;turf.height=h
  const c=turf.getContext('2d')
  stand(c)
  const width=right-left,height=bottom-top
  const field=c.createLinearGradient(left,top,right,bottom)
  field.addColorStop(0,'#1b666b')
  field.addColorStop(.52,'#18514e')
  field.addColorStop(1,'#3b5f56')
  box(c,left-13,top-12,width+26,height+24,'#54688a',corner+9)
  box(c,left-11,top-10,width+22,height+20,'#14283d',corner+8)
  box(c,left,top,width,height,field,corner)
  c.save()
  c.clip()
  for(let i=0;i<8;i++)box(c,left+i*width/8,top,width/16,height,'#84ffe509')
  for(let i=0;i<5300;i++){
    const a=Math.sin(i*173)*971,b=Math.sin(i*193.1)*777
    box(c,left+(a-Math.floor(a))*width,top+(b-Math.floor(b))*height,2,2,i%5===0?'#06212942':'#a6fcbe11')
  }
  const chalk='#b8f5dbbe'
  line(c,w/2,top,w/2,bottom,chalk,2)
  circle(c,w/2,h/2,71,chalk,2)
  circle(c,w/2,h/2,59,'#d7ffee35',1)
  circle(c,w/2,h/2,5,chalk)
  for(const side of [0,1]){
    c.save()
    if(side){c.translate(w,0);c.scale(-1,1)}
    const color=side?orange:aqua
    circle(c,left+78,h/2,49,chalk,2,-1.16,1.16)
    box(c,left-45,h/2-113,143,226,chalk,8,2)
    box(c,left-40,h/2-61,81,122,chalk,6,2)
    box(c,left,h/2-goal,39,goal*2,color+'18',0)
    circle(c,left+64,h/2,3,chalk)
    for(const dy of [-1,1])for(let n=0;n<3;n++){
      const x=left+227+n*15
      line(c,x,h/2+dy*124,x+9,h/2+dy*135,color+'70',4)
      line(c,x+9,h/2+dy*135,x,h/2+dy*146,color+'70',4)
    }
    c.restore()
  }
  c.restore()
  box(c,left,top,width,height,'#96bbc5',corner,3)
  for(const side of [0,1]){
    c.save()
    if(side){c.translate(w,0);c.scale(-1,1)}
    const color=side?orange:aqua
    const light=c.createRadialGradient(left,h/2,1,left,h/2,136)
    light.addColorStop(0,color+'47');light.addColorStop(1,color+'00')
    box(c,0,h/2-137,190,274,light)
    for(const y of [top-7,bottom+4]){
      for(let i=0;i<5;i++)box(c,left+62+i*53,y,48,3,color,1)
    }
    for(const y of [top+64,h/2+goal+10])box(c,left-7,y,3,30,color)
    box(c,10,h/2-goal,35,goal*2,ink,4)
    for(let n=0;n<5;n++)line(c,12+n*7,h/2-goal,12+n*7,h/2+goal,color+'61',1)
    for(let n=0;n<=20;n++)line(c,12,h/2-goal+n*7,44,h/2-goal+n*7,color+'5c',1)
    box(c,9,h/2-goal,34,goal*2,color,5,4)
    box(c,left-6,h/2-goal+3,9,goal*2-6,'#153f4e')
    for(const y of [h/2-goal,h/2+goal]){
      circle(c,left,y,6,ink)
      circle(c,left,y,4,'#fff4d4')
    }
    c.restore()
  }
  return turf
}

function buggy(c,car,home,time){
  const color=home?aqua:orange,trim=home?'#009fac':'#d35738'
  const {x,y,angle}=car
  circle(c,x+1,y+5,23,'#020a2061')
  if(home)circle(c,x,y,27,color,2,angle-.43,angle+.43)
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  if(car.firing){
    const len=26+Math.sin(time*1.35)*5
    for(const dy of [-6,6]){
      box(c,-len-17,dy-5,len,10,color+'75',5)
      box(c,-len-11,dy-3,len-4,6,color,3)
      box(c,-len/2-17,dy-2,len/2,4,'#fff8cd',2)
    }
  }
  for(const row of [-17,9]){
    box(c,-17,row,13,8,ink,2)
    box(c,7,row,11,8,ink,2)
    box(c,-15,row+2,9,2,'#445166')
    box(c,9,row+2,7,2,'#445166')
  }
  box(c,-21,-14,44,28,ink,7)
  box(c,-19,-12,39,24,trim,5)
  box(c,-18,-12,37,21,color,5)
  box(c,-10,-10,20,20,'#182940',5)
  box(c,3,-8,5,15,'#566999',2)
  box(c,3,-8,4,7,'#b1e0f6',2)
  box(c,-7,-8,9,16,trim,2)
  box(c,-6,-8,8,14,color,2)
  box(c,-18,-2,35,4,'#e6ffecbf')
  box(c,-24,-14,6,28,ink,1)
  box(c,-23,-13,3,26,trim,2)
  for(const y of [-10,5]){
    box(c,17,y,4,5,'#fffad1',1)
    box(c,-19,y,3,5,'#ff424e',1)
    box(c,-16,y,3,5,ink,1)
  }
  c.restore()
}
function football(c,b){
  circle(c,b.x+3,b.y+5,b.r+1,'#030e25a3')
  c.save()
  c.translate(b.x,b.y);c.rotate(b.spin)
  circle(c,0,0,b.r+2,ink)
  circle(c,0,0,b.r,'#ecf6ed')
  circle(c,0,0,b.r-1,'#aac4cd',3,0,Math.PI)
  circle(c,0,0,4.6,'#1b293e')
  for(let i=0;i<5;i++){
    c.rotate(Math.PI*.4)
    circle(c,12,0,3.8,'#1b293e')
    line(c,4,0,11,0,'#485a6f',1)
  }
  c.restore()
}
export function pitchPainter(canvas){
  const c=canvas.getContext('2d',{alpha:false})
  const field=ground()
  return (g,vertical)=>{
    const width=vertical?h:w,height=vertical?w:h
    if(canvas.width!==width){canvas.width=width;canvas.height=height}
    c.save()
    if(vertical){c.translate(0,w);c.rotate(-Math.PI/2)}
    c.drawImage(field,0,0)
    buggy(c,g.opponent,false,g.left)
    buggy(c,g.car,true,g.left)
    if(g.hold){
      const size=(70-g.hold)*2,col=g.scorer===0?aqua:orange
      for(let i=0;i<23;i++){
        const angle=i*.274
        box(c,g.ball.x+Math.cos(angle)*size,g.ball.y+Math.sin(angle)*size+size*size*.002,5,5,i%2?col:'#fff4bb')
      }
    }
    football(c,g.ball)
    c.restore()
  }
}
