import {buildRecord,previewRecord} from "./recordModel"
import {saveRecord,deleteRecord,setJobAbsence,queryLedgerPresence,observeLedgerPresence} from "./recordRepository"
import {queryEffectiveRate,archiveJob} from "../jobs/jobRepository"
const job={id:"j",break_time_enabled:false}
const input={userId:"u",selectedJobId:"j",recordDate:"2026-12-05",wageType:"hourly",startTime:"22:00",endTime:"06:00",effectiveStart:"22:00",effectiveEnd:"06:00",calculationJob:job,appliedRate:12000,appliedRateId:"r",mealAllowance:2000,notes:"memo",preserveWage:false,fixedDailyWage:0}
test("preview and persistence agree on overnight shift and snapshot",()=>{
 const preview=previewRecord(input)
 const {record}=buildRecord(input)
 expect(preview.dailyWage).toBe(98000)
 expect(record.daily_wage).toBe(preview.dailyWage)
 expect(record.calculation_snapshot).toMatchObject({rate_history_id:"r",base_wage:96000,clock_minutes:480})
})
test("unchanged historical record preserves seconds and omits snapshot update",()=>{
 const {record}=buildRecord({...input,preserveWage:true,preservedWage:123456,recordToEdit:{start_time:"22:00:12",end_time:"06:00:42"}})
 expect(record).toMatchObject({daily_wage:123456,start_time:"22:00:12",end_time:"06:00:42"})
 expect(record).not.toHaveProperty("calculation_snapshot")
})
test("invalid wage and new equal-time snapshot rejected",()=>{
 expect(buildRecord({...input,mealAllowance:-10}).error).toBeTruthy()
 expect(buildRecord({...input,endTime:"22:00",effectiveEnd:"22:00"}).error).toBeTruthy()
})
test("fixed daily wage and no stale recalc warning",()=>{
 expect(previewRecord({...input,wageType:"daily",fixedDailyWage:100000})).toMatchObject({dailyWage:102000,showRecalculationNotice:false})
 expect(previewRecord({...input,endTime:""})).toMatchObject({dailyWage:0,showRecalculationNotice:false,breakTimeWageDiff:{wageDifference:0}})
})
function database(data=[]){
 const q={then(resolve){resolve({data,error:null})}}
 for(const m of ["select","eq","lte","or","order","limit","insert","update","delete","is"])q[m]=jest.fn(()=>q)
 return {client:{from:jest.fn(()=>q)},q}
}
test("save and deletion maintain owner filters; absence removal cannot delete ordinary records",async()=>{
 const {client,q}=database([{id:"absence"}])
 await expect(saveRecord(client,"u","rec",{user_id:"other"})).rejects.toThrow("owner mismatch")
 expect(client.from).not.toHaveBeenCalled()
 await saveRecord(client,"u","rec",{user_id:"u"})
 expect(q.eq.mock.calls).toEqual([["id","rec"],["user_id","u"]])
 q.eq.mockClear()
 await deleteRecord(client,"u","rec")
 expect(q.eq.mock.calls).toEqual([["id","rec"],["user_id","u"]])
 q.eq.mockClear()
 await setJobAbsence(client,"u","j","2026-12-05","job",false)
 expect(q.eq.mock.calls).toEqual([["user_id","u"],["job_id","j"],["date","2026-12-05"],["is_unexcused_absence",true],["daily_wage",0]])
 expect(q.is.mock.calls).toEqual([["start_time",null],["end_time",null],["calculation_snapshot",null]])
 expect(q.or).toHaveBeenCalledWith("meal_allowance.is.null,meal_allowance.eq.0")
 await expect(setJobAbsence(database().client,"u","j","2026-12-05","job",false)).rejects.toThrow("No matching pure absence marker")

})
test("rate ambiguity is never treated as effective and job archive is not physical deletion",async()=>{
 const {client,q}=database([{id:"a",hourly_rate:12000},{id:"b",hourly_rate:13000}])
 expect(await queryEffectiveRate(client,"u","j","2026-12-05")).toEqual({status:"ambiguous",rate:0,rateId:null})
 expect(q.limit).toHaveBeenCalledWith(2)
 q.eq.mockClear()
 await archiveJob(client,"u","j")
 expect(q.update).toHaveBeenCalledWith({is_deleted:true})
 expect(q.eq.mock.calls).toEqual([["id","j"],["user_id","u"]])
 expect(q.delete).not.toHaveBeenCalled()
})

test("ledger presence is owner-scoped and requests only one ID",async()=>{
 const {client,q}=database([{id:"existing"}])
 expect(await queryLedgerPresence(client,"u")).toBe("existing")
 expect(q.select).toHaveBeenCalledWith("id")
 expect(q.eq).toHaveBeenCalledWith("user_id","u")
 expect(q.limit).toHaveBeenCalledWith(1)
 expect(await queryLedgerPresence(database().client,"u")).toBe("empty")
 await expect(queryLedgerPresence(client,null)).rejects.toThrow("Authentication")
})
test("record-specific unpaid break creates a v1 snapshot without altering the job",()=>{
 const job={id:"j",break_time_enabled:false,break_time_paid:true}
 const configured={...job,break_time_enabled:true,break_time_paid:false,break_time_policies:[{minHours:0,maxHours:24,breakMinutes:60}]}
 const {record}=buildRecord({...input,calculationJob:configured,mealAllowance:0})
 expect(record.daily_wage).toBe(84000)
 expect(record.calculation_snapshot).toMatchObject({version:1,break_basis:"configured_policy_not_observed",estimated_break_minutes:60,payable_minutes:420})
 expect(job).toEqual({id:"j",break_time_enabled:false,break_time_paid:true})
})

test("optional ledger observation fails open on error or slow response",async()=>{
 const broken={from(){throw Error("offline")}}
 expect(await observeLedgerPresence(broken,"u")).toBeNull()
 const q={select(){return q},eq(){return q},limit(){return new Promise(()=>{})}}
 jest.useFakeTimers()
 try{
  const pending=observeLedgerPresence({from:()=>q},"u",100)
  jest.advanceTimersByTime(100)
  expect(await pending).toBeNull()
 }finally{jest.useRealTimers()}
})
