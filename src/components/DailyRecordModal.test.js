import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import DailyRecordModal from './DailyRecordModal'

const mockInsert = jest.fn()
const mockShowToast = jest.fn()
const mockClearCache = jest.fn()

jest.mock('../supabaseClient', () => ({
  supabase: {
    from: table => {
      if (table === 'hourly_rate_history') {
        return {
          select: () => ({
            eq: () => ({eq: () => ({lte: () => ({or: () => ({order: () => ({limit: async () => ({data: [{hourly_rate:10320}],error:null})})})})})})
          })
        }
      }
      if (table === 'work_records') {
        const query={insert:(...args)=>mockInsert(...args),range:async()=>({data:[],count:0,error:null})}
        for(const method of ['select','eq','gte','lte','order'])query[method]=()=>query
        return query
      }
      throw new Error('Unexpected test table '+table)
    }
  }
}))

jest.mock('../contexts/ToastContext', () => ({useToast: () => mockShowToast}))
jest.mock('../contexts/ConfirmContext', () => ({useConfirm: () => jest.fn()}))
jest.mock('../contexts/ReportCacheContext', () => ({useReportCache: () => ({clearCache:mockClearCache})}))
jest.mock('../utils/modalManager',()=>{const openModal=jest.fn(),closeModal=jest.fn();return {useModalManager:()=>({openModal,closeModal})}})
jest.mock('react-datepicker', () => {
  const React = require('react')
  return ({id,selected,onChange})=> React.createElement('input',{
    id, 'aria-label':id, value:selected ? `${String(selected.getHours()).padStart(2,'0')}:${String(selected.getMinutes()).padStart(2,'0')}` : '',
    onChange:e=>{
      const [h,m]=e.target.value.split(':').map(Number)
      onChange(new Date(2026,11,3,h,m))
    }
  })
})

const job = {id:'demo-job', job_name:'검증용', break_time_enabled:true,break_time_paid:false,weekly_allowance_enabled:true}
const renderModal = () => render(<DailyRecordModal selectedDate={new Date('2026-12-03T08:00:00')} isOpen={true} onClose={jest.fn()} session={{user:{id:'test-user'}}} jobs={[job]} recordToEdit={null} />)

beforeEach(()=>{
  mockInsert.mockClear()
  mockShowToast.mockClear()
  mockClearCache.mockClear()
  mockInsert.mockResolvedValue({error:null})
})

test('shift across midnight is identified as next day and records start date',async()=>{
  renderModal()
  const start = await screen.findByLabelText('startTime')
  const end = screen.getByLabelText('endTime')
  fireEvent.change(start,{target:{value:'23:00'}})
  fireEvent.change(end,{target:{value:'02:00'}})
  expect(await screen.findByText('퇴근 시간은 다음 날입니다.')).toBeTruthy()
   expect(await screen.findByDisplayValue('10,320원')).toBeTruthy()
  fireEvent.click(screen.getByText('저장'))
  await waitFor(()=>expect(mockInsert).toHaveBeenCalledTimes(1))
  const saved=mockInsert.mock.calls[0][0][0]
  expect(saved).toEqual(expect.objectContaining({user_id:'test-user',job_id:'demo-job',start_time:'23:00',end_time:'02:00',daily_wage:30960,date:'2026-12-03'}))
})

test('same start and end clock is blocked without any write',async()=>{
  renderModal()
  fireEvent.change(await screen.findByLabelText('startTime'),{target:{value:'09:00'}})
  fireEvent.change(screen.getByLabelText('endTime'),{target:{value:'09:00'}})
  fireEvent.click(screen.getByText('저장'))
  expect(mockInsert).not.toHaveBeenCalled()
  expect(await screen.findByText('출근·퇴근 시간이 같아요. 다른 시간을 선택해 주세요.')).toBeTruthy()
})

test('refreshing the jobs list does not discard an unsaved draft',async()=>{
 const props={selectedDate:new Date('2026-12-03T08:00:00'),isOpen:true,onClose:jest.fn(),session:{user:{id:'test-user'}},jobs:[job],recordToEdit:null}
 const {rerender}=render(<DailyRecordModal {...props}/>)
 fireEvent.change(await screen.findByLabelText('startTime'),{target:{value:'08:30'}})
 fireEvent.change(screen.getByLabelText('endTime'),{target:{value:'17:30'}})
 rerender(<DailyRecordModal {...props} jobs={[{...job,job_name:'갱신된 직업'}]}/>)
 expect(screen.getByLabelText('startTime').value).toBe('08:30')
 expect(screen.getByLabelText('endTime').value).toBe('17:30')
 expect(mockInsert).not.toHaveBeenCalled()
})
