import assert from 'node:assert/strict'

async function attack(page,touch,engine){
  const pitch=await page.locator('.pc-pitch canvas').boundingBox()
  const vertical=pitch.height>pitch.width
  const heading=vertical?'ArrowUp':'ArrowRight'
  const steer=await page.locator('.pc-drive').boundingBox()
  const boost=await page.locator('.pc-nitro').boundingBox()
  const x=steer.x+steer.width*(vertical?.5:.84)
  const y=steer.y+steer.height*(vertical?.16:.5)
  if(touch&&engine==='chromium'){
    const cdp=await page.context().newCDPSession(page)
    const touchPoints=[{x,y,id:1},{x:boost.x+boost.width/2,y:boost.y+boost.height/2,id:2}]
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints})
    return async()=>{
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await cdp.detach()
    }
  }
  if(touch){
    await page.mouse.move(x,y)
    await page.mouse.down()
  }else await page.keyboard.down(heading)
  await page.keyboard.down('Space')
  return async()=>{
    if(touch)await page.mouse.up()
    else await page.keyboard.up(heading)
    await page.keyboard.up('Space')
  }
}

export async function checkArcade({page,select,click,tap,pose,me,snap,engine,size,touch}){
  const before=await me()
  const trip=id=>tap(page.locator('[data-trip='+id+']'))
  const pc=id=>tap(page.locator('[data-pc='+id+']'))
  const screen=id=>page.locator('.retro[data-screen='+id+']').waitFor()
  const ensureVisible=async selector=>{
    const missed=await page.locator(selector).evaluateAll(els=>els.filter(el=>{
      const r=el.getBoundingClientRect()
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
      return !el.contains(hit)||r.x<0||r.right>innerWidth+1||r.y<0||r.bottom>innerHeight+1
    }).map(el=>el.dataset.trip||el.dataset.pc||el.className))
    assert.deepEqual(missed,[])
  }
  const exit=async seated=>{
    await page.locator('.retro').waitFor({state:'detached'})
    await page.waitForTimeout(300)
    assert.equal(await pose(),seated)
    assert.deepEqual(await me(),before)
    assert.ok(await page.locator('canvas[data-render="walk"]').evaluate(el=>el===document.activeElement))
    await page.locator('[data-trip=desk]').waitFor()
  }
  assert.ok(await page.locator('[data-trip=desk]').isHidden())
  await select('work')
  await click('sit')
  await page.locator('[data-trip=desk]').waitFor()
  await page.waitForTimeout(520)
  const seated=await pose()
  await snap('desk')
  await ensureVisible('[data-trip=desk],[data-trip=stand]')
  if(touch)await trip('desk')
  else await page.keyboard.press('g')
  await screen('home')
  await snap('computer')
  await ensureVisible('.retro button')
  await pc('league')
  await screen('ready')
  assert.equal(await page.locator('[data-pc=sound]').getAttribute('aria-pressed'),'false')
  assert.equal(await page.locator('.pc-paper p').evaluate(el=>getComputedStyle(el).color),'rgb(19, 39, 64)')
  await ensureVisible('.pc-paper button,[data-pc=exit]')
  await snap('kickoff')
  await pc('resume')
  await screen('playing')
  await ensureVisible('.retro button:visible,.pc-drive')
  const release=await attack(page,touch,engine)
  await page.waitForFunction(()=>Number(document.querySelector('.pc-power').getAttribute('aria-valuenow'))<95,null,{timeout:3000})
  await snap('drive')
  await page.locator('.pc-score').filter({hasText:'1 : 0'}).waitFor({timeout:6500})
  await release()
  await snap('net')
  if(touch)await pc('pause')
  else await page.keyboard.press('p')
  await screen('paused')
  const remaining=await page.locator('.pc-time').textContent()
  const viewport=page.viewportSize()
  if(size==='phone'){
    await page.setViewportSize({width:568,height:320})
    await ensureVisible('.pc-paper button')
    await snap('halftime')
  }
  await page.waitForTimeout(250)
  assert.equal(await page.locator('.pc-time').textContent(),remaining)
  await pc('resume')
  await screen('playing')
  if(size==='phone'){
    await snap('drive-wide')
    await ensureVisible('.retro button:visible,.pc-drive')
    await page.setViewportSize(viewport)
  }
  if(engine==='chromium'&&size==='phone'){
    await page.locator('.retro[data-screen=done]').waitFor({timeout:125000})
    assert.equal(await page.locator('.pc-time').textContent(),'00:00')
    await snap('end')
    await pc('again')
    await screen('playing')
    assert.equal(await page.locator('.pc-score').textContent(),'0 : 0')
  }
  if(touch)await pc('exit')
  else await page.keyboard.press('Escape')
  await exit(seated)
  await trip('desk')
  await pc('league')
  await pc('home')
  await screen('home')
  const order=id=>page.locator('[data-order='+id+']')
  const count=n=>page.locator('[data-count="'+n+'"] strong').textContent()
  const send=async id=>tap(order(id))
  const allowed=async id=>(await order(id).getAttribute('aria-disabled'))==='false'
  const launch=async(game)=>{
    await pc(game)
    await screen('ready')
    await ensureVisible('.pc-paper button,[data-pc=exit]')
    await snap('intro-'+game)
    await pc('resume')
    await screen('playing')
    await ensureVisible('.pc-orders button,.pc-tool')
    await page.locator('.pc-board').waitFor()
    assert.equal(await page.locator('.pc-orders button').count(),4)
  }
  const playForScore=async(game,repeat,winning)=>{
    const limit=Date.now()+123000
    while(Date.now()<limit&&await page.locator('.retro[data-screen=playing]').count()){
      const remaining=await page.locator('.pc-time').textContent()
      if(remaining<='00:03'||(game==='orchard'&&Number((await count(0)).split('/')[0])>=15))break
      await repeat()
      await page.waitForTimeout(1860)
    }
    await screen('done')
    await snap('finish-'+game)
    assert.equal(await page.locator('.pc-paper h2').textContent(),winning)
    await pc('again')
    await screen('playing')
  }
  const menu=async()=>{
    await pc('pause')
    await screen('paused')
    await pc('home')
    await screen('home')
  }
  await launch('workshop')
  if(touch){
    await send('salvage')
    await send('loader')
    await send('tower')
  }else{
    for(const key of ['1','2','3'])await page.keyboard.press(key)
  }
  assert.equal(await count(1),'0')
  assert.ok(!await allowed('tower'))
  const blocked=await order('tower').boundingBox()
  if(touch)await page.touchscreen.tap(blocked.x+blocked.width/2,blocked.y+blocked.height/2)
  else await page.keyboard.press('3')
  assert.equal(await page.locator('.pc-caption').textContent(),'Dafür fehlt noch Schrott.')
  assert.equal(await count(1),'0')
  if(touch){
    const board=await page.locator('.pc-board').boundingBox()
    await page.touchscreen.tap(board.x+board.width*.7,board.y+board.height*.63)
  }else await page.keyboard.press('ArrowDown')
  assert.equal(await order('lane').locator('small').textContent(),'unten')
  await send('lane')
  assert.equal(await order('lane').locator('small').textContent(),'oben')
  await snap('workshop')
  if(size==='desktop'&&engine==='webkit'){
    await playForScore('workshop',async()=>{
      if(await allowed('salvage'))await send('salvage')
      if(await allowed('tower'))await send('tower')
      await send('lane')
    },'Schicht geschafft!')
    assert.equal(await count(1),'6')
  }
  await menu()
  await launch('orchard')
  for(const name of ['grove','mill','stall'])await send(name)
  assert.equal(await count(0),'0/16')
  assert.equal(await count(1),'0')
  assert.ok(await allowed('rush'))
  await send('rush')
  assert.ok(!await allowed('rush'))
  await snap('orchard')
  if(size==='phone'){
    await page.setViewportSize({width:568,height:320})
    await ensureVisible('.pc-orders button,.pc-tool')
    await snap('orchard-wide')
    await page.setViewportSize(viewport)
  }
  if(size==='phone'&&engine==='firefox'){
    await playForScore('orchard',async()=>{
      for(const name of ['rush','mill','grove','stall'])if(await allowed(name))await send(name)
    },'Ausverkauft!')
    assert.equal(await count(1),'6')
  }
  await menu()
  await pc('exit')
  await exit(seated)
  await trip('stand')
  await page.locator('[data-trip=stand]').waitFor({state:'hidden'})
  await page.waitForTimeout(470)
  assert.notEqual(await pose(),seated)
  assert.deepEqual(await me(),before)
}
