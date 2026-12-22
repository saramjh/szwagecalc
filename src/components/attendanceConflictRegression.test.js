import React from 'react'
import { render, screen } from '@testing-library/react'
import DailyRecordListModal from './DailyRecordListModal'
import {useDailyRecords} from '../features/records/useDailyRecords'
jest.mock('../features/records/useDailyRecords',()=>({useDailyRecords:jest.fn()}))
jest.mock('./hooks/useDialogPresence',()=>({useDialogPresence:()=>({showModal:true,animateModal:true})}))
jest.mock('../features/payroll/AdditionalReceiptSummary',()=>()=>null)
jest.mock('./DailyRecordModal',()=>()=>null)
jest.mock('../supabaseClient',()=>({supabase:{}}))
jest.mock('../contexts/ConfirmContext',()=>({useConfirm:()=>()=>{}}))
jest.mock('../contexts/ToastContext',()=>({useToast:()=>()=>{}}))
test('an existing same-day absence and normal record displays conflict and allows removal',()=>{
 const job={id:'A',job_name:'A',break_time_enabled:false,weekly_allowance_enabled:true}
 const date='2026-12-01'
 const marker={id:'absent',job_id:'A',date,wage_type:'daily',start_time:null,end_time:null,daily_wage:0,meal_allowance:0,is_unexcused_absence:true,jobs:job}
 const work={id:'work',job_id:'A',date,wage_type:'daily',start_time:'09:00',end_time:'17:00',daily_wage:80000,meal_allowance:0,jobs:job}
 const props={selectedDate:date,isOpen:true,onClose:()=>{},session:{user:{id:'u'}},jobs:[job]}
 useDailyRecords.mockReturnValue({dailyRecords:[marker],hourlyRatesMap:new Map()})
 const view=render(<DailyRecordListModal {...props}/>)
 expect(screen.getByRole('checkbox',{name:'무단결근'}).checked).toBe(true)
 expect(screen.queryByRole('button',{name:'근무기록 편집'})).toBeNull()
 expect(screen.getByRole('button',{name:'결근 기록 삭제'})).toBeTruthy()
 expect(screen.getByRole('button',{name:'근무 추가'})).toBeTruthy()
 useDailyRecords.mockReturnValue({dailyRecords:[marker,work],hourlyRatesMap:new Map()})
 view.rerender(<DailyRecordListModal {...props}/>)
 expect(screen.getByRole('checkbox',{name:'무단결근'}).checked).toBe(true)
 expect(screen.getByText('근무')).toBeTruthy()
 expect(screen.getByText('기록 충돌로 주휴 추정 보류')).toBeTruthy()
})

test("legacy paid absence is held and its earned values cannot be removed from this dialog",()=>{
 const job={id:'A',job_name:'A',break_time_enabled:false,weekly_allowance_enabled:true}
 const row={id:'paid-absence',job_id:'A',date:'2026-12-01',wage_type:'daily',start_time:'09:00',end_time:'17:00',daily_wage:80000,meal_allowance:0,is_unexcused_absence:true,jobs:job}
 useDailyRecords.mockReturnValue({dailyRecords:[row],hourlyRatesMap:new Map()})
 render(<DailyRecordListModal selectedDate={row.date} isOpen onClose={()=>{}} session={{user:{id:'u'}}} jobs={[job]}/>)
 expect(screen.getByText('기록 충돌로 주휴 추정 보류')).toBeTruthy()
 expect(screen.queryByRole('checkbox',{name:'무단결근'})).toBeNull()
 expect(screen.getByRole('button',{name:'결근 기록 삭제'}).disabled).toBe(true)
 expect(screen.getByText('+80,000원')).toBeTruthy()
})
