import {paintboard} from './board.js'
import {yard,command,canOrder,defend} from './scrapyard.js'
import {orchard,build,possible,trade,cost} from './press.js'
import {paintYard} from './factory.js'
import {paintOrchard} from './village.js'

const seconds=ticks=>Math.ceil(ticks/60)+' s'
const laneName=value=>value?'unten':'oben'
const set=(el,text)=>{if(el.textContent!==text)el.textContent=text}

function strategy(app){
  const mount=({session:g,canvas,get,on,playing})=>{
    const board=paintboard(canvas,app.paint,g)
    const buttons=app.commands.map(([id])=>get('[data-order='+id+']'))
    const meters=app.labels.map((_,n)=>get('[data-count="'+n+'"] strong'))
    const caption=get('.pc-caption')
    let feedback=0
    function draw(){
      board.draw()
      const counts=app.read(g)
      meters.forEach((meter,n)=>set(meter,String(counts[n])))
      buttons.forEach((btn,i)=>{
        const id=app.commands[i][0]
        const enabled=app.can(g,id)
        if(btn.getAttribute('aria-disabled')!==String(!enabled))btn.setAttribute('aria-disabled',String(!enabled))
        set(btn.lastElementChild,app.detail(g,id))
      })
      if(feedback<=g.ticks)set(caption,app.advice(g))
    }
    function issue(id,lane){
      if(!playing())return
      if(!app.act(g,id,lane)){
        set(caption,app.blocked(g,id))
        feedback=g.ticks+75
      }else feedback=0
      draw()
    }
    for(const button of buttons)on(button,'click',()=>issue(button.dataset.order))
    on(canvas,'click',e=>{
      const area=canvas.getBoundingClientRect()
      const x=(e.clientX-area.x)/area.width,y=(e.clientY-area.y)/area.height
      issue(...app.point(x,y))
    })
    function key(code,pressed,repeat){
      const index=Number(code.match(/^(?:Digit|Numpad)([1-4])$/)?.[1])-1
      const action=app.commands[index]
      const lane=app.id==='workshop'&&['ArrowUp','ArrowDown'].includes(code)
      if(!action&&!lane)return false
      if(pressed&&!repeat){
        if(lane)issue('lane',code==='ArrowDown'?1:0)
        else issue(action[0])
      }
      return true
    }
    return {draw,step:()=>app.tick(g),key,reset(){},dispose:board.dispose}
  }
  return {...app,mount,
    hud:app.labels.map((name,i)=>`<span class="pc-count" data-count="${i}">${name} <strong></strong></span>`).join(''),
    playfield:`<canvas class="pc-board" tabindex="0" aria-label="${app.title}"></canvas>
      <div class="pc-caption" role="status"></div>
      <div class="pc-orders">${app.commands.map(([id,title],i)=>`<button type="button" data-order="${id}" aria-keyshortcuts="${i+1}"><span><kbd>${i+1}</kbd> ${title}</span><small></small></button>`).join('')}</div>`
  }
}

function yardAdvice(g){
  if(g.damage)return 'Treffer am Tor. Wechsle die Spur!'
  if(!g.guards.length)return g.scrap>=5?'Baue deine erste Wache für 5 Schrott.':'Birg Schrott für die erste Wache.'
  if(!g.scrap)return 'Hol Schrott für neue Munition.'
  if(g.rivals[0]&&g.rivals[0].lane!==g.lane)return 'Wechsle die Spur. Der nächste Angriff kommt von '+laneName(g.rivals[0].lane)+'.'
  if(g.signal)return 'Angriff von '+laneName(g.signal.lane)+'!'
  if(!g.loaders.length)return 'Ein Greifer holt alle 5 Sekunden Schrott.'
  if(g.guards.length<3)return 'Für 5 Schrott kommt eine Wache dazu.'
  return 'Die Wachen treffen '+laneName(g.lane)+' dreimal so stark.'
}

