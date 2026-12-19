import assert from 'node:assert/strict'

export async function checkPublication({browser,origin,access,page,click,tap,prefix,width,height,touch,engine,errors}){
  await click('account')
  assert.equal(await page.locator('[data-action=web-menu]').count(),0)
  await click('close')
  const setup={viewport:{width,height},hasTouch:touch,isMobile:engine!=='firefox'&&touch,locale:'de-DE'}
  const publisher=await browser.newContext(setup)
  const publicViewer=await browser.newContext(setup)
  const owner=await publisher.newPage(),publicPage=await publicViewer.newPage()
  const actor=(key)=>tap(owner.locator('[data-action='+key+']:visible').first())
  const scene=p=>p.locator('.visiting canvas[data-render=walk][data-room]').waitFor()
  const requests=[]
  const contexts=[[publisher,'review',owner],[publicViewer,'published',publicPage]]
  for(const [ctx,,user] of contexts){
    user.on('pageerror',e=>errors.push(e.message))
    user.setDefaultTimeout(45000)
    await ctx.tracing.start({screenshots:true,snapshots:true,sources:false})
  }
  publicPage.on('request',req=>{
    const url=new URL(req.url())
    if(url.pathname.startsWith('/api/')||req.method()==='HEAD')requests.push([url.pathname,req.method()])
  })
  let passed=false
  try{
    await owner.goto(origin+'/#owner='+access.owner)
    await actor('account')
    await actor('web-menu')
    await actor('web-preview')
    await scene(owner)
    assert.equal(await owner.locator('.visiting [data-trip=photo]').count(),0)
    await tap(owner.locator('[data-visit-mode=map]'))
    await owner.locator('#map').waitFor()
    await tap(owner.locator('.back-home'))
    const publish=owner.locator('[data-action=web-approve]')
    await publish.waitFor()
    assert.ok(await publish.isDisabled())
    assert.equal(await owner.locator('.web-link').count(),0)
    await tap(owner.locator('[name=confirm-web]'))
    assert.ok(await publish.isEnabled())
    await owner.screenshot({path:prefix+'-consent.png'})
    await actor('web-approve')
    const url=await owner.locator('.web-link').getAttribute('href')
    const path=new URL(url)
    assert.equal(path.origin,origin)
    assert.match(path.pathname,/^\/show-[a-f0-9-]{36}$/)
    assert.ok(!path.hash&&!path.search)
    await publicPage.goto(url)
    await scene(publicPage)
    await publicPage.waitForTimeout(360)
    assert.equal(await publicPage.locator('.avatar,.identity,[data-action=join],.back-home,[data-trip=photo],#furniture,#swap').count(),0)
    assert.equal(await publicPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true)
    await publicPage.screenshot({path:prefix+'-public.png'})
    await tap(publicPage.locator('[data-visit-mode=model]'))
    await publicPage.locator('canvas[data-orbit]').waitFor()
    assert.deepEqual(await publicViewer.cookies(),[])
    await actor('web-stop')
    await owner.locator('[data-action=web-stop]').waitFor({state:'detached'})
    await publicPage.getByText('Freigabe beendet.',{exact:true}).waitFor()
    assert.equal(await publicPage.locator('canvas').count(),0)
    assert.deepEqual(requests[0],['/api/web/'+path.pathname.slice(6),'GET'])
    assert.ok(requests.length>=2&&requests.slice(1).every(([route,verb])=>route===path.pathname&&verb==='HEAD'))
    assert.equal((await publicPage.reload()).status(),404)
    passed=true
  }finally{
    for(const [ctx,label,user] of contexts){
      const error=prefix+'-'+label+'-error'
      if(!passed)await user.screenshot({path:error+'.png',timeout:4500}).catch(()=>{})
      await ctx.tracing.stop(passed?{}:{path:error+'.zip'}).catch(()=>{})
      await ctx.close()
    }
  }
}
