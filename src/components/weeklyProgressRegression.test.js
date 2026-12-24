import "@testing-library/jest-dom"
import {makeCalculationSnapshot} from "../utils/payroll"
import {captureWeeklyPolicy} from "../utils/weeklyPolicyEvidence"
import React from 'react'
import {render,screen,fireEvent} from '@testing-library/react'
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

test("blocked weekly summary exposes the exact job and affected date without opening details",()=>{
 jest.useFakeTimers("modern");jest.setSystemTime(new Date("2026-12-22T12:00:00"))
 try{
  const old=rec("A","2026-12-21"),missing={...old,calculation_snapshot:{...old.calculation_snapshot,weekly_policy:undefined}}
  const onReview=jest.fn()
  const {rerender}=render(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[missing,rec("B","2026-12-22")]} jobs={[job("A"),job("B")]} onReview={onReview}/>)
  fireEvent.click(screen.getByRole("button",{name:"A 주휴수당 설정 확인"}))
  expect(onReview).toHaveBeenCalledWith({jobId:"A",kind:"weekly",date:"2026-12-21"})
  expect(screen.queryByRole("button",{name:"B 주휴수당 설정 확인"})).toBeNull()
  expect(screen.queryByLabelText("주휴 추정 보류 해결")).toBeNull()
  const confirmed=(day,id)=>id==="A"&&day>="2026-12-21"?{version:1,source:"confirmed_job_fact",revision:1,effective_date:"2026-12-21",enabled:true,minimum_hours:15}:null
  rerender(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[missing,rec("B","2026-12-22")]} jobs={[job("A"),job("B")]} confirmedWeeklyFor={confirmed} onReview={onReview}/>)
  expect(screen.queryByRole("button",{name:"A 주휴수당 설정 확인"})).toBeNull()
  expect(screen.getAllByText(/이번 주 53%/)).toHaveLength(2)
 }finally{jest.useRealTimers()}
})
test("pending and legacy missing evidence show different actions, grouped without duplicate cards",()=>{
 const old=rec("A","2026-12-07"),missing={...old,calculation_snapshot:{...old.calculation_snapshot,weekly_policy:undefined}}
 const onReview=jest.fn(), pending=[{id:"p",job_id:"B",date:"2026-12-22",start:"09:00",end:"13:00",minutes:240}]
 render(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[missing,{...missing,date:"2026-12-14",calculation_snapshot:null}]} jobs={[job("A"),job("B")]} pendingTimes={pending} onReview={onReview}/>)
 fireEvent.click(screen.getByRole("button",{name:"확인할 항목 2개"}))
 fireEvent.click(screen.getAllByRole("button",{name:"A 주휴수당 설정 확인"})[0])
 expect(onReview).toHaveBeenLastCalledWith({jobId:"A",kind:"weekly",date:"2026-12-07"})
 fireEvent.click(screen.getByRole("button",{name:"B 미계산 근무의 급여 확인"}))
 expect(onReview).toHaveBeenLastCalledWith({jobId:"B",kind:"payroll",date:"2026-12-22"})
})

test("partial known monthly allowance retains its amount and directly links historical held job",()=>{
 jest.useFakeTimers("modern");jest.setSystemTime(new Date("2026-12-22T12:00:00"))
 try{
  const old=rec("A","2026-12-07"),missing={...old,calculation_snapshot:{...old.calculation_snapshot,weekly_policy:undefined}}
  const onReview=jest.fn()
  render(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[missing,rec("B","2026-12-07"),rec("B","2026-12-08")]} jobs={[job("A"),job("B")]} onReview={onReview}/>)
  expect(screen.getAllByText("80,000원").length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole("button",{name:"A 주휴수당 설정 확인 (합계 미포함)"}))
  expect(onReview).toHaveBeenLastCalledWith({jobId:"A",kind:"weekly",date:"2026-12-07"})
 }finally{jest.useRealTimers()}
})

