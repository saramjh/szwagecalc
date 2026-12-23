import {makeCalculationSnapshot} from "./payroll"
import {captureWeeklyPolicy} from "./weeklyPolicyEvidence"
import {setJobAbsence} from '../features/records/recordRepository'
import {calculateWeeklyAllowance,calculateMonthlyWeeklyAllowance} from './weeklyAllowance'
const job=(id)=>({id,job_name:id,weekly_allowance_enabled:true,weekly_allowance_min_hours:15,break_time_enabled:false})
const rec=(id,date)=>{
 const start='09:00',end='17:00', j=job(id)
 const snapshot=makeCalculationSnapshot({date,start,end,job:j,rate:10000,rateId:'r',wageType:'hourly',baseWage:80000})
 return {job_id:id,wage_type:'hourly',date,start_time:start,end_time:end,daily_wage:80000,meal_allowance:0,
  calculation_snapshot:{...snapshot,basis_job_id:id,weekly_policy:captureWeeklyPolicy({job:j,recordDate:date,today:date})}}
}
test('daily absence marker affects only the matching weekly estimate',async()=>{
 const insert=jest.fn(async()=>({error:null}))
 await setJobAbsence({from:()=>({insert})},'owner','A','2026-12-02','A',true)
 const marker=insert.mock.calls[0][0]
 const records=[rec('A','2026-11-30'),rec('A','2026-12-01')]
 const baseline=calculateWeeklyAllowance(records,job('A'))
 const actual=calculateWeeklyAllowance([...records,marker],job('A'))
 expect(marker).toMatchObject({wage_type:'daily',is_unexcused_absence:true,job_id:'A'})
 expect(baseline).toMatchObject({eligible:true,allowanceAmount:80000})
 expect(actual).toMatchObject({eligible:false,allowanceAmount:0,hasUnexcusedAbsence:true})
 const typeOnlyControl=calculateWeeklyAllowance([...records,{...marker,wage_type:'hourly'}],job('A'))
 expect(typeOnlyControl).toMatchObject({eligible:false,allowanceAmount:0,hasUnexcusedAbsence:true})
})
test('count an eligible week only once even if six jobs qualify',()=>{
 const jobs=['A','B','C','D','E','F'].map(job)
 const result=calculateMonthlyWeeklyAllowance(jobs.flatMap(({id})=>[rec(id,'2026-12-01'),rec(id,'2026-12-02')]),jobs,'2026-12-01')
 expect(result).toMatchObject({eligibleWeeks:1,totalWeeks:4,totalAllowance:480000})
 expect(result.eligibleWeekDetails).toHaveLength(1)
})
test('malformed historical marker plus work or a separate same-day work row is review, not a confirmed exclusion',()=>{
 const A=job('A'),B=job('B')
 const base=[rec('A','2026-11-30'),rec('A','2026-12-01'),rec('B','2026-11-30'),rec('B','2026-12-01')]
 const pure={job_id:'A',wage_type:'daily',date:'2026-12-01',is_unexcused_absence:true,daily_wage:0}
 const mixed=[...base,pure]
 const malformed=[...base,{...pure,date:'2026-12-02',start_time:'09:00',end_time:'17:00',daily_wage:80000}]
 for(const rows of [mixed,malformed]){
  expect(calculateWeeklyAllowance(rows,A)).toMatchObject({eligible:null,allowanceAmount:null,needsAttendanceReview:true,hasUnexcusedAbsence:false,totalWorkHours:16})
  expect(calculateWeeklyAllowance(rows,B)).toMatchObject({eligible:true,allowanceAmount:80000})
  const month=calculateMonthlyWeeklyAllowance(rows,[A,B],'2026-12-01')
  expect(month).toMatchObject({totalAllowance:80000,eligibleWeeks:1,totalWeeks:4,attendanceReviewWeeks:[{weekStart:'2026-11-30',jobs:[{jobId:'A'}]}]})
 }
 const incomeOnly={...rec('A','2026-12-02'),income_only:true,start_time:null,end_time:null}
 expect(calculateWeeklyAllowance([...base,{...pure,date:'2026-12-02'},incomeOnly],A)).toMatchObject({eligible:false,hasUnexcusedAbsence:true})
})

test("monthly report holds only pending job/week and preserves valid other job and other week",()=>{
 const jobs=[job("A"),job("B")]
 const base=[rec("A","2026-12-01"),rec("A","2026-12-02"),rec("B","2026-12-01"),rec("B","2026-12-02"),rec("A","2026-12-08"),rec("A","2026-12-09")]
 const pending=[{job_id:"A",date:"2026-12-03",start:"09:00",minutes:240}]
 const result=calculateMonthlyWeeklyAllowance(base,jobs,"2026-12-01",pending)
 expect(result.totalAllowance).toBe(160000)
 expect(result.pendingWeeks).toMatchObject([{jobId:"A",weekStart:"2026-11-30"}])
 expect(result.eligibleWeekDetails[0].jobAllowances.map(x=>x.jobId)).toEqual(["B"])
 expect(result.eligibleWeekDetails[1].jobAllowances.map(x=>x.jobId)).toEqual(["A"])
})
