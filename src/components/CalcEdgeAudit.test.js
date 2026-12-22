import React from 'react'
import {act,fireEvent,render,screen,waitFor} from '@testing-library/react'
import DailyRecordModal from './DailyRecordModal'
import {validateBreakPolicies} from '../utils/breakTime'
import {calculateHourlyWage} from '../utils/payroll'

const mockInsert=jest.fn(), mockRate=jest.fn(), mockRows=jest.fn(), mockToast=jest.fn()
jest.mock('../supabaseClient',()=>({supabase:{from:table=>{
 if(table==='hourly_rate_history'){
   const q={};for(const k of ['select','eq','lte','or','order'])q[k]=()=>q
   q.limit=mockRate;return q
 }
 if(table==='work_records'){
   const q={insert:mockInsert,range:mockRows};for(const k of ['select','eq','gte','lte','order'])q[k]=()=>q
   return q
 }
 throw Error('Unexpected '+table)
}}}))
jest.mock('../contexts/ToastContext',()=>({useToast:()=>mockToast}))
jest.mock('../contexts/ConfirmContext',()=>({useConfirm:()=>jest.fn()}))
jest.mock('../contexts/ReportCacheContext',()=>({useReportCache:()=>({clearCache:jest.fn()})}))
jest.mock('../utils/modalManager',()=>{const openModal=jest.fn(),closeModal=jest.fn();return {useModalManager:()=>({openModal,closeModal})}})
jest.mock('react-datepicker',()=>{const R=require('react');return ({id,selected,onChange})=>R.createElement('input',{id,'aria-label':id,value:selected?String(selected.getHours()).padStart(2,'0')+':'+String(selected.getMinutes()).padStart(2,'0'):'',onChange:e=>{const [h,m]=e.target.value.split(':').map(Number);onChange(new Date(2026,11,3,h,m))}})})
const job={id:'j',job_name:'audit',break_time_enabled:false}
const mount=(j=job)=>render(<DailyRecordModal selectedDate={new Date('2026-12-03T08:00:00')} isOpen session={{user:{id:'u'}}} jobs={[j]} onClose={jest.fn()}/>)
async function shift(s,e){fireEvent.change(await screen.findByLabelText('startTime'),{target:{value:s}});fireEvent.change(screen.getByLabelText('endTime'),{target:{value:e}});await screen.findByDisplayValue('12,000원')}
beforeEach(()=>{mockRows.mockReset().mockResolvedValue({data:[],count:0,error:null});mockToast.mockClear();mockInsert.mockReset().mockResolvedValue({error:null});mockRate.mockReset().mockResolvedValue({data:[{id:'w1',hourly_rate:12000}],error:null})})
test('active V1 blocks the second same-job overlapping shift',async()=>{
 const view=mount();await shift('09:00','12:00');fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockInsert).toHaveBeenCalledTimes(1));view.unmount()
 mockRows.mockResolvedValue({data:[{...mockInsert.mock.calls[0][0][0],id:'first'}],count:1,error:null})
 mount();await shift('10:00','12:00');fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockToast).toHaveBeenLastCalledWith(expect.stringContaining('겹쳐요'),'error'))
 expect(mockInsert).toHaveBeenCalledTimes(1)
})
test('invalid old break tier cannot save a positive-rate shift with zero payable minutes',async()=>{
 let policies=[{minHours:1,maxHours:4,breakMinutes:180}]
 expect(validateBreakPolicies(policies)).toBe(false)
 mount({...job,break_time_enabled:true,break_time_policies:policies})
 await shift('09:00','11:00');fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockToast).toHaveBeenLastCalledWith(expect.stringContaining('휴게시간 규칙'),'error'))
 expect(mockInsert).not.toHaveBeenCalled()
})
test('overlapping tiers rejected regardless of array order',()=>{
 const p=[{minHours:4,maxHours:9,breakMinutes:30},{minHours:8,maxHours:12,breakMinutes:60}]
 expect(validateBreakPolicies(p)).toBe(false)
 expect(validateBreakPolicies([...p].reverse())).toBe(false)
 expect(calculateHourlyWage('09:00','17:00',{break_time_policies:p},12000)).toBeNull()
 expect(calculateHourlyWage('09:00','17:00',{break_time_policies:[...p].reverse()},12000)).toBeNull()
})
test('same open editor refreshes after commit recheck and requires explicit retry',async()=>{
 mount();await shift('09:00','11:00')
 mockRate.mockResolvedValue({data:[{id:'w2',hourly_rate:14000}],error:null})
 await act(async()=>window.dispatchEvent(new Event('work-records-changed')))
 expect(mockRate).toHaveBeenCalledTimes(1)
 fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockToast).toHaveBeenLastCalledWith(expect.stringContaining('적용 시급이 바뀌었거나'),'error'))
 expect(mockInsert).not.toHaveBeenCalled()
 await screen.findByDisplayValue('14,000원')
 fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockInsert).toHaveBeenCalledTimes(1))
 expect(mockInsert.mock.calls[0][0][0]).toMatchObject({daily_wage:28000,calculation_snapshot:{rate_history_id:'w2',hourly_rate:14000}})
})
test('integer minutes round exact half won correctly for a custom break',()=>{
 const saved=calculateHourlyWage('09:00','17:10',{break_time_policies:[{minHours:8,maxHours:12,breakMinutes:40}]},12001)
 const integerMinutesExpected=Math.floor((450*12001+30)/60)
 expect(integerMinutesExpected).toBe(90008)
 expect(saved).toBe(integerMinutesExpected)
})
test('overnight rate-effective boundary uses start-date rate for all elapsed minutes',async()=>{
 mockRate.mockImplementation(async()=>({data:[{id:'dec3-rate',hourly_rate:12000}],error:null}))
 mount(); await shift('23:00','01:00');fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockInsert).toHaveBeenCalledTimes(1))
 expect(mockInsert.mock.calls[0][0][0]).toMatchObject({date:'2026-12-03',daily_wage:24000,calculation_snapshot:{hourly_rate:12000,clock_minutes:120}})
})
test('reject previous-day overnight overlap but accept exact end boundary',async()=>{
 mockRows.mockResolvedValue({data:[{id:'overnight',date:'2026-12-02',start_time:'23:00',end_time:'02:00'}],count:1,error:null})
 mount()
 await shift('01:00','03:00')
 fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockToast).toHaveBeenLastCalledWith(expect.stringContaining('겹쳐요'),'error'))
 expect(mockInsert).not.toHaveBeenCalled()
 await shift('02:00','03:00')
 fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockInsert).toHaveBeenCalledTimes(1))
})
test('reject overnight shift overlapping a next-day row before writing',async()=>{
 mockRows.mockResolvedValue({data:[{id:'following',date:'2026-12-04',start_time:'00:30',end_time:'02:00'}],count:1,error:null})
 mount()
 await shift('23:00','01:00')
 fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockToast).toHaveBeenLastCalledWith(expect.stringContaining('겹쳐요'),'error'))
 expect(mockInsert).not.toHaveBeenCalled()
})
test('unknown overlap preflight does not allow an unchecked write',async()=>{
 mockRows.mockResolvedValue({data:[],count:1,error:null})
 const log=jest.spyOn(console,'error').mockImplementation(()=>{})
 try{
  mount();await shift('09:00','11:00');fireEvent.click(screen.getByText('저장'))
  await waitFor(()=>expect(mockToast).toHaveBeenLastCalledWith('저장하지 못했어요','error'))
  expect(mockInsert).not.toHaveBeenCalled()
 }finally{log.mockRestore()}
})

