let boardRevision=0,liveConnected=false,boardLoaded=false,lastBoard='',boardFailed=false
function feedStatus(){
 $('feedStatus').textContent=boardFailed?'Updates delayed · retrying':!boardLoaded?'Checking for updates…':
 (!lastBoard?'No active pickup lists':liveConnected?'Live updates':'Refreshing periodically')
}
function renderRuns(rows){
 const runs=$('workerRuns')
 const signature=rows.length?JSON.stringify(rows):''
 if(signature===lastBoard)return
 lastBoard=signature
 const expanded=new Set([...runs.querySelectorAll('details[open]')].map(el=>el.dataset.id))
 runs.replaceChildren()
 for(const row of rows){
  const items=row.items
  const full=items.filter(t=>remaining(t)===0).length
  const state=full===items.length?'all':items.some(t=>bought(t)>0)?'some':'none'
  const status={all:'All purchased',some:'Partly purchased',none:'Not yet purchased'}[state]
  const run=document.createElement('div')
  run.className='run'
  run.innerHTML=`<div class="runHead"><div><b>${esc(row.worker)}</b><small>${localTime(row.created)}</small></div><span class="runState ${state}">${status}</span></div>`
  const line=t=>{
   const left=remaining(t)
   return `<div class="runItem"><b>${esc(t.item)}</b><span>${bought(t)} of ${Number(t.qty)} bought</span>${left?'<em>'+left+' remaining</em>':'<span class="complete">✓ Complete</span>'}</div>`
  }
  const sorted=[...items].sort((a,b)=>Number(remaining(a)===0)-Number(remaining(b)===0))
  run.insertAdjacentHTML('beforeend',sorted.slice(0,3).map(line).join(''))
  if(items.length>3){
   const more=document.createElement('details')
   more.dataset.id=row.created
   more.open=expanded.has(row.created)
   more.innerHTML='<summary>More materials ('+(items.length-3)+')</summary>'+sorted.slice(3).map(line).join('')
   run.append(more)
  }
  const foot=document.createElement('div')
  foot.className='runFoot'
  foot.innerHTML='<small>'+full+' of '+items.length+' materials complete</small><button>View list</button>'
  foot.querySelector('button').onclick=()=>{lists.showModal();showList(row)}
  run.append(foot)
  runs.append(run)
 }
}
async function syncBoard(){
 const version=++boardRevision
 try{
  const {data:rows,error}=await client.from('dofu_pickups').select('*').eq('owner',uid).eq('revoked',false).gt('expires',new Date().toISOString()).order('created',{ascending:false})
  if(version!==boardRevision)return
  if(error)throw error
  boardFailed=false
  boardLoaded=true
  renderRuns(rows)
  const detail=rows.find(r=>r.token===currentList?.token)
  if(detail&&lists.open)drawAdmin(detail)
  else if(currentList&&lists.open&&!currentList.revoked)pollAdmin()
 }catch{if(version===boardRevision)boardFailed=true}
 feedStatus()
}
function startBoard(){
 const update=()=>{syncBoard();if(lists.open&&!$('listHome').hidden)listHomeView()}
 client.channel('worker-progress').on('postgres_changes',{event:'*',schema:'public',table:'dofu_pickups',filter:'owner=eq.'+uid},update).subscribe(state=>{
  liveConnected=state==='SUBSCRIBED'
  feedStatus()
  if(liveConnected)syncBoard()
 })
 syncBoard()
 window.addEventListener('online',syncBoard)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncBoard()})
 let lastCheck=Date.now()
 setInterval(()=>{
  if(!document.hidden&&Date.now()-lastCheck>=(liveConnected&&!boardFailed?30000:5000)){
   lastCheck=Date.now()
   syncBoard()
  }
 },5000)
}

