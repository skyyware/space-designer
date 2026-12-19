import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,rmSync,existsSync} from 'node:fs'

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
