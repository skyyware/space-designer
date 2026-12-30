import {chromium,firefox,webkit} from 'playwright'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import jpeg from 'jpeg-js'
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {createServer} from 'node:net'
import {createApp} from '../src/server.mjs'
import {openVisitors} from '../src/visitors.mjs'
import {initialize,openStore} from '../src/store.mjs'
import {initial,items,quote} from '../src/plan.mjs'
import {checkPublication} from './publication.mjs'
import {projectKey} from '../src/revision.mjs'
import {checkArcade} from './arcade.mjs'
import {checkVisits} from './visits.mjs'
import {validate} from '../src/validate.mjs'

const engines={chromium,firefox,webkit}
const screens={phone:[360,780],tablet:[820,1100],desktop:[1366,820]}
const names=process.argv.slice(2)
const cases=names.length?names:Object.keys(engines).flatMap(engine=>Object.keys(screens).map(size=>engine+':'+size))
const root=mkdtempSync(join(tmpdir(),'space-matrix-'))
mkdirSync('output',{recursive:true})
const output=mkdtempSync('output/matrix-')
const plan=JSON.parse(readFileSync('examples/studio.json','utf8'))
plan.start={room:'atelier',x:160,z:356,yaw:0,pitch:.135,portrait:{yaw:.09,pitch:.117}}
plan.rooms[0].drawing={turn:90,walls:{w:{label:'A',cm:400},n:{label:'B',cm:460,approximate:true},s:{cm:250,excludeDoorways:true}},
  gaps:[{item:'seat',side:'n',cm:97},{opening:'light',side:'e',cm:90}]}
plan.catalog.push({
  id:'indigo',target:'couch',group:'sofa',label:'Eckbank Indigo',store:'Tauschbörse',reuse:true,price:null,
  dimensions:'Stellprobe 198 × 136 cm',size:[198,80,78],priority:'later',note:'Maße und Abgabe prüfen.',
  model:{part:'body',form:'sectional',color:'#536289',material:'Tuch',basis:'synthetic',
    description:'Beispiel mit einem längeren Sitz.',chaise:{side:'left',width:68,depth:136}}
})
validate(plan)

