import {doorLeaves,edge,horizontal,opposite,portals} from '../src/plan.mjs'
import {projectScene} from '../src/scene.mjs'
import {furnish} from './furnish.js'
import {curtain,rug,picture,ceilingLamp} from './dressing.js'

const number=hex=>Number.parseInt(hex.slice(1),16)
const tileTones={sand:0xcebc9d,chalk:0xe4e1d7,charcoal:0x626664}
const rotations={n:0,s:Math.PI,w:Math.PI/2,e:-Math.PI/2}
const trim=0xf5f2e9
const pick=(node,target)=>{
  if(node&&target)node.userData.id=target.id
  return node
}

export function cutaway(parent,room){
  const visible=[]
  for(const area of parent.children){
    area.visible=room===null||area.userData.room===room
    if(area.visible)visible.push(area)
  }
  return visible
}

export function interior(parent,project,state,s,walk) {
  const plan=projectScene(project,state)
  const tones=plan.palette,areas=new Map()
  const {box,group,material,floor,photo,cylinder}=s
  const shell=walk?group(parent):null
  const glass=material(0x9dd8ea,{transparent:true,opacity:.08,depthWrite:false,roughness:.21,metalness:.22})
  const steel=material(0xb2b0a7,{metalness:.63,roughness:.3})
  const dark=material(0x393834,{metalness:.42,roughness:.47})
  const brass=material(0xd1a565,{metalness:.57,roughness:.26})
  const doorPanels=new Map(plan.rooms.flatMap(r=>doorLeaves(plan,r).map(leaf=>[leaf.opening,{...leaf,room:r.id}])))
  for(const r of plan.rooms){
    const area=walk?parent:group(parent)
    if(!walk)area.userData.room=r.id
    areas.set(r.id,area)
    const fixtures=shell??group(area)
    const cuts=portals(plan,r)
    const fx=r.finishes
    const hardware=({brass,black:dark,steel})[fx.hardware]??steel
    const joinery=fx.joinery==='white'?trim:s.wood(fx.joinery==='walnut'?0x76513c:0xc39c70)
    const frame=({white:trim,wood:joinery,steel:0x495056})[fx.frame]??trim
    const slots=plan.surfaces.filter(f=>f.room===r.id)
    const furnishings=plan.furniture.filter(f=>f.room===r.id)
    const dressing=r.dressing??[]
    const bath=furnishings.some(f=>f.kind==='toilet'||f.kind==='shower')
    const kitchen=furnishings.some(f=>f.kind==='range')
    const x=r.x+r.w/2,z=r.y+r.d/2
    const parquet=fx.floorPattern==='parquet'
    const tile=tileTones[fx.tile]??0xbbb6a9
    const ground=r.floor==='oak'&&fx.floorPattern==='herringbone'?s.herringbone(r.w,r.d):
      r.floor==='oak'?photo('wooden_floor_02',r.w/(parquet?185:290),r.d/(parquet?185:290),parquet?0xae825d:0xb28964):
      r.floor==='tile'?s.grid('tile',tile,r.w/32,r.d/32):photo('concrete_pavement',r.w/225,r.d/225,0xa99d8d)
    const textile=slots.find(f=>f.kind==='rug')
    pick(floor(fixtures,ground,x,0,z,r.w,r.d),textile)
    rug(fixtures,s,textile,tones)
    if(!walk||r.outdoor)s.slab(fixtures,x,z,r.w,r.d)
    if(walk&&!r.outdoor){
      box(fixtures,photo('white_plaster_02',2,2,0xf7f4ed,.08),x,r.h+3,z,r.w,6,r.d)
      ceilingLamp(fixtures,s,slots.find(f=>f.kind==='light'),r,x,z)
    }
    let framed=false
    const sides=['n','s','e','w']
    const accentWall=slots.find(f=>f.kind==='paint')?.wall
    if(accentWall)sides.sort((a,b)=>Number(b===accentWall)-Number(a===accentWall))
    for(const side of sides){
      const {line,start,end}=edge(r,side)
      const along=horizontal(side)
      const indoor=!r.outdoor
      const height=walk?r.h:23
      const normal='nw'.includes(side)?1:-1
      const paint=slots.find(f=>f.kind==='paint'&&f.wall===side)
      const color=paint?.model?number(paint.model.color):tones.wall
      const plaster=fx.wall==='paint'?color:fx.wall==='panel'?s.wood(color):photo('white_plaster_02',1.65,1.3,color)
      const flat=(a,b,low,high,tone,depth=4,offset=2)=>{
        if(b<=a||high<=low)return
        const c=(a+b)/2,l=line+normal*offset
        return box(fixtures,tone,along?c:l,(low+high)/2,along?l:c,along?b-a:depth,high-low,along?depth:b-a)
      }
      const face=(mid,y,depth=0)=>{
        const l=line+normal*depth
        return group(fixtures,along?mid:l,y,along?l:mid,rotations[side])
      }
      const pane=(a,b,low,high)=>pick(flat(a,b,low,high,plaster),paint)
      function wall(a,b){
        if(b<=a)return
        if(!indoor&&walk){
          const shared=plan.rooms.some(other=>{
            if(other===r)return false
            const adjacent=edge(other,opposite[side])
            return line===adjacent.line&&a<adjacent.end&&b>adjacent.start
          })
          if(shared)return
          const rail=fx.rail==='wood'?joinery:fx.rail==='white'?trim:dark
          flat(a,b,-5,2,0x737167,6,2)
          flat(a,b,99,104,rail,6,4)
          flat(a,b,6,9,rail,3,4)
          const count=Math.ceil((b-a)/100)
          for(let t=0;t<=count;t++){
            const mid=a+(b-a)*t/count
            flat(mid-1.6,mid+1.6,0,101,rail,3.2,4)
            flat(mid-4,mid+4,.3,2,steel,8,4)
          }
          if(fx.rail==='panel')flat(a,b,10,95,0x817e75,1,4)
          else for(let t=a+10;t<b-5;t+=10)flat(t,t+1.35,7,100,rail,1.35,4)
          return
        }
        pane(a,b,0,height)
        if(bath){
          flat(a,b,0,Math.min(height,202),s.grid('wall',0xe8e5de,(b-a)/25,Math.min(height,202)/20),.65,4.36)
          if(walk)flat(a,b,168,173,s.grid('edge',0x71928c,(b-a)/10,1),.7,4.8)
        }else if(kitchen&&furnishings.some(f=>f.kind==='range'&&f.turn===({n:0,e:90,s:180,w:270})[side])&&walk){
          flat(a,b,87,159,s.grid('backsplash',0xe6dccc,(b-a)/15,4.8),.64,4.4)
        }
        flat(a,b,0,7.6,bath?tile:joinery,1.6,4.86)
        flat(a,b,7.6,8.1,bath?steel:trim,1.3,4.8)
        if(walk){
          flat(a,b,height-2.8,height,trim,1.3,4.66)
          const space=b-a
          if(!framed&&dressing.includes('print')&&space>115){
            const center=(a+b)/2
            const furnitureAt=plan.furniture.filter(o=>o.room===r.id&&Math.abs((along?o.x:o.y)-center)<o.w/2+50&&Math.abs((along?o.y:o.x)-line)<90)
            if(!furnitureAt.some(o=>o.h>112||o.kind==='desk')){
              const screen=furnitureAt.some(o=>o.kind==='tv')
              const g=face(center,Math.min(height-60,screen?170:155),5)
              const size=Math.min(screen?66:80,space*.47)
              box(g,s.wood(0x805034),0,0,0,size,size*1.27,3,1)
              box(g,trim,0,0,1.56,size-3,size*1.27-3,.34)
              box(g,picture(s,tones),0,0,1.9,size*.83,size*1.06,.36)
              framed=true
            }
          }
        }
      }
      let cursor=start
      for(const op of cuts.filter(p=>p.wall===side).sort((a,b)=>a.start-b.start)){
        const a=start+op.start,b=a+op.width,c=(a+b)/2
        wall(cursor,a)
        const top=op.height
        if(walk&&indoor)pane(a,b,top,height)
        if(op.kind==='window'||op.kind==='glass'){
          const low=Math.min(height,op.bottom)
          if(indoor)pane(a,b,0,low)
          if(walk&&indoor){
            const cloth=slots.find(f=>f.kind==='curtain'&&f.opening===op.id)
            const f=(...args)=>pick(flat(...args),cloth)
            const leaves=Math.ceil(op.width/100)
            f(a,b,low,low+4,frame,10)
            f(a,b,top-5,top,frame,9)
            for(const t of [a,b])f(t-2,t+2,low,top,frame,9)
            if(op.kind==='window'){
              f(a-3,b+3,low-2,low+1,0xe5ddd0,21,6.6)
              f(a-3,b+3,low-2,low-.8,0xcac1b2,1.6,17)
              f(a,b,low+4,top-5,glass,.6)
              f(a,b,low+4,low+5,0x605952,2,4)
              f(a,b,top-6,top-5,0x605952,2,4)
              for(let i=0;i<leaves;i++){
                const left=a+i*op.width/leaves,right=a+(i+1)*op.width/leaves
                for(const t of [left,right]){
                  f(t-2,t+2,low+1,top-3,frame,8,4)
                  const stripe=t===left?t+2:t-2
                  f(stripe-.3,stripe+.3,low+4,top-6,0x504e46,1,4.8)
                }
                const grip=face(right-3.3,low+(top-low)*.44,9)
                box(grip,frame,0,0,0,2.4,6,1.5,.4)
                box(grip,steel,0,0,2.6,1.7,1.7,5,.7)
                cylinder(grip,frame,0,-5,5,1.8,11)
              }
              const rod=face(c,0)
              curtain(rod,s,cloth,0,0,0,op.width,Math.min(top+14,r.h-6))
            }else{
              f(a,b,0,1.7,steel,16,5)
              f(a,b,1.7,2.1,dark,1.5,9)
              f(b-4,b,0,top,frame,9,4)
              f(b-5,b-3.2,93,113,hardware,3,8)
              f(b-6,b-4,100,111,hardware,3,11)
            }
          }
        }else if(walk){
          if(op.kind!=='passage'){
            for(const t of [a,b]){
              flat(t-3.3,t+3.3,0,top,joinery,11)
              flat(t-2.9,t+2.9,0,top-2,joinery,2.4,8)
              flat(t-.6,t+.6,0,top-1,dark,1,5.5)
            }
            flat(a,b,top-5,top,joinery,11)
            flat(a,b,top-4,top,joinery,1.2,8.7)
            const leaf=doorPanels.get(op.id)
            const reverse=leaf?.sign===-1
            for(const y of [26,top-24]){
              const hinge=face(reverse?b-2.2:a+2.2,y,9)
              cylinder(hinge,hardware,0,0,0,1.9,10)
            }
            const latch=reverse?a+3:b-3
            flat(latch-1.1,latch+1.1,95,112,hardware,4,5)
            if(leaf&&leaf.room===r.id){
              const {pivot,sign,box:bounds}=leaf
              const leafWidth=(along?bounds.d:bounds.w)-7
              const center=pivot+2*sign
              const panel=(low,high,tone,depth,offset,side,thickness)=>{
                const middle=center+side*sign
                return flat(middle-thickness/2,middle+thickness/2,low,high,tone,depth,offset)
              }
              panel(1.4,top-3,joinery,leafWidth,leafWidth/2+5,0,4)
              panel(2,top-3.5,trim,1,leafWidth+4.8,0,4.1)
              panel(94,113,hardware,4,leafWidth-3,2.4,.8)
              panel(98,100,dark,1.3,leafWidth-3,2.9,.45)
              panel(104,106,hardware,2,leafWidth-3,5,5)
              panel(104,106,hardware,13,leafWidth-8.5,7.3,1.7)
            }
            if(op.kind==='entrance'){
              flat(a+2,b-2,0,top-3,joinery,4.3,2)
              flat(a+4,b-4,10,top-9,fx.joinery==='walnut'?s.wood(0x865c44):joinery,.85,4.6)
              const lock=face(b-11,105,6)
              box(lock,hardware,0,-4,0,4.6,16,1.2,.9)
              box(lock,dark,0,-8,.9,1.5,3.2,.75,.6)
              box(lock,hardware,0,0,3,2.5,2.5,6,.9)
              box(lock,hardware,5,0,6,12,2,2,.8)
              const peephole=face(c,153,5.4)
              cylinder(peephole,hardware,0,0,0,2.8,1.3).rotation.x=Math.PI/2
              cylinder(peephole,dark,0,0,.79,1.5,.6).rotation.x=Math.PI/2
            }
          }
          if(op.room===r.id&&(op.kind!=='passage'||r.floor!==plan.rooms.find(q=>q.id===op.to)?.floor)){
            flat(a,b,.14,.56,hardware,9,0)
            flat(a,b,.57,.65,dark,.6,2)
          }
        }
        cursor=b
      }
      wall(cursor,end)
    }
    if(!walk){
      for(const leaf of doorPanels.values())if(leaf.room===r.id){
        const {x,y,w,d}=leaf.box
        box(fixtures,joinery,x+w/2,11.5,y+d/2,w,22,d)
      }
      s.compact(fixtures)
    }
  }
  if(shell)s.compact(shell)
  for(const f of plan.furniture){
    const o=group(areas.get(f.room),...f.position,f.rotationY)
    furnish(o,{...f,dressing:plan.rooms.find(r=>r.id===f.room).dressing??[]},s,tones,f.products)
    s.compact(o)
  }
}
