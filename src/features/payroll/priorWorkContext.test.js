import {suggestPriorWorkContext,workWeekStart} from './priorWorkContext'
import {emptyPremiumPolicy} from './jobPremiumPolicy'
const policy={...emptyPremiumPolicy('2026-11-01'),coverage:'covered',confirmed:true,night:true,overtime:true}
const row={id:'a',job_id:'j',date:'2026-12-07',start_time:'09:00',end_time:'17:00',calculation_snapshot:{version:1,basis_date:'2026-12-07',clock_minutes:480,estimated_break_minutes:0}}
const input={rows:[row],history:[policy],date:'2026-12-08',start:'18:00',end:'22:00',jobId:'j'}
test('confirmed Monday-start history, same-day earlier record',()=>{expect(workWeekStart(input.date,1)).toBe('2026-12-07');expect(suggestPriorWorkContext({...input,rows:[row,{...row,id:'b',date:input.date,calculation_snapshot:{...row.calculation_snapshot,basis_date:input.date}}]})).toEqual({priorDayMinutes:480,priorWeekOrdinaryMinutes:960,priorHolidayMinutes:0})})
test('ambiguous breaks, week-boundary overnight and overlapping shifts fail closed',()=>{expect(suggestPriorWorkContext({...input,rows:[{...row,calculation_snapshot:null}]})).toBeNull();expect(suggestPriorWorkContext({...input,date:'2026-12-13',end:'04:00'})).toBeNull();expect(suggestPriorWorkContext({...input,end:'04:00'})).toMatchObject({priorWeekOrdinaryMinutes:480});expect(suggestPriorWorkContext({...input,rows:[row,{...row,id:'b'}]})).toBeNull()})
test('policy change inside week needs manual review',()=>expect(suggestPriorWorkContext({...input,history:[{...policy,effectiveDate:input.date}]})).toBeNull())
test('same-day holiday override with ambiguous earlier record is not auto-attributed',()=>{
 const earlier={...row,date:input.date,calculation_snapshot:{...row.calculation_snapshot,basis_date:input.date}}
 expect(suggestPriorWorkContext({...input,rows:[earlier],holidayFact:'yes'})).toBeNull()
 expect(suggestPriorWorkContext({...input,rows:[earlier],holidayFact:'no'})).toMatchObject({priorDayMinutes:480,priorWeekOrdinaryMinutes:480})
})

test("policy revision rejects prior records with different or unknown revision",()=>{
 const revised={...policy,policyRevision:1}
 expect(suggestPriorWorkContext({...input,history:[policy,revised]})).toBeNull()
 expect(suggestPriorWorkContext({...input,history:[policy,revised],rows:[]})).toMatchObject({priorDayMinutes:0,priorWeekOrdinaryMinutes:0})
})
