import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {daylightField,lampField,windowLight} from '../web/daylight.js'

const room={id:'cell',x:200,y:40,w:450,d:390,h:245}
const plan={rooms:[room],catalog:[],furniture:[],openings:[
  {room:'cell',kind:'window',wall:'w',start:110,width:170,height:203,sill:80}
]}
const position=(field,x,y,z)=>{
  const {origin,step,width,height}=field
  const indices=[x,y,z].map((q,i)=>Math.floor((q-origin[i])/step[i]))
  const [a,b,c]=indices
  const k=4*(a+width*(b+height*c))
  return Array.from(field.data.slice(k,k+4))
}

test('light follows the aperture, the sill and its world direction',()=>{
  const field=daylightField(plan)
  const near=position(field,225,140,235)
  const far=position(field,560,140,235)
  const corner=position(field,225,140,380)
  const wall=position(field,225,20,235)
  assert.ok(near[0]>far[0]*2)
  assert.ok(near[0]>corner[0]*1.8)
  assert.ok(near[0]>wall[0]*1.6)
  assert.ok(near[2]<80&&Math.abs(near[3]-128)<24)
  const alternate=daylightField({...plan,openings:[{...plan.openings[0],wall:'e'}]})
  const reflected=position(alternate,625,140,235)
  assert.ok(reflected[2]>176)
  assert.ok(Math.abs(near[0]-reflected[0])<8)
})

test('interior passages do not become invented windows',()=>{
  const closed=daylightField({...plan,openings:[{...plan.openings[0],kind:'passage'}]})
  const near=position(closed,225,140,235)
  assert.equal(near[0],0)
  assert.deepEqual(near.slice(2),[128,128])
  assert.equal(daylightField({...plan,rooms:[{...room,w:30000,d:30000}]}),null)
  assert.equal(daylightField({rooms:[{...room,outdoor:true}],openings:[]}),null)
})

test('contact shadow moves with the rotated footprint, above and below the edge',()=>{
  const field=daylightField(plan)
  const original=field.data.slice()
  const chair={x:390,y:200,w:100,d:40,h:89,turn:90}
  const column=height=>position(field,390,height,234)[1]
  const before=column(4)
  const above=column(167)
  field.place([chair])
  assert.ok(column(4)<before*.8)
  assert.equal(column(167),above)
  assert.ok(position(field,438,5,200)[1]>column(4))
  field.place([{...chair,x:540}])
  assert.equal(column(4),before)
  assert.ok(position(field,540,5,234)[1]<before*.8)
  field.place([])
  assert.deepEqual(field.data,original)
  assert.ok(field.data.byteLength<=1600000)
})

test('a single light volume follows changes, leaves glass alone and preserves the material program',()=>{
  const root=new T.Group()
  const material=new T.MeshLambertMaterial()
  const glass=new T.MeshStandardMaterial({transparent:true})
  const old=glass.onBeforeCompile
  const geometry=new T.BoxGeometry()
  root.add(new T.Mesh(geometry,material),new T.InstancedMesh(geometry,material,2),new T.Mesh(geometry,glass))
  const kept=[]
  material.onBeforeCompile=shader=>{shader.uniforms.fallback={value:7}}
  const lighting=windowLight({keep:t=>{kept.push(t);return t}},plan,true)
  const draft={placements:{},cart:{}}
  for(let i=0;i<2;i++)lighting.refresh(root,draft)
  assert.equal(kept.length,2)
  assert.equal(glass.onBeforeCompile,old)
  const {vertexShader,fragmentShader}=T.ShaderLib.lambert
  const program={vertexShader,fragmentShader,uniforms:{}}
  material.onBeforeCompile(program)
  assert.equal(program.uniforms.fallback.value,7)
  assert.ok(program.uniforms.roomVolume.value.isData3DTexture)
  assert.equal(program.vertexShader.match(/varying vec3 roomPoint;/g).length,1)
  assert.ok(program.vertexShader.includes('instanceMatrix'))
  const dusk=program.uniforms.roomSky.value.clone()
  lighting.set(2)
  assert.ok(!program.uniforms.roomSky.value.equals(dusk))
  for(const texture of kept)texture.dispose()
  geometry.dispose()
  glass.dispose()
  material.dispose()
})

