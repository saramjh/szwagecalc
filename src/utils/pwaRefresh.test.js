import {watchWorkerUpdates,UPDATE_INTERVAL_MS,MIN_RESUME_INTERVAL_MS} from './pwaRefresh'
const tick=async ms=>{jest.advanceTimersByTime(ms);for(let i=0;i<8;i++)await Promise.resolve()}
let stops=[]
function setup({waiting=null,installing=null}={}){
 const reg=new EventTarget();Object.assign(reg,{active:{},waiting,installing,update:jest.fn().mockResolvedValue(undefined)})
 const doc=new EventTarget();doc.hidden=false
 const win=new EventTarget();win.setTimeout=setTimeout;win.clearTimeout=clearTimeout
 const nav={onLine:true,serviceWorker:new EventTarget()}
 const stop=watchWorkerUpdates(reg,{doc,win,nav});stops.push(stop)
 const visibility=hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event("visibilitychange"))}
 return {reg,doc,win,nav,stop,visibility,emit:name=>win.dispatchEvent(new Event(name))}
}
beforeEach(()=>{jest.useFakeTimers();jest.setSystemTime(new Date('2026-12-05T00:00:00Z'));stops=[]})
afterEach(()=>{stops.forEach(s=>s());jest.useRealTimers()})
test('existing registration checks hourly, not every focus event',async()=>{
 const x=setup()
 for(let i=0;i<4;i++){await tick(60000);x.emit('focus')}
 expect(x.reg.update).not.toHaveBeenCalled()
 await tick(UPDATE_INTERVAL_MS-240000);expect(x.reg.update).toHaveBeenCalledTimes(1)
})
test('hidden and offline suspend checks; stale resume coalesces focus and visibility',async()=>{
 const x=setup();x.visibility(true);await tick(2*UPDATE_INTERVAL_MS);expect(x.reg.update).not.toHaveBeenCalled()
 x.visibility(false);x.emit('focus');x.emit('pageshow');await tick(0);expect(x.reg.update).toHaveBeenCalledTimes(1)
 x.nav.onLine=false;x.emit('offline');await tick(2*UPDATE_INTERVAL_MS);expect(x.reg.update).toHaveBeenCalledTimes(1)
 x.nav.onLine=true;x.emit('online');await tick(0);expect(x.reg.update).toHaveBeenCalledTimes(2)
})
test('resume after five minutes checks once and failed check stays bounded',async()=>{
 const x=setup();x.reg.update.mockRejectedValue(new Error('offline'));await tick(MIN_RESUME_INTERVAL_MS)
 x.emit('focus');x.emit('pageshow');await tick(0);expect(x.reg.update).toHaveBeenCalledTimes(1)
 await tick(UPDATE_INTERVAL_MS-1);expect(x.reg.update).toHaveBeenCalledTimes(1)
 await tick(1);expect(x.reg.update).toHaveBeenCalledTimes(2)
})
test('waiting worker is not activated or repeatedly downloaded; checks resume on controller change',async()=>{
 const waiting={postMessage:jest.fn()},x=setup({waiting});await tick(UPDATE_INTERVAL_MS);x.emit('focus')
 expect(x.reg.update).not.toHaveBeenCalled();expect(waiting.postMessage).not.toHaveBeenCalled()
 x.reg.waiting=null;x.nav.serviceWorker.dispatchEvent(new Event('controllerchange'));await tick(0)
 expect(x.reg.update).toHaveBeenCalledTimes(1)
})
test('initial installation completion starts update checks; stopping cancels them',async()=>{
 const installing=new EventTarget(),x=setup({installing});await tick(UPDATE_INTERVAL_MS);expect(x.reg.update).not.toHaveBeenCalled()
 x.reg.installing=null;installing.dispatchEvent(new Event('statechange'));await tick(0);expect(x.reg.update).toHaveBeenCalledTimes(1)
 x.stop();await tick(UPDATE_INTERVAL_MS);x.emit('focus');expect(x.reg.update).toHaveBeenCalledTimes(1)
})
