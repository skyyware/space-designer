import {closeSync,constants,fstatSync,openSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {fields,requireThat} from './request.mjs'
import {galleryImage,picture} from './images.mjs'

const hash=value=>createHash('sha256').update(value).digest('hex')
const vector=(v,length)=>Array.isArray(v)&&v.length===length&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<1000000)
const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)
const active=phase=>phase==='queued'||phase==='rendering'
const clean=text=>typeof text==='string'&&text.length<=240&&!/[<>\p{Cc}]/u.test(text)

export function loadGallery(dir,pin,plan){
  if(pin===undefined)return []
  requireThat(typeof pin==='string'&&/^[a-f0-9]{64}$/.test(pin))
  const file=join(dir,'series-'+pin+'.json')
  const fd=openSync(file,constants.O_RDONLY|constants.O_NONBLOCK|constants.O_NOFOLLOW)
  let data
  try{
    const stat=fstatSync(fd)
    requireThat(stat.isFile()&&!(stat.mode&0o077)&&stat.size<=32*1024*1024)
    data=readFileSync(fd)
  }finally{closeSync(fd)}
  requireThat(hash(data)===pin)
  const doc=JSON.parse(data)
  fields(doc,['version','items'])
  requireThat(doc.version===1&&Array.isArray(doc.items)&&doc.items.length<=48)
  const keys=new Set()
  return doc.items.map(item=>{
    fields(item,['id','label','note','room','image','thumb'])
    const {id,room,label,note}=item
    requireThat(typeof id==='string'&&/^view-[a-z0-9-]{1,32}$/.test(id)&&!keys.has(id)&&
      plan.rooms.some(r=>r.id===room)&&clean(label)&&clean(note))
    keys.add(id)
    return {id,label,note,room,image:galleryImage(item.image,2500000),thumb:galleryImage(item.thumb,280000)}
  })
}

function checkCamera(c,plan){
  fields(c,['mode','room','day','width','height','position','rotation','projection'])
  requireThat(['walk','model'].includes(c.mode)&&[0,1,2].includes(c.day))
  requireThat(c.mode==='model'&&c.room===null||plan.rooms.some(r=>r.id===c.room))
  requireThat([c.width,c.height].every(n=>Number.isInteger(n)&&n>=16&&n<=1600))
  requireThat(vector(c.position,3)&&vector(c.rotation,4)&&Math.abs(Math.hypot(...c.rotation)-1)<.00001)
  requireThat(vector(c.projection,16)&&c.projection[0]>0&&c.projection[5]>0&&c.projection[11]===-1&&c.projection[15]===0)
}

const meta='id,room,mode,revision,created,phase,attempt,shared'
const details=row=>({...row,shared:!!row.shared})
const processing="phase IN ('queued','rendering')"

