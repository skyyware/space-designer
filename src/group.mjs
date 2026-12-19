import {randomUUID} from 'node:crypto'
import {fields,requireThat} from './request.mjs'

const empty={mode:'private',id:null,version:0}
const encode=({choices,placements,cart})=>JSON.stringify({choices,placements,cart})
const number=n=>Number.isSafeInteger(n)&&n>=0
const home=({id,name,mode,version})=>({id,name,mode,version})

export function groupStore({db,plan,projectTag,guarded,lock,compare,readState}){
  db.exec(`CREATE TABLE IF NOT EXISTS shared_designs(
    member INTEGER PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
    project TEXT NOT NULL, id TEXT UNIQUE, version INTEGER NOT NULL,
    mode TEXT NOT NULL CHECK(mode IN ('private','snapshot','live')), design TEXT);
    CREATE TABLE IF NOT EXISTS proposals(
    member INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    project TEXT NOT NULL, product TEXT NOT NULL, PRIMARY KEY(member,project,product));
    CREATE TABLE IF NOT EXISTS preferences(
    member INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    project TEXT NOT NULL, slot TEXT NOT NULL, product TEXT NOT NULL, PRIMARY KEY(member,project,slot))`)
  const mine=db.prepare('SELECT mode,id,version FROM shared_designs WHERE member=? AND project=?')
  const shared=`SELECT s.id,m.name,s.mode,s.version,s.design FROM shared_designs s
    JOIN members m ON m.id=s.member WHERE s.project=? AND s.mode<>'private'`
  const listing=db.prepare(shared+' ORDER BY s.member')
  const find=db.prepare(shared+' AND s.id=?')
  const selection=kind=>db.prepare(`SELECT product,count(*) AS total,max(member=?) AS personal
    FROM ${kind} WHERE project=? GROUP BY product`)
  const proposals=selection('proposals'),preferences=selection('preferences')
  const offers=new Map(plan.catalog.map(p=>[p.id,p]))
  function summary(m){
    const products=new Map(),homes=[]
    const item=id=>{
      if(!products.has(id))products.set(id,{id,votes:0,picked:[],proposed:false,suggested:false,voted:false})
      return products.get(id)
    }
    for(const row of listing.iterate(projectTag)){
      homes.push(home(row))
      for(const id of Object.keys(JSON.parse(row.design).cart))item(id).picked.push(row.id)
    }
    for(const {product,personal} of proposals.iterate(m.id,projectTag)){
      Object.assign(item(product),{proposed:true,suggested:!!personal})
    }
    for(const {product,total,personal} of preferences.iterate(m.id,projectTag)){
      Object.assign(item(product),{votes:total,voted:!!personal})
    }
    return {mine:mine.get(m.id,projectTag)??{...empty},homes,products:[...products.values()]}
  }
  function decision(input){
    fields(input,['product','active'])
    requireThat(typeof input.active==='boolean'&&offers.has(input.product))
    return offers.get(input.product)
  }
  const commands={
    list:token=>guarded(token,null,summary),
    visit:(token,id)=>guarded(token,null,()=>{
      requireThat(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id),404)
      const row=find.get(projectTag,id)
      requireThat(row,404,'Freigabe beendet.')
      return {...home(row),design:JSON.parse(row.design)}
    }),
    publish:(token,input)=>lock(token,null,m=>{
      fields(input,['mode','revision','version','confirm'])
      const {mode,revision,version,confirm}=input
      requireThat(confirm===true&&number(version)&&number(revision)&&['snapshot','live','private'].includes(mode))
      compare(revision,m)
      const prior=mine.get(m.id,projectTag)??empty
      requireThat(version===prior.version,409,'Die Freigabe wurde geändert. Bitte erneut prüfen.')
      if(mode==='private'&&prior.mode==='private')return summary(m)
      const id=mode==='private'?null:mode===prior.mode?prior.id:randomUUID()
      const design=id?encode(readState(m.draft)):null
      db.prepare(`INSERT INTO shared_designs(member,project,id,version,mode,design) VALUES(?,?,?,?,?,?)
        ON CONFLICT(member) DO UPDATE SET project=excluded.project,id=excluded.id,
        version=excluded.version,mode=excluded.mode,design=excluded.design`)
        .run(m.id,projectTag,id,version+1,mode,design)
      return summary(m)
    }),
    propose:(token,input)=>lock(token,null,m=>{
      const {id}=decision(input)
      const query=input.active?'INSERT INTO proposals(member,project,product) VALUES(?,?,?) ON CONFLICT DO NOTHING':
        'DELETE FROM proposals WHERE member=? AND project=? AND product=?'
      db.prepare(query).run(m.id,projectTag,id)
      return summary(m)
    }),
    vote:(token,input)=>lock(token,null,m=>{
      const {id,group}=decision(input)
      const query=input.active?`INSERT INTO preferences(member,project,slot,product) VALUES(?,?,?,?)
        ON CONFLICT(member,project,slot) DO UPDATE SET product=excluded.product`:
        'DELETE FROM preferences WHERE member=? AND project=? AND slot=? AND product=?'
      db.prepare(query).run(m.id,projectTag,group,id)
      return summary(m)
    })
  }
  const sync=db.prepare(`UPDATE shared_designs SET version=version+1,design=?
    WHERE member=? AND project=? AND mode='live' AND design<>?`)
  function changed(member,state,live){
    const active=mine.get(member,projectTag)
    const expected=active?.mode==='live'?active.id:undefined
    requireThat(live===expected,409,'Die Live-Freigabe hat sich geändert. Bitte neu laden.')
    if(!expected)return
    const next=encode(state)
    sync.run(next,member,projectTag,next)
  }
  return {commands,changed}
}
