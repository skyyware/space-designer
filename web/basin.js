import * as T from 'three'

function perimeter(path,x,z,rx,rz,radius){
  const r=Math.min(rx*.92,rz*.92,radius)
  for(const [a,b,start] of [[1,-1,-1],[1,1,0],[-1,1,1],[-1,-1,2]]){
    path.absarc(x+a*(rx-r),z+b*(rz-r),r,start*Math.PI/2,(start+1)*Math.PI/2,false)
  }
  path.closePath()
  return path
}

function deck(width,depth,thickness,ceramic,u,v,r){
  const outer=perimeter(new T.Shape(),0,0,width/2,depth/2,ceramic?4:.7)
  const hole=perimeter(new T.Path(),0,-2,u,v,r)
  outer.holes.push(hole)
  const geometry=new T.ExtrudeGeometry(outer,{
    depth:thickness-.56,bevelEnabled:true,bevelSize:.28,bevelThickness:.28,bevelSegments:2,curveSegments:5
  })
  const position=geometry.getAttribute('position'),uv=geometry.getAttribute('uv')
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/width+.5,position.getY(i)/depth+.5)
  return geometry.rotateX(-Math.PI/2).translate(0,.28-thickness,0)
}

function tub(u,v,r,drop,ceramic){
  const points=[],indices=[]
  const curve=ceramic?1.4:1
  const bands=[[-1.85,-.06],[-1.65,.28],[-1.32,.42],[-.12,.42],[.46,.2],[.86,-.38],
    [1.01,-1.2],[1.22*curve,-drop+3],[1.61*curve,-drop+1.6],[2.46*curve,-drop+.56],
    [3.8*curve,-drop+.16],[5*curve,-drop]]
  for(const [n,[inset,y]] of bands.entries()){
    const k=Math.min(u*.57,v*.57,inset)
    const ring=perimeter(new T.Path(),0,0,u-k,v-k,Math.max(1.05,r-k*.43)).getPoints(5).slice(0,-1)
    const base=points.length/3
    for(const [index,p] of ring.entries()){
      points.push(p.x,y,-p.y)
      const a=base+index,b=base+(index+1)%ring.length
      if(n)indices.push(a-ring.length,b-ring.length,a,b-ring.length,b,a)
      if(n===bands.length-1)indices.push(a,b,base+ring.length)
    }
  }
  points.push(0,-drop,0)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function basin(parent,s,f,metal,enamel,worktop){
  const {w,d,h}=f
  const ceramic=d<55
  const u=w*(ceramic?.356:.345),v=d*(ceramic?.29:.31)
  const r=ceramic?10:4.7
  const drop=Math.min(ceramic?12:16,d*.265,h*.31)
  const top=s.geometry('rim-'+w+'-'+d,()=>deck(w,ceramic?d-1:d+1,ceramic?13:4,ceramic,u,v,r))
  const bowl=s.geometry('bowl-'+w+'-'+d+'-'+drop,()=>tub(u,v,r,drop,ceramic))
  s.shape(parent,top,ceramic?enamel:worktop,0,h,0)
  s.shape(parent,bowl,ceramic?enamel:metal,0,h,2)
  const y=h-drop
  s.cylinder(parent,metal,0,y+.19,2,6,.45)
  s.cylinder(parent,0x353934,0,y+.45,2,4.76,.18)
  s.cylinder(parent,metal,0,y+.62,2,ceramic?4.1:1.04,.5)
  if(!ceramic){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      s.box(parent,metal,Math.sin(a)*1.51,y+.62,2+Math.cos(a)*1.51,.3,.2,2).rotation.y=a
    }
  }
  const height=ceramic?13:21
  const tap=s.geometry('tap-'+d,()=>{
    const reach=ceramic?-d*.019:-d*.008
    const spine=new T.CatmullRomCurve3([
      new T.Vector3(0,0,-d*.38),new T.Vector3(0,height*.68,-d*.38),
      new T.Vector3(0,height,-d*.33),new T.Vector3(0,height+.5,-d*.235),
      new T.Vector3(0,height,reach-2),new T.Vector3(0,height-2,reach)
    ])
    return new T.TubeGeometry(spine,18,1.22,10,false)
  })
  s.shape(parent,tap,metal,0,h,0)
  s.cylinder(parent,metal,0,h+.5,-d*.38,5.25,.84)
  s.cylinder(parent,metal,0,h+4.5,-d*.38,3.8,8.5)
  s.cylinder(parent,metal,0,h+height-2.7,-d*.015,3,2)
  s.cylinder(parent,0x3f4547,0,h+height-3.71,-d*.015,2.1,.12)
  s.cylinder(parent,metal,2.85,h+6.1,-d*.38,3.4,3.2).rotation.z=Math.PI/2
  s.box(parent,metal,4,h+8.8,-d*.38,1.42,8,1.4,.62).rotation.x=.29
}
