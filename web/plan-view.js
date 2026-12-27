import {items,footprint,edge,horizontal,inspect,gapMeasures,gapText,order,portals,decisions,serves,replacesBody,initialQuantity} from '../src/plan.mjs'
import {isSeat} from '../src/world.mjs'
import {visibleCatalog} from '../src/search.mjs'
import {decisionTitle} from './shop.js'
import {arrows,dimensions,drawingSheet,gapMarks,gapReadout} from './drawing.js'
import {icon,esc,button,money} from './ui.js'
function planMap(plan,state,selected,active,zoom=false,readOnly=false) {
  const visible=r=>!zoom||r.id===active
  const areas=plan.rooms.filter(visible)
  const x1=Math.min(...areas.map(r=>r.x)),y1=Math.min(...areas.map(r=>r.y))
  const x2=Math.max(...areas.map(r=>r.x+r.w)),y2=Math.max(...areas.map(r=>r.y+r.d))
  const drawing=zoom&&areas[0].drawing
  const sheet=drawing?drawingSheet(plan,areas[0]):null
  const viewBox=sheet?.viewBox??[x1-16,y1-43,Math.max(125,x2-x1)+32,y2-y1+78].join(' ')
  const rooms=areas.map(r=>{
    const ground=r.floor==='oak'?'oak':'stone'
    const openings=portals(plan,r).map(op=>{
      const mid=edge(r,op.wall)
      const h=horizontal(op.wall),a=mid.start+op.start
      const path=h?`M${a} ${mid.line}h${op.width}`:`M${mid.line} ${a}v${op.width}`
      const glass=['glass','window'].includes(op.kind)
      return `<path d="${path}" stroke="#fdfcf8" stroke-width="9"/>${glass?`<path d="${path}" stroke="#72a6aa" stroke-width="4"/>`:''}`
    }).join('')
    const width=Math.min(29,r.w/(r.label.length*.61+.55))
    return {floor:`<g data-room-id="${r.id}"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.d}" fill="url(#${ground})" stroke="#48443c" stroke-width="5"/>${active===r.id?`<rect x="${r.x+4}" y="${r.y+4}" width="${r.w-8}" height="${r.d-8}" fill="#f3b07f" opacity=".20"/>`:''}</g>`,
      title:`<text x="${r.x+r.w/2}" y="${r.y+r.d/2+5}" font-size="${width}" text-anchor="middle" fill="#3c372f" font-weight="700" class="room-text">${esc(r.label)}</text>`,openings}
  })
  const inside=c=>!zoom||c.room===active
  const free=plan.constraints.filter(inside).map(c=>`<rect data-room-id="${c.room}" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.d}" fill="${c.kind==='clear'?'#63887714':'#d0a24626'}" stroke="${c.kind==='clear'?'#6d897a':'#ae7332'}" stroke-width="1.7" stroke-dasharray="6 4"><title>${esc(c.label)}</title></rect>`).join('')
  const objects=items(plan,state).filter(inside).map(f=>{
    const {w,d}=f
    const box=(x,y,w,d,rx=4)=>`<rect x="${x}" y="${y}" width="${w}" height="${d}" rx="${rx}" />`
    let detail=''
    switch (f.kind) {
      case 'bed': detail=box(6,7,w/2-9,d*.17,6)+box(w/2+3,7,w/2-9,d*.17,6)+box(4,d*.28,w-8,d*.69);break
      case 'sofa':detail=box(5,5,w-10,d*.24)+box(w*.12,d*.3,w*.37,d*.63)+box(w*.51,d*.3,w*.37,d*.63);break
      case 'desk':detail=box(w*.23,5,w*.54,9)+box(w*.32,d*.54,w*.36,d*.24);break
      case 'stool':case 'chair':case 'toilet':case 'plant':case 'bistro': detail=`<ellipse cx="${w/2}" cy="${d/2}" rx="${w*.35}" ry="${d*.4}"/>`;break
      case 'shelf':case 'wardrobe':detail=box(4,5,w/2-5,d-10)+box(w/2+1,5,w/2-5,d-10);break
      default:detail=w>12&&d>12?box(5,5,w-10,d-10):''
    }
    let wing=''
    if(f.chaise){
      const {side,width,depth}=f.chaise
      const left=side==='left'?0:w-width
      wing=`<g data-chaise="${side}">${box(left,d-5,width,depth-d+5,6)}</g>`
      detail=box(5,5,w-10,d*.24)+box(left+5,d*.3,width-10,depth-d*.3-5,6)+
        box(side==='left'?width+4:5,d*.3,w-width-9,d*.7-5,6)
    }
    const tone=f.id===selected?'#bf4826':f.fixed?'#99978e':'#8c6240'
    return `<g data-object="${f.id}" ${readOnly?'role="img"':'role="button" tabindex="0"'} aria-label="${esc(f.label)}" transform="translate(${f.x} ${f.y}) rotate(${f.turn}) translate(${-w/2} ${-d/2})" fill="${f.id===selected?'#ea895f':f.fixed?'#e1e1dc':'#ccac88'}" stroke="${tone}" stroke-width="${f.id===selected?4:1.9}"><title>${esc(f.label)}</title>${box(0,0,w,d,6)}${wing}<g fill="#fffae9" stroke-width="1.5">${detail}</g>${dimensions(f,drawing)}</g>`
  }).join('')
  const unit=x2-x1>=175?100:50
  const measurements=sheet&&areas[0].drawing.gaps?
    `<g data-distances>${gapMarks(areas[0],gapMeasures(plan,areas[0],state),selected)}</g>`:''
  const zoomLabel=zoom?'Alle Räume':areas.find(r=>r.id===active)?.drawing?'Stellprobe':'Raum vergrößern'
  return `${readOnly?'':button('map-zoom',icon(zoom?'map':'zoom',16)+'<span>'+zoomLabel+'</span>','secondary compact map-zoom','aria-label="'+zoomLabel+'"')}
  <svg id="map" aria-label="${sheet?.label??'Grundriss, Norden oben'}" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">
  <defs><pattern id="oak" width="70" height="13" patternUnits="userSpaceOnUse"><rect width="70" height="13" fill="#f1e4d3"/><path d="M0 0H70" stroke="#e0cfba" stroke-width="1"/></pattern>
  <pattern id="stone" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#e1e1da"/><path d="M0 28V0H28" stroke="#c3c4bd" fill="none"/></pattern></defs>
  <g data-axis="${sheet?.turn??0}" transform="${sheet?.transform??''}">
  ${rooms.map(r=>r.floor).join('')}${rooms.map(r=>r.openings).join('')}${free}${sheet?.swings??''}${objects}${measurements}${zoom?'':rooms.map(r=>r.title).join('')}</g>
  ${sheet?.guides??`<path d="M${x1} ${y2+16}h${unit}m0-4v8m-${unit}-8v8" stroke="#332f29" stroke-width="2"/><text x="${x1+unit+9}" y="${y2+22}" font-size="16">${unit===100?'1 m':'50 cm'}</text>
  <text x="${x2-36}" y="${y1-11}" font-size="21">N</text>
  <path d="M${x2-8} ${y1-33}l-8 22 8-5 8 5Z" fill="#332f29"/>`}</svg>`
}

