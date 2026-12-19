import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'

export function optics(renderer,scene,camera,walk){
  const basic={render:()=>renderer.render(scene,camera),dispose(){}}
  if(!renderer.extensions.has('EXT_color_buffer_float'))return basic
  const environment=new RoomEnvironment()
  const generator=new T.PMREMGenerator(renderer)
  const map=generator.fromScene(environment,.065,.1,100, {size:64})
  environment.dispose()
  generator.dispose()
  scene.environment=map.texture
  scene.environmentIntensity=.58
  const compact=matchMedia('(pointer:coarse)').matches
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(compact?0:2,renderer.capabilities.maxSamples)})
  const composer=new EffectComposer(renderer,target)
  const beauty=new RenderPass(scene,camera)
  const ao=new GTAOPass(scene,camera,1,1,undefined,
    {radius:walk?36:55,thickness:21,samples:8,scale:1.55,distanceExponent:1.8,distanceFallOff:1},
    {lumaPhi:8,depthPhi:9,normalPhi:5,samples:8,radius:5})
  const print=new OutputPass()
  const ambient=ao.render.bind(ao)
  ao.render=(...params)=>{
    const transparent=[]
    scene.traverseVisible(node=>{
      if(node.material?.transparent){node.visible=false;transparent.push(node)}
    })
    try{ambient(...params)}finally{for(const node of transparent)node.visible=true}
  }
  composer.addPass(beauty)
  composer.addPass(ao)
  composer.addPass(print)
  let width=0,height=0
  return {
    render(active){
      const canvas=renderer.domElement
      const w=canvas.width,h=canvas.height
      if(active||!w||!h||w*h>4800000){
        basic.render()
        return
      }
      if(w!==width||h!==height){
        const scale=Math.min(1,(compact?680:1080)/Math.max(w,h))
        composer.setSize(w,h)
        ao.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
        width=w;height=h
      }
      composer.render()
    },
    dispose(){
      beauty.dispose()
      ao.dispose()
      ao.gtaoMaterial.dispose()
      ao.blendMaterial?.dispose()
      print.dispose()
      composer.dispose()
      map.dispose()
    }
  }
}
