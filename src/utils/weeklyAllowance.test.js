import {makeCalculationSnapshot} from './payroll'
import { calculateWeeklyAllowance } from './weeklyAllowance'
const job={id:'job-test',weekly_allowance_enabled:true,weekly_allowance_min_hours:15,break_time_enabled:true,break_time_paid:false}
const record=(date,start='09:00',end='18:00')=>({job_id:'job-test',wage_type:'hourly',date,start_time:start,end_time:end,daily_wage:80000,meal_allowance:0,jobs:job})
test('record based estimate does not claim legally verified paid weekly day',()=>{
  const r=calculateWeeklyAllowance([record('2026-11-23'),record('2026-11-24')],job)
  expect(r.totalWorkHours).toBe(16)
  expect(r.eligible).toBe(true)
  expect(r.allowanceAmount).toBe(80000)
  expect(r.eligibilityConfirmed).toBe(false)
  expect(r.estimateOnly).toBe(true)
})
test('absence cannot be interpreted as definitive scheduled-day absence',()=>{
  const r=calculateWeeklyAllowance([record('2026-11-23'),{...record('2026-11-24'),is_unexcused_absence:true}],job)
  expect(r.estimateOnly).toBe(true)
  expect(r.eligible).toBe(false)
})

test('v1 recorded break remains the weekly estimate basis after job policy changes',()=>{
 const active={...job,break_time_enabled:false}
 const configured={...active,break_time_enabled:true,break_time_paid:false,break_time_policies:[{minHours:0,maxHours:24,breakMinutes:60}]}
 const rows=['2026-11-23','2026-11-24'].map(date=>({...record(date),jobs:active,calculation_snapshot:makeCalculationSnapshot({date,start:'09:00',end:'18:00',job:configured,rate:10000,rateId:'rate',wageType:'hourly',baseWage:80000})}))
 expect(calculateWeeklyAllowance(rows,active)).toMatchObject({totalWorkHours:16,allowanceAmount:80000,estimateOnly:true})
})
