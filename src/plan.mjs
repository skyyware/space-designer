export const opposite = {n:'s', e:'w', s:'n', w:'e'}
export const horizontal = wall => wall === 'n' || wall === 's'

export const hasDetail=part=>['screen','brewer','audio'].includes(part)

export function mediaLayout({w,d},screen,audio){
  const [sw,sd]=screen?.dimensions??[Math.min(w*.81,103),18.5]
  const [aw,ad]=audio?.dimensions??[0,0]
  const pair=audio?.form==='stereo-pair'
  const front=audio&&!pair
  const gap=front?Math.min((d-sd-ad)/3,1.5):0
  const fits=pair?sw+2*aw+2<=w&&Math.max(ad,sd)<=d:Math.max(sw,aw)<=w&&sd+ad+1<=d
  return {sw,fits,screenZ:front?-(ad+gap)/2:0,speakerZ:front?(sd+gap)/2:0,speakerX:pair?(w+sw)/4:0}
}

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

export function footprints(f) {
  const main=footprint(f)
  if(!f.chaise)return [main]
  const {width,depth,side}=f.chaise
  const x=(side==='left'?-1:1)*(f.w-width)/2
  const y=depth/2
  const [dx,dy]=[[x,y],[-y,x],[-x,-y],[y,-x]][f.turn/90]
  return [main,footprint({x:f.x+dx,y:f.y+dy,w:width,d:depth-f.d,turn:f.turn})]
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
  const sizes=new Map(),positions=new Map(),bodies=new Map()
  for (const p of plan.catalog) {
    if (state.cart[p.id] && p.size) {
      sizes.set(p.target,p.size)
      bodies.set(p.target,p)
      if(p.placement)positions.set(p.target,p.placement)
      for(const id of p.companions?.slice(0,state.cart[p.id]-1)??[]){
        sizes.set(id,p.size)
        bodies.set(id,p)
      }
    }
  }
  return plan.furniture.map(f=>{
    const position=state.placements[f.id]??positions.get(f.id)
    const body=bodies.get(f.id)
    if(body?.reuse)f={...f,label:f.id===body.target?body.label:f.label,estimate:body.model?.basis==='estimated'}
    if(body?.model?.chaise)f={...f,chaise:body.model.chaise}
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
    const exits=source?.excludeDoorways?
      openings.filter(o=>o.wall===wall&&o.kind!=='window').sort((a,b)=>a.start-b.start):[]
    const segments=[]
    let from=0
    for(const {start:to,width} of [...exits,{start:span,width:0}]){
      if(to>from)segments.push({from,to,span:to-from})
      from=to+width
    }
    const model=segments.reduce((total,piece)=>total+piece.span,0)
    const length=source?.cm??model
    const label=(source?.label?source.label+' · ':'')+(source?.approximate?'ca. ':'')+length+' cm'
    return {wall,label,span,segments,model,length,difference:model-length}
  })
}

export function wallName(room,side){
  const label=room.drawing?.walls?.[side]?.label
  if(label?.length===1)return 'Wand '+label
  if(label)return /^[A-Z]{2,3}$/.test(label)?label+'-Wand':label
  return {n:'Nordwand',e:'Ostwand',s:'Südwand',w:'Westwand'}[side]
}

export function gapMeasures(plan,room,state=initial(plan)){
  return measureGaps(plan,room,items(plan,state))
}

