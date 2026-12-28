const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{let b=await chromium.launch({channel:'msedge'});try{let p=await b.newPage();p.setDefaultTimeout(3000);p.on('pageerror',console.error);await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);await p.evaluate(()=>{$('login').hidden=true;$('app').hidden=false;render()})
for(let width of [320,390,1280]){await p.setViewportSize({width,height:700});await p.click('#add');assert.deepEqual(await p.locator('#entry input').evaluateAll(nodes=>nodes.map(x=>x.name)),['item','day','qty','cost']);await p.fill('[name=qty]','2.5');await p.fill('[name=cost]','40');assert.equal(await p.textContent('#total'),'Amount TZS 100');assert(await p.evaluate(()=>modal.scrollWidth===modal.clientWidth&&document.body.scrollWidth<=innerWidth));await p.press('[name=cost]','Escape');console.log(width,'ok')}
}finally{await b.close()}})()

