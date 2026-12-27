import {validWorkspace} from '../src/workspace.mjs'

const $=s=>document.querySelector(s)
const frames=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
const boxes=()=>({document:document.scrollingElement,basket:$('#basket'),inspector:$('#object-info'),modal:$('#modal[open]')})
const anchors={
  document:'[data-product],#basket',
  basket:'.line-name,.totals',
  inspector:'.item-note,.item-actions',
  modal:'.selection,.room-list,.mini-grid,.measurements,.dialog-body:not(:has(.measurements)) h2'
}
function label(element){
  const {product,reveal}=element.dataset
  if(product)return 'p-'+product
  if(reveal)return 'b-'+reveal
  if(element.id==='basket')return 'basket'
  for(const [name,key] of [['totals','totals'],['item-note','details'],['item-actions','actions'],['room-list','info'],['measurements','info'],['mini-grid','selection']]){
    if(element.classList.contains(name))return key
  }
  return 'summary'
}
const locate=(name,box)=>[...box.querySelectorAll(anchors[name])]
const baseline=(name,box)=>name==='document'?0:box.getBoundingClientRect().top
export function scrollPositions(){
  const result={}
  for(const [name,box] of Object.entries(boxes())){
    const entry=result[name]={left:box?.scrollLeft??0,top:box?.scrollTop??0,anchor:null,offset:0}
    if(!box||entry.top<1)continue
    const base=baseline(name,box)
    const match=locate(name,box).find(el=>el.getClientRects().length&&el.getBoundingClientRect().bottom>=base+1)
    if(match){entry.anchor=label(match);entry.offset=match.getBoundingClientRect().top-base}
  }
  return result
}

export function restoreScroll(scroll){
  for(const [name,box] of Object.entries(boxes())){
    if(!box)continue
    const {left,top,anchor,offset}=scroll[name]
    const target=anchor&&locate(name,box).find(el=>label(el)===anchor)
    const element=target&&!target.getClientRects().length?target.closest('article'):target
    const y=element?box.scrollTop+element.getBoundingClientRect().top-baseline(name,box)-offset:top
    box.scrollTo({left,top:Math.max(0,y),behavior:'instant'})
  }
}

export function catalogPosition(){
  const opened=[...document.querySelectorAll('[data-more][aria-expanded=true]')].map(n=>n.dataset.more)
  const expanded=[...document.querySelectorAll('[data-variants][aria-expanded=true]')].map(n=>n.dataset.variants)
  return {opened,expanded,scroll:scrollPositions()}
}
export function disclose(button,active){
  if(!button)return
  button.setAttribute('aria-expanded',String(active))
  document.getElementById(button.getAttribute('aria-controls')).hidden=!active
}
export function restoreCatalog(ws){
  for(const node of document.querySelectorAll('[data-variants]')){
    const previouslyOpen=ws.expanded?.includes(node.dataset.variants)
    const legacy=previouslyOpen===undefined&&[...node.closest('article').querySelectorAll('.alternatives [data-more]')].some(b=>ws.opened.includes(b.dataset.more))
    disclose(node,previouslyOpen||legacy)
  }
  for(const node of document.querySelectorAll('[data-more]')){
    disclose(node,ws.opened.includes(node.dataset.more))
  }
  restoreScroll(ws.scroll)
}

export async function restorePanels(ws,openPanel,zoom,stale){
  if(ws.page==='shop')restoreCatalog(ws)
  if(ws.details&&$('.item-note'))$('.item-note').open=true
  if(ws.dialog)await openPanel(ws.dialog)
  else if(ws.zoomed!==null&&ws.page==='inspire')await zoom(ws.zoomed)
  await document.fonts.ready
  await frames()
  if(!stale())restoreScroll(ws.scroll)
}

function retainLandmarks(touch){
  let width=innerWidth,height=innerHeight,stable=scrollPositions(),pending,scheduled=0
  const remember=()=>{
    if(width!==innerWidth||height!==innerHeight||pending)return
    stable=scrollPositions()
  }
  const cancel=()=>{
    clearTimeout(pending)
    pending=undefined
    if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;remember()})
  }
  window.addEventListener('resize',()=>{
    if(width===innerWidth&&height===innerHeight)return
    width=innerWidth;height=innerHeight
    clearTimeout(pending)
    const page=document.querySelector('main')
    pending=setTimeout(()=>{
      if(page?.isConnected)restoreScroll(stable)
      pending=undefined
      remember()
      touch()
    },120)
  })
  for(const event of ['pointerdown','wheel','click','keyup','change','close','toggle']){
    document.addEventListener(event,cancel,{capture:true,passive:true})
  }
  document.addEventListener('scroll',()=>{
    if(!pending&&!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;remember()})
  },{capture:true,passive:true})
}