test('server guard race returns actionable overlap error instead of false saved receipt',async()=>{
 mockInsert.mockResolvedValue({error:{code:'23P01',message:'overlapping_work_record'}})
 mount();await shift('09:00','11:00');fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockToast).toHaveBeenLastCalledWith(expect.stringContaining('겹쳐요'),'error'))
 expect(mockToast).not.toHaveBeenCalledWith('저장했어요','success')
})
test('server rate race refreshes and asks to recheck before retry',async()=>{
 mockInsert.mockImplementationOnce(()=>{mockRate.mockResolvedValue({data:[{id:'w2',hourly_rate:14000}],error:null});return Promise.resolve({error:{code:'23514',message:'work_record_effective_rate_changed'}})})
 mount();await shift('09:00','11:00');fireEvent.click(screen.getByText('저장'))
 await waitFor(()=>expect(mockToast).toHaveBeenLastCalledWith(expect.stringContaining('저장 중 적용 시급이 바뀌었어요'),'error'))
 await screen.findByDisplayValue('14,000원')
 expect(mockInsert).toHaveBeenCalledTimes(1)
 expect(mockToast).not.toHaveBeenCalledWith('저장했어요','success')
})

test('V03 monthly-facing editor does not display zero wage for invalid break or unknown rate',async()=>{
 const old=document.documentElement.dataset.refinement
 document.documentElement.dataset.refinement="v03"
 let view
 try {
  const clk=async()=>{fireEvent.change(await screen.findByLabelText('출근'),{target:{value:'09:00'}});fireEvent.change(screen.getByLabelText('퇴근'),{target:{value:'11:00'}})}
  view=mount({...job,break_time_enabled:true,break_time_policies:[{minHours:1,maxHours:4,breakMinutes:180}]})
  await clk()
  expect(screen.getByText('계산 보류')).toBeTruthy()
  expect(screen.getByText('휴게시간 규칙을 확인해 주세요.')).toBeTruthy()
  expect(screen.getByText('저장').disabled).toBe(true)
  view.unmount()
  mockRate.mockResolvedValue({data:[],error:null})
  view=mount()
  await clk()
  expect(screen.getByDisplayValue('미확인')).toBeTruthy()
  expect(screen.getByText('이 날짜에 적용할 시급을 확인해 주세요.')).toBeTruthy()
  expect(screen.getByText('저장').disabled).toBe(true)
 }finally{
  view?.unmount()
  if(old===undefined)delete document.documentElement.dataset.refinement
  else document.documentElement.dataset.refinement=old
 }
})
