const costs={grove:[2,4,6],mill:[3,6,9],stall:[1,4,7]}
const names=Object.keys(costs)
export function orchard(){
  return {
    levels:{grove:0,mill:0,stall:0},grove:0,mill:0,stall:0,
    coins:6,apples:0,limit:12,juice:0,storage:8,sold:0,order:16,
    ticks:0,left:75*60,sound:'',cue:'',done:false,rush:0,problem:'grove',
    cargo:[],last:null
  }
}

export function cost(g,site){
  if(site==='rush')return 0
  if(!Object.hasOwn(costs,site))return null
  return costs[site][g.levels[site]]??null
}
export function possible(g,site){
  if(g.done)return false
  if(site==='rush')return !g.rush&&g.levels.mill>0&&g.levels.grove>0
  const charge=cost(g,site)
  if(charge===null)return false
  const reserve=names.reduce((a,id)=>a+(id!==site&&!g.levels[id]?costs[id][0]:0),0)
  return g.coins>=reserve+charge
}
export function build(g,site){
  if(!possible(g,site))return false
  if(site==='rush')g.rush=900
  else{
    g.coins-=cost(g,site)
    g.levels[site]++
    if(site==='grove'&&g.levels.grove===1)g.grove=128
    g.last={site,since:g.ticks}
  }
  g.cue='buy'
  g.problem=need(g)
  return true
}
function need(g){
  const next=names.find(id=>!g.levels[id])
  if(next)return next
  const {mill,grove,stall}=g.levels
  if(g.juice>1&&stall<3)return 'stall'
  if(g.apples<=2&&grove*2<mill+1&&grove<3)return 'grove'
  if(mill<2||mill<3&&g.apples>6)return 'mill'
  if(grove<2&&mill>grove)return 'grove'
  if(stall<2)return 'stall'
  return 'rush'
}
export function trade(g){
  if(g.done)return
  g.ticks++
  g.left--
  g.sound=g.cue
  g.cue=''
  for(const item of g.cargo)if(!--item.time){
    if(item.site==='grove')g.apples+=2
    else g.juice++
  }
  g.cargo=g.cargo.filter(item=>item.time)
  const pending=site=>g.cargo.filter(c=>c.site===site).length
  if(g.apples+pending('grove')*2<g.limit){
    g.grove+=g.levels.grove
    if(g.grove>=168){
      g.grove-=168
      g.cargo.push({site:'grove',time:48})
    }
  }
  if(g.apples>=2&&g.juice+pending('mill')<g.storage){
    g.mill+=g.levels.mill*(g.rush>540?2:1)
    if(g.mill>=336){
      g.apples-=2
      g.mill-=336
      g.cargo.push({site:'mill',time:48})
      g.sound='load'
    }
  }
  if(g.juice){
    g.stall+=g.levels.stall
    if(g.stall>=222){
      g.stall-=222
      g.juice--
      g.coins+=2
      g.sold++
      g.sound='buy'
    }
  }
  g.rush=Math.max(0,g.rush-1)
  g.problem=need(g)
  if(g.sold===g.order||!g.left){
    g.done=true
    g.sound=g.sold===g.order?'goal':'end'
  }
}
