import {automaticPremium} from './automaticPremium'
import {emptyPremiumPolicy} from './jobPremiumPolicy'
import {buildRecord} from '../records/recordModel'
import {premiumBreakdown} from './premiumSnapshot'
import {paymentsForRecord,paymentTotals,receiptRows,normalizeAdditionalPayments,receiptLabel} from './additionalPayments'
import {wageComposition} from './paymentModel'
import {buildWorkRecordExportRows} from '../reports/workRecordExportModel'
beforeEach(()=>jest.useFakeTimers().setSystemTime(new Date('2027-01-03T00:00:00Z')))
afterEach(()=>jest.useRealTimers())
const policy={...emptyPremiumPolicy('2026-09-01'),coverage:'covered',confirmed:true,holidayDays:[0]}
const prior={priorDayMinutes:0,priorWeekOrdinaryMinutes:0,priorHolidayMinutes:0}
const facts={policy,date:'2026-12-08',start:'18:00',end:'04:00',rate:12000,breakMinutes:60,paidBreak:false,breaks:[{start:'20:00',minutes:60}],prior}
const extras=[{kind:'meal',amount:10000,receivedDate:'2026-12-09'},{kind:'bonus',amount:50000,receivedDate:'2027-01-02'}]
const job={break_time_enabled:true,break_time_paid:false,break_time_policies:[{minHours:0,maxHours:24,breakMinutes:60}]}
const form={userId:'u',selectedJobId:'j',recordDate:facts.date,wageType:'hourly',startTime:facts.start,endTime:facts.end,effectiveStart:facts.start,effectiveEnd:facts.end,calculationJob:job,appliedRate:12000,appliedRateId:'r',notes:'memo',preserveWage:false,additionalPayments:extras}
test('confirmed statutory policy automatically calculates regardless of obsolete flags',()=>{
 const auto=automaticPremium(facts);expect(auto).toMatchObject({base:108000,nightPay:36000,overtimePay:6000,total:150000})
 expect(automaticPremium({...facts,end:'02:00'})).toMatchObject({base:84000,nightPay:24000,overtimePay:0,total:108000})
 expect(automaticPremium({...facts,holidayFact:'yes'})).toMatchObject({holidayPay:60000,nightPay:36000,overtimePay:0,total:204000})
})
test('weekly limit overlaps daily overtime only once',()=>expect(automaticPremium({...facts,prior:{...prior,priorWeekOrdinaryMinutes:2340}})).toMatchObject({overtimeMinutes:480}))
test('unknown conditions and unknown rest do not return zero or verified sum',()=>{
 for(const changed of [{policy:null},{prior:null},{breaks:[]},{holidayFact:'unknown'}])expect(automaticPremium({...facts,...changed}).status).toBe('pending')
 expect(automaticPremium({...facts,policy:{...policy,coverage:'not-covered'}})).toEqual({status:'not-applicable'})
})
test('stored premium plus meal/bonus counted once, edit receipts without losing historical wage',()=>{
 const {record}=buildRecord({...form,premiumInputs:automaticPremium(facts).inputs})
 expect(record.daily_wage).toBe(210000);expect(record.meal_allowance).toBe(10000);expect(premiumBreakdown(record).total).toBe(150000)
 const edited=buildRecord({...form,recordToEdit:record,preserveWage:true,preservedWage:record.daily_wage,additionalPayments:[...extras,{kind:'tip',amount:3000}]}).record
 expect(edited.daily_wage).toBe(213000);expect(premiumBreakdown({...record,...edited}).total).toBe(150000)
 expect(wageComposition([record],210000,0).entries.reduce((n,x)=>n+x[1],0)).toBe(210000)
 const csv=buildWorkRecordExportRows([record],new Map());expect(csv[1][4]).toBe('210000');expect(csv[0]).toContain('additional_payments')
})
test('income-only record has no fake working hours; separate actual receipt date',()=>{
 const {record}=buildRecord({...form,incomeOnly:true})
 expect(record).toMatchObject({income_only:true,start_time:null,end_time:null,daily_wage:60000})
 expect(receiptRows([record],'2027-01-01','2027-01-31')).toEqual([expect.objectContaining({amount:50000,earnedDate:'2026-12-08'})])
 expect(paymentTotals(paymentsForRecord(record))).toEqual({total:60000,meal:10000,received:60000})
 expect(normalizeAdditionalPayments([{kind:'meal',amount:''}])).toEqual([])
 expect(normalizeAdditionalPayments([{kind:'other',amount:10,label:''}])).toBeNull()
})
test('legacy meal preserved, not marked received without evidence',()=>expect(paymentsForRecord({meal_allowance:5000})).toEqual([{kind:'meal',amount:5000,receivedDate:null,label:''}]))

test("future actual receipt is rejected at Korean midnight; existing amount remains visible",()=>{
 jest.setSystemTime(new Date("2026-12-09T14:59:59Z"))
 const rows=[{kind:"meal",amount:10000,receivedDate:"2026-12-10"},{kind:"bonus",amount:50000,receivedDate:"2026-12-09"}]
 expect(normalizeAdditionalPayments(rows)).toBeNull()
 expect(buildRecord({...form,additionalPayments:rows,incomeOnly:true}).error).toBeTruthy()
 const existing={id:"r",job_id:"j",date:"2026-12-09",additional_payments:rows}
 expect(paymentTotals(paymentsForRecord(existing))).toEqual({total:60000,meal:10000,received:50000})
 expect(receiptRows([existing],"2026-12-01","2026-12-31")).toHaveLength(1)
 expect(receiptLabel(rows[0])).toBe("수령일 확인 필요")
 jest.setSystemTime(new Date("2026-12-09T15:00:00Z"))
 expect(normalizeAdditionalPayments(rows)).toHaveLength(2)
 expect(normalizeAdditionalPayments([{kind:"meal",amount:10,receivedDate:"2099-01-01"}])).toBeNull()
 expect(normalizeAdditionalPayments([{kind:"meal",amount:10,receivedDate:"2026-02-30"}])).toBeNull()
 expect(normalizeAdditionalPayments([{kind:"meal",amount:10,receivedDate:""}])[0].receivedDate).toBeNull()
})
