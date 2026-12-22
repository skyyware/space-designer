import {RequestError,fields,requireThat} from './request.mjs'
import {webStore} from './showcase.mjs'
import {groupStore} from './group.mjs'
import {photoStore} from './photos.mjs'
export {RequestError} from './request.mjs'
import {DatabaseSync} from 'node:sqlite'
import {createHash,randomBytes} from 'node:crypto'
import {closeSync,lstatSync,openSync} from 'node:fs'
import {initial,variant} from './plan.mjs'
import {validWorkspace} from './workspace.mjs'
import {projectKey,savedDesign,checkSaved,participantScope} from './revision.mjs'

const secret=()=>randomBytes(32).toString('base64url')
const hash=key=>createHash('sha256').update(key).digest('hex')
const pack=JSON.stringify
const expires=()=>Date.now()+90*86400000

function transaction(db,fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result=fn()
    db.exec('COMMIT')
    return result
  } catch(e) { db.exec('ROLLBACK');throw e }
}
const databaseId=visitors=>visitors?0x53445631:0
function connect(path,visitors=false) {
  const stat=lstatSync(path)
  if (!stat.isFile() || (stat.mode&0o077)!==0) throw Error('A private regular database file is required (0600)')
  const db=new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3500; PRAGMA trusted_schema=OFF')
  if (db.prepare('PRAGMA user_version').get().user_version!==1 ||
      db.prepare('PRAGMA application_id').get().application_id!==databaseId(visitors)) {
    db.close()
    throw Error('Unrecognized state schema')
  }
  return db
}
export function initialize(path,{visitors=false}={}) {
  const keys=visitors?{}:{guest:secret(),owner:secret()}
  closeSync(openSync(path,'wx',0o600))
  const db=new DatabaseSync(path)
  try {
    transaction(db,()=>{
      db.exec("CREATE TABLE invites(role TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL);" +
        "CREATE TABLE members(id INTEGER PRIMARY KEY, role TEXT CHECK(role IN ('guest','owner')), name TEXT NOT NULL, draft TEXT, ballot TEXT, final TEXT, revision INTEGER NOT NULL DEFAULT 0, recovery TEXT UNIQUE);" +
        "CREATE UNIQUE INDEX one_owner ON members(role) WHERE role='owner';"+
        "CREATE TABLE sessions(digest TEXT PRIMARY KEY, member INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE, expires INTEGER NOT NULL);"+
        (visitors?'PRAGMA application_id='+databaseId(true)+';':"INSERT INTO members(role,name) VALUES('owner','Planung');")+
        "PRAGMA user_version=1")
      for (const [role,key] of Object.entries(keys)) db.prepare('INSERT INTO invites VALUES(?,?)').run(role,hash(key))
    })
    return keys
  } finally {db.close()}
}
export function rotate(path,role) {
  if (!['guest','owner'].includes(role)) throw Error('Expected guest or owner')
  const db=connect(path),key=secret()
  try {
    transaction(db,()=>{
      db.prepare('UPDATE invites SET digest=? WHERE role=?').run(hash(key),role)
      db.prepare('DELETE FROM sessions WHERE member IN (SELECT id FROM members WHERE role=?)').run(role)
      db.prepare('UPDATE members SET recovery=NULL WHERE role=?').run(role)
    })
    return key
  } finally {db.close()}
}

function workstation(plan,pair){
  if(!pair)return
  const [desk,seat,...extra]=pair.split(':')
  const table=plan.furniture.find(f=>f.id===desk&&f.kind==='desk')
  if(!table||extra.length||!plan.furniture.some(f=>f.id===seat&&f.kind==='chair'&&f.room===table.room))
    throw Error('Expected a desk and chair in the same room')
  return {desk,seat}
}

