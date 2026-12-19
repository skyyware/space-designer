import {decisions,edge,horizontal,initial,items,quote,serves,variant} from './plan.mjs'

export function palette(state){
  const [mood,finish]=state.choices
  const [wall,accent,detail]=[
    [0xf8eee0,0xb8522e,0xd18c52],
    [0xcec7bf,0x53504d,0x976548],
    [0xfaf8f1,0x83957c,0xa9a67c],
    [0xd2d4c9,0x20515a,0xe18440]
  ][mood??0]
  const [wood,fabric]=[
    [0xcc995e,0xe4cbb0],[0x6e4532,0x788069],[0xaea698,0xb9c8b9],[0x96643d,0xab553c]
  ][finish??0]
  return {wall,accent,detail,wood,fabric:mood===3?accent:fabric}
}

export function projectScene(plan,draft=initial(plan)){
  const state=variant(plan,draft)
  const rooms=plan.rooms.map(r=>{
    const layers=plan.building?.layers.filter(l=>!l.rooms||l.rooms.includes(r.id))??[]
    const finishes=Object.assign({},...layers.map(l=>l.finishes))
    return {...r,position:[r.x+r.w/2,0,r.y+r.d/2],size:[r.w,r.h,r.d],finishes,layers}
  })
  const openings=plan.openings.map(op=>{
    const r=rooms.find(r=>r.id===op.room)
    const {line,start}=edge(r,op.wall)
    const bottom=op.kind==='window'?op.sill??84:0
    const height=op.height??Math.min(214,r.h,rooms.find(r=>r.id===op.to)?.h??Infinity)
    const point=distance=>horizontal(op.wall)?[start+distance,bottom,line]:[line,bottom,start+distance]
    return {...op,height,bottom,from:point(op.start),toPoint:point(op.start+op.width)}
  })
  const furniture=items(plan,state).map(f=>{
    const products=plan.catalog.filter(p=>state.cart[p.id]&&serves(p,f.id,state.cart[p.id]))
    const selected=products.find(p=>p.model?.part==='body')
    const model=selected?.model??f.model
    const room=rooms.find(r=>r.id===f.room)
    return {...f,position:[f.x,0,f.y],size:[f.w,f.h,f.d],rotationY:-f.turn*Math.PI/180,
      products,model,finishes:room.finishes}
  })
  const market=plan.building?{locale:plan.building.locale,currency:plan.building.currency}:null
  return {version:plan.version,units:plan.units,entry:plan.entry,provisional:plan.provisional,
    rooms,openings,furniture,surfaces:decisions(plan,state),market,choices:state.choices,palette:palette(state),quote:quote(plan,state)}
}
