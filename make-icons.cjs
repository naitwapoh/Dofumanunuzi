const fs=require('fs'),{chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
 const page=await browser.newPage()
 fs.mkdirSync('icons',{recursive:true})
 const svg=fs.readFileSync('purchase.svg','utf8')
 const files=[]
 for(const size of [16,32,48,180,192,512,512]){
 const mask=files.length===6
 let source=svg
 if(mask||size===180)source=source.replace('rx="108"','rx="0"')
 if(mask)source=source.replace('id="mark"','id="mark" transform="translate(56.32 56.32) scale(.78)"')
 if(size===16)source=source.replace('stroke-width="34"','stroke-width="46"').replace('303 318H209','303 311H209')
 const png=await page.evaluate(async({source,size})=>{
 const img=new Image()
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source)
 await img.decode()
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d')
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(img,0,0,size,size)
 return canvas.toDataURL().split(',')[1]
 },{source,size})
 const bytes=Buffer.from(png,'base64')
 fs.writeFileSync('icons/'+(mask?'maskable-':'purchase-')+size+'.png',bytes)
 files.push(bytes)
 }
 const ico=Buffer.alloc(54)
 ico.writeUInt16LE(1,2);ico.writeUInt16LE(3,4)
 let offset=54
 for(const [i,n] of [16,32,48].entries()){
 const p=6+i*16
 ico[p]=ico[p+1]=n
 ico.writeUInt16LE(1,p+4);ico.writeUInt16LE(32,p+6)
 ico.writeUInt32LE(files[i].length,p+8);ico.writeUInt32LE(offset,p+12)
 offset+=files[i].length
 }
 fs.writeFileSync('favicon.ico',Buffer.concat([ico,...files.slice(0,3)]))
 }finally{await browser.close()}
})()
