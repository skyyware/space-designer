import test from 'node:test'
import assert from 'node:assert/strict'
import {saveDesign} from '../web/save.js'

const member={role:'visitor',session:'sample',projectTag:'studio',revision:3,state:{budget:16500}}
const input={revision:3,action:'save',state:{budget:14900}}
const saved={...member,revision:4,state:input.state}
const lost=new TypeError('Connection lost')

function attempt(responses,{body=input,active=()=>true}={}){
  const calls=[]
  async function send(path,data,keepalive){
    calls.push(path)
    if(path==='/api/save'){
      assert.equal(data,body)
      assert.equal(keepalive,true)
    }else{
      assert.equal(path,'/api/me')
      assert.equal(data,undefined)
    }
    const reply=responses.shift()
    assert.ok(reply)
    if(reply instanceof Error)throw reply
    return reply
  }
  return {result:saveDesign(send,member,body,active),calls}
}

test('a missing reply reads back an accepted edit without repeating the write',async()=>{
  const {result,calls}=attempt([lost,structuredClone(saved)])
  assert.deepEqual(await result,saved)
  assert.deepEqual(calls,['/api/save','/api/me'])
})

test('a dropped edit can be submitted once against the same unchanged draft',async()=>{
  for(const answer of [saved,lost,Object.assign(Error('New revision'),{status:409})]){
    const {result,calls}=attempt([lost,structuredClone(member),answer])
    if(answer===saved)assert.deepEqual(await result,saved)
    else await assert.rejects(result,answer)
    assert.deepEqual(calls,['/api/save','/api/me','/api/save'])
  }
})

test('a changed participant, project, draft or closed tab stops recovery',async()=>{
  for(const current of [lost,{...member,session:'other'},{...member,projectTag:'other'},
    {...member,role:'guest'},{...member,state:input.state},{...saved,revision:5},
    {...saved,state:{budget:17000}},{...saved,session:'other'}]){
    const {result,calls}=attempt([lost,current])
    await assert.rejects(result)
    assert.deepEqual(calls,['/api/save','/api/me'])
  }
  let usable=true
  const {result,calls}=attempt([lost,member],{active:()=>usable})
  usable=false
  await assert.rejects(result)
  assert.deepEqual(calls,['/api/save'])
  let reads=0
  const changed=attempt([lost,member],{active:()=>++reads===1})
  await assert.rejects(changed.result)
  assert.deepEqual(changed.calls,['/api/save','/api/me'])
})

test('ordinary HTTP rejections, votes and live broadcasts never repeat',async()=>{
  for(const [error,extra] of [[Object.assign(Error('Conflict'),{status:409}),{}],
    [lost,{action:'vote'}],[lost,{action:'withdraw'}],[lost,{live:'shared'}]]){
    const {result,calls}=attempt([error],{body:{...input,...extra}})
    await assert.rejects(result,error)
    assert.deepEqual(calls,['/api/save'])
  }
})