export function resumeController({plan,profile,demo,capture,edits,send,report}){
  const member=profile(),source=crypto.randomUUID()
  const key=demo?'space-studio-workspace-v1':'space-view-'+member.viewScope
  const projectTag=member.projectTag
  let version=member.viewRevision??0,sequence=0,local
  let ready=false,stopped=false,changed=false,inFlight=0,latest='',submitted='',reported=false
  let localTimer,remoteTimer,lastWrite=-Infinity
  try{local=JSON.parse(localStorage.getItem(key))}catch{}
  const newer=local&&local.revision===member.revision&&
    (demo||local.projectTag===projectTag&&(local.viewRevision===version||local.source===member.source&&local.sequence>member.sequence))
  const safe=ws=>validWorkspace(plan,member.state,ws)
  const saved=newer&&safe(local.workspace)?local.workspace:safe(member.workspace)?member.workspace:null
  const persist=input=>{try{localStorage.setItem(key,JSON.stringify(input))}catch{}}
  function flush(final=false){
    if(!ready||stopped)return
    clearTimeout(localTimer);localTimer=undefined
    const current=profile()
    if(!current)return
    const workspace=capture()
    if(!workspace)return
    const record=JSON.stringify([current.revision,workspace])
    if(record!==latest){
      latest=record
      changed=true
      persist({revision:current.revision,viewRevision:version,projectTag,source,sequence:sequence+1,workspace})
    }
    if(!changed||demo||submitted===record)return
    const now=performance.now()
    const delay=Math.max(0,1150-(now-lastWrite))
    if(!final&&(delay>0||inFlight)){
      if(!remoteTimer)remoteTimer=setTimeout(()=>{remoteTimer=undefined;flush()},Math.max(175,delay))
      return
    }
    clearTimeout(remoteTimer);remoteTimer=undefined
    const input={revision:current.revision,viewRevision:version,projectTag,source,sequence:++sequence,workspace}
    persist(input)
    lastWrite=now;inFlight++;submitted=record
    send(input).then(reply=>{
      if(stopped)return
      version=Math.max(version,reply.viewRevision)
      if(latest===record){
        changed=false
        persist({...input,viewRevision:version})
      }
      reported=false
    }).catch(async error=>{
      if(error.status===409)await edits()
      if(input.sequence!==sequence||stopped)return
      submitted=''
      const next=profile()
      if(error.status===409&&next?.revision>input.revision&&next.viewScope===member.viewScope&&
        next.projectTag===projectTag&&(next.source===source||next.viewRevision===input.viewRevision)){
        touch()
        return
      }
      if([401,403,409].includes(error.status))stopped=true
      if(stopped)try{localStorage.removeItem(key)}catch{}
      if(!reported)report(stopped?'Ansicht in einem anderen Tab geändert. Zum Fortsetzen neu laden.':'Letzte Ansicht konnte nicht gesichert werden.')
      reported=true
    }).finally(()=>{inFlight--})
  }
  function touch(){
    if(!ready||stopped||localTimer)return
    localTimer=setTimeout(()=>flush(),160)
  }
  function enable(){
    ready=true
    retainLandmarks(touch)
    if(saved){
      latest=JSON.stringify([profile().revision,saved])
      changed=newer&&JSON.stringify(saved)!==JSON.stringify(member.workspace)
    }
    for(const event of ['scroll','toggle','close','click','keyup','change','pointerup','wheel','fullscreenchange','pointerlockchange']){
      document.addEventListener(event,touch,{capture:true,passive:true})
    }
    window.addEventListener('pagehide',()=>flush(true))
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flush(true)})
    window.addEventListener('online',touch)
    window.addEventListener('pageshow',e=>{if(e.persisted&&!demo)location.reload()})
    touch()
  }
  function forget(){
    stopped=true
    clearTimeout(localTimer);clearTimeout(remoteTimer)
    try{localStorage.removeItem(key)}catch{}
  }
  return {saved,enable,touch,forget,flush}
}
