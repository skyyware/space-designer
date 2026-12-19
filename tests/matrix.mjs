import {chromium,firefox,webkit} from 'playwright'
import {once} from 'node:events'
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {createServer} from 'node:net'
import {createApp} from '../src/server.mjs'
import {initialize,openStore} from '../src/store.mjs'
import {initial,items,quote} from '../src/plan.mjs'
import {validate} from '../src/validate.mjs'

const engines={chromium,firefox,webkit}
const screens={phone:[360,780],tablet:[820,1100],desktop:[1366,820]}
const names=process.argv.slice(2)
const cases=names.length?names:Object.keys(engines).flatMap(engine=>Object.keys(screens).map(size=>engine+':'+size))
const root=mkdtempSync(join(tmpdir(),'space-matrix-'))
mkdirSync('output',{recursive:true})
const output=mkdtempSync('output/matrix-')
const plan=JSON.parse(readFileSync('examples/studio.json','utf8'))
plan.start={room:'atelier',x:160,z:356,yaw:0,pitch:.135}
validate(plan)
const file=join(root,'state.sqlite'),access=initialize(file)
const store=openStore(file,plan)
const probe=createServer()
probe.listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
probe.close()
await once(probe,'close')
const origin='http://127.0.0.1:'+port
const app=createApp({origin,store,assets:'dist/public'})
app.listen(port,'127.0.0.1')
await once(app,'listening')

