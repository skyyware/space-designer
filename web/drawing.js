import {doorLeaves,portals,wallMeasures,wallName,gapMeasures,gapText,gapSource,overlaps} from '../src/plan.mjs'
import {esc} from './ui.js'

const directions=['north','east','south','west']
const axes=['oben','rechts','unten','links']
const cardinal=['Norden','Osten','Süden','Westen']

export function arrows(turn=0){
  return [3,0,2,1].map((side,i)=>{
    const world=(side+4-turn/90)%4
    const title=turn?'10 cm nach '+axes[side]+' · '+cardinal[world]:'10 cm nach '+cardinal[world]
    return [directions[world],['back','north','south','arrow'][i],title]
  })
}

export function dimensions(item,drawing){
  if(!drawing||item.w<81||item.d<32)return ''
  const {w,d,turn}=item
  const size=Math.min(17,d*.4,w*.17)
  const angle=(turn+drawing.turn)%360
  const text=(item.estimate?'ca. ':'')+w+' × '+(item.chaise?.depth??d)
  return `<text class="drawing-size" transform="translate(${w/2} ${d/2}) rotate(${angle===90||angle===180?180:0})" font-size="${size}" textLength="${Math.min(w-8,text.length*size*.57)}" lengthAdjust="spacingAndGlyphs" y="${.35*size}">${text}</text>`
}

export function drawingSheet(plan,room){
  const {turn}=room.drawing
  const index=turn/90
  const a=index%2?room.d:room.w,b=index%2?room.w:room.d
  const width=Math.max(130,a),height=Math.max(130,b)
  const x=room.x+room.w/2,y=room.y+room.d/2
  const size=Math.min(19,Math.max(14,Math.max(a,b)*.046))
  const pad=Math.ceil(size*2.8)
  const transform=`rotate(${turn} ${x} ${y})`
  const openings=portals(plan,room)
  const text=(message,left,top,angle,limit,s,className)=>{
    const len=String(message).length*s*.59
    const fit=len>limit?` textLength="${limit}" lengthAdjust="spacingAndGlyphs"`:''
    return `<text class="${className}" transform="translate(${left} ${top}) rotate(${angle})" y="${s*.34}" font-size="${s}"${fit}>${esc(message)}</text>`
  }
  const lines=wallMeasures(plan,room).map(({wall,span:length,label,segments},i)=>{
    const side=(i+index)%4
    const at=(t,off)=>[
      x+[1,0,-1,0][side]*t+[0,1,0,-1][side]*(a/2+off),
      y+[0,1,0,-1][side]*t+[-1,0,1,0][side]*(b/2+off)
    ]
    const theta=side%2?-90:0
    const direction=i<2?1:-1
    const parts=segments.map(({from,to,span})=>({
      from:direction*(from-length/2),to:direction*(to-length/2),span
    }))
    const line=parts.map(({from,to})=>{
      const segment=`<path class="wall-span" d="M${at(from,size*.84).join(' ')}L${at(to,size*.84).join(' ')}" stroke="#766452" stroke-width="1.25"/>`
      return segment+[from,to].map(t=>`<path d="M${at(t,size*.6).join(' ')}L${at(t,size*1.08).join(' ')}" stroke="#766452" stroke-width="1.6"/>`).join('')
    }).join('')
    const main=parts.find(p=>p.span>=length*.66)
    const center=main?(main.from+main.to)/2:0
    const description=text(label,...at(center,size*1.62),theta,Math.max(70,(main?.span??length)-4),size,'wall-size')
    const spans=openings.filter(o=>o.wall===wall&&o.width>=42&&o.kind!=='door').map(o=>{
      const t=(o.start+o.width/2-length/2)*(i<2?1:-1)
      return text(o.width,...at(t,0),theta,o.width-5,size*.84,'opening-size')
    }).join('')
    return line+description+spans
  }).join('')
  const compass=`<g transform="translate(${x+a/2+pad*.49} ${y-b/2-pad*.44})">
    <path d="M0 -12L-7 9 0 5 7 9Z" transform="rotate(${turn})" fill="#453e37"/>
    <text y="-15" font-size="13" fill="#453e37">N</text>
  </g>`
  const swings=doorLeaves(plan,room).map(({base,open,shut,along,sign,inward,area})=>{
    const sweep=sign*inward*(along?1:-1)>0?1:0
    const radius=area.w
    return `<g class="door-swing" fill="none" stroke="#985827" pointer-events="none">
      <path d="M${base.join(' ')}L${open.join(' ')}" stroke-width="4"/>
      <path d="M${shut.join(' ')}A${radius} ${radius} 0 0 ${sweep} ${open.join(' ')}" stroke-width="1.8" stroke-dasharray="5 4"/>
    </g>`
  }).join('')
  return {transform,turn,swings,label:'Stellprobe · Norden '+axes[index],
    viewBox:[x-width/2-pad,y-height/2-pad,width+pad*2,height+pad*2].join(' '),
    guides:`<g class="drawing-guides">${lines}${compass}</g>`}
}

