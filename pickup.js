const lists=$('lists'),builder=$('listBuilder')
let candidates=[],currentList=null,requestId=0,shareUrl='',workerBusy=false,workerReading=false,workerVersion=0
const bought=t=>t.done?Number(t.qty):Number(t.bought||0)
const remaining=(t,n=bought(t))=>(Math.round(Number(t.qty)*1000)-Math.round(n*1000))/1000
const progressText=items=>{
 const full=items.filter(t=>remaining(t)===0).length
 const partial=items.filter(t=>remaining(t)>0&&bought(t)>0).length
 return full+' of '+items.length+' purchased in full · '+partial+' partial · '+(items.length-full-partial)+' not bought'
}
const localTime=stamp=>new Date(stamp).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})
function listScreen(panel,title){
 requestId++
 for(const id of ['listHome','listBuilder','listDetail'])$(id).hidden=id!==panel
 $('listsTitle').textContent=title
 $('backLists').hidden=panel==='listHome'
 $('shareError').textContent=''
 lists.scrollTop=0
 currentList=null
}
function listError(error){$('shareError').textContent=error.message||'Unable to load lists. Please retry.'}
$('dispatch').onclick=()=>{lists.showModal();listHomeView()}
$('leaveList').onclick=()=>lists.close()
lists.onclose=()=>{requestId++;currentList=null;refresh()}
$('backLists').onclick=listHomeView
async function listHomeView(){
 listScreen('listHome','Worker lists')
 const id=requestId
 $('historyRows').textContent='Loading…'
 const {data:history,error}=await client.from('dofu_pickups').select('*').order('created',{ascending:false})
 if(requestId!==id)return
 $('historyRows').replaceChildren()
 if(error)return listError(error)
 if(!history.length)$('historyRows').textContent='No pickup lists yet.'
 for(const row of history){
  const button=document.createElement('button')
  button.className='task'
  const status=row.revoked?'Revoked':Date.parse(row.expires)<=Date.now()?'Expired':'Active'
  button.innerHTML='<span>'+esc(row.worker)+'<small>'+localTime(row.created)+' · '+progressText(row.items)+'</small></span><strong>'+status+'</strong>'
  button.onclick=()=>showList(row)
  $('historyRows').append(button)
 }
}
$('newList').onclick=()=>{
 listScreen('listBuilder','New pickup list')
 candidates=view.filter(r=>!received(r))
 builder.elements.person.value=''
 $('choices').innerHTML=candidates.map((r,i)=>'<label class="task"><input type="checkbox" value="'+i+'"><span>'+esc(r.item)+'<small>'+esc(r.day)+(r.worker?' · '+esc(r.worker):'')+'</small></span><strong>Qty '+esc(r.qty)+'</strong></label>').join('')
 if(!candidates.length)$('choices').textContent='No pending materials in this view. Add a purchase or change the filters.'
 $('selectAll').disabled=!candidates.length
 updateSelection()
}
const chosen=()=>[...$('choices').querySelectorAll(':checked')].map(el=>candidates[Number(el.value)])
function updateSelection(){
 const selected=chosen()
 $('selectedCount').textContent=selected.length+' selected'
 $('selectAll').textContent=selected.length&&selected.length===candidates.length?'Clear selection':'Select all'
 $('createList').disabled=!selected.length
 const names=new Set(selected.map(r=>r.worker).filter(Boolean))
 const field=builder.elements.person
 if(!field.value||field.value===field.dataset.auto){
  field.value=names.size===1?[...names][0]:''
  field.dataset.auto=field.value
 }
}
$('choices').onchange=updateSelection
$('selectAll').onclick=()=>{
 const all=chosen().length===candidates.length
 for(const el of $('choices').querySelectorAll('input'))el.checked=!all
 updateSelection()
}
builder.onsubmit=async e=>{
 e.preventDefault()
 const items=chosen().map(r=>({item:r.item,qty:r.qty,done:false}))
 if(!items.length||$('createList').disabled)return
 const id=requestId
 $('createList').disabled=true
 $('choices').inert=true
 $('selectAll').disabled=true
 const {data:row,error}=await client.from('dofu_pickups').insert({worker:builder.elements.person.value.trim(),items}).select('*').single()
 $('choices').inert=false
 $('selectAll').disabled=false
 $('createList').disabled=false
 if(id!==requestId)return
 if(error)return listError(error)
 showList(row)
 syncBoard()
}
let workerItems=[],editingQty=-1
function taskRows(items,editable){
 return items.map((t,i)=>{
  const n=bought(t),left=remaining(t)
  const state=left===0?'done':n>0?'partial':''
  const status=left===0?'Purchased':n>0?'Partial':'Pending'
  return `<div class="pickLine"><label class="task ${state}">
  ${editable?'<input type="checkbox" data-index="'+i+'" '+(left===0?'checked':'')+'>':''}
  <span>${esc(t.item)}</span><strong>${status}</strong></label>
  <div class=qtyDetails><div>Requested<b>${Number(t.qty)}</b></div><div>Purchased<b>${n}</b></div><div>Remaining<b class="${left?'due':''}">${left}</b></div></div>
  ${editable?'<button type=button data-edit="'+i+'">'+(n?'Update quantity':'Enter quantity')+'</button>':''}</div>`
 }).join('')
}
function editActual(i){
 const t=workerItems[i]
 editingQty=i
 $('qtyTitle').textContent=t.item
 $('qtySummary').textContent='Requested '+Number(t.qty)+' · Already recorded '+bought(t)
 $('qtyActual').max=t.qty
 $('qtyActual').value=bought(t)
 $('qtyActual').oninput()
 $('qtyDialog').showModal()
 $('qtyActual').focus()
 $('qtyActual').select()
}
$('qtyActual').oninput=()=>{
 const input=$('qtyActual')
 $('qtyRemaining').textContent=input.validity.valid?'Remaining '+remaining(workerItems[editingQty],input.valueAsNumber):'Enter 0 to '+input.max+' with up to 3 decimal places.'
}
$('qtyCancel').onclick=()=>$('qtyDialog').close()
$('qtyForm').onsubmit=e=>{
 e.preventDefault()
 workerSync(editingQty,null,$('qtyActual').valueAsNumber)
}
function showList(row){
 listScreen('listDetail',row.worker)
 currentList=row
 shareUrl=location.origin+location.pathname+'#pickup='+row.token
 const qr=qrcode(0,'M')
 qr.addData(shareUrl)
 qr.make()
 $('code').innerHTML=qr.createSvgTag({cellSize:6,margin:24,scalable:true})
 $('sendLink').hidden=!navigator.share
 $('copyLink').textContent='Copy link'
 drawAdmin(row)
}
function drawAdmin(row){
 currentList=row
 const closed=row.revoked||Date.parse(row.expires)<=Date.now()
 $('qrPanel').hidden=$('revoke').hidden=closed
 $('expires').textContent=row.revoked?'Link revoked':(closed?'Expired ':'Expires ')+localTime(row.expires)
 $('listProgress').textContent=progressText(row.items)
 $('adminTasks').innerHTML=taskRows(row.items,false)
}
$('copyLink').onclick=async()=>{
 try{await navigator.clipboard.writeText(shareUrl);$('copyLink').textContent='Copied'}
 catch{prompt('Copy worker link',shareUrl)}
}
$('sendLink').onclick=async()=>{try{await navigator.share({title:'DOFU pickup checklist',url:shareUrl})}catch(e){if(e.name!=='AbortError')listError(e)}}
$('revoke').onclick=async()=>{
 if(!currentList||!confirm('Stop access to this checklist now?'))return
 const token=currentList.token
 requestId++
 const {data:row,error}=await client.from('dofu_pickups').update({revoked:true}).eq('token',token).select('*').single()
 if(currentList?.token!==token)return
 if(error)return listError(error)
 drawAdmin(row)
 syncBoard()
}
async function pollAdmin(){
 if(!currentList||!lists.open||currentList.revoked||document.hidden)return
 const id=requestId
 const {data:row,error}=await client.from('dofu_pickups').select('*').eq('token',currentList.token).single()
 if(requestId!==id||!currentList||currentList.revoked)return
 if(error)return listError(error)
 $('shareError').textContent=''
 drawAdmin(row)
}
function workerClosed(){
 $('qtyDialog').close()
 $('workerTasks').replaceChildren()
 $('workerHint').hidden=true
 $('workerProgress').textContent='List unavailable'
 $('workerMessage').textContent='This link is invalid, expired or revoked. Ask the office for a new QR code.'
 $('workerExpiry').textContent=''
}
async function workerSync(index=null,done=null,actual=null){
 const change=index!==null
 if(workerBusy||(!change&&workerReading))return
 if(change){$('qtyForm').inert=true;workerBusy=true;workerVersion++;$('workerTasks').inert=true;$('workerMessage').textContent='Saving…'}
 else workerReading=true
 const version=workerVersion
 try{
  const {data:row,error}=actual!==null?await client.rpc('dofu_quantity',{p_token:pickupToken,p_index:index,p_qty:actual}):await client.rpc('dofu_check',{p_token:pickupToken,p_index:index,p_done:done})
  if(version!==workerVersion)return
  if(error)throw error
  if(!row)return workerClosed()
  $('workerHint').hidden=false
  $('workerProgress').textContent=progressText(row.items)
  workerItems=row.items
  if(change)$('qtyDialog').close()
  const content=taskRows(row.items,true)
  if(change||$('workerTasks').dataset.version!==JSON.stringify(row.items)){
   $('workerTasks').innerHTML=content
   $('workerTasks').dataset.version=JSON.stringify(row.items)
  }
  $('workerExpiry').textContent='Expires '+localTime(row.expires)
  $('workerMessage').textContent=change?'Saved':''
 }catch{
  if(version!==workerVersion)return
  if(change)$('qtyDialog').close()
  $('workerMessage').textContent=change?'Save not confirmed. Reconnecting…':'Unable to connect. Retrying…'
  $('workerTasks').replaceChildren()
  delete $('workerTasks').dataset.version
 }finally{
  if(change){$('qtyForm').inert=false;workerBusy=false;$('workerTasks').inert=false}else workerReading=false
 }
}
async function workerStart(){
 $('loading').hidden=true
 $('workerPage').hidden=false
 if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(pickupToken))return workerClosed()
 $('workerMessage').textContent='Loading checklist…'
 $('workerTasks').onchange=e=>{
  const index=Number(e.target.dataset.index)
  workerSync(index,null,e.target.checked?Number(workerItems[index].qty):0)
 }
 $('workerTasks').onclick=e=>{
  const button=e.target.closest('button[data-edit]')
  if(button)editActual(Number(button.dataset.edit))
 }
 await workerSync()
}
window.addEventListener('hashchange',()=>location.reload())
setInterval(()=>{if(!document.hidden){if(workerMode)workerSync();else pollAdmin()}},5000)
