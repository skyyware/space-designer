import test from 'node:test'
import assert from 'node:assert/strict'
import {arrows,dimensions,drawingSheet} from '../web/drawing.js'

const room={id:'space',x:60,y:30,w:500,d:300}
const plan={rooms:[room],openings:[
  {room:'space',kind:'window',wall:'w',start:40,width:120},
  {room:'space',kind:'door',wall:'e',start:100,width:88}
]}

test('drawing axes keep north and move buttons aligned for all four quarter turns',()=>{
  const north=['oben','rechts','unten','links']
  for(const [index,turn] of [0,90,180,270].entries()){
    const data={...room,drawing:{turn,walls:{w:{label:'Custom <width> &',cm:300}}}}
    const sheet=drawingSheet(plan,data)
    assert.equal(sheet.turn,turn)
    assert.equal(sheet.label,'Stellprobe · Norden '+north[index])
    assert.equal(arrows(turn)[[1,3,2,0][index]][0],'north')
    assert.match(sheet.guides,/Custom &lt;width&gt; &amp; · 300 cm/)
    assert.match(sheet.guides,/>120<\/text>/)
    assert.ok(!sheet.guides.includes('>88</text>'))
    const [x,y,w,d]=sheet.viewBox.split(' ').map(Number)
    assert.equal(x+w/2,310)
    assert.equal(y+d/2,180)
    assert.equal(w>d,index%2===0)
  }
  assert.deepEqual(arrows(90).map(a=>a[0]),['south','west','east','north'])
})

test('live dimensions turn with the piece, skip tiny labels and leave the general plan clear',()=>{
  const desk={w:140,d:65,turn:90}
  assert.equal(dimensions(desk), '')
  assert.match(dimensions(desk,{turn:90}),/rotate\(180\).*140 × 65/)
  assert.match(dimensions({...desk,w:138},{turn:0}),/138 × 65/)
  assert.equal(dimensions({...desk,w:30},{turn:90}),'')
})

test('wall dimensions omit clear openings and mark the remaining segments',()=>{
  const data={...room,drawing:{turn:90,walls:{e:{cm:212,excludeDoorways:true}}}}
  const sheet=drawingSheet(plan,data)
  assert.equal((sheet.guides.match(/class="wall-span"/g)??[]).length,5)
  assert.match(sheet.guides,/212 cm/)
})

test('an indicated hinge uses the reserved side of its doorway and is drawn once',()=>{
  const door={id:'link',room:'space',wall:'s',start:4,kind:'door',width:88}
  const data={...room,drawing:{turn:90,swings:[{opening:'link',hinge:'start'}]}}
  const area={rooms:[data],openings:[door]}
  const sheet=drawingSheet(area,data)
  assert.equal((sheet.swings.match(/class="door-swing"/g)??[]).length,1)
  assert.match(sheet.swings,/M64 330L64 242/)
  assert.match(sheet.swings,/M152 330A88 88 0 0 0 64 242/)
  assert.equal(drawingSheet(area,{...data,drawing:{turn:90}}).swings,'')
})