export function openStore(path,plan,{gallery=[],provider=null,webPlan,deskPlay,visitors=false}={}) {
  if(visitors&&(gallery.length||provider||webPlan))throw Error('Visitor storage cannot serve group content')
  const computer=workstation(plan,deskPlay)
  const db=connect(path,visitors)
  const base=initial(plan)
  const projectTag=projectKey(plan)
  const scope=participantScope(db,projectTag)
  const sessionTag=token=>hash('tab:'+projectTag+':'+token)
  const readMember=savedDesign(db,plan)
  db.exec('CREATE TABLE IF NOT EXISTS workspaces(member INTEGER PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE, project TEXT NOT NULL, draft INTEGER NOT NULL, version INTEGER NOT NULL, state TEXT NOT NULL, source TEXT, sequence INTEGER)')
  const getWorkspace=db.prepare('SELECT * FROM workspaces WHERE member=?')
  const saveWorkspace=db.prepare('INSERT INTO workspaces(member,project,draft,version,state,source,sequence) VALUES(?,?,?,?,?,?,?) ON CONFLICT(member) DO UPDATE SET project=excluded.project,draft=excluded.draft,version=excluded.version,state=excluded.state,source=excluded.source,sequence=excluded.sequence')
  const readState=raw=>raw?JSON.parse(raw):base
  const getMember=db.prepare('SELECT m.* FROM sessions AS s JOIN members AS m ON s.member=m.id WHERE s.digest=? AND s.expires>?')
  const guarded=(token,role,operation)=>{
    const member=token && getMember.get(hash(token),Date.now())
    requireThat(member,401,'Einladung erforderlich')
    if (role) requireThat(member.role===role,403,'Nur für die Projektleitung')
    return operation(readMember(member))
  }
  const lock=(token,role,fn)=>transaction(db,()=>guarded(token,role,fn))
  function workspace(m,token){
    const stored=getWorkspace.get(m.id)
    const meta={projectTag,viewScope:hash('local:'+projectTag+':'+token),viewRevision:stored?.version??0,
      source:stored?.source??null,sequence:stored?.sequence??0,workspace:null}
    if(stored?.project===scope&&stored.draft===m.revision){
      try{
        const ws=JSON.parse(stored.state)
        if(validWorkspace(plan,readState(m.draft),ws))meta.workspace=ws
      }catch{}
    }
    return meta
  }
  const own=(m,token)=>({
    ...workspace(m,token),
    session:sessionTag(token),
    role:visitors?'visitor':m.role,name:m.name,state:readState(m.draft),revision:m.revision,
    ...(computer?{computer}:{}),
    ...(web&&m.role==='owner'?{publication:web.status()}:{}),
    ...(m.adjustment?{adjustment:m.adjustment}:{}),
    vote:m.ballot?JSON.parse(m.ballot).choices:null,
    matchesBallot:!!m.ballot && m.ballot===m.draft,
    ...(m.role==='owner'?{final:m.final?JSON.parse(m.final):null}:{})
  })
  const compare=(revision,m)=>requireThat(revision===m.revision,409,'Neuere Fassung vorhanden. Bitte neu laden.')
  try {
    checkSaved(db,plan)
  } catch {
    db.close()
    throw Error('Saved variants are incompatible with this project. Restore the previous plan.')
  }
  const {commands:group,changed}=groupStore({db,plan,projectTag:scope,guarded,lock,compare,readState})
  const web=webPlan===projectTag?webStore({db,plan,projectTag,lock,compare,readState,sessionTag}):null
  function issue(member){
    const token=secret()
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),member,expires())
    return token
  }
  function clearUnused(){
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now())
    if(visitors)db.exec(`DELETE FROM members WHERE recovery IS NULL AND draft IS NULL
      AND NOT EXISTS(SELECT 1 FROM sessions WHERE member=members.id)
      AND NOT EXISTS(SELECT 1 FROM photos WHERE member=members.id)`)
  }
  function enroll(name){
    requireThat(db.prepare("SELECT count(*) n FROM members WHERE role='guest'").get().n<2000,429,'Teilnahmelimit erreicht')
    return db.prepare("INSERT INTO members(role,name) VALUES('guest',?)").run(name).lastInsertRowid
  }
  const photos=photoStore({db,plan,projectTag:scope,guarded,lock,compare,readState,gallery,provider})
  return {
    group:visitors?null:group,web,
    photos:visitors?{...photos,share:()=>requireThat(false,403)}:photos,
    enter:visitors?()=>transaction(db,()=>{
      clearUnused()
      return issue(enroll('Gast'))
    }):undefined,
    close:()=>db.close(),
    join(input) {
      fields(input,['key','name'])
      requireThat(typeof input.key==='string' && /^[a-zA-Z0-9_-]{43}$/.test(input.key),403,'Link ungültig')
      const digest=hash(input.key)
      return transaction(db,()=>{
        clearUnused()
        const role=visitors?null:db.prepare('SELECT role FROM invites WHERE digest=?').get(digest)?.role
        let member
        if (role==='owner') {
          member=db.prepare("SELECT id FROM members WHERE role='owner'").get().id
        } else if (role==='guest') {
          requireThat(typeof input.name==='string')
          const name=input.name.normalize('NFC').trim()
          requireThat(name.length>=1 && name.length<=36 && !/[\p{Cc}\p{Cf}<>]/u.test(name),422,'Bitte einen kurzen Rufnamen eingeben.')
          member=enroll(name)
        } else {
          member=db.prepare("SELECT id FROM members WHERE recovery=? AND role='guest'").get(digest)?.id
          requireThat(member,403,'Link ungültig oder abgelaufen')
        }
        return issue(member)
      })
    },
    checkSession:(token,tag)=>{
      requireThat(token,401,'Einladung erforderlich')
      requireThat(sessionTag(token)===tag,409,'Profil gewechselt. Bitte neu laden.')
    },
    me:token=>guarded(token,null,m=>own(m,token)),
    project:token=>guarded(token,null,()=>plan),
    saveWorkspace:(token,input)=>lock(token,null,m=>{
      fields(input,['revision','viewRevision','projectTag','workspace'],['source','sequence'])
      compare(input.revision,m)
      const {workspace:ws,source=null,sequence=null}=input
      const prior=getWorkspace.get(m.id)
      const version=prior?.version??0
      requireThat(source===null?sequence===null:
        typeof source==='string'&&/^[0-9a-f-]{36}$/.test(source)&&Number.isSafeInteger(sequence)&&sequence>0)
      const sameWriter=source!==null&&prior?.source===source
      requireThat(input.projectTag===projectTag&&Number.isSafeInteger(input.viewRevision)&&input.viewRevision>=0&&
        (sameWriter?sequence>prior.sequence&&input.viewRevision<=version:input.viewRevision===version),409,'Neuere Ansicht vorhanden.')
      requireThat(validWorkspace(plan,readState(m.draft),ws))
      saveWorkspace.run(m.id,scope,m.revision,version+1,pack(ws),source,sequence)
      return {viewRevision:version+1}
    }),
    results:token=>guarded(token,'owner',()=>({
      ballots:db.prepare("SELECT name,ballot FROM members WHERE role='guest' AND ballot IS NOT NULL ORDER BY id").all()
        .map(row=>({name:row.name,state:JSON.parse(row.ballot)}))
    })),
    save:(token,input)=>lock(token,null,m=>{
      fields(input,['revision','state'],['action','live'])
      compare(input.revision,m)
      const action=input.action??'save'
      requireThat(['save','vote','withdraw'].includes(action))
      if (action!=='save') requireThat(!visitors&&m.role==='guest',403)
      try { variant(plan,input.state) } catch(e) {throw new RequestError(422,e.message)}
      const payload=pack(input.state)
      if (action==='vote') requireThat(input.state.choices.every(c=>c!==null),422,'Jede Runde braucht ein Bild.')
      const ballot=action==='vote'?payload:action==='withdraw'?null:m.ballot
      db.prepare('UPDATE members SET draft=?,ballot=?,revision=revision+1 WHERE id=?').run(payload,ballot,m.id)
      changed(m.id,input.state,input.live)
      return own({...m,draft:payload,ballot,adjustment:null,revision:m.revision+1},token)
    }),
    decide:(token,input)=>lock(token,'owner',m=>{
      fields(input,['revision'])
      compare(input.revision,m)
      requireThat(m.draft && readState(m.draft).choices.every(c=>c!==null),422,'Erst alle drei Bilder wählen.')
      db.prepare('UPDATE members SET draft=?,final=?,revision=revision+1 WHERE id=?').run(m.draft,m.draft,m.id)
      return own({...m,final:m.draft,adjustment:null,revision:m.revision+1},token)
    }),
    recovery:token=>lock(token,'guest',m=>{
      const key=secret()
      db.prepare('UPDATE members SET recovery=? WHERE id=?').run(hash(key),m.id)
      return {key}
    }),
    logout:token=>lock(token,null,()=>{
      db.prepare('DELETE FROM sessions WHERE digest=?').run(hash(token))
      if(visitors)clearUnused()
      return {ok:true}
    })
  }
}
