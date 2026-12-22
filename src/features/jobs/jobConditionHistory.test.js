import {prepareConditionSettings,queryConditionForDate,queryConditionHead,appendConditionRevision,combineDatedJob} from "./jobConditionHistory"
import {buildRecord} from "../records/recordModel"
import {readWeeklyPolicy} from "../../utils/weeklyPolicyEvidence"
import {calculateWeeklyAllowance} from "../../utils/weeklyAllowance"
const policy={break_enabled:true,break_paid:false,break_policies:[{minHours:4,maxHours:8,breakMinutes:30},{minHours:8,maxHours:24,breakMinutes:60}],weekly_enabled:true,weekly_min_hours:15}
const row={...policy,revision:3,effective_date:"2026-12-10"}
function mock({data=[],error=null}={}){
 const q={then(resolve){resolve({data,error})}}
 for(const m of ["select","eq","lte","order","limit"])q[m]=jest.fn(()=>q)
 return {q,client:{from:jest.fn(()=>q),rpc:jest.fn()}}
}
test("effective lookup is strictly owner/job/date scoped and resolves latest date then same-day revision",async()=>{
 const {q,client}=mock({data:[row]})
 await expect(queryConditionForDate(client,"owner","job","2026-12-22")).resolves.toMatchObject({status:"ready",value:{revision:3,effective_date:"2026-12-10"}})
 expect(q.eq.mock.calls).toEqual([["user_id","owner"],["job_id","job"]]);expect(q.lte).toHaveBeenCalledWith("effective_date","2026-12-22")
 expect(q.order.mock.calls).toEqual([["effective_date",{ascending:false}],["revision",{ascending:false}]]);expect(q.limit).toHaveBeenCalledWith(1)
})
test("no effective basis, invalid or denied history are separate, without fallback to live job",async()=>{
 await expect(queryConditionForDate(mock().client,"owner","job","2026-12-07")).resolves.toEqual({status:"unknown",value:null})
 await expect(queryConditionForDate(mock({data:[row]}).client,"owner","job","2026-12-07")).rejects.toThrow("condition row invalid")
 await expect(queryConditionForDate(mock({error:new Error("offline")}).client,"owner","job","2026-12-11")).rejects.toThrow("offline")
 await expect(queryConditionForDate(mock().client,"owner","job","2026-02-29")).rejects.toThrow("scope required")
})
test("condition rules reject overlap, implicit types, a full-span break and inconsistent disabled settings",()=>{
 expect(prepareConditionSettings(policy)).toEqual(policy)
 for(const tiers of [[{minHours:4,maxHours:10,breakMinutes:30},{minHours:8,maxHours:12,breakMinutes:60}],[{minHours:1,maxHours:4,breakMinutes:60}],[{minHours:"4",maxHours:8,breakMinutes:30}],[]])
  expect(prepareConditionSettings({...policy,break_policies:tiers})).toBeNull()
 expect(prepareConditionSettings({...policy,break_enabled:false})).toBeNull()
 expect(prepareConditionSettings({...policy,break_enabled:false,break_policies:[]})).not.toBeNull()
})
test("writes use compare-and-swap revision with no owner field in RPC parameters",async()=>{
 const {client}=mock();client.rpc.mockResolvedValue({data:4,error:null})
 await expect(appendConditionRevision(client,{jobId:"job",effectiveDate:"2026-12-10",expectedRevision:3,settings:policy})).resolves.toBe(4)
 expect(client.rpc).toHaveBeenCalledWith("append_job_conditions",{p_job:"job",p_effective:"2026-12-10",p_expected_revision:3,p_break_enabled:true,p_break_paid:false,p_break_policies:policy.break_policies,p_weekly_enabled:true,p_weekly_min:15})
 client.rpc.mockResolvedValue({data:null,error:{code:"40001"}})
 await expect(appendConditionRevision(client,{jobId:"job",effectiveDate:"2026-12-10",expectedRevision:3,settings:policy})).rejects.toEqual({code:"40001"})
})
test("explicit historical 8-12 policy remains exact, not widened by legacy default normalization",()=>{
 const custom={...row,break_policies:[{minHours:4,maxHours:8,breakMinutes:30},{minHours:8,maxHours:12,breakMinutes:60}]}
 const job=combineDatedJob({id:"job",break_time_enabled:false},custom)
 const d="2026-12-22", ref={version:1,revision:3,effective_date:"2026-12-10"}
 const {record}=buildRecord({wageType:"hourly",userId:"owner",selectedJobId:"job",recordDate:d,startTime:"08:00",endTime:"21:00",effectiveStart:"08:00",effectiveEnd:"21:00",
  calculationJob:job,appliedRate:10000,appliedRateId:"rate",mealAllowance:0,preserveWage:false,conditionRef:ref,
  weeklyPolicy:{...ref,source:"effective_job_revision",enabled:true,minimum_hours:15}})
 expect(record.daily_wage).toBe(130000)
 expect(record.calculation_snapshot).toMatchObject({version:1,policy:{break_time_policy_explicit:true,break_time_policies:custom.break_policies},condition_history:ref,estimated_break_minutes:0})
 expect(readWeeklyPolicy(record)).toMatchObject({revision:3,minimum_hours:15})
 // A future or wrong-job revision in a saved record is fail-closed.
 expect(readWeeklyPolicy({...record,job_id:"other"})).toBeNull()
 expect(calculateWeeklyAllowance([record],{id:"job",weekly_allowance_enabled:false})).toMatchObject({status:"estimated",totalWorkHours:13,eligible:false})
})
test("head revision for CAS is a separate latest-by-write lookup, not the date lookup",async()=>{
 const {q,client}=mock({data:[row]})
 await expect(queryConditionHead(client,"owner","job")).resolves.toMatchObject({revision:3})
 expect(q.lte).not.toHaveBeenCalled();expect(q.order.mock.calls).toEqual([["revision",{ascending:false}]])
})
