export const opposite = {n:'s', e:'w', s:'n', w:'e'}
export const horizontal = wall => wall === 'n' || wall === 's'

export function edge(room, wall) {
  const {x,y,w,d} = room
  if (horizontal(wall)) return {line:wall === 'n' ? y : y+d, start:x, end:x+w}
  return {line:wall === 'w' ? x : x+w, start:y, end:y+d}
}

export function atWall(room, opening, rooms) {
  if (opening.room === room.id) return {wall:opening.wall,start:opening.start}
  if (opening.to !== room.id) return null
  const side = opposite[opening.wall]
  const origin = rooms.find(r=>r.id===opening.room)
  const offset = edge(origin,opening.wall).start - edge(room,side).start
  return {wall:side,start:opening.start+offset}
}

export function portals(plan,room) {
  return plan.openings.flatMap(op=>{
    const location = atWall(room,op,plan.rooms)
    return location ? [{...op,...location}] : []
  })
}

export function footprint({x,y,w,d,turn}) {
  if (turn % 180) [w,d]=[d,w]
  return {x:x-w/2,y:y-d/2,w,d}
}

export const overlaps = (a,b) => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.d && b.y < a.y+a.d
export const contains = (a,b) => a.x<=b.x && a.y<=b.y && a.x+a.w>=b.x+b.w && a.y+a.d>=b.y+b.d
export const roomAt = (plan,x,y) => plan.rooms.find(r=>x>=r.x && x<r.x+r.w && y>=r.y && y<r.y+r.d)
export const targets = plan => [...plan.furniture,...plan.surfaces??[]]
export const serves=(p,id,count=Infinity)=>id===p.target||!!p.companions?.some((key,index)=>key===id&&index+1<count)
export const initialQuantity=product=>1+(product.companions?.length??0)
export const replacesBody=p=>!!p.size||p.model?.part==='body'
export function decisions(plan,state){
  return (plan.surfaces??[]).map(s=>{
    const product=plan.catalog.find(p=>p.target===s.id&&state.cart[p.id])
    return {...s,product,model:product?.model??s.model}
  })
}

export function passable(plan,x,y,nx,ny) {
  const a=roomAt(plan,x,y), b=roomAt(plan,nx,ny)
  if (!a || !b) return false
  if (a===b) return true
  return portals(plan,a).some(op=>{
    if (op.kind==='window' || (op.room!==b.id && op.to!==b.id)) return false
    const across=horizontal(op.wall)
    const position=(across?nx:ny)-edge(a,op.wall).start
    return position>=op.start+12 && position<=op.start+op.width-12
  })
}

export function initial(plan) {
  const cart=Object.fromEntries(plan.catalog.filter(p=>p.starter).map(p=>[p.id,p.starter]))
  return {choices:[null,null,null], placements:{}, cart, prices:{}, delivery:null, budget:null}
}

export function items(plan,state) {
  const sizes=new Map(),positions=new Map()
  for (const p of plan.catalog) {
    if (state.cart[p.id] && p.size) {
      sizes.set(p.target,p.size)
      if(p.placement)positions.set(p.target,p.placement)
      for(const id of p.companions?.slice(0,state.cart[p.id]-1)??[])sizes.set(id,p.size)
    }
  }
  return plan.furniture.map(f=>{
    const position=state.placements[f.id]??positions.get(f.id)
    const [w,d,h]=sizes.get(f.id) ?? (position?.extended&&f.extension || [f.w,f.d,f.h])
    if(!position&&f.alignBack&&f.d!==d){
      const offset=Math.ceil(d/2)-Math.ceil(f.d/2)
      const x=f.x+(f.turn===90?-offset:f.turn===270?offset:0)
      const y=f.y+(f.turn===0?offset:f.turn===180?-offset:0)
      return {...f,x,y,w,d,h}
    }
    return {...f,...position,w,d,h}
  })
}

export function thresholds(plan,room) {
  return portals(plan,room).filter(op=>op.kind!=='window').map(op=>{
    const {x,y,w,d}=room, l=op.start, k=op.width
    const clearance=Math.min(60, Math.floor(Math.min(w,d)/2))
    if (horizontal(op.wall)) return {x:x+l,y:op.wall==='s'?y+d-clearance:y,w:k,d:clearance}
    return {x:op.wall==='e'?x+w-clearance:x,y:y+l,w:clearance,d:k}
  })
}

export function doorLeaves(plan,room){
  const swings=room.drawing?.swings
  if(!swings?.length)return []
  const doors=portals(plan,room)
  return swings.map(({opening,hinge})=>{
    const door=doors.find(o=>o.id===opening&&o.kind==='door')
    if(!door)throw Error('Expected an interior door in the selected room')
    const {wall,width}=door
    const along=horizontal(wall)
    const {line,start}=edge(room,wall)
    const sign=hinge==='start'?1:-1
    const inward='nw'.includes(wall)?1:-1
    const pivot=start+door.start+(sign===1?0:width)
    const point=(u,v)=>along?[u,v]:[v,u]
    const base=point(pivot,line)
    const open=point(pivot,line+inward*width)
    const shut=point(pivot+sign*width,line)
    const x=Math.min(open[0],shut[0]),y=Math.min(open[1],shut[1])
    const center=point(pivot+sign*2,line+inward*width/2)
    const box=footprint({x:center[0],y:center[1],turn:0,w:along?4:width,d:along?width:4})
    return {opening,base,open,shut,sign,pivot,along,inward,box,area:{x,y,w:width,d:width}}
  })
}