test('only exterior glazing can admit sky, and the light follows the chosen fabric',()=>{
  const window={...plan.openings[0],id:'bay'}
  const adjacent={id:'garden',x:10,y:40,w:190,d:390,h:245}
  const interior={...plan,rooms:[room,adjacent],openings:[{...window,kind:'glass',to:'garden',sill:0}]}
  const atWindow=field=>position(field,225,140,235)[0]
  assert.equal(atWindow(daylightField(interior)),0)
  assert.ok(atWindow(daylightField({...interior,rooms:[room,{...adjacent,outdoor:true}]}))>100)
  const base={...plan,openings:[window]}
  const curtain=form=>[{kind:'curtain',room:'cell',opening:'bay',model:{form}}]
  const open=atWindow(daylightField(base))
  const sheer=atWindow(daylightField(base,curtain('sheer')))
  const lined=atWindow(daylightField(base,curtain('lined')))
  assert.ok(open>sheer&&sheer>lined*1.35)
  assert.equal(atWindow(daylightField(base,[{...curtain('lined')[0],opening:'elsewhere'}])),open)
})

test('changing a curtain updates the same light texture and clearing it restores the initial field',t=>{
  const base={...plan,openings:[{...plan.openings[0],id:'bay'}],
    surfaces:[{id:'fabric',kind:'curtain',room:'cell',opening:'bay'}],
    catalog:[{id:'blackout',target:'fabric',model:{form:'lined'}}]}
  const root=new T.Group()
  let texture
  const lighting=windowLight({keep:map=>{if(map.isData3DTexture)texture=map;else t.after(()=>map.dispose());return map}},base,true)
  const state={placements:{},cart:{}}
  lighting.refresh(root,state)
  const before=texture
  t.after(()=>before.dispose())
  const start=before.image.data.slice()
  lighting.refresh(root,{...state,cart:{blackout:1}})
  assert.equal(texture,before)
  assert.ok(start.some((q,i)=>i%4===0&&texture.image.data[i]+20<q))
  lighting.refresh(root,state)
  assert.deepEqual(texture.image.data,start)
})

test('ceiling and task lights stay with the design across a doorway',()=>{
  const other={...room,id:'other',x:650}
  const yard={...room,id:'outside',x:1100,outdoor:true}
  const project={...plan,rooms:[room,other,yard]}
  const field=daylightField(project)
  const {data,place}=lampField(project,field)
  const sample=(x,z)=>{
    const i=Math.floor((x-field.origin[0])/field.step[0])
    const j=Math.floor((z-field.origin[2])/field.step[2])
    const first=(i+field.width*j)*12
    return Array.from(data.slice(first,first+12))
  }
  const lamp={room:room.id,kind:'light',model:{color:'#ffbb88',lumens:403}}
  const desk={room:other.id,kind:'desk',w:100,d:50,h:75,turn:90,x:790,y:230}
  place([desk],[lamp])
  const under=sample(400,220)
  assert.deepEqual(under.slice(0,4),[425,222,235,.5])
  assert.equal(under[4],1)
  assert.ok(under[4]>under[5]&&under[5]>under[6])
  assert.equal(under[11],0)
  assert.deepEqual(sample(650-field.step[0],220),under)
  assert.deepEqual(sample(650+field.step[0],220).slice(8,12),[790,110,201,1])
  assert.deepEqual(sample(1230,200),Array(12).fill(0))
  place([{...desk,x:920}],[])
  assert.deepEqual(sample(690,200).slice(8,12),[920,110,201,1])
  assert.ok(sample(400,220)[3]<0)
  place([],[])
  assert.equal(sample(690,200)[11],0)
  assert.ok(data.byteLength<=786432)
})

test('oversize plans retain basic lights indoors without allocating any sampler',()=>{
  const indoors={...room,w:4700}
  const exterior={...room,x:5000,outdoor:true,id:'deck'}
  const large={...plan,rooms:[indoors,exterior]}
  const scene=new T.Scene()
  const lights=windowLight({keep:()=>assert.fail('unexpected texture')},large,true,null,scene)
  const state={placements:{},cart:{}}
  lights.set(2)
  lights.focus(indoors.id,state)
  assert.ok(scene.children.some(light=>light.isPointLight&&light.intensity>0))
  lights.focus(exterior.id,state)
  assert.ok(scene.children.every(light=>!light.intensity))
  const model=new T.Scene()
  windowLight({keep:()=>assert.fail('unexpected texture')},large,false,state,model).set(1)
  assert.equal(model.children.length,0)
})