function objectInfo(plan,state,selected,room,undo,productFocus,mode,shared=[],computer,mapZoom=false) {
  const current=[...items(plan,state),...decisions(plan,state)]
  const f=current.find(o=>o.id===selected)
  const area=plan.rooms.find(r=>r.id===room)
  const rotated=mode==='map'&&mapZoom&&area.drawing?.turn%180
  const affordance=(action,iconName,label)=>button(action,icon(iconName),'square',`title="${label}" aria-label="${label}"`)
  const list=current.filter(o=>o.room===room)
  const links=visibleCatalog(plan,state,shared).filter(p=>serves(p,f?.id))
  const preferred=links.find(p=>p.id===productFocus)||links.find(p=>state.cart[p.id]&&p.model?.part==='body')||links.find(p=>state.cart[p.id])||links[0]
  const group=links.filter(p=>p.group===preferred?.group)
  const parts=[...new Set(links.map(p=>p.group))].map(id=>links.find(p=>p.group===id&&state.cart[p.id])||links.find(p=>p.group===id))
  const applied=group.find(p=>state.cart[p.id])
  const surface=!!f?.permission
  const fixed=surface||f?.fixed
  const status=({fixed:'Fest eingebaut',confirm:'Erlaubnis und Maße prüfen',reversible:'Rückbaubar · Passform prüfen'})[f?.permission]
  const gaps=f&&area.drawing?.gaps?gapMeasures(plan,area,state):[]
  const related=span=>selected&&(span.item===selected||span.other===selected)
  const projection=p=>{
    if(!gaps.some(related)||p===applied||!replacesBody(p))return ''
    const trial=order(plan,state,p.id)
    if(inspect(plan,trial).some(i=>!i.soft))return ''
    const spans=gapMeasures(plan,area,trial).filter(related)
    if(spans.length!==1||spans[0].model===null||spans[0].blocked)return ''
    return ' · '+gapText(spans[0])+' Abstand'
  }
  const variants=group.length?`<div class="trade">
    <label class="picker glass"><select id="swap" aria-label="Variante im Korb"${gaps.some(related)?' aria-describedby="gaps"':''}>
      ${!applied?'<option value="" selected disabled>'+(surface?'Ausgangszustand':'Platzhalter')+'</option>':''}
      ${group.map(p=>`<option value="${p.id}" ${applied?.id===p.id?'selected':''}>${esc(p.label)} · ${p.companions?(state.cart[p.id]??initialQuantity(p))+' × ':''}${money(state.prices[p.id]??p.price)}${projection(p)}</option>`).join('')}
    </select>${icon('down',16)}</label>
    ${applied?`<button data-restore-item="${applied.id}" class="square glass" title="Aus Korb entfernen und zurücksetzen" aria-label="Aus Korb entfernen und zurücksetzen">${icon('reset',16)}</button>`:''}
    ${fixed?button('undo',icon('back',16),'square glass','title="Rückgängig" aria-label="Rückgängig" '+(undo?'':'disabled')):''}
  </div>`:''
  const alert=inspect(plan,state).filter(i=>i.id===selected&&!i.gap)
  const distances=f?gapReadout(gaps,f.id):''
  const showObject=f?`<section class="info-panel glass" id="object-info" aria-label="Möbel bearbeiten">
    <div class="row spread"><h2>${esc(f.label)}</h2>${affordance('unselect','close','Auswahl schließen')}</div>
    <p class="dims">${surface?status:`${f.estimate?'Stellprobe · ':''}${f.w} × ${f.chaise?.depth??f.d} × ${f.h} cm · ${f.turn}°${f.fixed?' · fest':''}`}</p>
    ${distances?`<div id="gaps" role="status">${distances}</div>`:''}
    ${fixed?'':`<div class="move-row">
      ${arrows(mode==='map'&&mapZoom?area.drawing?.turn:0).map(args=>affordance(...args)).join('')}${affordance('rotate','rotate','90° drehen')}
      ${button('undo',icon('reset'),'square','title="Rückgängig" aria-label="Rückgängig" '+(undo?'':'disabled'))}
    </div>${distances?'':'<span class="hint">10 cm je Schritt · 90° drehen</span>'}`}
    ${f.extension&&!links.some(p=>replacesBody(p)&&state.cart[p.id])?button('extend',icon('expand',16)+(f.extended?' Einklappen':' Ausziehen'),'secondary compact','aria-pressed="'+!!f.extended+'"'):''}
    ${parts.length>1?`<div class="trade"><label class="picker glass"><select id="part" aria-label="Teil auswählen">${parts.map(p=>`<option value="${p.id}" ${p.group===preferred.group?'selected':''}>${esc(decisionTitle(plan,p))}</option>`).join('')}</select>${icon('down',16)}</label></div>`:''}
    ${variants}
    ${alert.map(a=>`<p class="caution">${icon('info',16)} ${esc(a.message.split(' · ').at(-1))}</p>`).join('')}
    ${f.note||preferred?`<details class="item-note"><summary>Details</summary>
      ${f.note?`<p>${esc(f.note)}</p>`:''}
      ${applied?.model?`<p>3D-Näherung · ${esc(applied.model.material)}. ${esc(applied.model.description)}</p>`:''}
      ${preferred?`<p>${esc(preferred.label)} · ${esc(preferred.dimensions)}</p>${!state.cart[preferred.id]&&preferred.size?'<p>Für die neuen Maße den Artikel in den Korb legen.</p>':''}`:''}
    </details>`:''}
    <div class="item-actions">${mode==='walk'&&(isSeat(f)||f.id===computer?.desk)?button('sit',icon('eye',17)+(f.id===computer?.desk?' An den PC':' Probesitzen'),'secondary compact'):''}
      ${preferred?button('catalog-item',icon('shop',16)+money(state.prices[preferred.id]??preferred.price)+icon('arrow',16),'primary compact','aria-label="Zum Katalog, '+esc(preferred.label)+', '+money(state.prices[preferred.id]??preferred.price)+'"'):''}</div>
    </section>`:''
  return `<div class="room-top">
    <div class="row glass place">
      <label class="picker">${icon('room',17)}<select id="room-select" aria-label="Zimmer">${plan.rooms.map(r=>`<option value="${r.id}" ${room===r.id?'selected':''}>${esc(r.label)}</option>`).join('')}</select>${icon('down',16)}</label>
      ${button('room-info',icon('info',17),'square','aria-label="Raum und Maße" title="Raum und Maße"')}
    </div>
    ${list.length?`<label class="picker glass objects">${icon('furniture',18)}<select id="furniture" aria-label="Möbel und Oberflächen wählen">
      <option value="">Objekt</option>
      ${list.map(o=>`<option value="${o.id}" ${selected===o.id?'selected':''}>${esc(o.label)}</option>`).join('')}</select>${icon('down',16)}</label>`:''}
    </div>
    <div class="room-readout"><strong>${rotated?area.d:area.w} × ${rotated?area.w:area.d} cm</strong><span>${plan.provisional?'Maße vorläufig':esc(area.label)}</span></div>
    ${showObject}`
}

function roomPage(plan,state,selected,room,mode,undo,productFocus,mapZoom,dock='',shared=[],computer) {
  return `<div class="viewport ${mode}" id="viewport">
    ${mode==='map'?planMap(plan,state,selected,room,mapZoom):'<div class="loading">3D wird geladen …</div>'}
    </div>
    <aside id="inspector">${objectInfo(plan,state,selected,room,undo,productFocus,mode,shared,computer,mapZoom)}</aside>
    ${dock?`<div class="mood-dock">${dock}</div>`:''}
    <div class="room-foot"><div class="switcher glass">${[['walk','eye','Begehen'],['model','room','Modell'],['map','map','Grundriss']].map(([key,i,name])=>button(key,icon(i,16)+'<span>'+name+'</span>',mode===key?'current':'',`aria-pressed="${mode===key}" aria-label="${name}" title="${name}"`)).join('')}</div>
    ${button('layout',icon('adjust',18)+'<span>Varianten</span>','glass variants','aria-label="Varianten" title="Varianten"')}
    ${button('guide',icon('help',18),'glass square','aria-label="Steuerung" title="Steuerung"')}</div>`
}
export {planMap,objectInfo,roomPage}
