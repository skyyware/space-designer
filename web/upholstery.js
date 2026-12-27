import * as T from 'three'

const {sin,cos,PI,abs}=Math

function textile(nx,ny,position,closed){
  const vertices=[],uv=[],triangles=[]
  const stride=nx+1,count=stride*(ny+1)
  for(const side of [1,-1]){
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny
      const k=vertices.length/3
      vertices.push(...position(u,v,side))
      uv.push(u,v)
      if(i&&j){
        const a=k-stride-1,b=k-stride,c=k-1
        if(side>0)triangles.push(a,b,c,c,b,k)
        else triangles.push(a,c,b,c,k,b)
      }
    }
  }
  if(closed){
    const stitch=(a,b)=>triangles.push(a,a+count,b,b,a+count,b+count)
    for(let i=0;i<nx;i++){
      stitch(i,i+1)
      stitch(count-1-i,count-2-i)
    }
    for(let j=0;j<ny;j++){
      stitch((j+1)*stride,j*stride)
      stitch(j*stride+nx,(j+1)*stride+nx)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  return geo
}

function pillowPoint(u,v,side){
  const x=2*u-1,y=2*v-1,dx=1-x*x,dy=1-y*y
  const billow=Math.pow(dx*dy,.53)
  const wrinkle=.019*(sin(18*x+1.4*y)*abs(y)**7+sin(14*y-2*x)*abs(x)**5)
  return [x*(.478-.039*dy+.003*sin(y*5)),y*(.47-.029*dx+.008*sin(6*x)),
    (.258+wrinkle)*side*billow+.019*sin(x*3+y*5)+wrinkle*.54]
}

function piping(){
  const path=[]
  for(let i=0;i<48;i++){
    const a=i/12,b=a%1
    const [u,v]=a<1?[b,0]:a<2?[1,b]:a<3?[1-b,1]:[0,1-b]
    path.push(new T.Vector3(...pillowPoint(u,v,0)))
  }
  return new T.TubeGeometry(new T.CatmullRomCurve3(path,true),96,.005,5,true)
}

export function pillows(parent,s,clear,d,seat,accent,detail,limit=38){
  const size=Math.min(clear*.34,limit)
  const panel=s.geometry('pillow',()=>textile(26,26,pillowPoint,false))
  const seam=s.geometry('welt',piping)
  for(const i of [-1,1]){
    const cotton=i>0?accent:detail
    const g=s.group(parent,i*(clear*.5-size*.57),seat+size*.418,-d*.126)
    g.rotation.set(i>0?-.29:-.37,i*-.31,i>0?-.21:.12)
    s.shape(g,panel,cotton,0,0,0,size,size,size)
    s.shape(g,seam,cotton,0,0,0,size,size,size)
  }
}

export function sectional(parent,s,f,cloth){
  const {model,w,d,h}=f
  const {side,width,depth}=model.chaise??f.chaise
  const sign=side==='left'?-1:1
  const soft=model.form==='soft-corner'
  const surround=soft?cloth:s.material(0x222124,{roughness:.49})
  const seat=Math.min(h*.57,45),foot=soft?4:2.6,pad=soft?16:11
  const arm=soft?Math.min(19,w*.078):Math.min(11,w*.052)
  const split=w-width
  const end=(w-width)*.5*sign
  const edge=-d*.5
  const box=(c,x,y,z,a,b,l,r)=>s.box(parent,c,x,y,z,a,b,l,r)
  const count=soft?2:1
  const place=(x,span,length,sideArm)=>{
    const z=edge+length/2
    const rise=seat-pad-foot
    box(surround,x,foot+rise/2,z,span-.5,rise+.6,length-.5,soft?4.5:1.6)
    const under=foot/2
    for(const a of [-1,1])for(const b of [-1,1]){
      const px=x+(span/2-6)*a,pz=z+(length/2-6)*b
      box(0x211e1e,px,under,pz,6,foot,5,.5)
      s.shade(parent,px,pz,17,15)
    }
    const near=sideArm?arm:0
    const clear=span-near
    const middle=x-sideArm*near/2
    const inset=soft?19:12
    const front=length-inset
    const level=seat-pad/2
    box(cloth,middle,level,z+inset/2,clear-.8,pad,front,soft?6.8:2.4)
    const seam=welt(parent,s,cloth,middle,level+pad/2-.06,z+inset/2,clear-(soft?15:6),front-(soft?15:6))
    if(seam)seam.rotation.x=-Math.PI/2
    box(surround,x,seat-pad+(h-seat+pad)/2,edge+inset/2,span-.25,h-seat+pad,inset,soft?7.5:2.5)
    if(soft){
      const back=s.group(parent,middle,seat+(h-seat)*.46,edge+inset+4)
      back.rotation.x=-.16
      s.box(back,cloth,0,0,0,clear-.52,h-seat+1,17,7.1)
      welt(back,s,cloth,0,0,8.48,clear-15,h-seat-14)
    }
    if(sideArm){
      const top=soft?h*.79:seat+9,end=length*(soft?.69:.86)
      const px=x+sideArm*(span-arm)/2
      box(surround,px,foot+(top-foot)/2,edge+end/2,arm,top-foot,end,soft?7.8:3.2)
      if(!soft)box(surround,px,top,edge+end/2,arm,5,end,2.2)
    }
  }
  const span=split/count
  for(let i=0;i<count;i++)place(sign*(-w/2+span*(i+.5)),span,d,i?0:-sign)
  place(end,width,depth,sign)
  s.shade(parent,end,depth/2,width*1.42,(depth-d)*1.56)
  if(soft){
    const accent=s.fabric(Number.parseInt((model.accent??'#353232').slice(1),16))
    const cushion=Math.min(36,(h-seat)*.98)
    pillows(parent,s,w-2*arm,d,seat,accent,accent,cushion)
    const p=s.group(parent,sign*(-w/2+span),seat+cushion*.39,-d*.078)
    p.rotation.set(-.34,.12,-.14)
    s.shape(p,s.geometry('pillow',()=>textile(26,26,pillowPoint,false)),accent,0,0,0,cushion,cushion,cushion)
    s.shape(p,s.geometry('welt',piping),accent,0,0,0,cushion,cushion,cushion)
  }
}

function edge(u,v,d,seat,face){
  const radius=5
  const start=d*.031
  const length=d*.5-start-radius
  const fall=seat*.61-radius
  const arc=radius*PI*.5
  const path=v*(length+arc+fall)
  const turn=T.MathUtils.clamp((path-length)/radius,0,PI*.5)
  const line=sin(u*18+v*1.78)+.43*sin(u*35-v*3.6)+.14*sin(u*57+v)
  const ripples=1.11+.69*line+face*.36
  const y=seat-.3-radius+cos(turn)*(radius+ripples)
  const z=start+Math.min(path,length)+sin(turn)*(radius+ripples)
  const drop=Math.max(0,path-length-arc)
  return [y-drop+v**4*(1.14*sin(u*8)-1.4*u),z+.78*v*sin(u*17)*drop/fall]
}

export function throwCloth(parent,s,clear,d,seat,blanket){
  const left=-clear*.26,width=clear*.281
  const geo=s.geometry(['throw',clear,d,seat].join('-'),()=>textile(42,32,(u,v,side)=>{
    const x=(u-.5)*width+.76*sin(v*9)+1.62*(v-.5)
    return [x,...edge(u,1-v,d,seat,side)]
  },true))
  const cloth=s.shape(parent,geo,blanket,left,0,0)
  for(let j=0;j<23;j++){
    const u=(j+.5)/23,length=4.2+sin(j*3.6)*1.3
    const [y,z]=edge(u,1,d,seat,0)
    const x=left+(u-.5)*width+.81
    s.cylinder(parent,blanket,x,y-length/2+.24,z,.46,length).rotation.z=sin(j*2.7)*.14
  }
  return cloth
}

const bell=(x,center,width)=>Math.exp(-(((x-center)/width)**2))
const lift=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

function casePoint(u,v,side){
  const x=2*u-1,z=1-2*v,dx=1-x*x,dz=1-z*z
  const billow=Math.pow(dx*dz,.39)
  const tuck=.53*sin(18*x+1.4*z)*abs(z)**6+.41*sin(14*z-2*x)*abs(x)**5
  const crease=.56*sin(8*x+7*v)-.72*bell(u,.18+.026*sin(v*9),.041)
  const edge=3.78+1.24*v+tuck
  const y=side>0?edge+billow*(11.7+tuck*2.7+crease+1.3*v):edge*(1-billow)-.32
  return [x*(.478-.022*dz+.004*sin(z*7)),y,z*(.47-.019*dx+.009*sin(7*x))]
}

function caseWelt(){
  const ring=[]
  for(let i=0;i<80;i++){
    const a=i/20,b=a%1
    const [u,v]=a<1?[b,0]:a<2?[1,b]:a<3?[1-b,1]:[0,1-b]
    const [x,y,z]=casePoint(u,v,1)
    ring.push(new T.Vector3(x*80,y-.15,z*42))
  }
  return new T.TubeGeometry(new T.CatmullRomCurve3(ring,true),112,.23,5,true).scale(1/80,1,1/42)
}

function quilt(u,v,width,d){
  const a=2*u-1,z=(.468-.716*v)*d
  const side=lift((abs(a)-.86)/.14)
  const foot=lift(1-v*14)
  const edge=Math.max(side,foot)
  const folds=.64*sin(u*24+v*7)+.46*cos(u*34-v*11)+.24*sin(66*u+7*v)
  const ridges=1.69*bell(u,.33+.16*v+.033*sin(v*9),.056)-1.21*bell(u,.37+.17*v,.034)
    +1.24*bell(u,.79-.09*v+.03*sin(v*7),.059)-.62*bell(u,.84-.07*v,.051)
  const tuck=bell(v,.923,.045)*1.24-1.09*bell(v,.865+.012*cos(u*8),.017)
  const crease=(.44*sin(u*77-4*v)+.26*sin(u*134+9*v))*(.2+.8*v**5)
  const shape=7.8+1.23*folds+1.53*ridges+1.37*tuck+crease+1.24*cos(v*5.7+u*3)
  const x=a*(width*.5+1.65-1.21*side)+sin(v*18)*.23
  const y=1.88+(shape-1.88)*(1-.91*edge)
  return {x,y,z:z+(.78*sin(11*u)+.43*sin(19*u+v))*v,edge}
}

export function bedding(parent,s,width,d,y,linen,accent,white){
  const key=[width,d].join('-')
  const coverGeometry=s.geometry('cover-'+key,()=>textile(72,58,(u,v,side)=>{
    const p=quilt(u,v,width,d)
    return [p.x,p.y-(side>0?0:1.55+4.8*(1-p.edge)),p.z]
  },true))
  const cover=s.shape(parent,coverGeometry,linen,0,y,0)
  const runnerGeometry=s.geometry('runner-'+key,()=>textile(72,14,(u,v,side)=>{
    const p=quilt(u,.091+.21*v+.012*sin(6*u)+.005*cos(16*u),width,d)
    const hem=.26*cos(v*10*PI)+.37*sin(8*u-2*v)
    return [p.x+(u-.5)*.49,p.y+1.9+hem+side*.86,p.z]
  },true))
  const runner=s.shape(parent,runnerGeometry,accent,0,y,0)
  const count=width>=125?2:1,span=width/count
  const panel=s.geometry('sleeping-pillow',()=>textile(36,24,casePoint,true))
  const seam=s.geometry('pillow-edge',caseWelt)
  const pillows=[]
  for(let i=0;i<count;i++){
    const sign=i===0?-1:1
    const origin=s.group(parent,(i-(count-1)/2)*span,y,-d*.35,sign*.028)
    const dimensions=[Math.min(89,span*.997),1,d*.217]
    pillows.push(s.shape(origin,panel,white,0,0,0,...dimensions))
    s.shape(origin,seam,white,0,0,0,...dimensions)
  }
  return {cover,runner,pillows}
}

export function welt(parent,s,cloth,x,y,z,width,height){
  if(width<6||height<6)return
  const path=s.geometry(['welt',width,height].join('-'),()=>{
    const r=Math.min(5,width*.25,height*.25)
    const points=[]
    for(let i=0;i<4;i++){
      const signX=i===0||i===3?1:-1,signY=i<2?1:-1
      const cx=signX*(width*.5-r),cy=signY*(height*.5-r)
      for(let j=0;j<=5;j++){
        const a=(i+j/5)*PI*.5
        points.push(new T.Vector3(cx+r*cos(a),cy+r*sin(a),0))
      }
      const m=points.at(-1),length=i%2?height-2*r:width-2*r
      const n=Math.max(2,Math.ceil(length/8))
      for(let j=1;j<n;j++){
        const offset=length*j/n
        points.push(new T.Vector3(m.x-(i%2?0:signX*offset),m.y-(i%2?signY*offset:0),0))
      }
    }
    const count=Math.ceil(2*(width+height)/2.8)
    return new T.TubeGeometry(new T.CatmullRomCurve3(points,true),count,.29,5,true)
  })
  return s.shape(parent,path,cloth,x,y,z)
}
