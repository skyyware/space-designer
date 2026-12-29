import {targets} from './plan.mjs'

const normal=value=>value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/ß/g,'ss').replace(/['’‘ʼ`]/g,'').replace(/[^\p{L}\d]+/gu,' ').trim().replace(/\bhi fi\b/g,'hifi').replace(/\btv (?:bank|mobel|board)\b/g,'lowboard')
const words=value=>normal(value).split(' ').filter(Boolean)
const generic=new Set(words(`suche such ich du eine einen ein meiner meine mein im wo um welche welchen ist mit für mir gute guten gut
  zum zu das die der dem bitte gibt es brauche kaufen finden möchte nach unter bis euro maximal noch nur vor ort abholen abholung
  lokal günstig günstige günstigsten günstiger kosten preis billig bestellen alternative alternativen etwas hast was habe gerne
  neues am den kann empfehlen empfehl vergleiche zeigen zeig preiswert preiswerte weniger als hoechstens in nähe`))
const distinct=list=>[...new Set(list)]
const same=(word,token)=>word===token||word.length>=4&&['e','n','en','s','er','es','em'].some(end=>word+end===token||token+end===word)
const handover=/\b(?:gebraucht(?:e[mnrs]?)?|second[ -]?hand)\b/iu
const names={
  paint:'Wandfarbe Wandanstrich Anstrich Wand streichen',curtain:'Gardine Gardinen Vorhang Vorhänge Verdunkelung',
  wardrobe:'Schrank Kleiderschrank Garderobe',sofa:'Couch Sitzsofa',rug:'Teppich Bodenbelag',light:'Beleuchtung Lampe Deckenlampe Licht',
  bed:'Bett Bettrahmen',tv:'Fernsehbank Fernsehmöbel TV-Bank TV-Möbel TV-Board',desk:'Arbeitsplatz Computertisch',
  bistro:'Balkontisch Balkonsitzgruppe Gartentisch Balkongarnitur'
}
const partNames={
  audio:'Musik Audio Lautsprecher Hifianlage Hifisystem Boxen',screen:'Fernseher TV Fernsehgerät Fernsehapparat',
  light:'Lampe Leselampe Beleuchtung Tischlampe Schreibtischlampe',mattress:'Matratze Schlafunterlage',slats:'Lattenrost'
}
const shapeNames={
  'drop-end':'Tisch Klapptisch','cube-shelf':'Regal','slat-chair':'Stuhl','task-chair':'Bürostuhl Schreibtischstuhl',
  'lower-shelf':'Couchtisch','soft-corner':'Ecksofa Eckcouch','sectional':'Ecksofa Eckcouch',
  'soundbar':'Soundbar Klangriegel','stereo-pair':'Aktivboxen Stereo Lautsprecherpaar'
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

const budgetPattern=/\b(bis(?: zu)?|unter|max\.?|maximal|höchstens|budget(?: von)?|(?:weniger|günstiger) als)\s*[:=]?\s*€?\s*(\d{1,7}(?:[.,]\d{1,2})?)\b|(\d{1,7}(?:[.,]\d{1,2})?)\s*(?:€|euro\b)/u
const color=/^(schwarz|weiss|rot|grun|grau|braun|blau|beige|gelb|rosa|orange|lila|turkis|violett|silber|gold|anthrazit|creme|bunt)(?:n?e[mnrs]?|farben(?:e[mnrs]?)?)?$/
const greeting=/^(?:(?:hi|hallo|hey|servus|hilfe|moin|guten (?:morgen|tag|abend))\s*)+$/

function intent(plan,input){
  const query=typeof input==='string'&&input.length<=240&&!/https?:|www\.|:\/\/|@/i.test(input)?input.trim().toLowerCase().replace(/(\d)[.\u00a0\u202f](?=\d{3}\b)/g,'$1'):''
  const budget=query.match(budgetPattern)
  const strict=['unter','weniger als','günstiger als'].includes(budget?.[1])
  const max=budget?Math.round(Number((budget[2]??budget[3]).replace(',','.'))*100)-Number(strict):Infinity
  const local=/\b(?:vor ort|abhol\w*|lokal|in der nähe)\b/u.test(query)
  const inexpensive=/günstig|billig|preiswert|sparsam/u.test(query)
  const used=handover.test(query)
  const subject=normal(query.replace(budgetPattern,'').replace(handover,''))
  const phrase=' '+subject+' '
  const named=plan.rooms.filter(r=>phrase.includes(' '+normal(r.label)+' '))
  const room=named.length===1?named[0]:plan.rooms.find(r=>normal(r.label)===subject)
  const rest=room?phrase.replace(' '+normal(room.label)+' ',' '):subject
  const tokens=distinct(words(rest).filter(t=>t.length>=2&&!generic.has(t)))
  const colors=tokens.map(t=>t.match(color)?.[1]).filter(Boolean)
  const terms=tokens.filter(t=>!color.test(t))
  return {query,subject,terms,colors,room,max,local,inexpensive,used,limit:budget?.[0]??'',hello:greeting.test(subject)}
}

function near(a,b){
  if(Math.min(a.length,b.length)<5||Math.abs(a.length-b.length)>1)return false
  if(a.length<b.length)return near(b,a)
  let i=0
  while(i<a.length&&a[i]===b[i])i++
  if(a.length!==b.length)return a.slice(i+1)===b.slice(i)
  return a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)
}

function candidates(plan,request,typing=false){
  const {terms,subject,colors}=request
  const objects=targets(plan)
  return currentCatalog(plan).map(p=>{
    const item=objects.find(f=>f.id===p.target)
    const title=decisionTitle(plan,p,item)
    const primary=normal(title)
    const kind=partNames[p.model?.part]??(p.offer?'':names[item.kind])??''
    const fields=[primary,p.label,p.offer?.sku??'',p.store,p.model?.part==='body'?item.label:'',shapeNames[p.model?.form]??'',kind,...p.offer?.terms??[]]
    if(primary.includes('couchtisch'))fields.push('Sofatisch Wohnzimmertisch')
    if(primary.includes('esstisch'))fields.push('Speisetisch Küchentisch')
    const main=words(primary),all=fields.flatMap(words)
    const material=words(p.model?.material??'').filter(w=>w.length>=4)
    const aliases=p.offer?.terms.map(normal)??[]
    const equivalents=words(kind).filter(w=>w.length>=4)
    const exact=subject===primary||subject===normal(p.label)||p.offer&&subject===normal(p.offer.sku)
    const score=terms.reduce((s,t)=>{
      if(primary===t||aliases.includes(t))return s+10
      if(equivalents.includes(t))return s+8
      if(main.includes(t))return s+7
      if(main.some(w=>same(w,t)))return s+6
      if(all.some(w=>same(w,t)))return s+4
      if(t.length>=4&&material.some(w=>same(w,t)))return s+2
      if(typing&&all.some(w=>w.startsWith(t))||all.some(w=>near(w,t)))return s+1
      return s
    },exact?16:0)
    const shade=colors.length>0&&[...all,...material].some(w=>colors.includes(w.match(color)?.[1]))
    return {p,title,room:item.room,score,shade}
  })
}

function within(p,{max,used,local,inexpensive}){
  return (!used||p.reuse)&&(!local||p.pickup)&&(p.price===null?max===Infinity&&!inexpensive:p.price<=max)
}

export function findProducts(plan,input,previous){
  const empty={group:null,ids:[]}
  const request=intent(plan,input)
  if(!request.query||request.hello||request.room&&!request.terms.length)return empty
  if(previous?.ids?.length&&!request.limit&&!request.local&&!request.used&&request.terms.length&&
    request.terms.every(t=>/^(?:kompakt|klein|schmal|bequem|gemutlich|einfach|robust|langlebig|stabil|leis|leise|ruhig|pflegeleicht|flexibel|vielseitig|klappbar)(?:er|ere|es|e|en|ers)?$/.test(t))){
    return {group:previous.group,ids:[...previous.ids]}
  }
  const ranked=candidates(plan,request)
  const best=ranked.reduce((n,r)=>Math.max(n,r.score),0)
  const follow=!request.terms.length&&(request.limit||request.inexpensive||request.local||request.used||request.colors.length)
  const group=best?ranked.find(r=>r.score===best).p.group:follow?previous?.group:null
  if(!group)return empty
  const narrow=follow&&!request.limit&&previous?.ids?.length
  const options=ranked.filter(({p,score})=>p.group===group&&score===best&&within(p,request)&&(!narrow||previous.ids.includes(p.id)))
  const shades=options.filter(row=>row.shade)
  const matched=shades.length?shades:options
  if(request.inexpensive||request.limit)matched.sort((a,b)=>a.p.price-b.p.price)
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

export function searchGuide(plan,input='',result){
  const request=intent(plan,input)
  const {local,used,limit,hello}=request
  const rows=candidates(plan,request,true)
  const topic=rows.filter(row=>row.p.group===result?.group)
  const location=request.room
  const room=location&&rows.some(row=>row.room===location.id)?location:null
  const filtered=rows.filter(row=>within(row.p,request)&&(!room||row.room===room.id))
  const modifiers=[limit,local?'Abholung':'',used?'gebraucht':''].filter(Boolean).join(' ')
  const options=(list,keep=false)=>distinct(list.map(r=>r.title)).slice(0,4).map(title=>({
    label:title,query:keep&&modifiers?title+' '+modifiers:title
  }))
  if(topic.length){
    const available=topic.filter(row=>within(row.p,request))
    const prices=topic.map(row=>row.p.price).filter(Number.isInteger)
    return {kind:'filters',title:topic[0].title,from:prices.length?Math.min(...prices):null,local,used,limit,
      choices:options(topic,available.length>0),keep:available.length>0}
  }
  const ranked=filtered.sort((a,b)=>b.score-a.score||Number(b.shade)-Number(a.shade)||Number(!!b.p.offer)-Number(!!a.p.offer))
  const rooms=plan.rooms.filter(r=>ranked.some(row=>row.room===r.id)).slice(0,4).map(r=>({label:r.label,query:r.label}))
  if(!result){
    const relevant=rows.filter(row=>row.score>0||!request.terms.length&&row.shade).sort((a,b)=>b.score-a.score)
    if(request.query&&!room&&!modifiers&&!relevant.length&&rooms.length>1)
      return {choices:rooms}
    const list=relevant.length&&!room?relevant:ranked
    return {choices:options(list,true).slice(0,3)}
  }
  if(room||modifiers){
    return {kind:ranked.length?'categories':'relax',title:room?.label,limit,local,used,
      choices:options(ranked.length?ranked:rows.filter(row=>!room||row.room===room.id),!!ranked.length)}
  }
  const similar=ranked.filter(row=>row.score>0||!request.terms.length&&row.shade)
  if(similar.length&&!hello&&!location)return {kind:'similar',choices:options(similar)}
  if(rooms.length>1)return {kind:'rooms',hello,choices:rooms}
  return {kind:'categories',hello,choices:options(ranked)}
}
