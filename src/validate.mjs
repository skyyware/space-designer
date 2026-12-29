import Ajv from 'ajv'
import {firstWorkspace,validWorkspace} from './workspace.mjs'
import schema from '../schema/project-v1.schema.json' with {type:'json'}
import {mediaLayout,contains,doorLeaves,edge,horizontal,opposite,overlaps,portals,initial,layout,order,variant,quote,targets,thresholds,footprint,footprints} from './plan.mjs'
import {currentCatalog} from './search.mjs'

const shape=new Ajv({strict:true}).compile(schema)

function check(value,message) {
  if (!value) throw Error(message)
}

export function validate(plan) {
  if (!shape(plan)) {
    const e=shape.errors[0]
    throw Error((e.instancePath||'/')+' '+e.message+' '+(e.params.additionalProperty??e.params.missingProperty??''))
  }
  for (const key of ['rooms','openings','furniture','constraints','catalog']) {
    const ids=plan[key].map(item=>item.id)
    check(new Set(ids).size===ids.length,'Duplicate id in '+key)
  }
  const date=new Date(plan.priceDate+'T00:00:00Z')
  check(!Number.isNaN(+date) && date.toISOString().startsWith(plan.priceDate),'Invalid price date')
  const rooms=new Map(plan.rooms.map(r=>[r.id,r]))
  if(plan.building){
    const {locale,currency,layers}=plan.building
    const format=new Intl.NumberFormat(locale,{style:'currency',currency}).resolvedOptions()
    check(Intl.supportedValuesOf('currency').includes(currency)&&format.maximumFractionDigits===2,'Expected a currency with two minor digits')
    for(const [i,l] of layers.entries()){
      check(i===0||l.year>=layers[i-1].year,'Building layers must be chronological')
      check(!i||l.kind!=='construction','Construction must be the first layer')
      check(!l.rooms||l.rooms.every(id=>rooms.has(id)),'Unknown room in building layer')
    }
  }
  check(rooms.has(plan.entry),'Unknown entry')
  for (const f of [...plan.furniture,...plan.constraints]) {
    check(rooms.has(f.room),'Unknown room for '+f.id)
    if(f.extension)check(f.kind==='table'&&!f.fixed&&f.extension[0]>=f.w&&f.extension[1]>=f.d&&f.extension[2]===f.h&&
      (f.extension[0]>f.w||f.extension[1]>f.d),'Invalid table extension')
  }
  for (const c of plan.constraints) check(contains(rooms.get(c.room),c),'Constraint outside room '+c.id)
  for (const op of plan.openings) {
    check(rooms.has(op.room),'Unknown opening room '+op.id)
    const door=['door','passage','glass'].includes(op.kind)
    const height=op.height??Math.min(214,rooms.get(op.room).h,rooms.get(op.to)?.h??Infinity)
    check(height<=rooms.get(op.room).h && height<=(rooms.get(op.to)?.h??Infinity) &&
      (op.kind==='window'?height>(op.sill??84)+12:!op.sill&&height>=180),'Invalid opening height '+op.id)
    const linked=door || (op.kind==='window' && rooms.get(op.to)?.outdoor===true)
    check(linked===!!op.to && (!linked || (rooms.has(op.to)&&op.to!==op.room)), 'Invalid destination '+op.id)
    check(!door || op.width>=45,'Passage too narrow '+op.id)
    const own=edge(rooms.get(op.room),op.wall)
    const neighbours=plan.rooms.filter(r=>{
      if (r.id===op.room) return false
      const other=edge(r,opposite[op.wall])
      return own.line===other.line && own.start+op.start<other.end && own.start+op.start+op.width>other.start
    })
    check(linked ? neighbours.length===1 && neighbours[0].id===op.to : neighbours.length===0,'Wrong edge for '+op.id)
  }
  const hinges=new Set()
  for (const r of rooms.values()) {
    for(const leaf of doorLeaves(plan,r)){
      check(!hinges.has(leaf.opening),'Define a door swing only once')
      hinges.add(leaf.opening)
      check(plan.constraints.some(c=>c.room===r.id&&c.kind==='clear'&&contains(c,leaf.area)),'Door swing needs a reserved clear area')
    }
    check(!plan.rooms.some(b=>r!==b&&overlaps(r,b)),'Overlapping room '+r.id)
    const cuts=portals(plan,r)
    const spans=new Set()
    for(const {item,other,opening,side} of r.drawing?.gaps??[]){
      if(opening){
        const aperture=cuts.find(o=>o.id===opening)
        check(aperture&&horizontal(side)!==horizontal(aperture.wall),'Measure an opening along its own wall')
      }else{
        const present=id=>plan.furniture.some(f=>f.id===id&&f.room===r.id)
        check(present(item)&&(!other||other!==item&&present(other)),'Expected different furniture in the same room')
      }
      const ends=other&&other<item?[other,item,opposite[side]]:[item,other,side]
      const key=JSON.stringify([opening,...ends])
      check(!spans.has(key),'Repeated reference gap')
      spans.add(key)
    }
    for (const a of cuts) {
      const wall=edge(r,a.wall)
      check(a.start>=0 && a.start+a.width<=wall.end-wall.start,'Opening outside wall '+a.id)
      check(!cuts.some(b=>b!==a && a.wall===b.wall && a.start<b.start+b.width && b.start<a.start+a.width),'Overlapping opening '+a.id)
    }
  }
  const seen=new Set([plan.entry])
  for (const id of seen) for (const op of portals(plan,rooms.get(id))) {
    if (op.to && op.kind!=='window') seen.add(id===op.to?op.room:op.to)
  }
  check(seen.size===rooms.size,'Disconnected rooms')
  const all=targets(plan)
  check(new Set(all.map(f=>f.id)).size===all.length,'Duplicate design target')
  const finishes={paint:['paint'],light:['bulb'],curtain:['sheer','lined'],rug:['woven','pile','terry','tufted']}
  for(const surface of plan.surfaces??[]){
    const room=rooms.get(surface.room)
    check(room&&!room.outdoor,'Unknown interior surface room')
    const slot=plan.catalog.filter(p=>p.target===surface.id)
    check(surface.permission==='fixed'?!slot.length:!!slot.length,'Surface availability conflicts with permission')
    check(new Set(slot.map(p=>p.group)).size<=1,'Only one group per surface')
    if(surface.kind==='curtain')check(portals(plan,room).some(o=>o.id===surface.opening&&o.kind==='window'),'Curtain requires a window')
    if(surface.kind==='paint')check(surface.wall,'Paint requires a wall')
    if(surface.kind==='rug')check([surface.x,surface.y,surface.turn].every(Number.isFinite),'Rug requires a position')
    for(const model of [surface.model,...slot.map(p=>p.model)].slice(surface.model?0:1)){
      check(model?.part==='finish'&&finishes[surface.kind].includes(model.form)&&model.color,'Invalid surface material')
      if(surface.kind==='light')check(model.kelvin&&model.lumens,'Bulb requires light output and temperature')
      if(surface.kind==='rug'){
        check(model.dimensions,'Rug requires dimensions')
        const [w,d]=model.dimensions,box=footprint({...surface,w,d})
        check(contains(room,box)&&!thresholds(plan,room).some(path=>overlaps(box,path)),'Rug crosses a doorway or wall')
      }
    }
  }
  const groups=new Map(),codes=new Set()
  const current=currentCatalog(plan)
  const automatic=p=>p.starter||plan.baskets?.some(b=>b.cart[p.id])
  const shapes={sectional:'sofa','soft-corner':'sofa','task-chair':'chair','slat-chair':'chair',
    'drop-end':'table','lower-shelf':'table','cube-shelf':'wardrobe','pedestal-desk':'desk'}
  const speakerForms=['soundbar','stereo-pair']
  for(const f of all){
    check(!f.model?.chaise&&!shapes[f.model?.form],'Product shape requires a catalog size')
    check(f.model?.part!=='audio'&&!speakerForms.includes(f.model?.form),'Speakers require a catalog entry')
  }
  for (const p of plan.catalog) {
    check(current.filter(q=>q.group===p.group).length<=4,'Choose at most four products per group')
    if(p.reuse)check(!automatic(p),'Choose handovers explicitly')
    if(p.supersedes){
      const old=plan.catalog.find(q=>q.id===p.supersedes)
      check(old&&old!==p&&!old.supersedes&&old.group===p.group&&!old.offer&&!p.offer&&!automatic(old)&&
        plan.catalog.filter(q=>q.supersedes===old.id).length===1,'Invalid catalog replacement')
    }
    const shape=shapes[p.model?.form]
    if(shape)check(p.model.part==='body'&&p.size&&plan.furniture.find(f=>f.id===p.target)?.kind===shape,'Invalid furniture shape')
    const chaise=p.model?.chaise
    check(!!chaise===(shape==='sofa'),'Expected a return on a sectional sofa only')
    if(shape){
      const [w,d,h]=p.size
      check(w>=30&&d>=18&&h>=22,'Invalid furniture dimensions')
      if(chaise)check(w-chaise.width>=42&&chaise.width>=35&&d>=45&&h>=48&&chaise.depth>d,'Invalid sectional dimensions')
    }
    if(p.placement){
      const target=plan.furniture.find(f=>f.id===p.target)
      check(target&&!target.fixed&&p.size&&p.model?.part==='body'&&!p.multiple&&!p.companions,'Expected a movable individual item for placement')
      const [w,d]=p.size,boxes=footprints({...p.placement,w,d,chaise})
      check(boxes.every(box=>contains(rooms.get(target.room),box)),'Product position outside its room')
    }
    if(p.companions){
      const main=plan.furniture.find(f=>f.id===p.target)
      check(p.multiple&&p.model?.part==='body'&&main?.kind==='chair','Only chair sets have companion positions')
      for(const id of p.companions){
        const seat=plan.furniture.find(f=>f.id===id)
        check(seat?.kind===main.kind&&seat.room===main.room&&!seat.fixed&&
          !plan.catalog.some(q=>q.target===id||q.group!==p.group&&q.companions?.includes(id)),'Invalid companion position')
      }
      check(plan.catalog.filter(q=>q.group===p.group).every(q=>q.companions?.join()===p.companions.join()),'Inconsistent companions')
    }
    if(p.model&&p.size)check(p.model.part==='body','Accessory cannot replace the footprint')
    if(p.model)check(!plan.catalog.some(q=>q.target===p.target&&q.model?.part===p.model.part&&q.group!==p.group),'Conflicting product parts')
    if(p.offer){
      const {category,sku,checked}=p.offer
      const code=sku.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
      check(code&&!codes.has(code),'Use one listing per product code')
      codes.add(code)
      const date=Date.parse(checked)
      check(Number.isFinite(date)&&new Date(date).toISOString().slice(0,10)===checked,'Invalid offer date')
      check(!p.starter&&!(plan.baskets??[]).some(b=>b.cart[p.id]),'Choose discovery products explicitly')
      check(plan.catalog.filter(q=>q.group===p.group).every(q=>q.offer?.category===category),'Inconsistent search category')
    }
    const audio=p.model?.part==='audio'
    check(audio===speakerForms.includes(p.model?.form),'Invalid speaker model')
    if(audio){
      const target=plan.furniture.find(f=>f.id===p.target)
      check(target?.kind==='tv'&&!p.multiple&&p.model.dimensions&&p.model.color,'Speakers require a media stand, dimensions and color')
      check(plan.catalog.every(q=>q.group!==p.group||q.model?.part==='audio'),'Use a separate speaker decision')
      const [w,d,h]=p.model.dimensions
      check(w>=4&&d>=3&&h>=3&&(p.model.form!=='soundbar'||w>=2*h),'Invalid speaker dimensions')
      const surfaces=[target,...plan.catalog.filter(q=>q.size&&q.target===p.target).map(({size:[w,d]})=>({w,d}))]
      const displays=[null,...plan.catalog.filter(q=>q.target===p.target&&q.model?.part==='screen').map(q=>q.model)]
      check(surfaces.every(f=>displays.every(m=>mediaLayout(f,m,p.model).fits)),'Speakers and display must fit together')
    }
    if(['brewer','screen'].includes(p.model?.part)){
      const target=plan.furniture.find(f=>f.id===p.target)
      const brewer=p.model.part==='brewer'
      check(brewer?target?.kind==='kitchen':target?.kind==='tv','Unsupported product location')
      check((brewer?['rotary','carafe','hopper','portafilter']:['flat-panel']).includes(p.model.form),'Unexpected product shape')
      check(p.model.dimensions?.length===3,'Missing product measurements')
      const [w,d,h]=p.model.dimensions
      check(brewer?w>=12&&d>=19&&h>=20:w>=34&&d>=4&&h>w*9/16+1,'Invalid product proportions')
      const surfaces=[[target.w,target.d],...plan.catalog.filter(q=>q.size&&q.target===target.id).map(q=>q.size)]
      check(surfaces.every(([width,depth])=>w<=width&&d<=depth)&&(!brewer||h<=57),'Product exceeds its support')
    }
    for (const link of [p.url,p.pickup,...p.offer?.sources??[]].filter(Boolean)) {
      const parsed=new URL(link)
      check(parsed.protocol==='https:' && !parsed.username && !parsed.password,'Invalid shop URL')
    }
    check(all.some(f=>f.id===p.target),'Unknown item for '+p.id)
    check(!groups.has(p.group)||groups.get(p.group)===p.target,'Inconsistent target '+p.group)
    groups.set(p.group,p.target)
    if (p.size) check(!plan.catalog.some(t=>t.target===p.target && t.size && t.group!==p.group),'Conflicting dimensions '+p.id)
  }
  const resolved=new Set(),pending=new Set()
  function resolveGroup(group) {
    if(resolved.has(group)) return
    check(!pending.has(group)&&groups.has(group),'Unknown or circular requirement '+group)
    pending.add(group)
    for (const p of plan.catalog) if(p.group===group) for (const g of [...p.requires??[],...p.includes??[]]) resolveGroup(g)
    pending.delete(group)
    resolved.add(group)
  }
  for (const g of groups.keys()) resolveGroup(g)
  const base=variant(plan,initial(plan))
  if(plan.start)check(validWorkspace(plan,base,firstWorkspace(plan)),'Invalid or blocked start pose')
  const placed=plan.catalog.filter(p=>p.placement)
  const carts=[base.cart,{},...(plan.baskets??[]).map(b=>b.cart)]
  for(const cart of carts) {
    const state=variant(plan,{...base,cart})
    if (cart!==base.cart) check(!quote(plan,state).required.length,'Incomplete basket')
    const arrangements=[state,...[0,1,2,3].map(i=>variant(plan,layout(plan,state,i)))]
    for(const product of placed)for(const arrangement of arrangements){
      variant(plan,order(plan,arrangement,product.id))
    }
  }
  return plan
}
