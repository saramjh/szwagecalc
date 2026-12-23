import dayjs from "./dayjsUtils"
import {makeCalculationSnapshot} from './payroll'
import {calculateWeeklyAllowance,calculateMonthlyWeeklyAllowance,getCurrentWeekProgress} from './weeklyAllowance'
import {captureWeeklyPolicy,readWeeklyPolicy} from './weeklyPolicyEvidence'
import {buildRecord} from '../features/records/recordModel'
import {summarizeMonthlyRecords,summarizeDailyEvidence} from '../features/reports/monthlyReportModel'
import {buildWorkRecordExportRows} from '../features/reports/workRecordExportModel'
const job={id:'j',weekly_allowance_enabled:true,weekly_allowance_min_hours:15,break_time_enabled:true,break_time_paid:false,break_time_policies:[{minHours:0,maxHours:24,breakMinutes:60}]}
const base=date=>({job_id:job.id,wage_type:'hourly',date,start_time:'09:00',end_time:'18:00',daily_wage:80000,meal_allowance:0})
const record=(date,weeklyJob=job)=>{
 const s=makeCalculationSnapshot({date,start:'09:00',end:'18:00',job,rate:10000,rateId:'rate',wageType:'hourly',baseWage:80000})
 return {...base(date),calculation_snapshot:{...s,basis_job_id:job.id,weekly_policy:captureWeeklyPolicy({job:weeklyJob,recordDate:date,today:date})}}
}
const rows=()=>[record('2026-11-23'),record('2026-11-24')]
test('v1 weekly estimate uses saved weekly and break conditions, not present settings',()=>{
 const history=rows(), before=JSON.stringify(history)
 for(const now of [job,{...job,weekly_allowance_enabled:false,weekly_allowance_min_hours:17,break_time_enabled:false}]){
  expect(calculateWeeklyAllowance(history,now)).toMatchObject({status:'estimated',totalWorkHours:16,allowanceAmount:80000,eligibilityConfirmed:false})
 }
 expect(summarizeMonthlyRecords(history)).toMatchObject({totalGrossIncome:160000,totalBreakMinutes:120})
 expect(JSON.stringify(history)).toBe(before)
})
test('incomplete old snapshot or missing break never pretends zero or eligibility',()=>{
 const history=rows(), old={...history[0],calculation_snapshot:{...history[0].calculation_snapshot,weekly_policy:undefined}}
 for(const records of [[base('2026-11-23')],[old,history[1]],[{...history[0],calculation_snapshot:{...history[0].calculation_snapshot,estimated_break_minutes:999}}]]){
  expect(calculateWeeklyAllowance(records,job)).toMatchObject({status:'unknown',allowanceAmount:null,eligible:null})
 }
 expect(summarizeMonthlyRecords([old])).toMatchObject({totalGrossIncome:80000,totalBreakMinutes:60})
})
test('same date/week contradictions are held; known disabled is distinct from unknown',()=>{
 const disabled={...job,weekly_allowance_enabled:false}, changed={...job,weekly_allowance_min_hours:17}
 for(const different of [disabled,changed]){
  expect(calculateWeeklyAllowance([record('2026-11-23'),record('2026-11-23',different)],job)).toMatchObject({status:'unknown',allowanceAmount:null,eligible:null})
  expect(calculateWeeklyAllowance([record('2026-11-23'),record('2026-11-24',different)],job)).toMatchObject({status:'unknown',allowanceAmount:null,eligible:null})
 }
 expect(calculateWeeklyAllowance([record('2026-11-23',disabled)],job)).toMatchObject({status:'disabled',allowanceAmount:0,eligible:false})
})
test('future/backdated records and unsnapshotted old edits do not borrow today\'s weekly setting',()=>{
 const today='2026-11-23'
 for(const date of ['2026-11-22','2026-11-24','2026-02-29','missing'])expect(captureWeeklyPolicy({job,today,recordDate:date})).toBeNull()
 expect(captureWeeklyPolicy({job,today,recordDate:today})).toMatchObject({enabled:true,captured_on:today})
 expect(captureWeeklyPolicy({job:{...job,weekly_allowance_enabled:undefined},today,recordDate:today})).toBeNull()
 const historical=record('2026-11-20')
 expect(captureWeeklyPolicy({job:{...job,weekly_allowance_enabled:false},today,recordDate:historical.date,recordToEdit:historical})).toEqual(readWeeklyPolicy(historical))
 expect(captureWeeklyPolicy({job,today,recordDate:today,recordToEdit:base(today)})).toBeNull()
 expect(captureWeeklyPolicy({job,today,recordDate:today,recordToEdit:historical})).toBeNull()
})
test('weekly estimates stop at the week boundary, monthly pending is not counted as zero payment',()=>{
 const history=[record('2026-11-28'),record('2026-11-29'),base('2026-11-30'),base('2026-12-01')]
 expect(getCurrentWeekProgress(history,job,'2026-11-29')).toMatchObject({allowanceAmount:80000,weekEnd:'2026-11-29',minimumHours:15})
 expect(getCurrentWeekProgress(history,job,'2026-11-30')).toMatchObject({allowanceAmount:null,weekEnd:'2026-12-06',hoursNeeded:null})
 expect(calculateMonthlyWeeklyAllowance(history,[job],'2026-11-01')).toMatchObject({totalAllowance:80000,pendingWeeks:[]})
 expect(calculateMonthlyWeeklyAllowance(history,[job],'2026-12-01')).toMatchObject({totalAllowance:0,pendingWeeks:[{jobId:'j',weekEnd:'2026-12-06'}]})
})
test('record persistence keeps additive weekly evidence, memo edit leaves original snapshot and money intact',()=>{
 const date='2026-11-23', input={userId:'u',selectedJobId:'j',recordDate:date,wageType:'hourly',startTime:'09:00',endTime:'18:00',effectiveStart:'09:00',effectiveEnd:'18:00',calculationJob:job,appliedRate:10000,appliedRateId:'r',mealAllowance:0,notes:'memo',preserveWage:false,fixedDailyWage:0}
 const {record:newRecord}=buildRecord({...input,weeklyPolicy:captureWeeklyPolicy({job,recordDate:date,today:date})})
 expect(newRecord.daily_wage).toBe(80000)
 expect(readWeeklyPolicy(newRecord)).toMatchObject({version:1,enabled:true})
 const {record:edited}=buildRecord({...input,appliedRate:13000,notes:'edited memo',preserveWage:true,preservedWage:80000,recordToEdit:newRecord})
 expect(edited.daily_wage).toBe(80000);expect(edited).not.toHaveProperty('calculation_snapshot')
 const exported=buildWorkRecordExportRows([newRecord,base(date)],{})
 expect(exported.map(row=>row.slice(9,11))).toEqual([['weekly_policy_basis','weekly_minimum_hours'],['saved_enabled','15'],['unknown','']])
})
test('mixed work and absence on the same date is held, independent of absence wage type',()=>{
 const history=rows(),absence={...base(history[0].date),start_time:null,end_time:null,is_unexcused_absence:true,wage_type:'daily'}
 expect(calculateWeeklyAllowance([...history,absence],job)).toMatchObject({status:'unknown',eligible:null,allowanceAmount:null})
 expect(calculateWeeklyAllowance([{...history[0],is_unexcused_absence:true},history[1]],job)).toMatchObject({status:'unknown',eligible:null,allowanceAmount:null})
})
test('historical day report cannot turn a later rate difference into a break deduction',()=>{
 const date='2026-11-23', noBreak={...job,break_time_enabled:false}, later={...job,break_time_enabled:true}
 const s=makeCalculationSnapshot({date,start:'09:00',end:'18:00',job:noBreak,rate:10000,rateId:'original',wageType:'hourly',baseWage:90000})
 const saved={...base(date),daily_wage:90000,calculation_snapshot:s,jobs:later,hourlyRate:12000}
 expect(summarizeDailyEvidence([saved])).toEqual({recordedWage:90000,breakMinutes:0,breakDeduction:0,unknownBreakRecords:0})
 expect(summarizeDailyEvidence([{...saved,calculation_snapshot:null},record(date)])).toEqual({recordedWage:170000,breakMinutes:60,breakDeduction:10000,unknownBreakRecords:1})
})

