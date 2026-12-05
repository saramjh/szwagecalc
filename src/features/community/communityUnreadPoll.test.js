import {createUnreadPoll,COMMUNITY_POLL_MS,WORKSPACE_POLL_MS} from "./communityUnreadPoll"

const account="00000000-0000-0000-0000-0000000000a1"
const tick=async ms=>{jest.advanceTimersByTime(ms);for(let i=0;i<12;i++)await Promise.resolve()}
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}}
let controllers=[]
function setup({route="calendar",user=account,read=jest.fn().mockResolvedValue(2),shared}={}){
 const doc=new EventTarget();doc.hidden=false
 const win=new EventTarget();win.setTimeout=setTimeout;win.clearTimeout=clearTimeout
 const nav={onLine:true,...(shared?{locks:shared.locks}:{})}
 if(shared)win.BroadcastChannel=shared.Channel
 const count=jest.fn()
 const poll=createUnreadPoll({account:user,read,onCount:count,initialRoute:route,win,doc,nav})
 controllers.push(poll)
 return {doc,win,nav,poll,read,count,signal:name=>win.dispatchEvent(new Event(name)),visibility:hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event("visibilitychange"))}}
}
function sharedBrowser(){
 const channels=new Set(),held=new Set()
 class Channel{
  constructor(key){this.key=key;channels.add(this)}
  postMessage(data){for(const other of channels)if(other!==this&&other.key===this.key)other.onmessage?.({data})}
  close(){channels.delete(this)}
 }
 return {Channel,locks:{request:jest.fn(async(key,options,fn)=>{
  if(held.has(key))return fn(null)
  held.add(key);try{return await fn({name:key})}finally{held.delete(key)}
 })}}
}
beforeEach(()=>{jest.useFakeTimers();jest.setSystemTime(new Date("2026-12-05T00:00:00Z"));controllers=[]})
afterEach(()=>{controllers.forEach(c=>c.stop());jest.useRealTimers()})

