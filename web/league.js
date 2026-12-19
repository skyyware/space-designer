export const arena={w:736,h:422,left:44,right:692,top:36,bottom:386,goal:70,corner:66}
const {w,h,left,right,top,bottom,goal}=arena
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const speed=Math.hypot
const dt=1/120
function car(x,angle){
  return {x,y:h/2,vx:0,vy:0,r:19,angle,boost:1,firing:false,cooldown:0}
}
function serve(turn=0){
  return {car:car(176,0),opponent:{...car(w-176,Math.PI),y:h/2+(turn%2?-1:1)*(turn?27+(turn*13)%49:76)},
    ball:{x:w/2,y:h/2,vx:0,vy:0,r:13,spin:0},elapsed:0,hold:0}
}
export function kickoff(){
  return {...serve(),left:75*60,score:[0,0],sound:'',done:false,scorer:null}
}

export function stick(x=0,y=0,vertical=false){
  if(speed(x,y)<.08)return {x:0,y:0}
  if(Math.abs(x)<.1*Math.abs(y))x=0
  if(Math.abs(y)<.1*Math.abs(x))y=0
  const length=Math.max(1,speed(x,y))
  return vertical?{x:-y/length||0,y:x/length||0}:{x:x/length||0,y:y/length||0}
}
function accelerate(c,input){
  const aim=stick(input.x,input.y)
  const moving=aim.x!==0||aim.y!==0
  if(moving){
    const target=Math.atan2(aim.y,aim.x)-c.angle
    const turn=Math.atan2(Math.sin(target),Math.cos(target))
    c.angle+=clamp(turn,-dt*9.7,dt*9.7)
  }
  c.cooldown=Math.max(0,c.cooldown-dt)
  c.firing=!!input.boost&&c.cooldown===0&&c.boost>0
  if(c.firing){
    c.boost=Math.max(0,c.boost-dt*.72)
    if(!c.boost)c.cooldown=.82
  }else if(!input.boost||c.cooldown>0)c.boost=Math.min(1,c.boost+dt*.34)
  const force=c.firing?345:moving?202*speed(aim.x,aim.y):0
  const steer=1-Math.exp(-dt*(moving?9:5))
  c.vx+=(Math.cos(c.angle)*force-c.vx)*steer
  c.vy+=(Math.sin(c.angle)*force-c.vy)*steer
  c.x+=c.vx*dt
  c.y+=c.vy*dt
}
function bank(c,bounce){
  const r=arena.corner
  const dx=c.x-clamp(c.x,left+r,right-r),dy=c.y-clamp(c.y,top+r,bottom-r)
  if(!dx||!dy)return
  const distance=speed(dx,dy),depth=distance+c.r-r
  if(depth<=0)return
  const x=dx/distance,y=dy/distance,force=Math.max(0,c.vx*x+c.vy*y)*(1+bounce)
  c.x-=depth*x;c.y-=depth*y
  c.vx-=x*force;c.vy-=y*force
}
function contain(c){
  const x=clamp(c.x,left+c.r,right-c.r),y=clamp(c.y,top+c.r,bottom-c.r)
  if(c.x!==x)c.vx*=-.23
  if(c.y!==y)c.vy*=-.23
  c.x=x;c.y=y
  bank(c,.32)
}

function opponent(game){
  const {ball:b,opponent:c,elapsed,score}=game
  const beginning=score[0]+score[1]===0
  const delay=beginning?1.13:.12+(score[0]+score[1])%3*.1
  if(elapsed<delay)return {x:0,y:0}
  const slot=h/2+((score[0]+score[1])%2?40:-40)
  const angle=Math.atan2(b.y-slot,Math.max(1,b.x-left))
  const behind=c.x>b.x+24
  const gap=c.x-b.x
  const line=b.y+Math.sin(angle)*32
  const ready=behind&&Math.abs(line-c.y)<11
  const widening=gap<7&&b.x<right-60
  const targetX=b.x+(widening?66:ready?-8:44)*Math.cos(angle)
  const targetY=widening?b.y+(c.y<h/2?-56:56):line
  const x=targetX-c.x,y=targetY-c.y
  const scale=Math.min(1,(beginning?.66:.73)*Math.max(1,1+Math.min(3,score[0]-score[1])*.05))/Math.max(7,speed(x,y))
  return {x:x*scale,y:y*scale,boost:behind&&speed(x,y)<112&&elapsed%4<.39}
}

function face(a,b){
  const dx=b.x-a.x,dy=b.y-a.y
  const distance=speed(dx,dy)
  if(distance>=a.r+b.r)return
  const x=distance?dx/distance:1,y=distance?dy/distance:0
  const push=a.r+b.r-distance+.01
  const hit=Math.max(0,(a.vx-b.vx)*x+(a.vy-b.vy)*y)
  return {x,y,push,hit}
}
function bump(a,b){
  const impact=face(a,b)
  if(!impact)return
  const {x,y,push,hit}=impact
  a.x-=x*push/2;a.y-=y*push/2;b.x+=x*push/2;b.y+=y*push/2
  a.vx-=x*hit*.7;a.vy-=y*hit*.7;b.vx+=x*hit*.7;b.vy+=y*hit*.7
}
function shoot(game,c){
  const b=game.ball,impact=face(c,b)
  if(!impact)return
  const {x,y,push,hit}=impact
  b.x+=x*push;b.y+=y*push
  if(hit>0){
    const impulse=hit*1.52+(c.firing?95:13)
    b.vx+=x*impulse;b.vy+=y*impulse
    c.vx-=x*hit*.19;c.vy-=y*hit*.19
    if(hit>50)game.sound='hit'
  }
}

function boards(game){
  const b=game.ball
  bank(b,.88)
  const y=clamp(b.y,top+b.r,bottom-b.r)
  if(y!==b.y){b.y=y;b.vy*=-.89}
  const inGoal=Math.abs(b.y-h/2)<=goal-b.r
  if(inGoal&&(b.x<left-b.r||b.x>right+b.r)){
    const scorer=b.x<left?1:0
    game.score[scorer]++
    game.scorer=scorer
    game.hold=70
    game.sound='goal'
  }else if(!inGoal){
    const x=clamp(b.x,left+b.r,right-b.r)
    if(x!==b.x){b.x=x;b.vx*=-.89}
  }
}
function step(game,input){
  const {ball:b,car,opponent:other}=game
  game.elapsed+=dt
  accelerate(car,input)
  accelerate(other,opponent(game))
  bump(car,other)
  contain(car);contain(other)
  b.x+=b.vx*dt;b.y+=b.vy*dt
  shoot(game,car);shoot(game,other)
  const damping=Math.min(Math.exp(-dt*.46),670/Math.max(1,speed(b.vx,b.vy)))
  b.vx*=damping;b.vy*=damping
  b.spin+=(b.vx+b.vy)*dt*.046
  boards(game)
}
export function drive(game,input={}){
  if(game.done)return
  game.sound=''
  if(game.hold){
    if(!--game.hold)Object.assign(game,serve(game.score[0]+game.score[1]))
  }else{
    step(game,input)
    if(!game.hold)step(game,input)
  }
  if(!--game.left){
    game.done=true
    game.sound='end'
  }
}
