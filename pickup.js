const lists=$('lists'),builder=$('listBuilder')
let candidates=[],currentList=null,requestId=0,shareUrl='',workerBusy=false,workerReading=false,workerVersion=0
const progressText=items=>items.filter(t=>t.done).length+' of '+items.length+' purchased'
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
}
function taskRows(items,editable){
 return items.map((t,i)=>'<label class="task'+(t.done?' done':'')+'">'+(editable?'<input type="checkbox" data-index="'+i+'" '+(t.done?'checked':'')+'>':(t.done?'✓':'○'))+'<span>'+esc(t.item)+'</span><strong>Qty '+esc(t.qty)+'</strong></label>').join('')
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
 $('workerTasks').replaceChildren()
 $('workerHint').hidden=true
 $('workerProgress').textContent='List unavailable'
 $('workerMessage').textContent='This link is invalid, expired or revoked. Ask the office for a new QR code.'
 $('workerExpiry').textContent=''
}
async function workerSync(index=null,done=null){
 const change=index!==null
 if(workerBusy||(!change&&workerReading))return
 if(change){workerBusy=true;workerVersion++;$('workerTasks').inert=true;$('workerMessage').textContent='Saving…'}
 else workerReading=true
 const version=workerVersion
 try{
  const {data:row,error}=await client.rpc('dofu_check',{p_token:pickupToken,p_index:index,p_done:done})
  if(version!==workerVersion)return
  if(error)throw error
  if(!row)return workerClosed()
  $('workerHint').hidden=false
  $('workerProgress').textContent=progressText(row.items)
  const content=taskRows(row.items,true)
  if(change||$('workerTasks').dataset.version!==JSON.stringify(row.items)){
   $('workerTasks').innerHTML=content
   $('workerTasks').dataset.version=JSON.stringify(row.items)
  }
  $('workerExpiry').textContent='Expires '+localTime(row.expires)
  $('workerMessage').textContent=change?'Saved':''
 }catch{
  if(version!==workerVersion)return
  $('workerMessage').textContent=change?'Save not confirmed. Reconnecting…':'Unable to connect. Retrying…'
  $('workerTasks').replaceChildren()
  delete $('workerTasks').dataset.version
 }finally{
  if(change){workerBusy=false;$('workerTasks').inert=false}else workerReading=false
 }
}
async function workerStart(){
 $('loading').hidden=true
 $('workerPage').hidden=false
 if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(pickupToken))return workerClosed()
 $('workerMessage').textContent='Loading checklist…'
 $('workerTasks').onchange=e=>workerSync(Number(e.target.dataset.index),e.target.checked)
 await workerSync()
}
window.addEventListener('hashchange',()=>location.reload())
setInterval(()=>{if(!document.hidden){if(workerMode)workerSync();else pollAdmin()}},5000)
