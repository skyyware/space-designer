import test from 'node:test'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,rmSync,existsSync,readFileSync,writeFileSync,chmodSync,symlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {loadVisitors} from '../src/visitors.mjs'
import {openStore} from '../src/store.mjs'

test('runtime setup refuses insecure origins, unexpected roles and replacing an existing database',t=>{
  const dir=mkdtempSync(join(tmpdir(),'sd-init-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'test.sqlite')
  const call=(op,origin,...args)=>spawnSync(process.execPath,['bin/space.mjs',op,'--state',file,'--origin',origin,...args],{encoding:'utf8'})
  for (const uri of ['http://example.org','https://example.org/path','https://name:password@example.org','https://example.org/?test=1']) {
    assert.notEqual(call('init',uri).status,0)
    assert.equal(existsSync(file),false)
  }
  const created=call('init','https://pilot.invalid')
  assert.equal(created.status,0,created.stderr)
  const {guest,owner}=JSON.parse(created.stdout)
  assert.match(guest,/^https:\/\/pilot\.invalid\/#join=[A-Za-z0-9_-]{43}$/)
  assert.match(owner,/^https:\/\/pilot\.invalid\/#owner=[A-Za-z0-9_-]{43}$/)
  assert.notEqual(call('init','https://pilot.invalid').status,0)
  assert.notEqual(call('rotate','https://pilot.invalid','--role','super').status,0)
  const rotated=JSON.parse(call('rotate','https://pilot.invalid','--role','guest').stdout)
  assert.notEqual(rotated.guest,guest)
  assert.equal(rotated.owner,undefined)
})

test('a pinned visitor projection has separate persistent storage and rejects changed inputs',t=>{
  const dir=mkdtempSync(join(tmpdir(),'sd-direct-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  assert.equal(loadVisitors(dir,''),undefined)
  const bytes=readFileSync('examples/studio.json')
  const digest=createHash('sha256').update(bytes).digest('hex')
  const path=join(dir,'visitor-'+digest+'.json')
  const database=join(dir,'visitors.sqlite')
  assert.throws(()=>loadVisitors(dir,'true'))
  assert.throws(()=>loadVisitors(dir,digest))
  writeFileSync(path,'{}',{mode:0o600})
  assert.throws(()=>loadVisitors(dir,digest),/changed/)
  writeFileSync(path,bytes)
  chmodSync(path,0o644)
  assert.throws(()=>loadVisitors(dir,digest),/private/)
  assert.equal(existsSync(database),false)
  chmodSync(path,0o600)
  const first=loadVisitors(dir,digest)
  const token=first.enter()
  const state={...first.me(token).state,budget:750}
  first.save(token,{revision:0,state})
  first.close()
  const second=loadVisitors(dir,digest)
  assert.deepEqual(second.me(token).state,state)
  assert.equal(second.me(token).role,'visitor')
  assert.throws(()=>openStore(database,JSON.parse(bytes)))
  const blank=second.enter()
  const backed=second.enter()
  const recovery=second.recovery(backed)
  second.logout(blank)
  second.logout(backed)
  second.logout(token)
  const again=second.join({...recovery,name:''})
  assert.equal(second.me(again).role,'visitor')
  second.close()
  const db=new DatabaseSync(database,{readOnly:true})
  try{
    assert.equal(db.prepare('SELECT count(*) n FROM members').get().n,2)
    assert.equal(db.prepare('SELECT count(*) n FROM invites').get().n,0)
    assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n,1)
  }finally{db.close()}
  rmSync(path)
  symlinkSync(database,path)
  assert.throws(()=>loadVisitors(dir,digest))
})
