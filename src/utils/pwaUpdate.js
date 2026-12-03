// An update must not reload an open record editor, and only reload once after
// the new worker actually controls the page. No forced activation on discovery.
export function activateWaitingWorker(registration, {serviceWorker, canReload, reload, onBlocked=()=>{}, onError=()=>{}}) {
 const worker=registration?.waiting
 if (!worker || !serviceWorker?.controller) return false
 if (!canReload()) { onBlocked(); return false }
 const previous=serviceWorker.controller
 let settled=false, activationRequested=false
 const cleanup=()=>{serviceWorker.removeEventListener("controllerchange",check);worker.removeEventListener("statechange",check)}
 function check(){
  if(settled||!activationRequested)return
  if(worker.state==="redundant"){settled=true;cleanup();onError();return}
  if(serviceWorker.controller===previous || serviceWorker.controller!==worker)return
  settled=true;cleanup()
  if(canReload())reload()
  else onBlocked()
 }
 serviceWorker.addEventListener("controllerchange",check)
 worker.addEventListener("statechange",check)
 activationRequested=true
 try{worker.postMessage({type:"SKIP_WAITING"});check();return true}
 catch{settled=true;cleanup();onError();return false}
}
