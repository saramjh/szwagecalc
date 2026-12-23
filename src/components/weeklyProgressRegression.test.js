import {makeCalculationSnapshot} from "../utils/payroll"
import {captureWeeklyPolicy} from "../utils/weeklyPolicyEvidence"
import React from 'react'
import {render,screen} from '@testing-library/react'
import WeeklySummaryBar from './WeeklySummaryBar'
const job=(id)=>({id,job_name:id,weekly_allowance_enabled:true,weekly_allowance_min_hours:15,break_time_enabled:false})
const rec=(id,date)=>{
 const start='09:00',end='17:00', j=job(id)
 const snapshot=makeCalculationSnapshot({date,start,end,job:j,rate:10000,rateId:'r',wageType:'hourly',baseWage:80000})
 return {job_id:id,wage_type:'hourly',date,start_time:start,end_time:end,daily_wage:80000,meal_allowance:0,
  calculation_snapshot:{...snapshot,basis_job_id:id,weekly_policy:captureWeeklyPolicy({job:j,recordDate:date,today:date})}}
}
test('does not add two separate jobs together for weekly progress',()=>{
 jest.useFakeTimers('modern')
 jest.setSystemTime(new Date('2026-12-22T12:00:00'))
 try {
   render(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[rec('A','2026-12-21'),rec('B','2026-12-22')]} jobs={[job('A'),job('B')]}/>)
   expect(screen.queryByText(/이번 주 100%/)).toBeNull()
   expect(screen.getAllByText(/이번 주 53%.*8.0h\/15h/)).toHaveLength(2)
   expect(screen.getAllByText('7.0시간 남음')).toHaveLength(2)
   expect(screen.getByText('0원')).toBeTruthy()
 } finally {jest.useRealTimers()}
})
test('unpriced work holds only affected weekly job, not the other job progress',()=>{
 jest.useFakeTimers('modern')
 jest.setSystemTime(new Date('2026-12-22T12:00:00'))
 try {
  const rows=[rec('B','2026-12-22')]
  const pending=[{id:'p1',job_id:'A',date:'2026-12-22',start:'09:00',end:'13:00',minutes:240}]
  render(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={rows} jobs={[job('A'),job('B')]} pendingTimes={pending}/>)
  expect(screen.getByText('추정 보류')).toBeTruthy()
  expect(screen.getAllByText(/급여 미계산 근무/).length).toBeGreaterThan(0)
  expect(screen.getByText(/이번 주 53%.*8.0h\/15h/)).toBeTruthy()
  expect(screen.getByText('7.0시간 남음')).toBeTruthy()
 } finally {jest.useRealTimers()}
})
