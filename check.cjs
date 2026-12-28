const {chromium}=require('playwright')
;(async()=>{const browser=await chromium.launch({channel:'msedge'})
try{const p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));await p.goto(process.argv[2]||require('url').pathToFileURL(require('path').resolve('index.html')).href)
await p.locator('#auth').waitFor({timeout:20000}).catch(async()=>console.log(new URL(p.url()).hostname,await p.title()));for(let width of [320,390,768,1280]){await p.setViewportSize({width,height:800});console.log(width,await p.evaluate(()=>[document.title,document.body.scrollWidth,document.images[0].naturalWidth,typeof client]))}
console.log(await p.evaluate(async()=>{let {error}=await client.from('dofu_books').select('revision').limit(1);return error?.message}))
}finally{await browser.close()}})()