test('legacy reference uses present settings only, not confirmed totals or historical overrides',()=>{
 const history=[base('2026-11-23'),base('2026-11-24')], before=JSON.stringify(history)
 expect(calculateWeeklyAllowance(history,job)).toMatchObject({status:'unknown',eligible:null,allowanceAmount:null,legacyReferenceAmount:80000})
 expect(calculateMonthlyWeeklyAllowance(history,[job],'2026-11-01')).toMatchObject({totalAllowance:0,legacyReferenceTotal:80000,pendingWeeks:[{jobId:'j'}]})
 expect(summarizeMonthlyRecords(history)).toMatchObject({totalGrossIncome:160000})
 expect(JSON.stringify(history)).toBe(before)
})
test.each([
 rs=>[...rs,{...rs[0],is_unexcused_absence:true}],
 rs=>[...rs,{...rs[0],start_time:'14:00',end_time:'17:00'}],
 rs=>[{...rs[0],daily_wage:0},rs[1]],
 rs=>[rs[0],{...rs[1],start_time:'99:00'}],
 rs=>[rs[0],record(rs[1].date)],
])('legacy reference fails closed with conflicting, invalid or partial evidence',mutate=>{
 const result=calculateWeeklyAllowance(mutate([base('2026-11-23'),base('2026-11-24')]),job)
 expect(result.allowanceAmount).toBeNull()
 expect(result.legacyReferenceAmount??null).toBeNull()
})
test('synthetic aggregate matches 60 of 112 missing-history job-weeks across four isolated accounts',()=>{
 let legacy=0, known=0
 for(let account=0;account<4;account++){
   const accountJob={...job,id:"j"+account}
   for(let week=0;week<28;week++){
     const monday=dayjs("2026-01-05").add(week,"week")
     const fixtures=[0,1].map(offset=>{
       const date=monday.add(offset,"day").format("YYYY-MM-DD")
       if(week<15)return {...base(date),job_id:accountJob.id}
       const knownRecord=record(date)
       return {...knownRecord,job_id:accountJob.id,calculation_snapshot:{...knownRecord.calculation_snapshot,basis_job_id:accountJob.id}}
     })
     const result=calculateWeeklyAllowance([...fixtures,{...fixtures[0],job_id:"nonmember"}],accountJob)
     if(result.legacyReferenceAmount===80000)legacy++
     if(result.allowanceAmount===80000)known++
   }
 }
 expect({legacy,known,total:legacy+known}).toEqual({legacy:60,known:52,total:112})
})

