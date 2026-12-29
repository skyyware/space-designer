import {fields,requireThat} from './request.mjs'

const supported=new Set(['value','compact','comfort','simple','durable','milk','quiet','versatile'])
const plain=text=>typeof text==='string'&&!!text.trim()&&!/[<>@\\]|:\/\/|https?:|www\.|[\p{Cc}\p{Cf}]/iu.test(text)
const requestId=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const distinct=(array,min)=>Array.isArray(array)&&array.length>=min&&array.length<=4&&new Set(array).size===array.length

function comparison(plan,input){
  fields(input,['id','ids','priorities'])
  const {id,ids,priorities}=input
  requireThat(typeof id==='string'&&requestId.test(id))
  requireThat(distinct(priorities,0)&&priorities.every(value=>supported.has(value)))
  requireThat(distinct(ids,1))
  const selected=ids.map(key=>plan.catalog.find(p=>p.id===key))
  requireThat(selected.every(p=>p&&!p.reuse&&p.group===selected[0].group))
  const products=selected.map(({label:name,dimensions,price})=>{
    requireThat(plain(name)&&plain(dimensions)&&Buffer.byteLength(name)<=320&&Buffer.byteLength(dimensions)<=320)
    return {name,dimensions,price}
  })
  return {version:1,currency:plan.building?.currency??'EUR',priorities,products}
}

function answer(result,ids){
  fields(result,['choice','advice'])
  const {choice,advice}=result
  requireThat(Number.isInteger(choice)&&choice>=1&&choice<=ids.length)
  requireThat(plain(advice)&&!/(?:codex|open[\s-]*ai|(?:chat[\s-]*)?gpt\b|image[\s-]*gen|connector|unix[- ]socket|command[- ]line)/iu.test(advice.normalize('NFKC'))&&advice.trim().length>=10&&Array.from(advice).length<=640)
  return {phase:'ready',product:ids[choice-1],advice:advice.trim()}
}

export function comparisons(connector){
  const jobs=new Map(),usage=[]
  const valid=()=>typeof connector?.advise==='function'
  const key=(session,id)=>session+':'+id
  const unavailable=()=>requireThat(false,503,'Der Vergleich ist gerade nicht verfügbar.')
  function admit(session,client){
    const now=Date.now()
    while(usage[0]?.until<=now)usage.shift()
    const recent=usage.filter(row=>row.until>now+86400000-60000)
    const busy=[...jobs.values()].filter(job=>job.status.phase==='waiting')
    requireThat(busy.length<2&&!busy.some(j=>j.session===session),429,'Es läuft noch ein Vergleich. Bitte kurz warten.')
    requireThat(recent.filter(e=>e.session===session).length<4&&recent.filter(e=>e.client===client).length<8,
      429,'Bitte warte eine Minute vor dem nächsten Vergleich.')
    requireThat(usage.length<120,429,'Heute sind keine weiteren Vergleiche verfügbar.')
    usage.push({session,client,until:now+86400000})
  }
  function read(session,id){
    const job=jobs.get(key(session,id))
    requireThat(job,404)
    return job.status
  }
  function forget(session){
    for(const [id,job] of jobs)if(job.session===session){
      job.cancel()
      jobs.delete(id)
    }
  }
  async function ready(){
    if(!valid())return false
    const controller=new AbortController()
    let timer
    try{
      const timeout=new Promise(resolve=>{
        timer=setTimeout(()=>{resolve(false);controller.abort()},500)
      })
      return await Promise.race([connector.ready(controller.signal),timeout])===true
    }catch{return false}
    finally{clearTimeout(timer)}
  }
  async function start(session,client,plan,input,confirm){
    if(!valid())unavailable()
    const payload=comparison(plan,input)
    const uid=key(session,input.id)
    const identity=JSON.stringify([input.ids,input.priorities])
    if(!await ready())unavailable()
    confirm()
    const previous=jobs.get(uid)
    if(previous){
      requireThat(previous.identity===identity,409)
      return previous.status
    }
    admit(session,client)
    const controller=new AbortController()
    const failed={phase:'failed'}
    const cancel=()=>{controller.abort();job.status=failed}
    const job={session,identity,cancel,status:{phase:'waiting'}}
    jobs.set(uid,job)
    const timeout=setTimeout(cancel,50000)
    timeout.unref()
    const expiry=setTimeout(()=>{if(jobs.get(uid)===job)jobs.delete(uid)},180000)
    expiry.unref()
    Promise.resolve().then(()=>connector.advise(payload,controller.signal)).then(result=>{
      if(!controller.signal.aborted)job.status=answer(result,input.ids)
    }).catch(()=>{job.status=failed}).finally(()=>clearTimeout(timeout))
    return job.status
  }
  return {ready,read,start,forget}
}
