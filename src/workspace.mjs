import {explore,isSeat} from './world.mjs'
import {hasDetail,targets} from './plan.mjs'

const scrollPoint=()=>({left:0,top:0,anchor:null,offset:0})
const keys=(value,list)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).length===list.length&&list.every(k=>Object.hasOwn(value,k))
const numeric=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
const flags=(...values)=>values.every(v=>typeof v==='boolean')
const listed=(ids,id)=>id===null||ids.has(id)
const angle=p=>numeric(p.yaw,-1e8,1e8)&&numeric(p.pitch,-1.42,1.42)
export const panels=['compare','room-info','plan-note','guide','review','layout','account','album']
export function firstWorkspace(plan,{portrait=false}={}){
  const {portrait:upright,...base}=plan.start??{}
  const pose=plan.start?{...base,...(portrait?upright:null)}:null
  return {
    version:1,page:plan.start?'room':'inspire',round:0,mode:'walk',room:plan.start?.room??plan.entry,
    selected:null,productFocus:null,mapZoom:false,liveMood:false,filters:{room:'',focus:null,priority:false,pickup:false},
    opened:[],details:false,dialog:null,zoomed:null,
    scroll:{document:scrollPoint(),basket:scrollPoint(),inspector:scrollPoint(),modal:scrollPoint()},
    view:{pose,seat:null,day:0,overview:null,minimap:false,immersive:false,pointer:false}
  }
}

export function resumableWorkspace(workspace){
  if(workspace.page!=='chat'&&!Object.hasOwn(workspace,'chat'))return workspace
  const {chat,...view}=workspace
  if(view.page==='chat')view.scroll={...view.scroll,document:scrollPoint()}
  return view
}

export function validWorkspace(plan,state,ws){
  const first=firstWorkspace(plan)
  if(!keys(ws,[...Object.keys(first),...['expanded','chat','search','album'].filter(k=>ws&&Object.hasOwn(ws,k))])||ws.version!==1||!['inspire','room','shop','chat'].includes(ws.page)||
     !['walk','model','map'].includes(ws.mode)||![0,1,2].includes(ws.round)||
     ![null,0,1,2,3].includes(ws.zoomed)||ws.dialog!==null&&!panels.includes(ws.dialog)||
     !flags(ws.liveMood,ws.mapZoom,ws.details))return false
  const rooms=new Set(plan.rooms.map(r=>r.id))
  const objects=new Set(targets(plan).map(f=>f.id))
  const products=new Set(plan.catalog.map(p=>p.id))
  const groups=new Set(plan.catalog.map(p=>p.group))
  if(ws.album!==undefined){
    const a=ws.album
    if(!keys(a,['category','selected'])||ws.dialog!=='album'||!['mine','curated','shared'].includes(a.category)||
      a.selected!==null&&!(typeof a.selected==='string'&&/^(?:view-[a-z0-9-]{1,32}|[a-f0-9-]{36})$/.test(a.selected)))return false
  }
  for(const result of [ws.chat,ws.search]){
    if(result===undefined)continue
    if(!keys(result,['group','ids']))return false
    const {group,ids}=result
    if(!listed(groups,group)||!Array.isArray(ids)||ids.length>4||new Set(ids).size!==ids.length||
      !ids.every(id=>plan.catalog.some(p=>p.id===id&&p.group===group)))return false
  }
  if(ws.expanded!==undefined&&(!Array.isArray(ws.expanded)||ws.expanded.length>groups.size||
    !ws.expanded.every(g=>groups.has(g))||new Set(ws.expanded).size!==ws.expanded.length))return false
  const {view,filters,opened,scroll}=ws
  const filterKeys=Object.keys(first.filters)
  if(filters&&Object.hasOwn(filters,'reuse')){
    if(!flags(filters.reuse)||!plan.catalog.some(p=>p.reuse))return false
    filterKeys.push('reuse')
  }
  if(!rooms.has(ws.room)||!listed(objects,ws.selected)||!listed(products,ws.productFocus)||
    !keys(filters,filterKeys)||!flags(filters.priority,filters.pickup)||
    !(filters.room===''||rooms.has(filters.room))||!listed(objects,filters.focus)||
    !Array.isArray(opened)||opened.length>products.size||!opened.every(id=>products.has(id))||
    new Set(opened).size!==opened.length)return false
  if(!keys(scroll,Object.keys(first.scroll)))return false
  for(const entry of Object.values(scroll)){
    if(!keys(entry,Object.keys(scrollPoint()))||!numeric(entry.top,0,1e7)||!numeric(entry.left,0,1e6)||!numeric(entry.offset,-1e6,1e6))return false
    const a=entry.anchor
    if(a!==null&&!(typeof a==='string'&&(/^(p|b)-/.test(a)&&products.has(a.slice(2))||
      ['basket','totals','actions','details','selection','review','info','summary'].includes(a))))return false
  }
  if(!keys(view,Object.keys(first.view))||![0,1,2].includes(view.day)||!flags(view.minimap,view.immersive,view.pointer))return false
  const {pose,seat,overview}=view
  if(overview?.subject!==undefined){
    const p=plan.catalog.find(p=>p.id===overview.subject)
    if(!p||!state.cart[p.id]||!hasDetail(p.model?.part)||
       !plan.furniture.some(f=>f.id===p.target&&f.room===overview.room))return false
  }
  if(overview!==null&&(!keys(overview,['room','angle','tilt','zoom',...overview?.subject===undefined?[]:['subject']])||
    !listed(rooms,overview.room)||!numeric(overview.angle,-1e8,1e8)||
    !numeric(overview.zoom,.15,4)||!numeric(overview.tilt,.17,1.55)))return false
  if(seat!==null&&(!keys(seat,['id','yaw','pitch'])||!angle(seat)||
    !plan.furniture.some(f=>f.id===seat.id&&f.room===pose?.room&&isSeat(f))))return false
  if(pose===null)return seat===null
  if(!keys(pose,['room','x','z','yaw','pitch'])||!rooms.has(pose.room)||!angle(pose)||
    !numeric(pose.x,0,35000)||!numeric(pose.z,0,35000))return false
  try{
    const p=explore(plan,state,pose)
    return p.x===pose.x&&p.z===pose.z&&p.room===pose.room
  }catch{return false}
}
