const workerMode=location.hash.startsWith('#pickup='), pickupToken=location.hash.slice(8)
const client=supabase.createClient('https://qsifiulxfcmkuosogrja.supabase.co','sb_publishable_HXuInTIZJirLseW9yXgr5g_fnMbYX36',workerMode?{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'dofu-worker'}}:{})
let uid,writing=false,reading=false,loaded=false
const statusText=t=>$('status').textContent=t
$('auth').onsubmit=async e=>{
 e.preventDefault()
 const credentials=Object.fromEntries(new FormData(e.target))
 $('feedback').textContent='Please wait…'
 const {data:response,error}=await client.auth.signInWithPassword(credentials)
 if(error)$('feedback').textContent=error.message
 else if(response.session)location.reload()
 else $('feedback').textContent='Check your email to confirm your account, then sign in here.'
}
$('logout').onclick=async()=>{const {error}=await client.auth.signOut({scope:'local'});if(error)alert(error.message);else location.reload()}
async function start(){
 const {data:{session}}=await client.auth.getSession()
 if(!session){$('loading').hidden=true;$('login').hidden=false;return}
 uid=session.user.id
 $('account').textContent=session.user.email
 client.auth.onAuthStateChange((event,s)=>{if(!s||s.user.id!==uid)location.reload()})
 client.channel('books').on('postgres_changes',{event:'*',schema:'public',table:'dofu_books',filter:'owner=eq.'+uid},refresh).subscribe(state=>{if(state==='SUBSCRIBED')refresh()})
 startBoard()
 await refresh()
 setInterval(()=>{if(!document.hidden)refresh()},15000)
 window.addEventListener('focus',refresh)
 window.addEventListener('offline',()=>statusText('Offline · reconnect before saving'))
 dialog.addEventListener('close',refresh)
}
async function refresh(){
 if(writing||reading||dialog.open)return
 reading=true
 try{
 let query=client.from('dofu_books').select('*').eq('owner',uid)
 if(raw)query=query.neq('revision',raw)
 const {data:row,error}=await query.maybeSingle()
 if(writing||dialog.open)return
 if(error)throw error
 if(row){data=row.book;raw=row.revision}
 loaded=true;$('loading').hidden=true;$('login').hidden=true;$('app').hidden=false;render();statusText('Synced with Supabase')
 }catch(err){statusText('Sync unavailable · retrying');if(!loaded)$('loadError').hidden=false}
 finally{reading=false}
}
async function save(next){
 if(writing||!loaded)return
 writing=true;statusText('Saving…')
 try{
 const payload={owner:uid,revision:crypto.randomUUID(),book:next}
 const table=client.from('dofu_books')
 const {data:row,error}=await (raw?table.update(payload).eq('owner',uid).eq('revision',raw):table.insert(payload)).select('revision').maybeSingle()
 if(error&&error.code!=='23505')throw error
 if(!row){alert('Another device saved changes. Your change was not saved. Review the updated records and try again.');dialog.close();return}
 raw=row.revision;data=next;dialog.close();render();statusText('Synced with Supabase')
 }catch(err){statusText('Save unconfirmed');alert('Could not confirm save. Check your connection and records before retrying. '+err.message)}
 finally{writing=false;refresh()}
}

