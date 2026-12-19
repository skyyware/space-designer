const attacks=[
  [5,0,5],[11,1,6],[15,0,7],[20,1,8],[21,0,6],[25,0,8],
  [27,1,9],[30,1,8],[31,0,9],[34,0,7],[36,1,10],[39,1,8],
  [41,0,9],[42,0,8],[44,1,9],[46,1,10],[48,0,10],[50,1,12],
  [52,0,11],[53,0,7],[55,1,10],[56,1,7],[58,0,10],[59,1,11],
  [60,0,13],[61,1,14],[62,0,14],[62,1,12]
]

export function yard(){
  return {
    left:70*60,done:false,ticks:0,round:0,signal:null,lane:0,hull:12,max:12,
    scrap:6,salvage:0,hits:0,sound:'',cue:'',damage:0,loaders:[],guards:[],rivals:[],flashes:[]
  }
}

export function canOrder(g,key){
  if(g.done)return false
  if(key==='salvage')return !g.salvage&&g.scrap<36
  if(key==='loader')return g.scrap>=3&&g.loaders.length<2
  if(key==='tower')return g.scrap>=5&&g.guards.length<3
  return key==='lane'
}

export function command(g,key,lane=1-g.lane){
  if(!canOrder(g,key))return false
  if(key==='lane'){
    if(lane!==0&&lane!==1)return false
    g.lane=lane
  }else if(key==='salvage'){
    g.salvage=195
    g.scrap=Math.min(36,g.scrap+2)
    g.cue='load'
  }else{
    if(key==='loader'){
      g.scrap-=3
      g.loaders.push({cycle:0})
    }else{
      g.scrap-=5
      g.guards.push({wait:12+g.guards.length*8,charge:4})
    }
    g.cue='buy'
  }
  return true
}

function arrivals(g){
  let next=attacks[g.round]
  while(next&&next[0]*60<=g.ticks){
    const [,lane,health]=next
    g.rivals.push({lane,health,hp:health,x:100,pace:.135+g.round*.0019})
    next=attacks[++g.round]
  }
  g.signal=next&&next[0]*60-g.ticks<=125?{lane:next[1]}:null
}
function fire(g,guard,index){
  if(guard.wait>0){guard.wait--;return}
  if(!guard.charge&&!g.scrap)return
  const options=g.rivals.filter(r=>r.x<78)
  if(!options.length)return
  const target=options.find(r=>r.lane===g.lane)??options[0]
  if(guard.charge===0){g.scrap--;guard.charge=4}
  guard.charge--
  guard.wait=64
  target.hp-=target.lane===g.lane?3:1
  const hit=target.hp<=0
  g.flashes.push({age:0,index,x:target.x,lane:target.lane,hit})
  if(hit){
    g.hits++
    g.rivals.splice(g.rivals.indexOf(target),1)
    g.sound='hit'
  }
}

export function defend(g){
  if(g.done)return
  g.sound=g.cue
  g.cue=''
  g.ticks++
  g.left--
  g.salvage=Math.max(0,g.salvage-1)
  g.damage=Math.max(0,g.damage-1)
  for(const bot of g.loaders){
    bot.cycle=(bot.cycle+1)%300
    if(!bot.cycle){
      g.scrap=Math.min(36,g.scrap+3)
      if(!g.sound)g.sound='load'
    }
  }
  g.flashes=g.flashes.filter(f=>++f.age<19)
  arrivals(g)
  for(const r of g.rivals)r.x-=r.pace
  g.rivals.sort((a,b)=>a.x-b.x)
  g.guards.forEach((bot,n)=>fire(g,bot,n))
  while(g.rivals.length&&g.rivals[0].x<=0){
    const r=g.rivals.shift()
    g.hull=Math.max(0,g.hull-(r.health>=10?3:2))
    g.damage=30
    g.sound='hit'
  }
  if(!g.hull||!g.left){
    g.done=true
    g.sound=g.hull?'goal':'end'
  }
}
