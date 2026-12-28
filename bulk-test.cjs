const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
  const p=await browser.newPage({viewport:{width:360,height:720}})
  p.setDefaultTimeout(5000)
  const url=process.argv[2]||require('url').pathToFileURL(require('path').resolve('index.html')).href
  await p.route('**/supabase.js',route=>route.fulfill({contentType:'application/javascript',body:`
   const supabase={createClient:()=>({
    auth:{getSession:()=>new Promise(resolve=>window.resume=()=>resolve({data:{session:{user:{id:'local'}}}})),onAuthStateChange(){}},
    channel(){return this},on(){return this},subscribe(){},from(){return this},select(){return this},eq(){return this},gt(){return this},order:async()=>({data:[]}),
    maybeSingle:()=>new Promise(resolve=>window.finish=()=>resolve({data:null}))
   })}
  `}))
  await p.goto(url)
  await p.reload()
  assert(await p.isVisible('#loading img'))
  assert(!await p.isVisible('#login'))
  await p.evaluate(()=>window.resume())
  await p.waitForFunction(()=>window.finish!==undefined)
  assert(!await p.isVisible('#login'))
  assert(await p.isVisible('#loading'))
  await p.evaluate(()=>window.finish())
  await p.click('#add')
  await p.click('#more')
  assert.equal(await p.locator('.materialLine').count(),2)
  await p.locator('[name=cost]').first().fill('40')
  await p.locator('[name=cost]').last().fill('10')
  assert.equal(await p.textContent('#total'),'Total TZS 50')
  await p.locator('.removeLine').last().click()
  assert.equal(await p.textContent('#total'),'Amount TZS 40')
  await p.click('#more')
  await p.evaluate(()=>{const dt=new DataTransfer();dt.setData('text/plain','A\t2\t10\nB\t1\t15');lines.lastElementChild.querySelector('input').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true}))})
  assert.equal(await p.textContent('#total'),'Total TZS 75')
  assert.equal(await p.textContent('#savePurchase'),'Save all (3)')
  assert(await p.evaluate(()=>modal.scrollWidth===modal.clientWidth))
  await p.locator('[name=item]').first().fill('C')
  await p.check('#town')
  await p.fill('[name=worker]','X')
  await p.evaluate(()=>{window.batches=[];save=next=>window.batches.push(next.rows)})
  await p.click('#savePurchase')
  assert(await p.evaluate(()=>batches.length===1&&batches[0].length===3&&batches[0].every(r=>r.worker==='X'&&r.day===entry.elements.day.value)))
  await p.evaluate(()=>{dialog.close();data.rows=batches[0];save=async next=>{data=next};render()})
  await p.locator('.checkReceipt input').nth(1).click()
  assert.deepEqual(await p.evaluate(()=>data.rows.map(received)),[false,true,false])
  await p.click('[data-filter=pending]')
  assert.equal(await p.locator('tbody tr').count(),2)
  await p.click('[data-filter=received]')
  assert.equal(await p.locator('tbody tr').count(),1)
  await p.locator('.checkReceipt input').click()
  await p.click('[data-filter=all]')
  assert.equal(await p.locator('tbody tr').count(),3)
  assert.equal(await p.locator('.checkReceipt input:checked').count(),0)
  console.log('Individual receipt, filters and undo passed.')
  console.log('Logo-only refresh, add/remove, paste and total passed. No database connection.')
 }finally{await browser.close()}
})()


