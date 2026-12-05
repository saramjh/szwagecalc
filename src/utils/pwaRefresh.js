// Registration itself checks for an update. Subsequent checks are foreground-only,
// coalesced across focus/visibility events, and never activate a waiting worker.
export const UPDATE_INTERVAL_MS=60*60*1000
export const MIN_RESUME_INTERVAL_MS=5*60*1000
export function watchWorkerUpdates(registration,{win=window,doc=document,nav=navigator,now=Date.now}={}){
 let active=true,inFlight=false,timer=null,lastAttempt=now()
 const visible=()=>active&&!doc.hidden&&nav.onLine!==false
 const clear=()=>{if(timer!==null){win.clearTimeout(timer);timer=null}}
 function schedule(){
  clear()
  if(!visible()||inFlight||registration.waiting||registration.installing)return
  timer=win.setTimeout(()=>check(UPDATE_INTERVAL_MS),Math.max(0,lastAttempt+UPDATE_INTERVAL_MS-now()))
 }
 async function check(minAge){
  clear()
  if(!visible()||inFlight||registration.waiting||registration.installing)return
  if(now()-lastAttempt<minAge){schedule();return}
  inFlight=true;lastAttempt=now()
  try{await registration.update()}catch{/* offline and transient fetch failures are non-destructive */}
  finally{inFlight=false;schedule()}
 }
 const resume=()=>{if(visible())check(MIN_RESUME_INTERVAL_MS);else clear()}
 // If installation finishes while waiting, don't lose the next periodic check.
 const observe=()=>{
  const worker=registration.installing
  worker?.addEventListener("statechange",schedule)
 }
 registration.addEventListener("updatefound",observe)
 observe()
 doc.addEventListener("visibilitychange",resume)
 win.addEventListener("focus",resume)
 win.addEventListener("pageshow",resume)
 win.addEventListener("online",resume)
 win.addEventListener("offline",resume)
 nav.serviceWorker?.addEventListener("controllerchange",schedule)
 schedule()
 return ()=>{
  active=false;clear()
  registration.removeEventListener("updatefound",observe)
  doc.removeEventListener("visibilitychange",resume)
  for(const event of ["focus","pageshow","online","offline"])win.removeEventListener(event,resume)
  nav.serviceWorker?.removeEventListener("controllerchange",schedule)
 }
}
