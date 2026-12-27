import {targets} from './plan.mjs'

const normal=value=>value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/ß/g,'ss').replace(/['’‘ʼ`]/g,'').replace(/[^\p{L}\d]+/gu,' ').trim()
const words=value=>normal(value).split(' ').filter(Boolean)
const generic=new Set(words('suche such ich du eine einen ein meiner meine mein einen im wo um welche welchen ist mit für mir gute guten gut zum zu das die der bitte gibt es einen brauche kaufen finden möchte suche nach unter bis euro maximal noch nur vor ort abholen abholung lokal günstig günstige günstigsten günstiger kosten preis billig bestellen alternative alternativen'))
const distinct=list=>[...new Set(list)]
const same=(word,token)=>word===token||word.length>=4&&['e','n','en','s','er','es','em'].some(end=>word+end===token||token+end===word)
const handover=/\b(?:gebraucht(?:e[mnrs]?)?|second[ -]?hand)\b/iu
const shapeNames={
  'drop-end':'Tisch Klapptisch','cube-shelf':'Regal','slat-chair':'Stuhl','task-chair':'Bürostuhl Schreibtischstuhl',
  'lower-shelf':'Couchtisch','soft-corner':'Ecksofa','sectional':'Ecksofa'
}
export function browseHandovers(plan,query){
  const used=plan.catalog.filter(item=>item.reuse)
  if(!used.length||typeof query!=='string'||query.length>240||/https?:|www\.|:\/\//i.test(query))return false
  const term=normal(query).replace(/^von /,'')
  if(handover.test(term)&&words(term.replace(handover,'')).every(w=>['alle','nur','mobel'].includes(w)))return true
  return !!term&&used.every(p=>normal(p.store).replace(/^von /,'')===term)
}
export function decisionTitle(plan,p,item=targets(plan).find(f=>f.id===p.target)) {
  if(p.offer)return p.offer.category
  if(p.companions)return 'Stühle'
  const part=p.model?.part
  if(part==='slats')return 'Lattenrost'
  if(part==='mattress')return 'Matratze'
  if(part==='light')return item.kind==='desk'?'Schreibtischleuchte':'Leuchte'
  if(part==='appliance')return p.model.form==='compact'?'Tischgeschirrspüler':item.label
  if(item.kind==='bed')return 'Bettgestell'
  if(item.kind==='wardrobe'&&plan.catalog.some(q=>q.group===p.group&&q.model?.form==='cube-shelf'))return 'Stauraum'
  if(item.kind==='desk'&&plan.catalog.some(q=>q.target===item.id&&q.model?.part==='light'))return 'Schreibtisch'
  return item.label
}
export function currentCatalog(plan){
  const previous=new Set(plan.catalog.map(p=>p.supersedes).filter(Boolean))
  return plan.catalog.filter(p=>!previous.has(p.id))
}
export function visibleCatalog(plan,state,shared=[]){
  const personal=new Set(plan.catalog.filter(p=>state.cart[p.id]).map(p=>p.group))
  const available=currentCatalog(plan)
  const retained=plan.catalog.filter(p=>state.cart[p.id]&&!available.includes(p))
  const choices=available.filter(p=>!p.offer||personal.has(p.group)||shared.includes(p.id))
  for(const old of retained){
    const group=choices.filter(p=>p.group===old.group)
    if(group.length===4){
      const other=group.findLast(p=>!p.reuse&&p.supersedes!==old.id)??group.find(p=>p.supersedes!==old.id)
      choices.splice(choices.indexOf(other),1)
    }
    choices.push(old)
  }
  return choices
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
  const used=handover.test(query)
  const subject=(budget?query.replace(budget[0],''):query).replace(handover,'')
  const terms=distinct(words(subject).filter(t=>t.length>=2&&!generic.has(t)))
  const objects=targets(plan)
  const ranked=currentCatalog(plan).filter(p=>!used||p.reuse).map(p=>{
    const item=objects.find(f=>f.id===p.target)
    const category=decisionTitle(plan,p,item)
    const body=p.model?.part==='body'
    const fields=[category,p.label,p.offer?.sku??'',p.store,body?item.label:'',shapeNames[p.model?.form]??'',...p.offer?.terms??[]]
    const main=words(category)
    const all=fields.flatMap(words)
    const material=words(p.model?.material??'').filter(w=>w.length>=4)
    const score=terms.reduce((s,t)=>{
      if(main.includes(t))return s+7
      if(main.some(w=>same(w,t)))return s+6
      if(all.some(w=>same(w,t)))return s+4
      if(t.length>=4&&material.some(w=>same(w,t)))return s+2
      return s
    },0)
    return {p,score}
  })
  const best=ranked.reduce((n,r)=>Math.max(n,r.score),0)
  const follow=previous?.group&&(!terms.length||budget||inexpensive||local)
  const group=best?ranked.find(r=>r.score===best).p.group:follow?previous.group:null
  if(!group)return empty
  const matched=ranked.filter(({p,score})=>p.group===group&&score===best&&(p.price===null?!budget&&!inexpensive:p.price<=max)&&(!local||p.pickup))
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
