const fs=require('fs'),read=p=>fs.readFileSync('node_modules/'+p)
let html=fs.readFileSync('source.html','utf8').replace('BOARD_HTML',()=>fs.readFileSync('board.html','utf8')).replace('BOARD_JS',()=>fs.readFileSync('board.js','utf8')).replace('PICKUP_HTML',()=>fs.readFileSync('pickup.html','utf8')).replace('PICKUP_JS',()=>read('qrcode-generator/dist/qrcode.js').toString()+'\n'+fs.readFileSync('pickup.js','utf8')).replace('CLOUD_SCRIPT',()=>fs.readFileSync('cloud.js','utf8')).replace('FONTDATA',read('@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2').toString('base64')).replace(/@icon\(([\w-]+)\)/g,(_,n)=>read('lucide-static/icons/'+n+'.svg').toString().slice(read('lucide-static/icons/'+n+'.svg').toString().indexOf('<svg')).replace('<svg','<svg class="ic" aria-hidden="true"'))
fs.writeFileSync('index.html',html+'<!--'+[read('lucide-static/LICENSE'),read('@fontsource-variable/manrope/LICENSE')].join('\n').replaceAll('--','- -')+'-->')

fs.copyFileSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js','supabase.js')
fs.mkdirSync('dist',{recursive:true})
for(const asset of ['index.html','logo.png','supabase.js'])fs.copyFileSync(asset,'dist/'+asset)