function measureGaps(plan,room,arrangement){
  const gaps=room.drawing?.gaps
  if(!gaps)return []
  const objects=arrangement.filter(f=>f.room===room.id)
  const find=id=>objects.find(f=>f.id===id)
  const openings=portals(plan,room)
  const doors=doorLeaves(plan,room)
  return gaps.map(spec=>{
    const {side,cm,item,opening,other}=spec
    const source=find(item),target=find(other)
    const aperture=openings.find(o=>o.id===opening)
    const along=horizontal(side)
    const wall=edge(room,side)
    const sign='es'.includes(side)?1:-1
    const point=(u,v)=>along?[v,u]:[u,v]
    const axis=box=>along?[box.y,box.y+box.d,box.x,box.x+box.w]:[box.x,box.x+box.w,box.y,box.y+box.d]
    let start,end=wall.line,location,span=1
    if(opening){
      const on=edge(room,aperture.wall)
      start=on.start+aperture.start+(sign===1?aperture.width:0)
      location=on.line+('nw'.includes(aperture.wall)?1:-1)*15
    }else{
      let closest=Infinity
      for(const a of footprints(source).map(axis)){
        for(const b of target?footprints(target).map(axis):[a]){
          const near=sign===1?a[1]:a[0]
          const far=target?(sign===1?b[0]:b[1]):wall.line
          const lower=Math.max(a[2],b[2]),upper=Math.min(a[3],b[3])
          const distance=(far-near)*sign
          if(start!==undefined&&(upper<=lower||distance>=closest))continue
          if(upper>lower)closest=distance
          start=near
          end=far
          location=(lower+upper)/2
          span=upper-lower
        }
      }
    }
    const distance=sign*(end-start)
    const model=span<=0||distance<0?null:distance
    const [x,y]=point(Math.min(start,end),location-span/2)
    const [w,d]=point(distance,span)
    const between={x,y,w,d}
    const blocked=!!(!opening&&model&&(objects.some(f=>f!==source&&f!==target&&footprints(f).some(box=>overlaps(between,box)))||
      doors.some(leaf=>overlaps(between,leaf.box))))
    const first=source?.label??((aperture.kind==='window'?'Fenster':'Öffnung')+' '+aperture.width+' cm')
    const last=target?.label??wallName(room,side)
    return {...spec,first,last,start:point(start,location),end:point(end,location),
      model,difference:model===null?null:model-cm,blocked}
  })
}

export const gapText=(m,unit=' cm')=>m.model===null?'versetzt':String(m.model).replace('.',',')+unit+(m.blocked?' · belegt':'')
export const gapSource=(m,unit=' cm')=>(m.approximate?'ca. ':'')+m.cm+unit

export function inspect(plan,state) {
  const issues=[]
  const list=items(plan,state)
  for (const room of plan.rooms) {
    if(room.drawing)for(const m of wallMeasures(plan,room))if(m.difference){
      const parts=m.segments.length>1?' ('+m.segments.map(p=>p.span).join(' + ')+' cm)':''
      issues.push({id:room.id,other:null,soft:true,measurement:m,message:room.label+' · '+m.label+' in der Skizze, '+m.model+' cm im Modell'+parts})
    }
    if(room.drawing?.gaps)for(const m of measureGaps(plan,room,list)){
      if(m.difference!==0||m.blocked)issues.push({id:m.item??room.id,other:m.other??null,soft:true,gap:m,
        message:m.first+' bis '+m.last+' · '+gapText(m)+' im Entwurf, '+gapSource(m)+' in der Skizze'})
    }
    const placed=[], zones=plan.constraints.filter(c=>c.room===room.id)
    const paths=thresholds(plan,room)
    for (const f of list.filter(o=>o.room===room.id)) {
      const boxes=footprints(f)
      const hits=area=>boxes.some(box=>overlaps(box,area))
      const add=(reason,soft=false,other=null)=>issues.push({id:f.id,other,soft,message:f.label+' · '+reason})
      if (boxes.some(box=>!contains(room,box)) || f.h>room.h) add('außerhalb des Raums')
      if (paths.some(hits)) add('Durchgang freihalten')
      for (const zone of zones) if (hits(zone)) add(zone.label,zone.kind==='check')
      for (const other of placed) {
        if (other.boxes.some(hits)) add('überschneidet sich mit '+other.f.label,false,other.f.id)
      }
      placed.push({boxes,f})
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
    return {...p,unit,quantity:state.cart[p.id],sum:unit===null?null:unit*state.cart[p.id]}
  })
  const unpriced=lines.filter(row=>row.sum===null).length
  const goods=lines.reduce((total,row)=>total+(row.sum??0),0)
  const subtotal=goods+(state.delivery??0)
  const total=unpriced?null:subtotal
  const missing=new Set(lines.flatMap(row=>row.requires??[]).filter(g=>!lines.some(p=>p.group===g||p.includes?.includes(g))))
  const required=[...missing].map(group=>plan.catalog.find(p=>p.group===group))
  return {lines,required,goods,total,...unpriced?{subtotal,unpriced}:{},remaining:state.budget===null||unpriced?null:state.budget-total}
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