test("workspace cadence is five minutes; route churn does not cause new reads",async()=>{
 const x=setup();await tick(0);expect(x.read).toHaveBeenCalledTimes(1)
 for(const route of ["payroll","analytics","rights","rights/minimum-wage","calendar"])x.poll.setRoute(route)
 for(let i=0;i<4;i++)await tick(60000)
 expect(x.read).toHaveBeenCalledTimes(1)
 await tick(60000);expect(x.read).toHaveBeenCalledTimes(2)
})
test("entering community refreshes stale count; within-community navigation does not",async()=>{
 const x=setup();await tick(0);await tick(45000)
 x.poll.setRoute("community");await tick(0);expect(x.read).toHaveBeenCalledTimes(2)
 x.poll.setRoute("community/mine");x.poll.setRoute("community/activity");await tick(0);expect(x.read).toHaveBeenCalledTimes(2)
 await tick(COMMUNITY_POLL_MS);expect(x.read).toHaveBeenCalledTimes(3)
 x.poll.setRoute("calendar");await tick(COMMUNITY_POLL_MS);expect(x.read).toHaveBeenCalledTimes(3)
 await tick(WORKSPACE_POLL_MS-COMMUNITY_POLL_MS);expect(x.read).toHaveBeenCalledTimes(4)
})
test("focus/visibility burst is coalesced; hidden and offline never poll",async()=>{
 const x=setup();await tick(0)
 x.visibility(true);await tick(2*WORKSPACE_POLL_MS);expect(x.read).toHaveBeenCalledTimes(1)
 x.visibility(false);x.signal("focus");x.signal("focus");await tick(0);expect(x.read).toHaveBeenCalledTimes(2)
 x.signal("focus");await tick(0);expect(x.read).toHaveBeenCalledTimes(2)
 x.nav.onLine=false;x.signal("offline");await tick(2*WORKSPACE_POLL_MS);expect(x.read).toHaveBeenCalledTimes(2)
 x.nav.onLine=true;x.signal("online");await tick(0);expect(x.read).toHaveBeenCalledTimes(3)
})
test("successful read invalidation debounces and refreshes without waiting five minutes",async()=>{
 const x=setup();await tick(0);x.read.mockResolvedValue(0)
 x.signal("sigub-community-activity");x.signal("sigub-community-activity");await tick(499);expect(x.read).toHaveBeenCalledTimes(1)
 await tick(1);expect(x.read).toHaveBeenCalledTimes(2);expect(x.count).toHaveBeenLastCalledWith(0)
})
test("inflight request is single-flight; pre-read invalidation discards stale result",async()=>{
 const old=deferred(),read=jest.fn().mockReturnValueOnce(old.promise).mockResolvedValue(0)
 const x=setup({read});await tick(0);await tick(1000);x.signal("sigub-community-activity");x.signal("focus")
 await tick(60000);expect(read).toHaveBeenCalledTimes(1)
 old.resolve(9);await tick(0);expect(x.count).not.toHaveBeenCalled()
 await tick(0);expect(read).toHaveBeenCalledTimes(2);expect(x.count).toHaveBeenLastCalledWith(0)
})
test("failure retains previous count; retries back off even on focus",async()=>{
 const read=jest.fn().mockResolvedValueOnce(4).mockRejectedValue(new Error("network"))
 const x=setup({route:"community",read});await tick(0);await tick(60000)
 expect(x.count).toHaveBeenLastCalledWith(4);expect(read).toHaveBeenCalledTimes(2)
 await tick(30000);x.signal("focus");await tick(0);expect(read).toHaveBeenCalledTimes(2)
 await tick(30000);expect(read).toHaveBeenCalledTimes(3)
 await tick(119999);expect(read).toHaveBeenCalledTimes(3)
 read.mockResolvedValue(1);await tick(1);expect(read).toHaveBeenCalledTimes(4);expect(x.count).toHaveBeenLastCalledWith(1)
})
test("stop cancels timer and ignores old account's late result",async()=>{
 const late=deferred(),x=setup({read:jest.fn().mockReturnValue(late.promise)});await tick(0);x.poll.stop()
 const y=setup({user:"00000000-0000-0000-0000-0000000000a2"});await tick(0);late.resolve(7);await tick(0)
 expect(x.count).not.toHaveBeenCalled();expect(y.count).toHaveBeenLastCalledWith(2)
 x.signal("focus");await tick(60000);expect(x.read).toHaveBeenCalledTimes(1)
})
test("same-account tabs share count and avoid concurrent periodic RPCs",async()=>{
 const shared=sharedBrowser(),late=deferred()
 const a=setup({route:"community",shared,read:jest.fn().mockReturnValueOnce(late.promise).mockResolvedValue(3)})
 const b=setup({route:"community",shared})
 await tick(0);expect(a.read.mock.calls.length+b.read.mock.calls.length).toBe(1)
 late.resolve(4);await tick(0);expect(a.count).toHaveBeenLastCalledWith(4);expect(b.count).toHaveBeenLastCalledWith(4)
 await tick(60000);expect(a.read.mock.calls.length+b.read.mock.calls.length).toBe(2)
})
test("cross-tab invalidation clears stale badge without cross-account sharing",async()=>{
 const shared=sharedBrowser(),a=setup({shared}),b=setup({shared}),c=setup({shared,user:"00000000-0000-0000-0000-0000000000a2",read:jest.fn().mockResolvedValue(8)})
 await tick(0);expect(c.count).toHaveBeenLastCalledWith(8)
 await tick(1000);a.read.mockResolvedValue(0);b.read.mockResolvedValue(0);a.signal("sigub-community-activity");await tick(500)
 expect(a.count).toHaveBeenLastCalledWith(0);expect(b.count).toHaveBeenLastCalledWith(0);expect(c.count).toHaveBeenLastCalledWith(8)
 expect(a.read.mock.calls.length+b.read.mock.calls.length).toBe(2);expect(c.read).toHaveBeenCalledTimes(1)
})
test("browser lock API failure falls back without retry storm",async()=>{
 const shared=sharedBrowser();shared.locks.request.mockRejectedValue(new Error("unsupported"))
 const x=setup({shared});await tick(0);expect(x.read).toHaveBeenCalledTimes(1)
 await tick(WORKSPACE_POLL_MS);expect(x.read).toHaveBeenCalledTimes(2)
 expect(shared.locks.request).toHaveBeenCalledTimes(1)
})
