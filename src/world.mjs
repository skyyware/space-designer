import {doorLeaves,edge,footprints,horizontal,items,passable,roomAt} from './plan.mjs'
import {route} from './route.mjs'

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
const within=(b,x,z,r)=>x>b.x-r && x<b.x+b.w+r && z>b.y-r && z<b.y+b.d+r
const standingEye=154
const radius=12
const angleTo=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
const pitchLimit=1.42
export const isSeat=f=>['sofa','chair','stool','bench'].includes(f.kind)

export function explore(plan,state,previous){
  const leaves=plan.rooms.flatMap(r=>doorLeaves(plan,r).map(leaf=>leaf.box))
  let furniture,boxes,vx=0,vz=0,returnTo=null,travel=null
  function change(planState){
    furniture=items(plan,planState)
    boxes=furniture.flatMap(footprints).concat(leaves)
  }
  change(state)
  function safe(x,z,buffer=0){
    if(boxes.some(b=>within(b,x,z,10+buffer))||!roomAt(plan,x,z))return false
    const r=radius+buffer
    return passable(plan,x,z,x-r,z)&&passable(plan,x,z,x+r,z)&&
      passable(plan,x,z,x,z-r)&&passable(plan,x,z,x,z+r)
  }
  function nearest(room,goalX,goalZ){
    if(safe(goalX,goalZ)&&roomAt(plan,goalX,goalZ)?.id===room.id)return {x:goalX,z:goalZ}
    let best=Infinity,point
    const step=Math.max(6,Math.max(room.w,room.d)/90)
    for(let a=room.x+13;a<room.x+room.w-10;a+=step)for(let b=room.y+13;b<room.y+room.d-10;b+=step){
      if(!safe(a,b))continue
      const score=Math.hypot(a-goalX,b-goalZ)
      if(score<best){best=score;point={x:a,z:b}}
    }
    return point
  }
  function viewpoint(id,targetId,arrival=false){
    const r=plan.rooms.find(o=>o.id===id)
    if(!r)return
    const target=furniture.find(f=>f.id===targetId&&f.room===id)
    const door=arrival&&plan.openings.find(op=>op.room===id&&op.kind==='entrance')
    if(door){
      const {line,start}=edge(r,door.wall)
      const along=start+door.start+door.width/2
      const inward=line+('nw'.includes(door.wall)?44:-44)
      const horizontalWall=horizontal(door.wall)
      const point=nearest(r,horizontalWall?along:inward,horizontalWall?inward:along)
      if(point)return {...point,room:id,yaw:{n:Math.PI,s:0,e:Math.PI/2,w:-Math.PI/2}[door.wall],pitch:.135}
    }
    const tx=target?.x??r.x+r.w/2,tz=target?.y??r.y+r.d*.36
    const angle=(target?.turn??0)*Math.PI/180
    const desired=target?Math.max(target.w*.83,target.d*.86,134):0
    const goalX=target?tx-Math.sin(angle)*desired:r.x+r.w*.5
    const goalZ=target?tz+Math.cos(angle)*desired:r.y+r.d*.72
    const point=nearest(r,goalX,goalZ)
    if(!point)return
    const yaw=Math.atan2(point.x-tx,point.z-tz)
    const pitch=target?Math.atan2(standingEye-Math.min(133,target.h*.66),Math.max(1,Math.hypot(point.x-tx,point.z-tz))):.2
    return {...point,room:id,yaw,pitch}
  }
  const player={
    x:0,z:0,yaw:0,pitch:.2,room:null,distance:0,pace:0,eye:standingEye,seated:null,
    canStand:safe,
    get destination(){return travel?.goal.room??null},
    pose(){
      const {x,z,yaw,pitch}=returnTo??this
      return {x,z,yaw,pitch,room:this.room}
    },
    look(dx,dy){
      travel=null
      this.yaw-=dx
      this.pitch=clamp(this.pitch+dy,-pitchLimit,pitchLimit)
    },
    update(next){
      this.stop()
      this.stand()
      change(next)
      if(safe(this.x,this.z))return
      const r=plan.rooms.find(r=>r.id===this.room)
      const position=r&&nearest(r,this.x,this.z)
      if(position)Object.assign(this,position)
      else this.enter(plan.entry)
    },
    stop(){
      vx=vz=this.pace=0
      travel=null
    },
    sit(id){
      const f=furniture.find(f=>f.id===id&&f.room===this.room&&isSeat(f))
      if(!f)return false
      this.stop()
      if(!returnTo)returnTo=this.pose()
      this.seated=id
      this.eye=Math.min(127,(f.kind==='chair'?48:f.kind==='stool'?f.h:f.h*.56)+74)
      this.x=f.x
      this.z=f.y
      this.yaw=Math.PI-f.turn*Math.PI/180
      this.pitch=f.kind==='chair'?.19:.115
      return true
    },
    stand(){
      if(!returnTo)return
      Object.assign(this,returnTo,{seated:null,eye:standingEye})
      returnTo=null
    },
    enter(id,targetId){
      const point=viewpoint(id,targetId,!targetId)
      if(!point)return false
      this.stop()
      this.stand()
      Object.assign(this,point)
      return true
    },
    guide(id,targetId,seat=false){
      this.stop()
      this.stand()
      const goal=viewpoint(id,targetId,id===plan.entry&&!targetId)
      if(!goal)return false
      let points
      if(seat){
        const f=furniture.find(f=>f.room===id&&f.id===targetId&&isSeat(f))
        if(!f)return false
        const r=plan.rooms.find(r=>r.id===f.room)
        const a=f.turn*Math.PI/180
        const candidates=new Set()
        for(const side of [0,1,-1,2]){
          const facing=a+side*Math.PI/2
          const reach=(Math.abs(side)===1?f.w:f.d)*.5+19
          const point=nearest(r,f.x-Math.sin(facing)*reach,f.y+Math.cos(facing)*reach)
          if(!point||Math.hypot(point.x-f.x,point.z-f.y)>Math.max(f.w,f.d)*.61+35)continue
          const key=point.x+','+point.z
          if(candidates.has(key))continue
          candidates.add(key)
          Object.assign(goal,point,{yaw:Math.PI-a,pitch:.12})
          points=route(plan,this,goal,safe)
          if(points)break
        }
      }else points=route(plan,this,goal,safe)
      if(!points)return false
      travel={points,goal,speed:0,seat:seat?targetId:null}
      return true
    },
    advance(dt){
      const {points,goal,seat}=travel
      const next=points[0]
      const dx=next?next.x-this.x:0,dz=next?next.z-this.z:0
      const distance=Math.hypot(dx,dz)
      const final=points.length<=1
      const facing=Math.atan2(-dx,-dz)
      const yaw=!next?goal.yaw:final?facing+angleTo(facing,goal.yaw)*clamp(1-distance/78,0,1):facing
      const turn=angleTo(this.yaw,yaw)
      this.yaw+=clamp(turn*dt*6.2,-2.36*dt,2.36*dt)
      this.pitch+=((final?goal.pitch:.135)-this.pitch)*dt*5
      if(!next){
        this.pace=0
        if(Math.abs(turn)<.014&&Math.abs(goal.pitch-this.pitch)<.015){
          travel=null
          if(seat)this.sit(seat)
        }
        return
      }
      const speed=(final?Math.min(150,Math.sqrt(770*distance)):150)*(Math.abs(turn)>1?.42:1)
      travel.speed+=(speed-travel.speed)*dt*8
      const delta=Math.min(travel.speed*dt,distance)
      const x=this.x+dx*delta/(distance||1),z=this.z+dz*delta/(distance||1)
      if(!safe(x,z)||!passable(plan,this.x,this.z,x,z)){this.stop();return}
      this.x=x;this.z=z;this.distance+=delta;this.pace=delta/dt
      this.room=roomAt(plan,x,z).id
      if(distance<=delta+.001)points.shift()
    },
    step(seconds,{forward=0,right=0,run=false}={}){
      if(this.seated||seconds<=0)return
      const elapsed=clamp(seconds,0,.2)
      const steps=Math.ceil(elapsed*100),dt=elapsed/steps
      if(forward||right)travel=null
      const speed=(run?305:150)/Math.max(1,Math.hypot(forward,right))
      const dx=(right*Math.cos(this.yaw)-forward*Math.sin(this.yaw))*speed
      const dz=-(forward*Math.cos(this.yaw)+right*Math.sin(this.yaw))*speed
      const smooth=1-Math.exp(-dt*15)
      for(let i=0;i<steps;i++){
        if(travel){this.advance(dt);continue}
        if(this.seated)break
        if(!forward&&!right&&Math.hypot(vx,vz)<.09){this.stop();break}
        vx+=(dx-vx)*smooth;vz+=(dz-vz)*smooth
        const beforeX=this.x,beforeZ=this.z
        const allow=(a,b)=>passable(plan,this.x,this.z,a,b)&&safe(a,b)
        if(allow(this.x+vx*dt,this.z))this.x+=vx*dt
        else vx=0
        if(allow(this.x,this.z+vz*dt))this.z+=vz*dt
        else vz=0
        const delta=Math.hypot(this.x-beforeX,this.z-beforeZ)
        this.distance+=delta
        this.pace=delta/dt
        this.room=roomAt(plan,this.x,this.z).id
      }
    }
  }
  const start=[previous,plan.start].find(p=>p&&[p.x,p.z,p.yaw,p.pitch].every(Number.isFinite)&&Math.abs(p.pitch)<=pitchLimit&&safe(p.x,p.z)&&roomAt(plan,p.x,p.z)?.id===p.room)
  if(start){
    const {x,z,yaw,pitch,room}=start
    Object.assign(player,{x,z,yaw,pitch,room})
  }else if(!player.enter(plan.entry)){
    throw Error('Kein Platz am Eingang')
  }
  return player
}
