import {makeCalculationSnapshot} from "../../utils/payroll"
import {captureWeeklyPolicy} from "../../utils/weeklyPolicyEvidence"
import {monthlyReportJobs} from "./monthlyReportModel"
import {calculateMonthlyWeeklyAllowance} from "../../utils/weeklyAllowance"

const job=(id,archived=false,extra={})=>({id,job_name:"기본 직업",is_deleted:archived,break_time_enabled:false,...extra})
const jobs=[job("active"),job("archived-empty",true),job("archived-record",true),job("boundary",true,{weekly_allowance_enabled:true}),job("next",true,{weekly_allowance_enabled:true})]
const record=(job_id,date)=>{
 const selected=jobs.find(j=>j.id===job_id)
 const snapshot=makeCalculationSnapshot({date,start:"09:00",end:"18:00",job:selected,rate:10000,rateId:"r",wageType:"hourly",baseWage:90000})
 return {job_id,date,start_time:"09:00",end_time:"18:00",daily_wage:90000,meal_allowance:0,wage_type:"hourly",calculation_snapshot:{...snapshot,basis_job_id:job_id,weekly_policy:captureWeeklyPolicy({job:selected,recordDate:date,today:date})}}
}
const ids=list=>list.map(j=>j.id)
test("active jobs remain; archived identities with the same name are selected by id, not name",()=>{
 const records=[record("archived-record","2026-12-02")]
 expect(ids(monthlyReportJobs(jobs,"2026-12",records,{jobAllowances:[]}))).toEqual(["active","archived-record"])
 expect(ids(monthlyReportJobs(jobs,"2027-01",[],{jobAllowances:[]}))).toEqual(["active"])
})
test("prior-month shifts retain only an archived job with positive allowance attributed to the selected month",()=>{
 const records=[record("boundary","2027-01-29"),record("boundary","2027-01-30"),record("boundary","2027-01-31"),record("next","2027-02-26"),record("next","2027-02-27"),record("next","2027-02-28")]
 // Jan 2027 ends on a Sunday; use April 2027 (Thursday) for an actual cross-month week.
 const cross=[record("boundary","2027-04-28"),record("boundary","2027-04-29"),record("boundary","2027-04-30"),record("next","2027-05-31"),record("next","2027-06-01")]
 const summary=calculateMonthlyWeeklyAllowance(cross,jobs,"2027-05-01")
 expect(summary.jobAllowances).toEqual([expect.objectContaining({jobId:"boundary",totalAmount:90000})])
 expect(ids(monthlyReportJobs(jobs,"2027-05",[],summary))).toEqual(["active","boundary"])
 expect(calculateMonthlyWeeklyAllowance(records,jobs,"2027-03-01").totalAllowance).toBe(0)
})
test("fixture payment-only evidence is preserved but does not change production projection",()=>{
 const list=[...jobs,job("receipt",true,{wage_receipts:{"2026-12":{}}}),job("estimate",true,{payment_estimates:{"2026-12":{}}}),job("other-month",true,{payment_estimates:{"2026-11":{}}})]
 const result={status:"ready",rows:[{jobId:"archived-record"}]}
 expect(ids(monthlyReportJobs(list,"2026-12",[],{jobAllowances:[]},result,true))).toEqual(["active","archived-record","receipt","estimate"])
 expect(ids(monthlyReportJobs(list,"2026-12",[],{jobAllowances:[]},result,false))).toEqual(["active"])
})
test("fixture receipt error keeps history accessible rather than hiding potentially relevant entries",()=>{
 expect(monthlyReportJobs(jobs,"2026-12",[],{jobAllowances:[]},{status:"error"},true)).toEqual(jobs)
})

test("archived job with preceding-month attendance conflict remains selectable for review",()=>{
 const absent={job_id:"boundary",date:"2027-04-30",wage_type:"daily",is_unexcused_absence:true,daily_wage:0}
 const cross=[record("boundary","2027-04-29"),record("boundary","2027-04-30"),absent]
 const summary=calculateMonthlyWeeklyAllowance(cross,jobs,"2027-05-01")
 expect(summary.attendanceReviewWeeks).toMatchObject([{weekStart:"2027-04-26",jobs:[{jobId:"boundary",dates:["2027-04-30"]}]}])
 expect(ids(monthlyReportJobs(jobs,"2027-05",[],summary))).toEqual(["active","boundary"])
})
