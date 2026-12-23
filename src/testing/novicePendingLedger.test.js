import {addNovicePending,reviseNovicePending,inspectNovicePending,reviewNovicePending,commitNovicePending} from "./novicePendingLedger"
import {createFixtureClient} from "./fixtureClient"
const u="u",job="j",scope={start:"2026-12-01",end:"2026-12-31"}
const rate={id:"rate-now",user_id:u,job_id:job,effective_date:"2026-12-23",hourly_rate:12000,end_date:null}
const row=(id="pending-1",date="2026-12-23",start="09:00",end="13:00")=>({id,date,start,end})
const confirmed={id:"paid-old",user_id:u,job_id:job,date:"2026-12-23",start_time:"14:00",end_time:"18:00",daily_wage:48000,calculation_snapshot:{base_wage:48000}}
const base=()=>({jobs:[{id:job,user_id:u}],hourly_rate_history:[rate],work_records:[confirmed]})
const choice={"pending-1":{kind:"deduct",minutes:30}}
const seeded=()=>addNovicePending(base(),u,job,row())
test("date-specific rate, explicit deduction and unsupported holds",()=>{
 const s=addNovicePending(seeded(),u,job,row("pending-2","2026-12-22"))
 expect(inspectNovicePending(s,u,job)[0].status).toBe("deduction-unknown")
 expect(inspectNovicePending(s,u,job,choice).map(x=>[x.status,x.gross])).toEqual([["ready",42000],["rate-unknown",undefined]])
 expect(inspectNovicePending(s,u,job,{"pending-1":{kind:"deduct",minutes:240}})[0].status).toBe("deduction-invalid")
 expect(inspectNovicePending({...s,hourly_rate_history:[rate,{...rate,id:"conflict"}]},u,job,choice)[0].status).toBe("rate-conflict")
 expect(()=>reviewNovicePending(s,u,job,["pending-1","pending-2"],choice,scope)).toThrow("recheck-selection")
 expect(()=>reviewNovicePending(s,u,job,["pending-1"],choice,{start:"2026-12-24",end:"2026-12-31"})).toThrow("recheck-selection")
})
test("atomic pending promotion leaves confirmed immutable, retains evidence, idempotent, and rejects replay mutation",()=>{
 const s=addNovicePending(seeded(),u,job,row("pending-2","2026-12-22"))
 const review=reviewNovicePending(s,u,job,["pending-1"],choice,scope)
 const committed=commitNovicePending(s,u,job,review,"confirm-1")
 expect(committed.data.work_records[0]).toEqual(confirmed)
 expect(committed.data.work_records[1].daily_wage).toBe(42000)
 expect(committed.data.novice_pending.map(r=>r.id)).toEqual(["pending-2"])
 expect(committed.receipt.origins[0].id).toBe("pending-1")
 expect(committed.data.work_records[1].calculation_snapshot.observed_break_minutes).toBeUndefined()
 const replay=commitNovicePending(committed.data,u,job,review,"confirm-1")
 expect(replay.replay).toBe(true)
 expect(replay.data).toEqual(committed.data)
 expect(()=>commitNovicePending(committed.data,u,job,{...review,ids:["pending-2"]},"confirm-1")).toThrow("replay-conflict")
 expect(()=>commitNovicePending(committed.data,u,job,review,"confirm-2")).toThrow("recheck-selection")
})
test("stale wage or conflicting paid record prevents commit; selection never alters source",()=>{
 const s=seeded(),review=reviewNovicePending(s,u,job,["pending-1"],choice,scope)
 expect(()=>commitNovicePending({...s,hourly_rate_history:[{...rate,hourly_rate:14000}]},u,job,review,"confirm-1")).toThrow("changed-review")
 expect(()=>commitNovicePending({...s,work_records:[...s.work_records,{...confirmed,id:"conflict",start_time:"11:00",end_time:"13:00"}]},u,job,review,"confirm-1")).toThrow("recheck-selection")
 expect(()=>commitNovicePending(s,"different",job,review,"confirm-1")).toThrow("invalid-confirmation")
 expect(()=>commitNovicePending(s,u,job,review,"")).toThrow("invalid-confirmation")
 expect(s.novice_pending.length).toBe(1);expect(s.work_records).toEqual([confirmed])
})
test("fixture storage failure retains all origins and paid rows; retry commits once",async()=>{
 sessionStorage.clear()
 const client=createFixtureClient("novice-preview"),owner="incubator-user"
 await client.auth.signInWithOAuth()
 const {data}=await client.from("jobs").insert([{user_id:owner,job_name:"test job",color:"#0D9488"}]).select()
 const jobId=data[0].id
 await client.rpc("atomic_update_hourly_rate",{p_user_id:owner,p_job_id:jobId,p_new_rate:12000,p_effective_date:"2026-12-23"})
 client.addNovicePending(owner,jobId,row())
 const draft=client.reviewNovicePending(owner,jobId,["pending-1"],choice,scope)
 const key="sigub-fixture-records:novice-preview",start=sessionStorage.getItem(key)
 const original=Storage.prototype.setItem;jest.spyOn(Storage.prototype,"setItem").mockImplementationOnce(()=>{throw Error("storage blocked")})
 expect(()=>client.commitNovicePending(owner,jobId,draft,"confirm-1")).toThrow("storage blocked")
 expect(sessionStorage.getItem(key)).toEqual(start);expect(client.novicePending(owner,jobId).length).toBe(1)
 expect((await client.from("work_records").select()).data).toEqual([])
 Storage.prototype.setItem=original
 expect(client.commitNovicePending(owner,jobId,draft,"confirm-1").replay).toBe(false)
 expect(client.commitNovicePending(owner,jobId,draft,"confirm-1").replay).toBe(true)
 expect(client.novicePending(owner,jobId)).toEqual([])
 expect((await client.from("work_records").select()).data.map(r=>r.daily_wage)).toEqual([42000])
})

test("pending correction is job-scoped, validates overlap and invalidates an old pay review",()=>{
 const s=seeded(),old=reviewNovicePending(s,u,job,["pending-1"],choice,scope)
 expect(()=>reviseNovicePending(s,"other",job,"pending-1",{start:"08:00",end:"12:00"})).toThrow("invalid-scope")
 expect(()=>reviseNovicePending(s,u,job,"pending-1",{start:"14:00",end:"16:00"})).toThrow("overlap")
 const adjusted=reviseNovicePending(s,u,job,"pending-1",{start:"09:00",end:"12:00"})
 expect(adjusted.novice_pending[0]).toMatchObject({minutes:180,job_id:job})
 expect(()=>commitNovicePending(adjusted,u,job,old,"confirm-1")).toThrow("changed-review")
 expect(reviseNovicePending(adjusted,u,job,"pending-1",null).novice_pending).toEqual([])
 expect(s.novice_pending[0].minutes).toBe(240)
 expect(adjusted.work_records).toEqual([confirmed])
})
