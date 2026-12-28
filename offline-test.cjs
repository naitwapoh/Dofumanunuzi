const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),http=require('http')
const server=http.createServer((req,res)=>{
 const file=req.url==='/'?'/index.html':req.url
 if(!/^\/(icons\/)?[a-z0-9.-]+$/.test(file)||!fs.existsSync('dist'+file))return res.writeHead(404).end()
 res.setHeader('Content-Type',file.endsWith('.webmanifest')?'application/manifest+json':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.ico')?'image/x-icon':file.endsWith('.js')?'application/javascript':file.endsWith('.png')?'image/png':'text/html')
 res.end(fs.readFileSync('dist'+file))
})
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const origin=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/'
 const ctx=await browser.newContext({viewport:{width:360,height:740}})
 const token=crypto.randomUUID(),url=origin+'#pickup='+token
 const items=[{item:'A',qty:'5',done:false},{item:'B',qty:'3',done:false}]
 const changes=[]
 let revoked=false
 const expires=new Date(Date.now()+3600000).toISOString()
 await ctx.route('https://*.supabase.co/**',async r=>{
  const args=r.request().postDataJSON()
  assert.equal(args.p_token,token)
  if(!revoked&&args.p_qty!==undefined){
   const t=items[args.p_index]
   t.bought=args.p_qty;t.done=t.bought===Number(t.qty)
   changes.push([args.p_index,args.p_qty])
  }
  return r.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(revoked?null:{items,expires})})
 })
 ctx.setDefaultTimeout(12000)
 async function open(){
  const p=await ctx.newPage()
  p.on('pageerror',console.error)
  await p.goto(url)
  await p.waitForSelector('#workerTasks input')
  return p
 }
 let p=await open()
 await p.waitForSelector('#workerMessage:has-text("Ready offline")')
 await ctx.setOffline(true)
 await p.waitForFunction(()=>!navigator.onLine)
 await p.locator('#workerTasks input').first().click()
 for(const n of ['1.5','2.25']){
  await p.click('[data-edit="1"]')
  await p.fill('#qtyActual',n)
  await p.click('#qtyForm .primary')
 }
 await p.waitForSelector('text=2 awaiting sync')
 await p.close()
 p=await open()
 assert(await p.locator('#workerTasks input').first().isChecked())
 assert.equal(await p.textContent('#workerTasks .due'),'0.75')
 assert.equal(changes.length,0)
 console.log('Offline reopen and corrected partial quantity passed')
 await ctx.setOffline(false)
 await p.waitForSelector('text=Synced with office')
 assert.deepEqual(changes,[[0,5],[1,2.25]])
 await p.reload()
 await p.waitForSelector('text=Synced with office')
 assert.equal(changes.length,2)
 await ctx.setOffline(true)
 await p.locator('#workerTasks input').first().click()
 revoked=true
 await ctx.setOffline(false)
 await p.waitForSelector('text=List unavailable')
 assert.equal(changes.length,2)
 console.log('Reconnect, no duplicate updates, and revocation passed')
 }finally{server.close();await browser.close()}
})()

