import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

export function ambientField(scene,s){
  const mid={value:new T.Color()},top={value:new T.Color()}
  const material=s.keep(new T.ShaderMaterial({
    uniforms:{mid,top},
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
      void main(){
        vec3 ray=normalize(vRay);
        float above=smoothstep(-0.15,0.52,ray.y);
        float below=smoothstep(0.0,0.46,-ray.y);
        float softness=0.93+0.07*dot(ray,vec3(-0.87,0.24,0.42));
        vec3 field=mix(1.48*mid,top*vec3(0.49,0.63,0.79),above);
        gl_FragColor=vec4(field*softness*(1.0-0.64*below),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }))
  const field=new T.Mesh(s.keep(new T.BoxGeometry()),material)
  field.frustumCulled=false
  field.renderOrder=-100
  scene.add(field)
  return (middle,upper)=>{
    mid.value.set(middle)
    top.value.set(upper)
  }
}

export function vanity(camera,scene,s,resolution){
  const mounts=[]
  let mirror
  function build(){
    const plane=s.keep(new T.PlaneGeometry())
    const reflector=s.keep(new Reflector(plane,{
      color:0xb8bec2,textureWidth:resolution,textureHeight:resolution,multisample:0,clipBias:.001
    }))
    const reflect=reflector.onBeforeRender
    reflector.onBeforeRender=(renderer,scene,view,...rest)=>{
      if(view===camera&&!scene.overrideMaterial)reflect.call(reflector,renderer,scene,view,...rest)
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
