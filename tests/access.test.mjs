import test from 'node:test'
import assert from 'node:assert/strict'
import {openProfile,readAtStart} from '../web/access.js'

const missing=Object.assign(Error('No session'),{status:401})
const offline=new TypeError('Connection lost')
const member={role:'visitor',revision:3}
const denied=Object.assign(Error('Access denied'),{status:403})

function sequence(...replies){
  const paths=[]
  const request=async(path,data)=>{
    paths.push(path)
    assert.deepEqual(data,path==='/api/enter'?{}:undefined)
    assert.ok(replies.length)
    const reply=replies.shift()
    if(reply instanceof Error)throw reply
    return reply
  }
  return {paths,request}
}

test('opening an existing visitor, guest or owner session only reads the profile',async()=>{
  for(const role of ['visitor','guest','owner']){
    const current={role}
    const {paths,request}=sequence(current)
    assert.equal(await openProfile(request,true),current)
    assert.deepEqual(paths,['/api/me'])
  }
})

test('only a direct visit with a confirmed missing session can enter',async()=>{
  const invite=sequence(missing)
  assert.equal(await openProfile(invite.request),null)
  assert.deepEqual(invite.paths,['/api/me'])
  for(const first of [denied,offline]){
    const {paths,request}=sequence(first,first)
    await assert.rejects(openProfile(request,true),first)
    assert.ok(paths.every(path=>path==='/api/me'))
    assert.equal(paths.length,first===offline?2:1)
  }
  const fresh=sequence(missing,{ok:true},member)
  assert.equal(await openProfile(fresh.request,true),member)
  assert.deepEqual(fresh.paths,['/api/me','/api/enter','/api/me'])
  const blocked=sequence(missing,{ok:true},missing)
  assert.equal(await openProfile(blocked.request,true),null)
})

test('a lost admission response can recover the session, never replay admission',async()=>{
  for(const current of [member,missing]){
    const {paths,request}=sequence(missing,offline,current)
    const result=openProfile(request,true)
    if(current===missing)await assert.rejects(result,offline)
    else assert.equal(await result,member)
    assert.deepEqual(paths,['/api/me','/api/enter','/api/me'])
  }
  const {paths,request}=sequence(missing,denied)
  await assert.rejects(openProfile(request,true),denied)
  assert.deepEqual(paths,['/api/me','/api/enter'])
})

test('a lost opening read can be repeated once and a changed session stops the read',async()=>{
  for(const path of ['/api/me','/api/v1/project']){
    const {request,paths}=sequence(offline,member)
    assert.equal(await readAtStart(request,path),member)
    assert.deepEqual(paths,[path,path])
    const stale=sequence(offline,denied)
    await assert.rejects(readAtStart(stale.request,path),denied)
    assert.deepEqual(stale.paths,[path,path])
  }
})
