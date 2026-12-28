const pickupPrefix='dofu.offline.v1.'
const pickupKey=pickupPrefix+pickupToken
let verified=false,record=null,closed=false,canStore=true,shellReady=false,connectionLost=!navigator.onLine,renderedItems='',savingError=false
function readStored(){
 try{
  const saved=JSON.parse(localStorage.getItem(pickupKey))
  return saved&&Array.isArray(saved.items)&&saved.pending&&Number.isFinite(Date.parse(saved.expires))?saved:null
 }catch{return null}
}
function storeList(){
 try{
  localStorage.setItem(pickupKey,JSON.stringify(record))
  canStore=true
 }catch{canStore=false}
}
function expireOldLists(){
 try{
  for(const key of Object.keys(localStorage)){
   if(!key.startsWith(pickupPrefix))continue
   try{if(Date.parse(JSON.parse(localStorage.getItem(key)).expires)<=Date.now())localStorage.removeItem(key)}catch{}
  }
 }catch{}
}
function workerClosed(){
 closed=true
 record=null
 try{localStorage.removeItem(pickupKey)}catch{}
 $('qtyDialog').close()
 $('workerTasks').replaceChildren()
 $('workerHint').hidden=true
 $('workerProgress').textContent='List unavailable'
 $('workerMessage').textContent='This link is invalid, expired or revoked. Ask the office for a new QR code.'
 $('workerExpiry').textContent=''
 $('syncNow').hidden=true
}
function showSync(){
 if(closed)return
 const offline=connectionLost||!navigator.onLine
 const pending=record&&Object.keys(record.pending).length
 let message
 if(!record)message=offline?'Connect to the internet to download this list for the first time.':'Loading checklist…'
 else if(!canStore)message='Device storage unavailable. Keep this page open and online until changes sync.'
 else if(pending)message=(offline?'Offline · ':'')+'Saved on this device · '+pending+' awaiting sync. '+(offline?'Reopen this list online before expiry.':'Syncing with the office…')
 else if(offline)message='Offline · All changes synced before disconnecting.'
 else message=verified?'Synced with office':'Checking for updates…'
 if(record&&canStore)message+=shellReady?' · Ready offline':' · Keep this tab open for offline use'
 if(savingError&&record)message+=' · Sync failed. Retry online.'
 $('workerMessage').textContent=message
 $('workerMessage').classList.toggle('synced',!!record&&!offline&&!pending&&canStore&&!savingError)
 $('syncNow').hidden=!offline&&!savingError
}
function paintList(){
 if(!record)return showSync()
 if(Date.parse(record.expires)<=Date.now())return workerClosed()
 workerItems=record.items.map((t,i)=>{
  const qty=record.pending[i]?.qty
  return qty===undefined?t:{...t,bought:qty,done:qty===Number(t.qty)}
 })
 $('workerProgress').textContent=progressText(workerItems)
 const signature=JSON.stringify(workerItems)
 if(signature!==renderedItems){
  $('workerTasks').innerHTML=taskRows(workerItems,true)
  renderedItems=signature
 }
 $('workerExpiry').textContent='Sync before '+localTime(record.expires)
 showSync()
}
function changeQuantity(index,qty){
 if(!record||closed)return
 if(Date.parse(record.expires)<=Date.now())return workerClosed()
 const prior=readStored()
 if(canStore&&prior)record=prior
 record.pending[index]={qty,id:crypto.randomUUID()}
 storeList()
 $('qtyDialog').close()
 paintList()
 workerSync()
}
async function workerSync(){
 if(closed||workerBusy)return
 if(record&&Date.parse(record.expires)<=Date.now())return workerClosed()
 if(!navigator.onLine){connectionLost=true;return showSync()}
 workerBusy=true
 try{
  do{
   const index=record&&Object.keys(record.pending)[0]
   const next=index!=null?record.pending[index]:null
   const request=next?client.rpc('dofu_quantity',{p_token:pickupToken,p_index:Number(index),p_qty:next.qty}):client.rpc('dofu_check',{p_token:pickupToken,p_index:null,p_done:null})
   const {data:row,error}=await (request.abortSignal?request.abortSignal(AbortSignal.timeout(12000)):request)
   if(closed)return
   if(error)throw error
   if(!row)return workerClosed()
   const pending=(canStore&&readStored()||record)?.pending||{}
   if(next&&pending[index]?.id===next.id)delete pending[index]
   record={items:row.items,expires:row.expires,pending}
   verified=true;connectionLost=false
   savingError=false
   storeList()
   paintList()
  }while(record&&Object.keys(record.pending).length&&navigator.onLine)
 }catch{
  connectionLost=true
  savingError=navigator.onLine
  showSync()
 }finally{workerBusy=false}
}
async function prepareShell(){
 if(!('serviceWorker' in navigator)||!location.protocol.startsWith('http'))return
 try{
  await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'})
  await navigator.serviceWorker.ready
  shellReady=true
  showSync()
 }catch{shellReady=false;showSync()}
}
async function workerStart(){
 $('loading').hidden=true
 $('workerPage').hidden=false
 if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(pickupToken))return workerClosed()
 expireOldLists()
 record=readStored()
 paintList()
 prepareShell()
 $('workerTasks').onchange=e=>{
  const index=Number(e.target.dataset.index)
  changeQuantity(index,e.target.checked?Number(workerItems[index].qty):0)
 }
 $('workerTasks').onclick=e=>{
  const button=e.target.closest('button[data-edit]')
  if(button)editActual(Number(button.dataset.edit))
 }
 $('syncNow').onclick=workerSync
 window.addEventListener('online',workerSync)
 window.addEventListener('offline',()=>{connectionLost=true;showSync()})
 window.addEventListener('pageshow',()=>{if(!closed)workerSync()})
 window.addEventListener('storage',e=>{
  if(e.key!==pickupKey||closed)return
  if(!e.newValue)return workerClosed()
  record=readStored()
  paintList()
 })
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)workerSync()})
 await workerSync()
}

