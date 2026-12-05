// One account-scoped scheduler. No persistent unread cache, Realtime connection,
// new RPC or database write. Tabs share only the count and timing, when supported.
export const COMMUNITY_POLL_MS=60000
export const WORKSPACE_POLL_MS=300000
const WAKE_FRESH_MS=30000, CHANGE_DELAY_MS=500, LOCK_RETRY_MS=5000, MAX_BACKOFF_MS=900000
export const isCommunityRoute=route=>/^community(?:\/|$)/.test(route||"")

export function createUnreadPoll({account,read,onCount,initialRoute,win=window,doc=document,nav=navigator,now=Date.now}){
 let active=true,community=isCommunityRoute(initialRoute),timer=null,inFlight=false
 let lastRead=-Infinity,lastAttempt=-Infinity,invalidatedAt=-Infinity,retryAt=-Infinity,failures=0,lockRetryAt=-Infinity,wakeDue=Infinity
 let channel=null,locks=null
 const key="sigub-unread-v1:"+account
 // Both APIs are optional. Without them, each visible tab remains independently bounded.
 try{
  if(typeof win.BroadcastChannel==="function"&&typeof nav.locks?.request==="function"){
   channel=new win.BroadcastChannel(key);locks=nav.locks
  }
 }catch{channel=null;locks=null}
 const visible=()=>active&&!doc.hidden&&nav.onLine!==false
 const interval=()=>community?COMMUNITY_POLL_MS:WORKSPACE_POLL_MS
 const clear=()=>{if(timer!==null){win.clearTimeout(timer);timer=null}}
 const send=message=>{try{channel?.postMessage(message)}catch{/* best-effort local coordination */}}
 const due=()=>Math.max(lastRead<=invalidatedAt?invalidatedAt+CHANGE_DELAY_MS:Math.min(lastRead+interval(),wakeDue),retryAt,lockRetryAt)
 function schedule(){
  clear()
  if(!visible()||inFlight)return
  timer=win.setTimeout(run,Math.max(0,due()-now()))
 }
 function accept(startedAt,count){
  if(!active||startedAt<=invalidatedAt||startedAt<lastRead)return
  lastRead=startedAt;failures=0;retryAt=-Infinity;lockRetryAt=-Infinity;wakeDue=Infinity
  onCount(count)
 }
 async function fetchCount(){
  if(!visible()||due()>now())return
  const startedAt=now();lastAttempt=startedAt
  try{
   const count=await read()
   if(!active)return
   accept(startedAt,count)
   // A pre-invalidation reply must not restore a cleared badge.
   if(startedAt>invalidatedAt)send({type:"result",startedAt,count})
  }catch{
   if(!active)return
   failures+=1;retryAt=now()+Math.min(MAX_BACKOFF_MS,interval()*2**Math.min(failures-1,5))
   // Keep the last confirmed count rather than showing a false zero.
  }
 }
 async function run(){
  clear()
  if(!visible()||inFlight)return
  if(due()>now()){schedule();return}
  inFlight=true
  try{
   if(locks){
    try{
     await locks.request(key,{ifAvailable:true},async lock=>{
      if(!lock){lockRetryAt=now()+LOCK_RETRY_MS;return}
      await fetchCount()
     })
    }catch{
     // Browser feature failure, not a failed RPC. Degrade to bounded single-tab polling.
     locks=null;channel?.close();channel=null;await fetchCount()
    }
   }else await fetchCount()
  }finally{inFlight=false;schedule()}
 }
 function wake(){
  if(!visible()){clear();return}
  // Focus and visibility events often arrive together; skip recent successful reads.
  if(now()-Math.max(lastRead,lastAttempt)>=WAKE_FRESH_MS&&now()>=retryAt){
   wakeDue=now()
  }
  schedule()
 }
 function invalidate(at,broadcast){
  if(!active||at<invalidatedAt)return
  invalidatedAt=at;retryAt=-Infinity;lockRetryAt=-Infinity
  if(broadcast)send({type:"invalidate",at})
  schedule()
 }
 function changed(){invalidate(now(),true)}
 function onMessage(event){
  const m=event.data,t=now()
  if(m?.type==="result"&&Number.isSafeInteger(m.count)&&m.count>=0&&Number.isFinite(m.startedAt)&&m.startedAt<=t&&m.startedAt>=t-MAX_BACKOFF_MS){
   accept(m.startedAt,m.count);schedule()
  }else if(m?.type==="invalidate"&&Number.isFinite(m.at)&&m.at<=t&&m.at>=t-MAX_BACKOFF_MS)invalidate(m.at,false)
 }
 if(channel)channel.onmessage=onMessage
 doc.addEventListener("visibilitychange",wake)
 win.addEventListener("focus",wake);win.addEventListener("online",wake);win.addEventListener("offline",wake)
 win.addEventListener("sigub-community-activity",changed)
 schedule()
 return {
  setRoute(route){
   const next=isCommunityRoute(route)
   if(next===community)return
   community=next
   if(next)wake();else schedule()
  },
  stop(){
   active=false;clear();channel?.close()
   doc.removeEventListener("visibilitychange",wake)
   win.removeEventListener("focus",wake);win.removeEventListener("online",wake);win.removeEventListener("offline",wake)
   win.removeEventListener("sigub-community-activity",changed)
  }
 }
}