export function wallMeasures(plan,room){
  const {walls={}}=room.drawing??{}
  const openings=portals(plan,room)
  return ['n','e','s','w'].map(wall=>{
    const span=horizontal(wall)?room.w:room.d
    const source=walls[wall]
    const exits=source?.excludeDoorways?openings.filter(o=>o.wall===wall&&o.kind!=='window'):[]
    const model=exits.reduce((length,o)=>length-o.width,span)
    const length=source?.cm??model
    const label=(source?.label?source.label+' · ':'')+(source?.approximate?'ca. ':'')+length+' cm'
    return {wall,label,span,model,length,difference:model-length}
  })
}

export function inspect(plan,state) {
  const issues=[]
  const list=items(plan,state)
  for (const room of plan.rooms) {
    if(room.drawing)for(const m of wallMeasures(plan,room))if(m.difference){
      issues.push({id:room.id,other:null,soft:true,measurement:m,message:room.label+' · '+m.label+' in der Skizze, '+m.model+' cm im Modell'})
    }
    const placed=[], zones=plan.constraints.filter(c=>c.room===room.id)
    const paths=thresholds(plan,room)
    for (const f of list.filter(o=>o.room===room.id)) {
      const box=footprint(f)
      const add=(reason,soft=false,other=null)=>issues.push({id:f.id,other,soft,message:f.label+' · '+reason})
      if (!contains(room,box) || f.h>room.h) add('außerhalb des Raums')
      if (paths.some(p=>overlaps(p,box))) add('Durchgang freihalten')
      for (const zone of zones) if (overlaps(zone,box)) add(zone.label,zone.kind==='check')
      for (const other of placed) {
        if (overlaps(box,other.box)) add('überschneidet sich mit '+other.f.label,false,other.f.id)
      }
      placed.push({box,f})
    }
  }
  return issues
}

export function layout(plan,state,index) {
  return {...state,placements:structuredClone(plan.layouts[index])}
}

export function order(plan,state,id,quantity) {
  const cart={...state.cart}
  const product=plan.catalog.find(p=>p.id===id)
  if (!product) throw Error('Artikel fehlt')
  quantity??=initialQuantity(product)
  if (quantity===0) delete cart[id]
  else {
    for (const p of plan.catalog) if (p.group===product.group||product.includes?.includes(p.group)) delete cart[p.id]
    cart[id]=quantity
  }
  return withCart(plan,state,cart)
}

export function withCart(plan,state,cart){
  const placements={...state.placements}
  for(const p of plan.catalog)if(cart[p.id]&&replacesBody(p)&&placements[p.target]?.extended){
    const {x,y,turn}=placements[p.target]
    placements[p.target]={x,y,turn}
  }
  return {...state,cart:{...cart},placements}
}

export function quote(plan,state) {
  const lines=plan.catalog.filter(p=>state.cart[p.id]).map(p=>{
    const unit=state.prices[p.id]??p.price
    return {...p,unit,quantity:state.cart[p.id],sum:unit*state.cart[p.id]}
  })
  const goods=lines.reduce((total,row)=>total+row.sum,0)
  const total=goods+(state.delivery??0)
  const missing=new Set(lines.flatMap(row=>row.requires??[]).filter(g=>!lines.some(p=>p.group===g||p.includes?.includes(g))))
  const required=[...missing].map(group=>plan.catalog.find(p=>p.group===group))
  return {lines,required,goods,total,remaining:state.budget===null?null:state.budget-total}
}
function record(x) {
  return x && typeof x==='object' && !Array.isArray(x) && Object.getPrototypeOf(x)===Object.prototype
}
function keys(x,fields) {
  return record(x) && Object.keys(x).length===fields.length && fields.every(k=>Object.hasOwn(x,k))
}
function amount(x) {
  return Number.isSafeInteger(x) && x>=0 && x<=100000000
}

export function variant(plan,state) {
  if (!keys(state,['choices','placements','cart','prices','delivery','budget']) ||
    ![state.placements,state.cart,state.prices].every(record) ||
    ![state.delivery,state.budget].every(n=>n===null||amount(n)) ||
    !Array.isArray(state.choices) || state.choices.length!==3 ||
    !state.choices.every(c=>[null,0,1,2,3].includes(c))) throw Error('Ungültiger Entwurf')
  const groups=new Set()
  for (const [id,n] of Object.entries(state.cart)) {
    const product=plan.catalog.find(p=>p.id===id)
    if (!product || !Number.isInteger(n) || n<1 || n>(product.multiple?99:1) ||
      groups.has(product.group)) throw Error('Ungültiger Warenkorb')
    groups.add(product.group)
  }
  for (const [id,n] of Object.entries(state.prices)) {
    if (!plan.catalog.some(p=>p.id===id) || !amount(n)) throw Error('Ungültiger Preis')
  }
  for(const p of plan.catalog)if(state.cart[p.id]&&p.includes?.some(g=>groups.has(g)))throw Error(p.label+' enthält diesen Bestandteil bereits')
  for (const [id,pos] of Object.entries(state.placements)) {
    const f=plan.furniture.find(o=>o.id===id)
    const extended=pos?.extended===true&&f?.extension&&!plan.catalog.some(p=>p.target===id&&replacesBody(p)&&state.cart[p.id])
    if (!f || f.fixed || !keys(pos,extended?['x','y','turn','extended']:['x','y','turn']) || ![0,90,180,270].includes(pos.turn) ||
      ![pos.x,pos.y].every(Number.isSafeInteger)) throw Error('Ungültige Position')
  }
  const problem=inspect(plan,state).find(i=>!i.soft)
  if (problem) throw Error(problem.message)
  return state
}