async function test(browser,engine,size){
  const file=join(mkdtempSync(join(root,engine+'-'+size+'-')),'state.sqlite'),access=initialize(file)
  const delivered=new Map()
  let connected=true,renderPhase='rendering'
  const provider={ready:async()=>connected,
    submit:async(job,reference)=>{
      assert.ok(!delivered.has(job))
      delivered.set(job,reference)
      return {phase:'rendering'}
    },
    status:async job=>({phase:renderPhase,...renderPhase==='ready'?{image:delivered.get(job).toString('base64')}:{}})
  }
  const store=openStore(file,plan,{provider,webPlan:projectKey(plan),deskPlay:'work:seat'})
  const probe=createServer()
  probe.listen(0,'127.0.0.1')
  await once(probe,'listening')
  const port=probe.address().port
  probe.close()
  await once(probe,'close')
  const origin='http://127.0.0.1:'+port
  let chatConnected=false
  const visitors=openVisitors(file+'.visitors',plan,'work:seat')
  const app=createApp({origin,store,visitors,assets:'dist/public',codexChat:{ready:async()=>chatConnected,advise:async()=>({choice:1,advice:'Der erste Tisch ist etwas kompakter.'})}})
  app.listen(port,'127.0.0.1')
  await once(app,'listening')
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
  const withoutChat=async()=>{
    assert.deepEqual(await page.locator('header nav button').allTextContents(),['Stil','Raum','Einkauf'])
    assert.equal(await page.locator('[data-action=chat],#query,.conversation,.chat').count(),0)
  }
  const resumeTab=()=>page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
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
  const saveWithEarlierView=async(select,edit)=>{
    const workspace=origin+'/api/workspace'
    const saving=Promise.withResolvers()
    const release=Promise.withResolvers()
    const filtered=req=>req.url()===workspace&&req.postDataJSON().workspace.filters.reuse
    await page.route(workspace,async route=>{
      if(filtered(route.request()))await saving.promise
      await route.continue()
    })
    await page.route(origin+'/api/save',async route=>{
      const accepted=await route.fetch()
      saving.resolve()
      await release.promise
      await route.fulfill({response:accepted})
      await accepted.dispose()
    },{times:1})
    const requested=page.waitForRequest(filtered)
    await select()
    const first=await requested
    const conflict=page.waitForResponse(r=>r.request()===first)
    await edit()
    const old=await conflict
    assert.equal(old.status(),409)
    assert.equal(await old.finished(),null)
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    const updated=page.waitForResponse(r=>filtered(r.request())&&r.status()===200,{timeout:8000})
    release.resolve()
    const latest=await updated
    assert.equal(latest.request().postDataJSON().revision,first.postDataJSON().revision+1)
    await page.unroute(workspace)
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
  async function checkAlbum(){
    stage='personal frozen camera'
    if(await action('unselect').count())await click('unselect')
    const trip=name=>tap(page.locator('[data-trip='+name+']'))
    const photo=key=>tap(page.locator('[data-photo="'+key+'"]'))
    const token=(await context.cookies(origin)).find(c=>c.name==='space_dev').value
    const list=()=>store.photos.list(token)
    const phase=value=>page.locator('[data-phase='+value+']').waitFor()
    await room()
    await page.waitForTimeout(540)
    const before=await me()
    const a=await pose()
    const count=delivered.size
    await trip('photo')
    await phase('rendering')
    const id=(await list()).mine[0].id
    assert.equal(delivered.size,count+1)
    const original=store.photos.image(token,id,'reference')
    assert.deepEqual(original,[...delivered.values()].at(-1))
    await snap('submitted')
    await click('close')
    await click('model')
    await select('work')
    await click('south')
    await ready()
    assert.equal((await me()).state.placements.work.y,135)
    await click('unselect')
    await trip('closer')
    await drag()
    await page.waitForTimeout(470)
    const b=await orbit()
    await snap('changed')
    await reopen()
    assert.equal(await orbit(),b)
    await trip('album')
    await page.locator('[data-photo="'+id+'"]').waitFor()
    await photo(id)
    await phase('rendering')
    renderPhase='ready'
    await phase('ready')
    await snap('returned')
    assert.equal(delivered.size,count+1)
    const db=new DatabaseSync(file,{readOnly:true})
    const row=db.prepare('SELECT revision,design,camera FROM photos WHERE id=?').get(id)
    db.close()
    assert.equal(row.revision,before.revision)
    assert.deepEqual(JSON.parse(row.design).placements,before.state.placements)
    const camera=JSON.parse(row.camera)
    assert.equal(camera.mode,'walk')
    const [x,z,yaw,pitch]=a.split(' ').map(Number)
    const close=(a,b)=>Math.abs(a-b)<.002
    assert.ok(close(camera.position[0],x)&&close(camera.position[2],z),JSON.stringify({a,position:camera.position}))
    const [qx,qy,qz,qw]=camera.rotation
    assert.ok(close(Math.sin(yaw),Math.sin(Math.atan2(2*(qx*qz+qy*qw),1-2*(qx*qx+qy*qy)))))
    assert.ok(close(Math.sin(-pitch),2*(qw*qx-qy*qz)))
    const source=jpeg.decode(original).data,resultImage=jpeg.decode(store.photos.image(token,id)).data
    assert.equal(source.length,resultImage.length)
    let diff=0
    for(let i=0;i<source.length;i+=7)diff+=Math.abs(source[i]-resultImage[i])
    assert.ok(7*diff/source.length<5,'the synthetic echo returns frame A after editing B')
    await photo('compare')
    assert.ok((await page.locator('.photo-full').getAttribute('src')).endsWith('/reference'))
    await photo('compare')
    await photo('share')
    assert.equal((await list()).mine[0].shared,false)
    await photo('accept')
    await page.locator('[data-photo=revoke]').waitFor()
    assert.equal((await list()).mine[0].shared,true)
    await photo('revoke')
    await page.locator('[data-photo=share]').waitFor()
    assert.equal((await list()).mine[0].shared,false)
    connected=false
    await click('close')
    await trip('photo')
    await phase('original')
    const rotated=(await list()).mine[0]
    assert.equal(rotated.mode,'model')
    assert.equal(rotated.phase,'original')
    assert.ok(!original.equals(store.photos.image(token,rotated.id)))
    await snap('overview-photo')
    await click('close')
  }
  async function checkSearch(){
    stage='chat connector availability'
    await withoutChat()
    const overview=await orbit()
    chatConnected=true
    await resumeTab()
    await action('chat').waitFor()
    chatConnected=false
    await click('chat')
    await action('chat').waitFor({state:'detached'})
    await withoutChat()
    await page.locator('canvas[data-orbit]').waitFor()
    assert.equal(await orbit(),overview)
    chatConnected=true
    await resumeTab()
    await click('chat')
    await page.locator('#query').waitFor()
    chatConnected=false
    await resumeTab()
    await page.locator('#catalog-query').waitFor()
    await withoutChat()
    chatConnected=true
    await resumeTab()
    stage='personal product search'
    await click('chat')
    const search=page.locator('#query')
    let submissions=0
    const countSearch=request=>{
      if(request.url()===origin+'/api/chat'&&request.method()==='POST')submissions++
    }
    const emptyChat=async(value='')=>{
      await page.locator('.conversation.empty #query').waitFor()
      assert.equal(await page.locator('#query').inputValue(),value)
      assert.equal(await page.locator('.conversation :is(.answers,.advice,.offer,.query-row,[data-query])').count(),0)
      assert.equal(await page.locator('#search-form button').isEnabled(),true)
    }
    page.on('request',countSearch)
    await emptyChat()
    const checkPrompt=async()=>{
      if(size!=='phone')return
      await page.setViewportSize({width:320,height:568})
      try{
        const fits=await search.evaluate(async input=>{
          await document.fonts.ready
          const style=getComputedStyle(input)
          const context=document.createElement('canvas').getContext('2d')
          context.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily
          const width=input.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)
          return context.measureText(input.placeholder).width<=width
        })
        assert.ok(fits,'search prompt must fit at 320 CSS pixels')
      }finally{await page.setViewportSize({width,height})}
    }
    await checkPrompt()
    await search.fill('   ')
    await search.press('Enter')
    await emptyChat('   ')
    await search.fill('KeinArtikelImTest')
    await emptyChat('KeinArtikelImTest')
    await search.press('Enter')
    await page.locator('.answers .guidance [data-query]').first().waitFor()
    assert.doesNotMatch(await page.locator('#content').innerText(),/codex|imagegen|kein passender treffer/i)
    await click('clear-chat')
    await emptyChat()
    await search.fill('Such mir einen guten Tisch')
    assert.deepEqual(await search.evaluate(input=>{
      const style=getComputedStyle(input)
      return [style.outlineStyle,style.borderTopWidth,style.backgroundColor,style.textDecorationLine]
    }),['none','0px','rgba(0, 0, 0, 0)','none'])
    await emptyChat('Such mir einen guten Tisch')
    assert.equal(submissions,0)
    await snap('chat-before-submit')
    await search.press('Enter')
    await page.locator('.offer').first().waitFor()
    await page.getByText('Der erste Tisch ist etwas kompakter.',{exact:true}).waitFor()
    await checkPrompt()
    assert.equal(submissions,1)
    assert.equal(await page.locator('.offer').count(),2)
    assert.equal((await me()).state.cart.graphite,1)
    await tap(page.locator('[data-take=paper]'))
    await ready()
    assert.equal((await me()).state.cart.paper,1)
    await page.locator('[data-reveal=paper]').waitFor()
    await snap('chat')
    await page.waitForFunction(async()=>fetch('/api/me').then(r=>r.json()).then(({workspace:w})=>
      w?.page==='chat'&&!Object.hasOwn(w,'chat')&&w.scroll.document.anchor===null))
    page.off('request',countSearch)
    await reopen()
    await emptyChat()
    assert.equal((await me()).state.cart.paper,1)
    await page.locator('#query').fill('Tisch')
    await tap(page.locator('#search-form button'))
    await page.locator('[data-reveal=paper]').waitFor()
    await page.locator('.advice strong').waitFor()
    await click('shop')
    await click('chat')
    await emptyChat()
    assert.equal((await me()).state.cart.paper,1)
    stage='saved chat with disconnected connector'
    const saved=await me()
    chatConnected=false
    await reopen()
    await withoutChat()
    await page.locator('#catalog-query').waitFor()
    assert.equal(await page.locator('nav [aria-current=page]').getAttribute('data-action'),'shop')
    assert.deepEqual(await me(),saved)
    await snap('catalog')
    const filter=await page.locator('#shop-room').inputValue()
    await page.locator('#catalog-query').fill('Missing category')
    await tap(page.locator('#catalog-search button'))
    await page.locator('.answers .guidance [data-query]').first().waitFor()
    await click('clear-search')
    assert.equal(await page.locator('#shop-room').inputValue(),filter)
    assert.deepEqual(await me(),saved)
    await page.locator('#catalog-query').fill('Tisch')
    await page.locator('#catalog-query').press('Enter')
    await page.locator('.answers [data-reveal=paper]').waitFor()
    assert.equal(await page.locator('.offer').count(),2)
    await snap('search')
    await page.waitForTimeout(380)
    await reopen()
    await withoutChat()
    await tap(page.locator('.answers [data-reveal=paper]'))
    await page.locator('[data-locate=paper]').waitFor()
    assert.equal((await me()).state.cart.graphite,undefined)
  }
  try{
    connected=true
    renderPhase='rendering'
    await open()
    const enter=origin+'/api/enter'
    if(size==='desktop'){
      stage='no confirmed admission on the first visit'
      let attempts=0
      await page.route(enter,route=>{
        attempts++
        return route.abort('connectionclosed')
      })
      await page.goto(origin)
      await page.getByText('Verbindung unterbrochen. Bitte öffne die Planung erneut.').waitFor()
      assert.equal(attempts,1)
      await page.unroute(enter)
      await page.getByRole('link',{name:'Zur Wohnung'}).click()
    }else await page.goto(origin)
    stage='plain link'
    await ready()
    await room()
    await withoutChat()
    assert.equal(await page.locator('[data-action=homes],#nickname').count(),0)
    stage='connection loss during a personal edit'
    await click('inspire')
    const sent=[]
    const save=origin+'/api/save'
    const dropped=size!=='desktop'
    if(dropped)await page.route(save,async route=>{
      const payload=route.request().postDataJSON()
      sent.push(payload)
      if(sent.length===1){
        if(size==='tablet'){
          const accepted=await route.fetch()
          assert.equal(accepted.status(),200)
          await accepted.dispose()
        }
        return route.abort('connectionclosed')
      }
      await route.continue()
    })
    await tap(page.locator('[data-pick="2"]'))
    await page.locator('#save-state:not([data-state=saving])').waitFor({state:'attached'})
    assert.equal(await page.locator('#save-state').getAttribute('data-state'),'ready')
    if(dropped){
      await page.unroute(save)
      assert.equal(sent.length,size==='phone'?2:1)
      if(sent.length===2)assert.deepEqual(sent[1],sent[0])
    }
    const mine=await me()
    assert.equal(mine.revision,1)
    assert.equal(mine.state.choices[0],2)
    stage='restore a saved session without another admission'
    const reads=origin+(size==='tablet'?'/api/v1/project':'/api/me')
    let repeated=0,interrupted=0
    await context.route(enter,route=>{
      repeated++
      return route.abort('connectionclosed')
    })
    if(dropped)await context.route(reads,route=>{
      interrupted++
      return route.abort('connectionclosed')
    },{times:1})
    await reopen()
    await context.unroute(enter)
    assert.equal(repeated,0)
    assert.equal(interrupted,Number(dropped))
    assert.deepEqual(await me(),mine)
    stage='filter and save an unpriced piece'
    await click('shop')
    const filterUsed=async()=>{
      if(size==='tablet'){
        await page.locator('#catalog-query').fill('Gebraucht')
        await tap(page.locator('#catalog-search button'))
      }else await tap(page.getByLabel('Gebraucht',{exact:true}))
      assert.equal(await page.locator('.product').count(),1)
      assert.equal(await page.locator('[data-product=indigo] a').count(),0)
    }
    const chooseUsed=()=>tap(page.locator('[data-add=indigo]'))
    if(size==='phone'){
      stage='view conflict before the same tab receives its saved edit'
      await saveWithEarlierView(filterUsed,chooseUsed)
    }else{
      await filterUsed()
      await chooseUsed()
    }
    await ready()
    const pending=await me()
    assert.equal(pending.state.cart.indigo,1)
    assert.equal(quote(plan,pending.state).total,null)
    await page.locator('#balance').getByText(/1 Preis offen/).waitFor({state:'attached'})
    assert.equal(await page.locator('#feedback.show').count(),0)
    assert.equal(await page.locator('#feedback').textContent(),'Warenkorb aktualisiert')
    await snap('unpriced')
    await reopen()
    assert.ok(await page.locator('#reuse').isChecked())
    stage='return from a stale visitor tab'
    const admission=[]
    const watch=request=>{
      if([enter,origin+'/api/join',save].includes(request.url()))admission.push(request.url())
    }
    page.on('request',watch)
    await page.route(origin+'/api/me',route=>route.fulfill({status:409,json:{error:'Profil gewechselt. Bitte neu laden.'}}),{times:1})
    await resumeTab()
    const backToPlan=page.getByRole('link',{name:'Zur Wohnung'})
    await backToPlan.waitFor()
    const warning=page.getByRole('alert')
    assert.equal(await warning.innerText(),'Diese Ansicht ist nicht mehr aktuell.')
    const link=await backToPlan.boundingBox()
    assert.ok(link.height>=44&&(await warning.boundingBox()).y>=link.y+link.height+10)
    assert.doesNotMatch(await page.locator('main').innerText(),/persönlichen Link|Einladung/)
    assert.equal(await page.locator('#nickname,.product,canvas,header').count(),0)
    await snap('stale-tab')
    await tap(backToPlan)
    await ready()
    assert.ok(await page.locator('#reuse').isChecked())
    assert.deepEqual(await me(),pending)
    page.off('request',watch)
    assert.deepEqual(admission,[])
    await tap(page.locator('[data-more=indigo]'))
    const cost=page.locator('[data-price=indigo]')
    await cost.fill('14,50')
    await cost.press('Tab')
    await ready()
    assert.equal(quote(plan,(await me()).state).total,quote(plan,mine.state).total+1450)
    assert.doesNotMatch(await page.locator('#balance').innerText(),/Preis offen/)
    await tap(page.locator('[data-reset-price=indigo]'))
    await ready()
    assert.deepEqual((await me()).state,pending.state)
    await tap(page.locator('[data-locate=indigo]'))
    await page.locator('canvas[data-orbit]').waitFor()
    assert.equal(await page.locator('#swap').inputValue(),'indigo')
    await snap('sectional')
    await click('map')
    await page.locator('[data-object=couch] [data-chaise=left]').waitFor()
    await snap('sectional-plan')
    await click('shop')
    await tap(page.locator('[data-add=indigo]'))
    await ready()
    assert.deepEqual((await me()).state,mine.state)
    await click('account')
    assert.equal(await page.locator('[data-action=recovery]').count(),1)
    assert.equal(await page.locator('[data-action=homes]').count(),0)
    stage='invitation in the same tab after sign-out'
    await click('logout')
    await page.getByText('Abgemeldet',{exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>fetch('/api/me').then(r=>r.status)),401)
    await page.goto(origin+'/#join='+access.guest)
    await page.locator('#nickname').fill(engine+' '+size)
    await click('join')
    await ready()
    await withoutChat()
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
    const arrival=width<height?'160.000 356.000 0.090 0.117':'160.000 356.000 0.000 0.135'
    assert.equal(await pose(),arrival)
    if(size==='phone'){
      await page.setViewportSize({width:height,height:width})
      await page.waitForTimeout(360)
      assert.equal(await pose(),arrival)
      await reopen()
      await page.locator('canvas[data-pose]').waitFor()
      assert.equal(await pose(),arrival)
      await page.setViewportSize({width,height})
      await room()
    }
    assert.deepEqual((await me()).state,initial(plan))
    stage='source drawing, rotation and move'
    const originalCamera=await pose()
    await click('room-info')
    const summary=await page.locator('.measurements td:not([colspan])').allTextContents()
    assert.deepEqual(summary,['97','97','90','90','250','360'])
    const parts=page.locator('.wall-parts b')
    assert.deepEqual(await parts.allTextContents(),['110 cm','250 cm'])
    assert.equal((await parts.first().boundingBox()).y,(await parts.last().boundingBox()).y)
    assert.ok(await page.locator('#modal').evaluate(node=>node.scrollWidth<=node.clientWidth+1))
    await snap('comparison')
    if(size==='phone'){
      await page.setViewportSize({width:568,height:320})
      await page.waitForTimeout(330)
      const before=await page.locator('#modal').evaluate(node=>{
        node.scrollTop=94
        return node.scrollTop
      })
      assert.ok(before>40)
      await page.waitForTimeout(520)
      await reopen()
      const current=await page.locator('#modal[open] .measurements').evaluate(node=>node.closest('dialog').scrollTop)
      assert.ok(Math.abs(current-before)<=2,'measurement position '+current+' instead of '+before)
      await snap('comparison-reopened')
      await page.setViewportSize({width,height})
      await page.waitForTimeout(340)
    }
    await click('drawing')
    const sheet=page.locator('#map [data-axis="90"]')
    await sheet.waitFor()
    assert.equal(await page.locator('#map').getAttribute('aria-label'),'Stellprobe · Norden rechts')
    const labels=await page.locator('.wall-size').allTextContents()
    assert.ok(labels.includes('A · 400 cm'))
    assert.equal(await page.locator('.opening-size').count()>0,true)
    const marker=page.locator('[data-gap="seat"] .gap-size')
    const reading=page.locator('#object-info .gap-readout')
    assert.deepEqual(await sheet.locator('.gap-size').allTextContents(),['97','90'])
    await snap('drawing')
    const fig=page.locator('#map [data-object=seat]')
    const bounds=await fig.boundingBox()
    const scale=await sheet.evaluate(svg=>Math.hypot(svg.getScreenCTM().a,svg.getScreenCTM().b))
    const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x+10*scale,y,{steps:4})
    assert.equal(await marker.textContent(),'87')
    assert.deepEqual((await me()).state.placements,{})
    await page.mouse.up()
    await ready()
    const right={x:201,y:115,turn:90}
    assert.deepEqual((await me()).state.placements.seat,right)
    assert.equal(await page.locator('.move-row button').nth(3).getAttribute('data-action'),'north')
    assert.equal(await marker.textContent(),'87')
    assert.equal(await reading.textContent(),'Wand B · 87 cm · Skizze 97 cm')
    await click('undo')
    await ready()
    assert.equal(await marker.textContent(),'97')
    await tap(page.locator('.move-row button').nth(3))
    await ready()
    assert.deepEqual((await me()).state.placements.seat,right)
    assert.equal(await marker.textContent(),'87')
    const free=()=>page.locator('#map').evaluate(map=>{
      const box=map.querySelector('[data-axis]').getBoundingClientRect()
      const panel=document.querySelector('#object-info').getBoundingClientRect()
      const top=document.querySelector('.room-top').getBoundingClientRect()
      const clear=Array.from(map.querySelectorAll('.wall-size,.opening-size'),text=>text.getBoundingClientRect())
        .every(r=>r.top>top.bottom||r.left>top.right||r.right<top.left)
      return clear&&(box.bottom<panel.top||box.right<panel.left)
    })
    await snap('drawing-edit')
    assert.ok(await free(),'editor must stay outside the measured room')
    await click('undo')
    await ready()
    assert.equal(await marker.textContent(),'97')
    assert.equal(await reading.textContent(),'Wand B · 97 cm · Skizze 97 cm')
    assert.deepEqual((await me()).state,initial(plan))
    await click('unselect')
    if(width>650)await click('map-zoom')
    await click('walk')
    await room()
    assert.equal(await pose(),originalCamera)
    await click('account')
    await page.locator('input[value=glass]').check()
    await click('close')
    await snap('arrival')
    if(size==='phone'){
      stage='touch selection'
      const before=await me()
      const point={x:43,y:505}
      await page.touchscreen.tap(point.x,point.y)
      assert.equal(await page.locator('#furniture').inputValue(),'work')
      assert.ok(await page.locator('.move-row button').first().evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),point))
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
    const [,,startYaw,startPitch]=originalCamera.split(' ').map(Number)
    assert.ok(z<356&&yaw!==startYaw&&pitch!==startPitch,last)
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
    if(engine==='firefox'&&size==='tablet'){
      stage='native fullscreen lost before tab close'
      await tap(page.locator('[data-trip=map]'))
      const poseAtExit=await pose()
      await tap(page.locator('[data-trip=expand]'))
      await page.locator('.viewport.expanded').waitFor()
      await page.waitForFunction(()=>!!document.fullscreenElement,null,{timeout:7000})
      await page.evaluate(()=>document.exitFullscreen())
      await page.locator('.viewport.expanded .resume').waitFor({timeout:5000})
      await reopen()
      await room()
      assert.equal(await pose(),poseAtExit)
      assert.ok(await page.locator('.viewport.expanded .resume').isVisible())
      assert.ok(await page.locator('.location').isVisible())
      await page.keyboard.press('Escape')
      await page.locator('.viewport:not(.expanded)').waitFor()
      await tap(page.locator('[data-trip=map]'))
      await page.waitForTimeout(320)
      await reopen()
      await room()
      assert.equal(await pose(),poseAtExit)
      assert.equal(await page.locator('.viewport.expanded,.resume').count(),0)
    }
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
    assert.deepEqual((await me()).state.placements.work,{x:96,y:115,turn:270})
    if(size==='phone'){
      const photo=await page.locator('[data-trip=photo]').boundingBox()
      const closer=await page.locator('[data-trip=closer]').boundingBox()
      const expand=await page.locator('[data-trip=expand]').boundingBox()
      const panel=await page.locator('.info-panel').boundingBox()
      assert.ok(photo.x+photo.width<width*.25&&closer.x>width*.75)
      assert.ok(expand.y+expand.height<panel.y)
      await snap('cutaway-space')
    }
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
    stage='desktop, game and return'
    await checkArcade({page,select,click,tap,pose,me,snap,engine,size,touch})
    await checkAlbum()
    await checkSearch()
    stage='invited visits and choices'
    await checkVisits({browser,origin,access,page,ready,click,tap,prefix,width,height,touch,engine,errors})
    stage='anonymous projection and revocation'
    await checkPublication({browser,origin,access,page,click,tap,prefix,width,height,touch,engine,errors})
    assert.deepEqual(errors,[])
    await context.tracing.stop()
    console.log(engine,browser.version(),size,'PASS')
  }catch(e){
    await page?.screenshot({path:prefix+'-error.png',timeout:6000}).catch(()=>{})
    await context.tracing.stop({path:prefix+'-trace.zip'})
    console.error(engine,size,'FAIL',stage,e.message.slice(0,440),errors)
    process.exitCode=1
  }finally{
    await context.close()
    app.close()
    await once(app,'close')
    visitors.close()
    store.close()
  }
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
  rmSync(root,{recursive:true})
}
