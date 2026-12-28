const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
  const p=await b.newPage()
  p.setDefaultTimeout(5000)
  await p.goto(process.argv[2]||require('url').pathToFileURL(require('path').resolve('index.html')).href)
  // Inspect the form in isolation without creating any purchase or opening an account.
  await p.evaluate(()=>{$('login').hidden=true;$('app').hidden=false;render()})
  for(const width of [320,390,1280]){
   await p.setViewportSize({width,height:700})
   await p.click('#add')
   assert.equal(await p.isVisible('#collector'),false)
   await p.fill('[name=qty]','2.5')
   await p.fill('[name=cost]','40')
   await p.check('#town')
   assert(await p.isVisible('#collector'))
   const worker=p.locator('[name=worker]')
   assert(await worker.evaluate(el=>el.validity.valueMissing))
   await worker.fill('  ')
   assert(await worker.evaluate(el=>el.validity.patternMismatch))
   assert.equal(await p.textContent('#total'),'Amount TZS 100')
   assert(await p.evaluate(()=>modal.scrollWidth===modal.clientWidth&&document.body.scrollWidth<=innerWidth))
   await p.uncheck('#town')
   assert(await worker.isDisabled())
   assert(await p.evaluate(()=>!new FormData(entry).has('worker')))
   await p.press('#town','Escape')
   console.log(width,'ok')
  }
 }finally{await b.close()}
})()