export const workshop=strategy({
  id:'workshop',title:'SparCraft II',cue:'Schichtbeginn',start:yard,paint:paintYard,
  instructions:()=>'Halte die Werkstatt 70 Sekunden. Berge Schrott, baue Greifer zum Sammeln und Wachen zur Abwehr. Tippe auf die bedrohte Spur für volle Feuerkraft.',
  result:g=>[g.hull?'Schicht geschafft!':'Werkstatt besetzt',g.hits+' Roboter gestoppt. Deine Werkstatt hat noch '+g.hull+' von '+g.max+' Punkten.'],
  labels:['Werkstatt','Schrott'],read:g=>[g.hull+'/'+g.max,g.scrap],
  commands:[['salvage','Bergen'],['loader','Greifer'],['tower','Wache'],['lane','Fokus']],
  tick:defend,act:command,can:canOrder,
  point:(x,y)=>y>.8?['salvage']:['lane',y>.51?1:0],
  detail:(g,id)=>{
    if(id==='salvage')return g.salvage?seconds(g.salvage):g.scrap>=36?'Voll':'+2'
    if(id==='loader')return g.loaders.length<2?'Kosten 3':'2 aktiv'
    if(id==='tower')return g.guards.length<3?'Kosten 5':'3 aktiv'
    return laneName(g.lane)
  },
  blocked:(g,id)=>id==='salvage'?(g.salvage?'Bergen in '+seconds(g.salvage):'Das Lager ist voll.'):
    (id==='tower'?g.guards.length===3:g.loaders.length===2)?'Alle Roboterplätze belegt.':'Dafür fehlt noch Schrott.',
  advice:yardAdvice
})

const buildings={grove:'Obstwiese',mill:'Presse',stall:'Markt'}
function marketAdvice(g){
  const id=g.problem
  if(!g.levels.grove)return 'Pflanze Obstbäume auf der Wiese.'
  if(!g.levels.mill)return 'Baue die Presse. Zwei Äpfel ergeben einen Most.'
  if(!g.levels.stall)return 'Dein Markt bringt 2 Taler pro verkauftem Most.'
  if(id==='rush')return g.rush>540?'Die Presse läuft doppelt so schnell.':'Verkaufe 16 Mostkisten vor Marktschluss.'
  if(possible(g,id))return buildings[id]+' ausbauen. Du hast genug Taler.'
  if(id==='mill'&&possible(g,'rush'))return 'Schalte den Turbo für die Presse ein.'
  if(g.apples>=g.limit)return 'Obstlager voll. Spare für die Presse.'
  if(g.juice>1)return 'Zu viel Most im Lager. Baue den Markt aus.'
  return 'Nächster Ausbau für '+cost(g,id)+' Taler · '+buildings[id]
}
export const town=strategy({
  id:'orchard',title:'Anno Nimmerle',cue:'Markt öffnen',start:orchard,paint:paintOrchard,
  instructions:()=>'Verkaufe 16 Kisten Most in 75 Sekunden. Baue Wiese, Presse und Markt. Mit deinem Erlös erweiterst du den Betrieb. Der Turbo beschleunigt die Presse.',
  result:g=>[g.sold===g.order?'Ausverkauft!':'Feierabend',g.sold+' von '+g.order+' Kisten verkauft. In der Kasse liegen '+g.coins+' Taler.'],
  labels:['Kisten','Taler','Äpfel','Most'],read:g=>[g.sold+'/'+g.order,g.coins,g.apples,g.juice],
  commands:[['grove','Wiese'],['mill','Presse'],['stall','Markt'],['rush','Turbo']],
  tick:trade,act:build,can:possible,
  point:x=>[x<.34?'grove':x<.67?'mill':'stall'],
  detail:(g,id)=>{
    if(id==='rush')return g.rush>540?seconds(g.rush-540)+' aktiv':g.rush?seconds(g.rush):'6 s'
    return cost(g,id)===null?'Stufe 3':cost(g,id)+' Taler'
  },
  blocked:(g,id)=>id==='rush'?(g.rush?'Turbo lädt nach.':'Für den Turbo brauchst du Wiese und Presse.'):
    cost(g,id)===null?'Das Gebäude hat seine höchste Stufe erreicht.':
    g.coins>=cost(g,id)?'Hebe die Taler für die fehlenden Gebäude auf.':'Dafür fehlen noch Taler.',
  advice:marketAdvice
})
