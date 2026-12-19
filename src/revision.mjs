import {createHash} from 'node:crypto'
import {validate} from './validate.mjs'
import {inspect,variant} from './plan.mjs'

const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
export const projectKey=plan=>digest(JSON.stringify(plan))
const members='SELECT id,revision,draft,ballot,final FROM members'

export function savedDesign(db,plan){
  const key=projectKey(plan)
  const table=db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='plan_adjustments'").get()
  const lookup=table&&db.prepare('SELECT original,projection,details FROM plan_adjustments WHERE project=? AND member=? AND revision=?')
  return row=>{
    const change=row.draft&&lookup?.get(key,row.id,row.revision)
    if(!change)return row
    if(change.original!==digest(row.draft))throw Error('Saved design changed outside its revision')
    return {...row,draft:change.projection,adjustment:JSON.parse(change.details)}
  }
}
function checkSnapshots(plan,row){
  for(const snapshot of [row.ballot,row.final])if(snapshot){
    try{variant(plan,JSON.parse(snapshot))}
    catch{throw Error('A submitted snapshot needs the previous plan')}
  }
}
export function checkSaved(db,plan){
  const read=savedDesign(db,plan)
  for(const row of db.prepare(members).iterate()){
    checkSnapshots(plan,row)
    if(row.draft)variant(plan,JSON.parse(read(row).draft))
  }
}

function adjust(before,after,source,retired){
  const state=structuredClone(variant(before,source))
  const removed=[],unplaced=[],moved=[]
  for(const id of retired){
    const product=before.catalog.find(p=>p.id===id)
    const quantity=state.cart[id]??0
    if(quantity||Object.hasOwn(state.prices,id))removed.push({label:product.label,quantity,unit:state.prices[id]??product.price})
    delete state.cart[id]
    delete state.prices[id]
  }
  for(const [id,pos] of Object.entries(state.placements)){
    const old=before.furniture.find(f=>f.id===id)
    const now=after.furniture.find(f=>f.id===id)
    if(!now||now.fixed){
      unplaced.push({label:old.label,placement:pos})
      delete state.placements[id]
      continue
    }
    const turn=(now.turn-old.turn+360)%360
    const a=turn*Math.PI/180
    const dx=pos.x-old.x,dy=pos.y-old.y
    state.placements[id]={
      x:now.x+Math.round(dx*Math.cos(a)-dy*Math.sin(a)),
      y:now.y+Math.round(dx*Math.sin(a)+dy*Math.cos(a)),
      turn:(pos.turn+turn)%360,...(pos.extended&&now.extension?{extended:true}:{})
    }
    if(old.room!==now.room||old.x!==now.x||old.y!==now.y||turn)moved.push(now.label)
  }
  for(;;){
    const clash=inspect(after,state).find(i=>!i.soft)
    if(!clash)break
    const id=[clash.id,clash.other].find(id=>Object.hasOwn(state.placements,id))
    if(!id)throw Error('Selected items do not fit the new plan')
    const label=before.furniture.find(f=>f.id===id).label
    unplaced.push({label,placement:source.placements[id]})
    delete state.placements[id]
  }
  return {state:variant(after,state),details:{removed,unplaced,moved:moved.filter(label=>!unplaced.some(p=>p.label===label))}}
}

export function prepareRevision(db,before,after,retired){
  const old=projectKey(validate(before)),key=projectKey(validate(after))
  const absent=before.catalog.filter(p=>!after.catalog.some(n=>n.id===p.id)).map(p=>p.id)
  if(!Array.isArray(retired)||retired.length!==absent.length||!absent.every(id=>retired.includes(id)))throw Error('Confirm the exact retired product IDs')
  if(before.building?.currency!==after.building?.currency)throw Error('Currency change requires price review')
  if(old===key)return checkSaved(db,after)
  db.exec('BEGIN IMMEDIATE')
  try{
    checkSaved(db,before)
    const read=savedDesign(db,before)
    db.exec(`CREATE TABLE IF NOT EXISTS plan_adjustments(
      project TEXT NOT NULL, member INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL, original TEXT NOT NULL, projection TEXT NOT NULL, details TEXT NOT NULL,
      PRIMARY KEY(project,member,revision))`)
    const add=db.prepare('INSERT OR IGNORE INTO plan_adjustments VALUES(?,?,?,?,?,?)')
    const target=savedDesign(db,after)
    for(const row of db.prepare(members).iterate()){
      checkSnapshots(after,row)
      if(!row.draft)continue
      const previous=read(row)
      const {state,details}=adjust(before,after,JSON.parse(previous.draft),retired)
      const projection=JSON.stringify(state)
      if(projection===row.draft)continue
      if(previous.adjustment)for(const k of Object.keys(details))details[k].unshift(...previous.adjustment[k])
      add.run(key,row.id,row.revision,digest(row.draft),projection,JSON.stringify(details))
      if(target(row).draft!==projection)throw Error('Different projection for this revision')
    }
    checkSaved(db,after)
    db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
}
