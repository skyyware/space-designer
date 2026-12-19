import {targets} from './plan.mjs'

const normal=value=>value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/ß/g,'ss').replace(/['’‘ʼ`]/g,'').replace(/[^\p{L}\d]+/gu,' ').trim()
const words=value=>normal(value).split(' ').filter(Boolean)
const generic=new Set(words('suche such ich du eine einen ein meiner meine mein einen im wo um welche welchen ist mit für mir gute guten gut zum zu das die der bitte gibt es einen brauche kaufen finden möchte suche nach unter bis euro maximal noch nur vor ort abholen abholung lokal günstig günstige günstigsten günstiger kosten preis billig bestellen alternative alternativen'))
const distinct=list=>[...new Set(list)]
const same=(word,token)=>word===token||word.length>=5&&['e','n','en','s','er'].some(end=>word+end===token||token+end===word)
export function visibleCatalog(plan,state,shared=[]){
  const personal=new Set(plan.catalog.filter(p=>state.cart[p.id]).map(p=>p.group))
  return plan.catalog.filter(p=>!p.offer||personal.has(p.group)||shared.includes(p.id))
}
export function findProducts(plan,input,previous){
  const empty={group:null,ids:[]}
  if(typeof input!=='string'||input.length>240||/https?:|www\.|:\/\//i.test(input))return empty
  const query=input.trim().toLowerCase()
  if(!query)return empty
  const budget=query.match(/\b(bis(?: zu)?|unter|max\.?|maximal|höchstens|budget(?: von)?|weniger als)\s*[:=]?\s*€?\s*(\d{1,7}(?:[.,]\d{1,2})?)\b/u)
  const max=budget?Math.round(Number(budget[2].replace(',','.'))*100)-Number(['unter','weniger als'].includes(budget[1])):Infinity
  const local=/\b(?:vor ort|abhol\w*|lokal|in der nähe)\b/u.test(query)
  const inexpensive=/günstig|billig|preiswert|sparsam/u.test(query)
  const terms=distinct(words(budget?query.replace(budget[0],''):query).filter(t=>t.length>=2&&!generic.has(t)))
  const objects=targets(plan)
  const ranked=plan.catalog.map(p=>{
    const item=objects.find(f=>f.id===p.target)
    const category=p.offer?.category??item?.label??''
    const fields=[category,p.label,p.offer?.sku??'',p.store,...p.offer?.terms??[]]
    const main=words(category)
    const all=fields.flatMap(words)
    const score=terms.reduce((s,t)=>s+(main.some(w=>same(w,t))?6:all.some(w=>same(w,t))?4:0),0)
    return {p,score}
  })
  const best=ranked.reduce((n,r)=>Math.max(n,r.score),0)
  const follow=previous?.group&&(!terms.length||budget||inexpensive||local)
  const group=best?ranked.find(r=>r.score===best).p.group:follow?previous.group:null
  if(!group)return empty
  const matched=ranked.filter(({p,score})=>p.group===group&&score===best&&p.price<=max&&(!local||p.pickup))
  if(inexpensive||budget)matched.sort((a,b)=>a.p.price-b.p.price)
  const seen=new Set()
  const ids=[]
  for(const {p} of matched){
    const key=p.offer?.sku??p.label+' '+p.url
    if(!seen.has(key))ids.push(p.id)
    seen.add(key)
    if(ids.length===4)break
  }
  return {group,ids}
}