export function photoStore({db,plan,projectTag,guarded,lock,compare,readState,gallery,provider}){
  db.exec(`CREATE TABLE IF NOT EXISTS photos(
    id TEXT PRIMARY KEY, member INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    project TEXT NOT NULL, request TEXT NOT NULL, fingerprint TEXT NOT NULL,
    room TEXT, mode TEXT NOT NULL, revision INTEGER NOT NULL, created INTEGER NOT NULL,
    camera TEXT NOT NULL, design TEXT NOT NULL,
    reference BLOB NOT NULL, thumb BLOB NOT NULL, result BLOB,
    phase TEXT NOT NULL, attempt INTEGER NOT NULL, job TEXT UNIQUE,
    sent INTEGER NOT NULL DEFAULT 0, shared INTEGER NOT NULL DEFAULT 0,
    UNIQUE(member,request));
    CREATE INDEX IF NOT EXISTS photo_owner ON photos(member,created);
    CREATE TABLE IF NOT EXISTS photo_usage(
      member INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      day INTEGER NOT NULL, jobs INTEGER NOT NULL, PRIMARY KEY(member,day))`)
  const inFlight=new Map()
  const available=async()=>{
    if(!provider)return false
    try{return await provider.ready()===true}catch{return false}
  }
  const curated=gallery.map(({id,room,label,note})=>({id,room,label,note}))
  const own=(m,id)=>{
    requireThat(uuid(id))
    const row=db.prepare('SELECT '+meta+' FROM photos WHERE id=? AND member=?').get(id,m.id)
    requireThat(row,404,'Bild nicht verfügbar')
    return details(row)
  }
  function reserve(m){
    requireThat(!db.prepare('SELECT 1 FROM photos WHERE member=? AND '+processing).get(m.id),
      409,'Ein Bild wird noch erstellt. Den Auftrag findest du im Album.')
    const day=Math.floor(Date.now()/86400000)
    const usage=db.prepare('SELECT sum(jobs) AS total,sum(CASE WHEN member=? THEN jobs ELSE 0 END) AS personal FROM photo_usage WHERE day=?').get(m.id,day)
    requireThat(usage.personal<8&&usage.total<80,429,'Das Bildkontingent für heute ist aufgebraucht.')
    db.prepare('INSERT INTO photo_usage VALUES(?,?,1) ON CONFLICT(member,day) DO UPDATE SET jobs=jobs+1').run(m.id,day)
  }
  async function create(token,input){
    guarded(token,null,()=>{})
    fields(input,['request','revision','camera','reference','render'])
    const {request,revision,camera,reference,render}=input
    requireThat(uuid(request)&&typeof render==='boolean'&&Number.isSafeInteger(revision))
    checkCamera(camera,plan)
    requireThat(typeof reference==='string'&&reference.length<=1600000)
    const fingerprint=hash(JSON.stringify([projectTag,revision,camera,reference,render]))
    const renderNow=render&&await available()
    return lock(token,null,m=>{
      const stored=db.prepare('SELECT id,fingerprint FROM photos WHERE member=? AND request=?').get(m.id,request)
      if(stored){
        requireThat(stored.fingerprint===fingerprint,409,'Für diese Aufnahme gibt es bereits einen Auftrag.')
        return own(m,stored.id)
      }
      compare(revision,m)
      const count=db.prepare('SELECT count(*) AS total,sum(member=?) AS personal FROM photos').get(m.id)
      requireThat(count.personal<32&&count.total<600,429,'Das Album ist voll. Entferne zuerst eine Aufnahme.')
      if(renderNow)reserve(m)
      const {choices,placements,cart}=readState(m.draft)
      const {image,thumb}=picture(reference,camera)
      const id=randomUUID()
      db.prepare(`INSERT INTO photos(id,member,project,request,fingerprint,room,mode,revision,created,
          camera,design,reference,thumb,phase,attempt,job) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(id,m.id,projectTag,request,fingerprint,camera.room,camera.mode,revision,Date.now(),
          JSON.stringify(camera),JSON.stringify({choices,placements,cart}),image,thumb,
          renderNow?'queued':'original',Number(renderNow),renderNow?randomUUID():null)
      return own(m,id)
    })
  }
  async function update(job,sent,reference){
    let result
    try{
      result=sent?await provider.status(job):await provider.submit(job,Buffer.from(reference))
    }catch{return false}
    const phase=result?.phase
    if(!['queued','rendering','ready','failed'].includes(phase))return false
    let image=null,thumb=null
    if(phase==='ready'){
      try{({image,thumb}=picture(result.image))}
      catch{
        db.prepare("UPDATE photos SET sent=1,phase='failed' WHERE job=? AND "+processing).run(job)
        return true
      }
    }
    db.prepare(`UPDATE photos SET sent=1,phase=CASE WHEN phase='rendering' AND ?='queued' THEN phase ELSE ? END,
        result=?,thumb=coalesce(?,thumb) WHERE job=? AND `+processing).run(phase,phase,image,thumb,job)
    return true
  }
  async function sync(token){
    const row=guarded(token,null,m=>db.prepare('SELECT job,sent,reference FROM photos WHERE member=? AND '+processing).get(m.id))
    if(!row)return {ok:true}
    if(!await available())return {ok:false}
    const current=guarded(token,null,m=>db.prepare('SELECT sent FROM photos WHERE member=? AND job=? AND '+processing).get(m.id,row.job))
    if(!current)return {ok:true}
    if(!inFlight.has(row.job)){
      inFlight.set(row.job,update(row.job,current.sent,row.reference).finally(()=>inFlight.delete(row.job)))
    }
    const ok=await inFlight.get(row.job)
    return guarded(token,null,()=>({ok}))
  }
  function editable(m,id){
    const row=own(m,id)
    requireThat(!active(row.phase),409,'Der Auftrag läuft noch.')
    return row
  }
  return {
    create,sync,
    async list(token){
      guarded(token,null,()=>{})
      const connected=await available()
      return guarded(token,null,m=>({
        connected,curated,
        mine:db.prepare('SELECT '+meta+' FROM photos WHERE member=? ORDER BY created DESC').all(m.id).map(details),
        shared:db.prepare("SELECT id,room,CASE WHEN result IS NULL THEN 'original' ELSE 'ready' END AS kind FROM photos WHERE shared=1 AND member<>? AND project=? ORDER BY created DESC").all(m.id,projectTag)
      }))
    },
    image:(token,id,size='image')=>guarded(token,null,m=>{
      requireThat(['thumb','image','reference'].includes(size),404)
      const entry=gallery.find(p=>p.id===id)
      if(entry){
        requireThat(size!=='reference',404)
        return entry[size]
      }
      const column={thumb:'thumb',image:'coalesce(result,reference)',reference:'reference'}[size]
      const row=db.prepare('SELECT '+column+' AS data FROM photos WHERE id=? AND (member=? OR (shared=1 AND project=? AND ?=1))')
        .get(id,m.id,projectTag,Number(size!=='reference'))
      requireThat(row,404,'Bild nicht verfügbar')
      return Buffer.from(row.data)
    }),
    async retry(token,input){
      fields(input,['id','attempt'])
      const {id,attempt}=input
      const check=m=>{
        const row=editable(m,id)
        requireThat(!row.shared&&row.attempt===attempt&&['original','failed'].includes(row.phase),409,'Auftrag hat sich geändert.')
      }
      guarded(token,null,check)
      requireThat(await available(),503,'Die Bildberechnung ist gerade nicht verfügbar.')
      return lock(token,null,m=>{
        check(m)
        reserve(m)
        db.prepare("UPDATE photos SET phase='queued',job=?,attempt=attempt+1,sent=0 WHERE id=?").run(randomUUID(),id)
        return own(m,id)
      })
    },
    share:(token,input)=>lock(token,null,m=>{
      fields(input,['id','shared'])
      const {id,shared}=input
      requireThat(typeof shared==='boolean')
      const row=editable(m,id)
      requireThat(!shared||['ready','original'].includes(row.phase),409,'Nur fertige Aufnahmen lassen sich teilen.')
      const result=db.prepare('UPDATE photos SET shared=? WHERE id=? AND (project=? OR ?=0)').run(Number(shared),id,projectTag,Number(shared))
      requireThat(result.changes===1,409,'Die Aufnahme gehört zu einem früheren Plan.')
      return own(m,id)
    }),
    remove:(token,input)=>lock(token,null,m=>{
      fields(input,['id'])
      const row=editable(m,input.id)
      requireThat(!row.shared,409,'Zuerst die Freigabe zurücknehmen.')
      db.prepare('DELETE FROM photos WHERE id=?').run(row.id)
      return {ok:true}
    })
  }
}
