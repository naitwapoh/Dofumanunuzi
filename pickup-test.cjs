const {chromium}=require('playwright'),assert=require('node:assert/strict'),jsQR=require('jsqr'),{PNG}=require('pngjs')
const origin=process.argv[2]||'https://dofumanunuzi.vercel.app/'
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
 const ctx=await browser.newContext({viewport:{width:360,height:760}})
 let list
 await ctx.exposeFunction('storeTestList',(action,args)=>{
 if(action==='create')list={...args,token:crypto.randomUUID(),created:new Date().toISOString(),expires:new Date(Date.now()+1e7).toISOString()}
 if(action==='revoke')list.revoked=true
 if(action==='rpc'){
  assert.equal(args.p_token,list.token)
  if(list.revoked)return null
  if(args.p_index!==null)list.items[args.p_index].done=args.p_done
 }
 return list
 })
 await ctx.route('**/*',async route=>{
 const u=new URL(route.request().url())
 if(u.origin!==new URL(origin).origin)return route.abort()
 if(u.pathname==='/supabase.js')return route.fulfill({contentType:'application/javascript',body:`
 const supabase={createClient:()=>({
 auth:{getSession:async()=>({data:{session:{user:{id:'local'}}}}),onAuthStateChange(){}},
 channel(){return this},on(){return this},subscribe(){},from(){return this},select(){return this},eq(){return this},
 maybeSingle:async()=>({data:null}),order:async()=>({data:[]}),
 insert(payload){this.action='create';this.payload=payload;return this},
 update(){this.action='revoke';return this},
 async single(){const data=await storeTestList(this.action,this.payload);this.action=null;return {data}},
 async rpc(name,params){return {data:await storeTestList('rpc',params)}}
 })}
 `})
 if(!process.argv[2])return route.fulfill({path:'.'+(u.pathname==='/'?'/index.html':u.pathname)})
 return route.continue()
 })
 const p=await ctx.newPage()
 ctx.setDefaultTimeout(6000)
 p.on('pageerror',console.error)
 await p.goto(origin)
 await p.evaluate(()=>{view=[{item:'A',qty:'1',worker:'X',cost:'20'},{item:'B',qty:'2',worker:'X',cost:'30'}]})
 await p.click('#dispatch');await p.click('#newList');await p.click('#selectAll');await p.click('#createList')
 const image=PNG.sync.read(await p.locator('#code svg').screenshot())
 const url=jsQR(image.data,image.width,image.height).data
 assert.equal(url,origin+'#pickup='+list.token)
 assert.deepEqual(Object.keys(list.items[0]).sort(),['done','item','qty'])
 const w=await ctx.newPage()
 await w.goto(url)
 await w.waitForSelector('#workerTasks input')
 assert(!await w.isVisible('#login')&&!await w.isVisible('#app'))
 const first=w.locator('#workerTasks input').first()
 await first.click();await w.waitForSelector('text=1 of 2 purchased')
 await p.evaluate(()=>pollAdmin())
 assert.equal(await p.textContent('#listProgress'),'1 of 2 purchased')
 await w.reload();await w.waitForSelector('#workerTasks input:checked')
 await first.click();await w.waitForSelector('text=0 of 2 purchased')
 p.on('dialog',d=>d.accept())
 await p.click('#revoke');await p.waitForSelector('text=Link revoked')
 await w.reload();await w.waitForSelector('text=List unavailable')
 assert.equal(await w.locator('#workerTasks input').count(),0)
 console.log('QR decoded, scope, purchase checks, progress, reload, undo and revocation passed in isolation')
 }finally{await browser.close()}
})()
