import {loadNoviceSnapshot,normalizePending,saveServerPending,deleteServerPending,markServerGuide,saveMissingServerRate,saveServerFacts,inspectServerPending,reviewServerPending,commitServerPending} from "./noviceServer"
jest.mock("../../supabaseClient",()=>({supabase:{}}))
const u="10000000-0000-4000-8000-000000000001",v="10000000-0000-4000-8000-000000000002",j="20000000-0000-4000-8000-000000000001",id="50000000-0000-4000-8000-000000000001",confirm="60000000-0000-4000-8000-000000000001"
const raw={id,user_id:u,job_id:j,date:"2026-12-23",start_time:"09:00:00",end_time:"13:00:00",revision:1}
const snapshot=normalizePending(raw,u)
function reader(tables){
 const calls=[]
 const client={from:table=>{let range=null,limit=null,idFilter=null;const chain={
  select:()=>chain,eq:(k,val)=>{if(k==="user_id")idFilter=val;return chain},order:()=>chain,range:(a,b)=>{range=[a,b];return chain},limit:n=>{limit=n;return chain},
  then:(resolve,reject)=>{calls.push({table,idFilter,range,limit});const rows=tables[table]||[];return Promise.resolve({data:range?rows.slice(range[0],range[1]+1):limit!=null?rows.slice(0,limit):rows,error:null}).then(resolve,reject)}
 };return chain}}
 return {client,calls}
}
test("read snapshot verifies ownership, all history existence and per-job fact kind",async()=>{
 const {client,calls}=reader({sigub_pending_work:[raw],sigub_job_facts:[{user_id:u,job_id:j,kind:"rest",revision:1,effective_date:raw.date,value:{enabled:false,paid:false,policies:[]}},{user_id:u,job_id:j,kind:"weekly",revision:1,effective_date:raw.date,value:{enabled:true,minHours:15}}],sigub_onboarding_state:[{user_id:u,seen:true,paused_step:"tour-calendar"}],work_records:[{id:"prior"}]})
 const out=await loadNoviceSnapshot(client,u)
 expect(out).toMatchObject({enrolled:true,hasPaid:true,seen:true,pausedStep:"tour-calendar",pending:[{minutes:240,job_id:j}]})
 expect(out.jobs[j].jobSettingsHistory).toHaveLength(2)
 expect(calls.every(c=>c.idFilter===u)).toBe(true)
 const cross=reader({sigub_pending_work:[{...raw,user_id:v}]})
 await expect(loadNoviceSnapshot(cross.client,u)).rejects.toThrow("pending response invalid")
})
test("paged read cannot silently drop 251st record",async()=>{
 const rows=Array.from({length:251},(_,i)=>({...raw,id:"50000000-0000-4000-8000-"+String(i+1).padStart(12,"0")}))
 const {client,calls}=reader({sigub_pending_work:rows})
 expect((await loadNoviceSnapshot(client,u)).pending).toHaveLength(251)
 expect(calls.filter(c=>c.table==="sigub_pending_work").map(c=>c.range)).toEqual([[0,249],[250,499]])
})
test("owner derived by RPC and response scoped to requested saved row",async()=>{
 const client={rpc:jest.fn().mockResolvedValue({data:raw,error:null})}
 await expect(saveServerPending(client,u,j,snapshot,0)).resolves.toEqual(snapshot)
 expect(client.rpc).toHaveBeenCalledWith("sigub_save_pending",{p_job:j,p_id:id,p_date:raw.date,p_start:"09:00",p_end:"13:00",p_expected:0})
 client.rpc.mockResolvedValue({data:{...raw,user_id:v},error:null})
 await expect(saveServerPending(client,u,j,snapshot)).rejects.toThrow("pending response invalid")
 client.rpc.mockResolvedValue({data:true,error:null})
 await deleteServerPending(client,j,snapshot)
 expect(client.rpc).toHaveBeenLastCalledWith("sigub_delete_pending",{p_job:j,p_id:id,p_expected:1})
 await markServerGuide(client,"tour-calendar")
 expect(client.rpc).toHaveBeenLastCalledWith("sigub_mark_onboarding",{p_paused:"tour-calendar"})
})
test("atomic review selection validates returned identity and commits only original review confirmation",async()=>{
 const fields={[id]:{kind:"deduct",minutes:30}},period={start:"2026-12-01",end:"2026-12-31"},rate={id:"r",amount:12000,effective:"2026-12-01",end:null}
 expect(inspectServerPending([snapshot],{[j]:[rate]},fields)[0]).toMatchObject({status:"ready",gross:42000})
 expect(inspectServerPending([snapshot],{[j]:[rate]},{} )[0].status).toBe("deduction-unknown")
 const review={job:j,rows:[{id,gross:42000}]}
 const client={rpc:jest.fn().mockResolvedValue({data:review,error:null})}
 await expect(reviewServerPending(client,j,period,[id],fields)).resolves.toBe(review)
 expect(client.rpc).toHaveBeenCalledWith("sigub_review_pending",{p_job:j,p_start:period.start,p_end:period.end,p_choices:[{id,minutes:30}]})
 client.rpc.mockResolvedValue({data:{finalIds:[id],replay:false},error:null})
 await expect(commitServerPending(client,j,review,confirm)).resolves.toMatchObject({receipt:{finalIds:[id]}})
 client.rpc.mockResolvedValue({data:{finalIds:[v]},error:null})
 await expect(commitServerPending(client,j,review,confirm)).rejects.toThrow("commit receipt invalid")
})
test("dated fact batch and missing rate confirmation carry validated values only",async()=>{
 const client={rpc:jest.fn().mockResolvedValue({data:{rest:2,weekly:1},error:null})}
 const changes=[{kind:"rest",expected:1,value:{enabled:false,paid:false,policies:[]}},{kind:"weekly",expected:0,value:{enabled:true,minHours:15}}]
 await expect(saveServerFacts(client,j,raw.date,changes)).resolves.toEqual({rest:2,weekly:1})
 expect(client.rpc).toHaveBeenCalledWith("sigub_append_job_facts",{p_job:j,p_effective:raw.date,p_changes:changes})
 client.rpc.mockResolvedValue({data:{success:true},error:null})
 await expect(saveMissingServerRate(client,j,raw.date,raw.date,12000)).resolves.toBe(true)
 expect(client.rpc).toHaveBeenCalledWith("sigub_save_missing_rate",{p_job:j,p_record_date:raw.date,p_effective:raw.date,p_rate:12000})
})
