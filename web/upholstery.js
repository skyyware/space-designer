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

export function pillows(parent,s,clear,d,seat,accent,detail){
  const size=Math.min(clear*.34,38)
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
