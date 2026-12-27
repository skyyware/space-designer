import {randomUUID} from 'node:crypto'
import {fields,requireThat} from './request.mjs'
import {projectScene} from './scene.mjs'

const select=(source,names)=>Object.fromEntries(names.filter(k=>source[k]!==undefined).map(k=>[k,source[k]]))
const finishes=['wall','frame','joinery','hardware','worktop','tile','rail','heat','floorPattern','front']
const model=m=>m?select(m,['part','form','color','accent','dimensions','kelvin','lumens']):undefined
const index=(list,prefix)=>new Map(list.map((item,i)=>[item.id,prefix+i]))

function snapshot(plan,state){
  const scene=projectScene(plan,state)
  const room=index(scene.rooms,'r'),opening=index(scene.openings,'o')
  const dx=Math.min(...scene.rooms.map(r=>r.x)),dy=Math.min(...scene.rooms.map(r=>r.y))
  const place=o=>o.x===undefined?{}:{x:o.x-dx,y:o.y-dy}
  const rooms=scene.rooms.map((r,i)=>({
    id:room.get(r.id),label:'Raum '+(i+1),...place(r),
    ...select(r,['w','d','h','floor','outdoor','dressing'])
  }))
  const openings=scene.openings.map(o=>({
    id:opening.get(o.id),room:room.get(o.room),to:room.get(o.to),
    ...select(o,['wall','start','width','kind','height','sill'])
  }))
  const catalog=[]
  const furniture=scene.furniture.map((f,i)=>{
    const id='f'+i
    for(const product of f.products){
      if(!product.model||product.model.part==='body')continue
      const part='detail'+catalog.length
      catalog.push({id:part,target:id,group:part,price:0,starter:1,model:model(product.model)})
    }
    return {id,label:'Objekt '+(i+1),room:room.get(f.room),...place(f),
      ...select(f,['kind','w','d','h','turn','fixed']),model:model(f.model),
      ...f.chaise?{chaise:select(f.chaise,['width','depth','side'])}:{}}
  })
  const surfaces=scene.surfaces.map((s,i)=>({
    id:'s'+i,label:'Fläche '+(i+1),room:room.get(s.room),opening:opening.get(s.opening),
    ...place(s),...select(s,['kind','turn','wall']),model:model(s.model)
  }))
  const layers=scene.rooms.map(r=>({rooms:[room.get(r.id)],finishes:select(r.finishes,finishes)}))
  return JSON.stringify({
    plan:{version:1,units:'cm',provisional:true,entry:room.get(plan.entry),rooms,openings,
      furniture,surfaces,catalog,constraints:[],building:{layers}},
    design:{choices:[state.choices[0],state.choices[1],null]}
  })
}

export function webStore({db,plan,projectTag,lock,compare,readState,sessionTag}){
  db.exec(`CREATE TABLE IF NOT EXISTS web_tours(
    project TEXT PRIMARY KEY,id TEXT UNIQUE,version INTEGER NOT NULL,scene TEXT)`)
  const state=db.prepare('SELECT id,version FROM web_tours WHERE project=?')
  const status=()=>({id:null,version:0,...state.get(projectTag)})
  const get=db.prepare('SELECT version,scene FROM web_tours WHERE project=? AND id=?')
  const write=db.prepare(`INSERT INTO web_tours(project,id,version,scene) VALUES(?,?,?,?)
    ON CONFLICT(project) DO UPDATE SET id=excluded.id,version=excluded.version,scene=excluded.scene`)
  let pending
  const fresh=(value)=>requireThat(value,409,'Die Freigabe hat sich geändert. Bitte erneut prüfen.')
  return {
    status,
    preview:(token,input)=>lock(token,'owner',member=>{
      fields(input,['revision'])
      compare(input.revision,member)
      const scene=snapshot(plan,readState(member.draft))
      const receipt={review:randomUUID(),revision:member.revision,version:status().version}
      pending={...receipt,session:sessionTag(token),until:Date.now()+600000,scene}
      return {...receipt,...JSON.parse(scene)}
    }),
    publish:(token,input)=>lock(token,'owner',member=>{
      fields(input,['revision','version','review','confirm'])
      requireThat(input.confirm===true)
      compare(input.revision,member)
      fresh(pending&&pending.review===input.review&&pending.revision===member.revision&&
        pending.session===sessionTag(token)&&pending.until>Date.now()&&
        pending.version===input.version&&status().version===input.version&&
        snapshot(plan,readState(member.draft))===pending.scene)
      write.run(projectTag,randomUUID(),input.version+1,pending.scene)
      pending=null
      return status()
    }),
    revoke:(token,input)=>lock(token,'owner',()=>{
      fields(input,['id','version'])
      const current=status()
      fresh(current.id&&current.id===input.id&&current.version===input.version)
      write.run(projectTag,null,current.version+1,null)
      pending=null
      return status()
    }),
    view:id=>{
      const row=get.get(projectTag,id)
      requireThat(row,404,'Freigabe nicht verfügbar.')
      return {id,version:row.version,mode:'snapshot',...JSON.parse(row.scene)}
    }
  }
}