async function test(browser,engine,size){
  const [width,height]=screens[size]
  const touch=size!=='desktop'
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:engine!=='firefox'&&touch,locale:'de-DE'})
  const prefix=join(output,engine+'-'+size)
  const errors=[]
  let page,stage='launch'
  await context.tracing.start({screenshots:true,snapshots:true,sources:false})
  const open=async()=>{
    page=await context.newPage()
    page.setDefaultTimeout(50000)
    page.on('pageerror',e=>errors.push(e.message))
  }
  const action=id=>page.locator('[data-action="'+id+'"]:visible').first()
  const tap=target=>touch?target.tap():target.click()
  const click=id=>tap(action(id))
  const ready=()=>page.locator('#save-state[data-state="ready"]').waitFor({state:'attached'})
  const pose=()=>page.locator('canvas[data-render="walk"]').getAttribute('data-pose')
  const orbit=()=>page.locator('canvas[data-orbit]').getAttribute('data-orbit')
  const room=()=>page.locator('canvas[data-render="walk"][data-room][data-heading-for=""]').waitFor()
  const me=()=>page.evaluate(()=>fetch('/api/me').then(r=>r.json()).then(({state,revision,vote})=>({state,revision,vote})))
  const snap=async label=>{
    await page.evaluate(()=>document.fonts.ready)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'width at '+label)
    await page.screenshot({path:prefix+'-'+label+'.png'})
  }
  const reopen=async()=>{
    const viewport=page.viewportSize()
    await page.close()
    await open()
    if(viewport.width!==width||viewport.height!==height)await page.setViewportSize(viewport)
    await page.goto(origin)
    await ready()
    await page.waitForTimeout(600)
  }
  const landscape=async(name,controls)=>{
    if(size!=='phone')return
    for(const viewport of [{width:height,height:width},{width:568,height:320},{width:844,height:390}]){
      await page.setViewportSize(viewport)
      await page.waitForTimeout(320)
      await snap(name+'-'+viewport.width)
      const covered=await page.evaluate(selectors=>selectors.filter(selector=>{
        const element=document.querySelector(selector)
        if(!element)return true
        const {x,y,width,height}=element.getBoundingClientRect()
        return width<40||height<40||!element.contains(document.elementFromPoint(x+width/2,y+height/2))
      }),controls)
      assert.deepEqual(covered,[],name+' controls at '+viewport.width)
      const scene=await page.locator('canvas[data-render], #map').boundingBox()
      assert.ok(scene.height>=viewport.height*.85,name+' scene height')
      if(name==='seated-wide'){
        const seat=await page.locator('[data-trip=stand]').boundingBox()
        const expand=await page.locator('[data-trip=expand]').boundingBox()
        assert.ok(seat.x+seat.width+4<=expand.x||seat.y>=expand.y+expand.height+4)
      }
      if(name==='walk-wide'){
        const toggle=page.locator('[data-trip=map]')
        await tap(toggle)
        const mini=await page.locator('.location').boundingBox()
        const stick=await page.locator('.stick').boundingBox()
        assert.ok(mini.y+mini.height+5<=stick.y)
        await tap(toggle)
      }
      if(await page.locator('.info-panel').isVisible()){
        const panel=await page.locator('.info-panel').boundingBox()
        assert.ok(panel.x>=viewport.width*.43,'Keep the center of the scene clear')
      }
    }
    await page.setViewportSize({width,height})
  }
  const select=async id=>page.locator('#furniture').selectOption(id)
  const tab=engine==='webkit'&&process.platform==='darwin'?'Alt+Tab':'Tab'
  const keyboardAt=async selector=>{
    const reached=await page.locator(selector).evaluate(el=>el===document.activeElement&&el.matches(':focus-visible'))
    if(!reached){
      const current=await page.evaluate(()=>document.activeElement.id||document.activeElement.dataset.action||document.activeElement.tagName)
      assert.fail('Expected visible focus on '+selector+', found '+current)
    }
  }
  const swap=async id=>{
    await page.locator('#swap').selectOption(id)
    await ready()
    assert.equal((await me()).state.cart[id],1)
  }
  const drag=async()=>{
    await page.mouse.move(width*.5,height*.43)
    await page.mouse.down()
    await page.mouse.move(width*.64,height*.36,{steps:5})
    await page.mouse.up()
  }
  try{
    await open()
    stage='arrival'
    await page.goto(origin+'/#join='+access.guest)
    await page.locator('#nickname').fill(engine+' '+size)
    await click('join')
    await ready()
    await page.locator('canvas[data-pose],#map').first().waitFor()
    if(await page.locator('#map').count()){
      await select('work')
      await click('east')
      await ready()
      assert.equal((await me()).state.placements.work.x,96)
      await snap('fallback')
      throw Error('editable fallback works, WebGL did not start')
    }
    await room()
    assert.equal(await pose(),'160.000 356.000 0.000 0.135')
    assert.deepEqual((await me()).state,initial(plan))
    await click('account')
    await page.locator('input[value=glass]').check()
    await click('close')
    await snap('arrival')
    if(size==='phone'){
      stage='touch selection'
      const before=await me()
      await page.touchscreen.tap(43,505)
      assert.equal(await page.locator('#furniture').inputValue(),'work')
      await ready()
      assert.deepEqual(await me(),before,'A tap must not activate a newly revealed move button')
      await click('unselect')
      assert.ok(await page.locator('canvas[data-render="walk"]').evaluate(el=>el===document.activeElement))
    }
    stage='motion'
    if(touch){
      const stick=await page.locator('.stick').boundingBox()
      await page.mouse.move(stick.x+stick.width/2,stick.y+8)
      await page.mouse.down()
      await page.waitForFunction(()=>+document.querySelector('[data-pose]').dataset.pose.split(' ')[1]<350)
      await page.mouse.up()
    }else{
      await page.keyboard.down('w')
      await page.waitForFunction(()=>+document.querySelector('[data-pose]').dataset.pose.split(' ')[1]<350)
      await page.keyboard.up('w')
    }
    await drag()
    await tap(page.locator('[data-trip=map]'))
    await tap(page.locator('[data-trip=expand]'))
    await page.locator('.viewport.expanded').waitFor()
    await page.waitForTimeout(900)
    const last=await pose()
    const [,z,yaw,pitch]=last.split(' ').map(Number)
    assert.ok(z<356&&yaw!==0&&pitch!==.135,last)
    stage='return to pose'
    await reopen()
    await room()
    assert.equal(await pose(),last)
    assert.ok(await page.locator('.viewport.expanded .resume').isVisible())
    assert.ok(await page.locator('.location').isVisible())
    const mini=await page.locator('.location').boundingBox()
    const resume=await page.locator('.resume').boundingBox()
    assert.ok(mini.x+mini.width+6<=resume.x||mini.y>=resume.y+resume.height+6,
      'Resume and minimap need separate space')
    await tap(page.locator('[data-trip=expand]'))
    await tap(page.locator('[data-trip=map]'))
    stage='walk in landscape'
    await landscape('walk-wide',['#room-select','#furniture','.stick','[data-trip=fast]','[data-trip=map]','[data-trip=expand]','[data-action=map]'])
    assert.equal(await pose(),last)
    stage='walk edit'
    await select('work')
    await click('east')
    await ready()
    assert.equal((await me()).state.placements.work.x,96)
    await click('undo')
    await ready()
    assert.deepEqual((await me()).state.placements,{})
    await click('east')
    await ready()
    await snap('move')
    await landscape('edit-wide',['#room-select','[data-action=unselect]','[data-action=undo]','[data-action=model]'])
    stage='overview'
    await click('model')
    await page.locator('canvas[data-orbit]').waitFor()
    await click('south')
    await ready()
    assert.deepEqual((await me()).state.placements.work,{x:96,y:115,turn:90})
    await landscape('model-wide',['#room-select','[data-action=unselect]','[data-action=undo]','[data-action=walk]'])
    await click('unselect')
    await drag()
    if(touch)await tap(page.locator('[data-trip=closer]'))
    else await page.mouse.wheel(0,-95)
    await page.waitForTimeout(620)
    const before=await orbit()
    assert.ok(+before.split(' ')[2]>1)
    if(touch){
      await page.setViewportSize({width:height,height:width})
      await snap('landscape')
      await page.setViewportSize({width,height})
      assert.equal(await orbit(),before)
    }
    await reopen()
    assert.equal(await orbit(),before)
    await snap('overview')
    stage='edit from a fixed angle'
    await select('work')
    await page.waitForTimeout(280)
    assert.equal(await orbit(),before,'Inspecting an object in the same room must keep the camera')
    await click('unselect')
    const scope=()=>page.locator('canvas[data-orbit]').getAttribute('data-cutaway')
    assert.equal(await scope(),'atelier')
    stage='mood'
    await click('inspire')
    await tap(page.locator('[data-pick="3"]'))
    await ready()
    if(touch)await click('next')
    else {
      await page.keyboard.press(tab)
      await keyboardAt('[data-action=next]')
      await page.keyboard.press('Enter')
      await keyboardAt('[data-pick="0"]')
    }
    await tap(page.locator('[data-pick="1"]'))
    await ready()
    await snap('mood')
    await reopen()
    assert.equal(await page.locator('[data-pick="1"]').getAttribute('aria-pressed'),'true')
    await click('live-mood')
    await page.locator('canvas[data-orbit]').waitFor()
    await tap(page.locator('[data-pick="2"]'))
    await ready()
    assert.equal(await orbit(),before)
    await snap('live-mood')
    await click('next')
    await tap(page.locator('[data-pick="0"]'))
    await ready()
    assert.deepEqual((await me()).state.choices,[3,2,0])
    assert.equal((await me()).state.placements.work.x,96)
    await click('live-mood')
    await click('vote')
    await ready()
    assert.deepEqual((await me()).vote,[3,2,0])
    stage='finish'
    await click('room')
    await select('pigment')
    await swap('finish-0')
    await swap('finish-1')
    await click('undo')
    await ready()
    const changed=await me()
    assert.equal(changed.state.cart['finish-0'],1)
    assert.equal(changed.state.cart['finish-1'],undefined)
    await tap(page.locator('[data-restore-item]'))
    await ready()
    assert.equal((await me()).state.cart['finish-0'],undefined)
    await select('mat')
    await swap('finish-6')
    await select('cloth')
    await swap('finish-4')
    await select('ambient')
    await swap('finish-2')
    await click('walk')
    await room()
    await snap('finishes')
    stage='shopping'
    await click('shop')
    if(!touch){
      await page.locator('#shop-room').press(tab)
      await keyboardAt('#priority')
      await page.keyboard.press('Space')
      await keyboardAt('#priority')
      await page.keyboard.press('Space')
      assert.equal(await page.locator('#priority').isChecked(),false)
      await page.keyboard.press('Shift+'+tab)
    }
    await page.locator('#shop-room').selectOption('atelier')
    if(!touch)await keyboardAt('#shop-room')
    assert.equal(await page.locator('[data-group=table]').count(),1)
    assert.equal(await page.locator('[data-group=table] [data-product]:visible').count(),1)
    await tap(page.locator('[data-variants=table]'))
    const sketches=[]
    for(const id of ['paper','graphite']){
      const card=page.locator('[data-product='+id+']')
      await card.scrollIntoViewIfNeeded()
      const preview=card.locator('.pict canvas')
      await preview.waitFor({timeout:8000})
      const pixels=await preview.evaluate(c=>{
        const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data
        let painted=0,tone=0
        for(let i=3;i<rgba.length;i+=4)if(rgba[i]>127){painted++;tone+=rgba[i-3]}
        return [painted,Math.round(tone/painted)]
      })
      assert.ok(pixels[0]>700)
      sketches.push(pixels)
    }
    assert.notDeepEqual(...sketches)
    await snap('alternatives')
    if(touch)await tap(page.locator('[data-add=graphite]'))
    else {
      await page.locator('[data-locate=graphite]').press('Shift+'+tab)
      await keyboardAt('[data-add=graphite]')
      await page.keyboard.press('Enter')
      await keyboardAt('[data-add=graphite]')
    }
    await ready()
    await page.locator('#delivery').fill('7,99')
    await page.locator('#delivery').press('Tab')
    await ready()
    if(!touch)await keyboardAt('#budget')
    const result=await me()
    assert.equal(result.state.delivery,799)
    assert.equal(result.state.cart.graphite,1)
    assert.equal(result.state.cart.paper,undefined)
    assert.equal(quote(plan,result.state).total,26509)
    assert.match(await page.locator('#sum').innerText(),/265,09/)
    assert.equal(await page.locator('[data-product=graphite] .product-actions a').getAttribute('href'),plan.catalog.find(p=>p.id==='graphite').url)
    await tap(page.locator('[data-more="finish-4"]'))
    const spot=()=>page.locator('[data-product="finish-4"]').evaluate(el=>el.getBoundingClientRect().top)
    await page.locator('[data-product="finish-4"]').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
    await page.waitForTimeout(420)
    const top=await spot()
    await reopen()
    assert.equal(await page.locator('#shop-room').inputValue(),'atelier')
    assert.ok(await page.locator('#more-finish-4').isVisible())
    assert.equal(await page.locator('[data-variants=table]').getAttribute('aria-expanded'),'true')
    assert.ok(Math.abs((await spot())-top)<3,'catalog scroll')
    await snap('catalog')
    await tap(page.locator('[data-locate=graphite]'))
    await page.locator('canvas[data-orbit]').waitFor()
    assert.equal(await page.locator('#swap').inputValue(),'graphite')
    assert.equal((await me()).state.placements.work.x,96)
    const work=items(plan,result.state).find(f=>f.id==='work')
    assert.ok((await page.locator('.dims').innerText()).startsWith(work.w+' × '+work.d))
    stage='room and whole model'
    assert.equal(await scope(),'atelier')
    await click('unselect')
    const toggle=()=>tap(page.locator('[data-trip=all]'))
    await toggle()
    assert.equal(await scope(),'')
    await page.waitForTimeout(540)
    await snap('whole-model')
    await reopen()
    assert.equal(await scope(),'')
    await toggle()
    assert.equal(await scope(),'atelier')
    await page.locator('#room-select').selectOption('salon')
    assert.equal(await scope(),'salon')
    await select('shelf')
    await page.waitForTimeout(540)
    await snap('one-room')
    await click('unselect')
    await page.locator('#room-select').selectOption('atelier')
    await select('work')
    assert.deepEqual((await me()).state,result.state)
    stage='plan'
    await click('map')
    await snap('plan')
    await landscape('plan-wide',['#room-select','[data-action=map-zoom]','[data-action=unselect]','[data-action=walk]'])
    await click('unselect')
    await tap(page.locator('[data-object=work]'))
    await click('south')
    await ready()
    await click('walk')
    await room()
    assert.equal((await me()).state.placements.work.y,125)
    await snap('return')
    if(size==='phone'){
      stage='landscape inspector'
      await page.setViewportSize({width:568,height:320})
      await tap(page.locator('.item-note summary'))
      await page.locator('#object-info').evaluate(el=>el.scrollTop=el.scrollHeight)
      await page.waitForTimeout(460)
      await snap('details-wide')
      const top=await page.locator('#object-info').evaluate(el=>el.scrollTop)
      assert.ok(top>50)
      await reopen()
      await room()
      assert.ok(await page.locator('.item-note[open]').isVisible())
      const restored=await page.locator('#object-info').evaluate(el=>el.scrollTop)
      assert.ok(Math.abs(restored-top)<3,'editor scroll after tab close')
      await page.setViewportSize({width,height})
      await page.waitForTimeout(440)
      const target=action('catalog-item')
      await target.waitFor()
      assert.ok(await target.evaluate(el=>{
        const {top,bottom}=el.getBoundingClientRect()
        const panel=document.querySelector('#object-info').getBoundingClientRect()
        return top>=panel.top&&bottom<=panel.bottom
      }),'The price action should remain visible after rotation')
    }
    await reopen()
    await room()
    assert.equal((await me()).state.placements.work.y,125)
    assert.equal(await page.locator('#swap').inputValue(),'graphite')
    if(size==='phone'){
      stage='sit and return'
      const design=await me()
      await select('couch')
      await click('sit')
      const stand=()=>page.locator('[data-trip=stand]')
      await stand().waitFor()
      await page.waitForTimeout(540)
      const seated=await pose()
      await landscape('seated-wide',['[data-trip=stand]','[data-trip=expand]','[data-trip=light]','[data-action=map]'])
      await reopen()
      await room()
      await stand().waitFor()
      assert.equal(await pose(),seated)
      await tap(stand())
      await page.locator('.stick').waitFor()
      assert.notEqual(await pose(),seated)
      assert.deepEqual(await me(),design)
    }
    assert.deepEqual(errors,[])
    await context.tracing.stop()
    console.log(engine,browser.version(),size,'PASS')
  }catch(e){
    await page?.screenshot({path:prefix+'-error.png',timeout:6000}).catch(()=>{})
    await context.tracing.stop({path:prefix+'-trace.zip'})
    console.error(engine,size,'FAIL',stage,e.message.slice(0,440),errors)
    process.exitCode=1
  }finally{await context.close()}
}

try{
  console.log('Evidence',output)
  for(const name of cases){
    const [engine,size]=name.split(':')
    assert.ok(Object.hasOwn(engines,engine)&&Object.hasOwn(screens,size))
    const browser=await engines[engine].launch({headless:true,args:engine==='chromium'?['--enable-unsafe-swiftshader','--mute-audio']:[]})
    try{await test(browser,engine,size)}finally{await browser.close()}
  }
}finally{
  app.close()
  await once(app,'close')
  store.close()
  rmSync(root,{recursive:true})
}
