import {activateWaitingWorker} from './pwaUpdate'
function fixture(){
 const serviceWorker=new EventTarget(),worker=new EventTarget()
 worker.state="installed";worker.postMessage=jest.fn()
 serviceWorker.controller={old:true}
 const reload=jest.fn(),onBlocked=jest.fn(),onError=jest.fn()
 let ready=true
 return {worker,serviceWorker,reload,onBlocked,onError,setReady:v=>ready=v,run:()=>activateWaitingWorker({waiting:worker},{serviceWorker,reload,onBlocked,onError,canReload:()=>ready})}
}
test("does not activate during an open editor",()=>{
 const f=fixture();f.setReady(false);expect(f.run()).toBe(false);expect(f.worker.postMessage).not.toHaveBeenCalled();expect(f.onBlocked).toHaveBeenCalledTimes(1)
})
test("does not reload before controllerchange and reloads once",()=>{
 const f=fixture();expect(f.run()).toBe(true);f.worker.state="activated";f.worker.dispatchEvent(new Event("statechange"));expect(f.reload).not.toHaveBeenCalled()
 f.serviceWorker.controller=f.worker;f.serviceWorker.dispatchEvent(new Event("controllerchange"));f.serviceWorker.dispatchEvent(new Event("controllerchange"));expect(f.reload).toHaveBeenCalledTimes(1)
})
test("does not reload if editor opened during activation",()=>{
 const f=fixture();f.run();f.setReady(false);f.serviceWorker.controller=f.worker;f.serviceWorker.dispatchEvent(new Event("controllerchange"));expect(f.reload).not.toHaveBeenCalled();expect(f.onBlocked).toHaveBeenCalledTimes(1)
})
test("redundant worker does not trigger reload",()=>{
 const f=fixture();f.run();f.worker.state="redundant";f.worker.dispatchEvent(new Event("statechange"));expect(f.onError).toHaveBeenCalledTimes(1);expect(f.reload).not.toHaveBeenCalled()
})