test("OFF job has no weekly fairy target, even with missing historical fact and pending wage; another job keeps its own lead",()=>{
 jest.useFakeTimers('modern');jest.setSystemTime(new Date('2026-12-22T12:00:00'))
 try{
  const missing=id=>({...rec(id,"2026-12-21"),calculation_snapshot:null})
  const pending=[{id:"p1",job_id:"A",date:"2026-12-22",start:"09:00",end:"13:00",minutes:240}]
  const onReview=jest.fn(),off={...job("A"),weekly_allowance_enabled:false,weekly_estimate_preference:"off"}
  const {rerender}=render(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[missing("A"),missing("B")]} jobs={[off,job("B")]} pendingTimes={pending} onReview={onReview}/>)
  expect(screen.queryByRole("button",{name:/A 주휴수당|A 미계산/})).toBeNull()
  expect(screen.getByRole("button",{name:"B 주휴수당 설정 확인"})).toHaveAttribute("data-context-fairy","weekly-B-weekly-2026-12-21")
  fireEvent.click(screen.getByRole("button",{name:"B 주휴수당 설정 확인"}))
  expect(onReview).toHaveBeenCalledWith({jobId:"B",kind:"weekly",date:"2026-12-21"})
  rerender(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[missing("A")]} jobs={[off]} pendingTimes={pending} onReview={onReview}/>)
  expect(screen.queryByRole("button",{name:/주휴수당 설정 확인|미계산 근무의 급여 확인/})).toBeNull()
  expect(screen.queryByText(/주휴수당 추정/)).toBeNull()
  const dated=(day,id)=>id==='A'?{version:1,source:'confirmed_job_fact',revision:1,effective_date:'2026-12-20',enabled:false,minimum_hours:15}:null
  rerender(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[missing("A")]} jobs={[job("A")]} confirmedWeeklyFor={dated} pendingTimes={pending} onReview={onReview}/>)
  expect(screen.queryByRole("button",{name:/주휴수당 설정 확인|미계산 근무의 급여 확인/})).toBeNull()
 }finally{jest.useRealTimers()}
})

test.each([false,true,null])("untouched legacy default %s is unconfirmed, not OFF; explicit choice changes only that job",(legacy)=>{
 const row={...rec("A","2026-12-21"),calculation_snapshot:null}
 const unknown={...job("A"),weekly_allowance_enabled:legacy,weekly_estimate_preference:null}
 const onReview=jest.fn()
 const {rerender}=render(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[row]} jobs={[unknown]} onReview={onReview}/>)
 expect(screen.getByRole("button",{name:"A 주휴수당 설정 확인"})).toBeTruthy()
 rerender(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[row]} jobs={[{...unknown,weekly_estimate_preference:"off"}]} onReview={onReview}/>)
 expect(screen.queryByRole("button",{name:"A 주휴수당 설정 확인"})).toBeNull()
 rerender(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[row]} jobs={[{...unknown,weekly_estimate_preference:"on"}]} onReview={onReview}/>)
 expect(screen.getByRole("button",{name:"A 주휴수당 설정 확인"})).toBeTruthy()
})

test('OFF suppresses weekly-only missing historical calculation evidence after confirming ON, without touching old wages',()=>{
 const row={...rec('A','2026-12-21'),calculation_snapshot:null}
 const dated=(day,id)=>id==='A'?{version:1,source:'confirmed_job_fact',revision:1,effective_date:'2026-12-20',enabled:true,minimum_hours:15}:null
 const onReview=jest.fn(),on={...job('A'),weekly_estimate_preference:'on'}
 const {rerender}=render(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[row]} jobs={[on]} confirmedWeeklyFor={dated} onReview={onReview}/>)
 expect(screen.getByRole('button',{name:'A 당시 근무기록 확인'})).toBeTruthy()
 rerender(<WeeklySummaryBar selectedDate="2026-12-22" workRecords={[row]} jobs={[{...on,weekly_estimate_preference:'off'}]} confirmedWeeklyFor={dated} onReview={onReview}/>)
 expect(screen.queryByRole('button',{name:'A 당시 근무기록 확인'})).toBeNull()
 expect(row.daily_wage).toBe(80000)
})