test('later date-confirmed weekly evidence unblocks saved pay without modifying original snapshots',()=>{
 const history=rows().map(r=>({...r,calculation_snapshot:{...r.calculation_snapshot,weekly_policy:undefined}}))
 const before=JSON.stringify(history)
 const fact={version:1,source:"confirmed_job_fact",revision:1,effective_date:"2026-11-23",enabled:true,minimum_hours:15}
 const confirmed=(date,id)=>id===job.id&&date>=fact.effective_date?fact:null
 expect(calculateWeeklyAllowance(history,job)).toMatchObject({status:"unknown",reviewKind:"weekly",reviewDates:["2026-11-23","2026-11-24"]})
 expect(calculateWeeklyAllowance(history,job,confirmed)).toMatchObject({status:"estimated",totalWorkHours:16,allowanceAmount:80000})
 expect(calculateMonthlyWeeklyAllowance(history,[job],"2026-11-01",[],confirmed)).toMatchObject({totalAllowance:80000,pendingWeeks:[]})
 expect(JSON.stringify(history)).toBe(before)
 const otherDate=()=>({...fact,effective_date:"2026-12-01"})
 expect(calculateWeeklyAllowance(history,job,otherDate)).toMatchObject({status:"unknown",reviewKind:"weekly"})
 expect(calculateWeeklyAllowance([base("2026-11-23")],job,confirmed)).toMatchObject({status:"unknown",reviewKind:"record"})
 const saved=record("2026-11-23",{...job,weekly_allowance_enabled:false})
 expect(calculateWeeklyAllowance([saved],job,confirmed)).toMatchObject({status:"disabled"})
 const corrupt={...history[0],calculation_snapshot:{...history[0].calculation_snapshot,weekly_policy:{source:"fake"}}}
 expect(calculateWeeklyAllowance([corrupt],job,confirmed)).toMatchObject({status:"unknown",reviewKind:"record"})
})
