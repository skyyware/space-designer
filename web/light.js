import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

export function ambientField(scene,s){
  const mid={value:new T.Color()},top={value:new T.Color()}
  const direction={value:new T.Vector3(-1,.6,.35).normalize()}
  const material=s.keep(new T.ShaderMaterial({
    uniforms:{mid,top,direction},
    side:T.BackSide,depthWrite:false,transparent:true,
    vertexShader:`
      varying vec3 vRay;
      void main(){
        vRay=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);
        gl_Position=clip.xyww;
      }
    `,
    fragmentShader:`
      varying vec3 vRay;
      uniform vec3 mid;
      uniform vec3 top;
      uniform vec3 direction;
      void main(){
        vec3 ray=normalize(vRay);
        float beam=max(0.0,dot(ray,direction));
        float altitude=smoothstep(-0.13,0.58,ray.y);
        float falloff=smoothstep(-0.7,0.09,ray.y);
        vec3 haze=mix(top*vec3(0.35,0.45,0.59),mid*vec3(0.91,0.64,0.42),pow(beam,6.0));
        vec3 gradient=mix(haze,top*vec3(0.16,0.31,0.58),altitude);
        vec3 light=mix(top*vec3(0.07,0.085,0.096),gradient,falloff);
        light+=mid*vec3(1.,.72,.46)*(.3*pow(beam,20.)+1.6*pow(beam,156.));
        gl_FragColor=vec4(light,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }))
  const field=new T.Mesh(s.keep(new T.BoxGeometry()),material)
  field.frustumCulled=false
  field.renderOrder=-100
  scene.add(field)
  return (middle,upper,source)=>{
    if(source)direction.value.copy(source).normalize()
    mid.value.set(middle)
    top.value.set(upper)
  }
}

export function reflection(scene,s,parts){
  if(!parts?.length)return (camera,distance,draw)=>draw()
  const actor=s.group(scene)
  actor.visible=false
  const head=s.group(actor,...(parts.find(p=>p.part==='head')?.center??[0,0,0]))
  const arms=[]
  const pose=new T.Euler(0,0,0,'YXZ')
  for(const {part,shape,center,size,color,tilt=0} of parts){
    const material=s.material(color,{roughness:.5})
    const geometry=s.geometry('figure-'+shape,()=>{
      if(shape==='box')return new T.BoxGeometry()
      if(shape==='pill')return new T.CapsuleGeometry(.5,1,6,16).scale(1,.5,1)
      return new T.SphereGeometry(.5,28,18)
    })
    const mesh=s.shape(part==='head'?head:actor,geometry,material,...center,...size)
    if(part==='head')mesh.position.sub(head.position)
    if(part==='left'||part==='right')arms.push([mesh,part==='left'?1:-1])
    mesh.rotation.z=T.MathUtils.degToRad(tilt)
    mesh.castShadow=false
  }
  return (camera,distance,draw)=>{
    pose.setFromQuaternion(camera.quaternion)
    actor.position.copy(camera.position)
    actor.rotation.y=pose.y+Math.PI
    head.rotation.x=T.MathUtils.clamp(-pose.x*.68,-.58,.58)
    head.rotation.z=pose.z
    for(const [arm,sign] of arms)arm.rotation.x=sign*Math.sin(distance/23)*.2
    actor.visible=true
    try{return draw()}finally{actor.visible=false}
  }
}

export function vanity(camera,scene,s,resolution,parts,player){
  const show=reflection(scene,s,parts)
  const mounts=[]
  let mirror
  function build(){
    const plane=s.keep(new T.PlaneGeometry())
    const reflector=s.keep(new Reflector(plane,{
      color:0xb8bec2,textureWidth:resolution,textureHeight:resolution,multisample:0,clipBias:.001
    }))
    const reflect=reflector.onBeforeRender
    reflector.onBeforeRender=(renderer,scene,view,...rest)=>{
      if(view===camera&&!scene.overrideMaterial)show(view,player.distance,()=>reflect.call(reflector,renderer,scene,view,...rest))
    }
    reflector.visible=false
    scene.add(reflector)
    return reflector
  }
  return {
    connect(root){
      mounts.length=0
      root.traverse(node=>{if(node.userData.vanity)mounts.push(node)})
      if(!mirror&&mounts.length)mirror=build()
    },
    focus(room){
      if(!mirror)return
      const surface=mounts.find(node=>node.userData.vanity.room===room)
      mirror.visible=!!surface
      if(!surface)return
      const {width,height}=surface.userData.vanity
      surface.getWorldPosition(mirror.position)
      surface.getWorldQuaternion(mirror.quaternion)
      mirror.translateZ(.44)
      mirror.scale.set(width,height,1)
    }
  }
}
