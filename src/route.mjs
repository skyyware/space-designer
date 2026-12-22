import {passable,roomAt} from './plan.mjs'

const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

export function route(plan,origin,goal,safe){
  const step=Math.max(7,Math.ceil(Math.sqrt(plan.rooms.reduce((n,r)=>n+r.w*r.d,0)/48000)))
  const open=[{x:origin.x,z:origin.z,i:0,j:0,parent:null}]
  const seen=new Set([0])
  let best,score=Infinity
  function clear(from,to,buffer=0){
    const spacing=buffer||2
    const steps=Math.max(1,Math.ceil(length(from,to)/spacing))
    let x=from.x,z=from.z
    for(let i=1;i<=steps;i++){
      const tx=from.x+(to.x-from.x)*i/steps,tz=from.z+(to.z-from.z)*i/steps
      if(!safe(tx,tz,buffer)||!passable(plan,x,z,tx,tz))return false
      x=tx;z=tz
    }
    return true
  }
  for(let n=0;n<open.length&&n<75000;n++){
    const current=open[n]
    if(roomAt(plan,current.x,current.z)?.id===goal.room){
      const diff=length(current,goal)
      if(diff<score){score=diff;best=current}
      if(diff<=step)break
    }
    for(const [di,dj] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const i=current.i+di,j=current.j+dj,key=200001*i+j
      if(seen.has(key))continue
      const next={x:origin.x+i*step,z:origin.z+j*step,i,j,parent:current}
      if(!safe(next.x,next.z)){seen.add(key);continue}
      if(!clear(current,next))continue
      seen.add(key)
      open.push(next)
    }
  }
  if(!best||score>Math.max(28,step*2))return null
  const path=[]
  for(let n=best;n;n=n.parent)path.unshift({x:n.x,z:n.z})
  const points=[]
  for(let i=0;i<path.length-1;){
    let j=path.length-1
    while(j>i+1&&!clear(path[i],path[j],1.2))j--
    points.push(path[j]);i=j
  }
  if(clear(best,goal,1.2))points.push({x:goal.x,z:goal.z})
  return points
}