export function gapMarks(room,gaps,selected){
  const marks=[]
  const occupied=[]
  for(const m of gaps){
    if(m.blocked||!m.model||selected&&m.item!==selected&&m.other!==selected)continue
    const [x,y]=m.start,[u,v]=m.end
    const vertical=x===u
    const upright=vertical!==(room.drawing.turn%180!==0)
    const value=String(m.model).replace('.',',')
    const cx=(x+u)/2,cy=(y+v)/2
    const size=Math.min(17,m.model/(value.length*.58+.42))
    const across=value.length*size*.62+6
    const label={x:cx-(vertical?size:across)/2,y:cy-(vertical?across:size)/2,w:vertical?size:across,d:vertical?across:size}
    if(size<10||occupied.some(box=>overlaps(label,box)))continue
    occupied.push(label)
    const cap=vertical?'m-4 0h8':'m0 -4v8'
    const title=m.first+' bis '+m.last+' · '+gapText(m)+' · Skizze '+gapSource(m)
    marks.push(`<g data-gap="${esc(m.item??m.opening)}" pointer-events="none">
      <title>${esc(title)}</title>
      <path d="M${x} ${y}L${u} ${v}M${x} ${y}${cap}M${u} ${v}${cap}" stroke="#116960" stroke-width="1.7" fill="none"/>
      <text class="gap-size" transform="translate(${cx} ${cy}) rotate(${(upright?-90:0)-room.drawing.turn})" font-size="${size}" y="${size*.34}">${value}</text>
    </g>`)
    if(marks.length===4)break
  }
  return marks.join('')
}

export function gapReadout(gaps,id){
  const related=gaps.filter(m=>m.item===id||m.other===id)
  return related.map(m=>`<span class="gap-readout">${esc(m.item===id?m.last:m.first)} · <b>${gapText(m)}</b> · Skizze ${gapSource(m)}</span>`).join('')
}

export function measurementTable(plan,room,state){
  if(!room.drawing)return ''
  const gaps=gapMeasures(plan,room,state)
  const walls=wallMeasures(plan,room).filter(m=>m.difference||m.segments.length>1)
  if(!gaps.length&&!walls.length)return ''
  const row=(name,source,value)=>`<tr><th scope="row">${esc(name)}</th><td>${source}</td><td>${value}</td></tr>`
  const pairs=gaps.map(m=>row(m.first+' – '+m.last,gapSource(m,''),gapText(m,'')))
  const edges=walls.map(m=>{
    const title=wallName(room,m.wall)+(m.model!==m.span?' ohne Durchgang':'')
    const summary=row(title,gapSource(room.drawing.walls[m.wall],''),m.model)
    if(m.segments.length<2)return summary
    const pieces=m.segments.map(p=>`<b>${p.span} cm</b>`).join(' + ')
    return summary+`<tr class="wall-parts"><td colspan="3"><div>Wandstücke im Entwurf <span>${pieces}</span></div></td></tr>`
  })
  return `<table class="measurements" aria-label="Abstände und Wandmaße">
    <thead><tr><th scope="col">Maß in cm</th><th scope="col">Skizze</th><th scope="col">Entwurf</th></tr></thead>
    <tbody>${pairs.join('')}${edges.join('')}</tbody></table>`
}
