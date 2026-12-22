import {captureWeeklyPolicy} from "../../utils/weeklyPolicyEvidence"
import {estimatePremium} from './premiumEngine'
import {premiumBreakdown,summarizePremiums} from './premiumSnapshot'
import {buildRecord} from '../records/recordModel'
import {calculateWeeklyAllowance} from '../../utils/weeklyAllowance'
import {buildWorkRecordExportRows} from '../reports/workRecordExportModel'
import {summarizeMonthlyRecords} from '../reports/monthlyReportModel'
const job={id:'j',break_time_enabled:true,break_time_paid:false,weekly_allowance_enabled:true,break_time_policies:[{minHours:8,maxHours:24,breakMinutes:60}]}
const inputs={start:'18:00',end:'04:00',rate:12000,breakMinutes:60,breaks:[{start:'20:00',minutes:30},{start:'23:00',minutes:30}],paidBreak:false,night:true,overtime:true,holiday:false,confirmed:true,priorDayMinutes:0,priorWeekOrdinaryMinutes:0,dailyLimitMinutes:480}
const form={userId:'u',selectedJobId:'j',recordDate:'2026-12-05',wageType:'hourly',startTime:'18:00',endTime:'04:00',effectiveStart:'18:00',effectiveEnd:'04:00',calculationJob:job,appliedRate:12000,appliedRateId:'r',mealAllowance:2000,notes:'memo',preserveWage:false,fixedDailyWage:0,premiumInputs:inputs}
const build=()=>({...buildRecord(form).record,id:'r',jobs:job})
test('multiple disjoint breaks and segment duration conservation',()=>{const r=estimatePremium(inputs);expect(r).toMatchObject({base:108000,nightMinutes:330,nightPay:33000,overtimePay:6000,total:147000});expect(r.segments.reduce((n,s)=>n+s.to-s.from,0)).toBe(600)})
test.each([[[{start:'20:00',minutes:30},{start:'20:15',minutes:30}]],[[{start:'20:00',minutes:20}]],[[{start:'03:45',minutes:60}]]])('overlap, wrong total or out-of-shift break rejected %j',breaks=>{expect(estimatePremium({...inputs,breaks}).status).toBe('needs-input')})
test('v2 persisted wage and snapshot components agree; legacy edits cannot erase',()=>{const r=build();expect(r.daily_wage).toBe(149000);expect(premiumBreakdown(r)).toMatchObject({total:147000,nightPay:33000,overtimePay:6000});expect(premiumBreakdown({...r,daily_wage:123})).toBeNull();expect(buildRecord({...form,recordToEdit:r,premiumInputs:null}).error).toBeTruthy();const edit=buildRecord({...form,recordToEdit:r,premiumInputs:null,preserveWage:true,preservedWage:149000});expect(edit.record.daily_wage).toBe(149000);expect(edit.record).not.toHaveProperty('calculation_snapshot')})
test('monthly sum, CSV and premium grouping do not add twice',()=>{const r=build();expect(summarizeMonthlyRecords([r],new Map([['j',job]]),new Map()).totalGrossIncome).toBe(149000);expect(summarizePremiums([r,{daily_wage:1000}])).toMatchObject({records:1,unclassified:1,base:108000,night:33000,overtime:6000,total:149000});const rows=buildWorkRecordExportRows([r],new Map([['r',12000]]));expect(rows[1][4]).toBe('149000');expect(rows[1].slice(-5)).toEqual(['108000','33000','6000','0','saved_v2'])})
test('weekly base estimate excludes premiums, uses observed work minutes and recorded weekly conditions',()=>{
 const first=build(), otherDate='2026-12-06'
 const withEvidence=(row,date)=>({...row,date,calculation_snapshot:{...row.calculation_snapshot,basis_date:date,weekly_policy:captureWeeklyPolicy({job,recordDate:date,today:date})}})
 const a=withEvidence(first,first.date),b=withEvidence({...first,id:'r2'},otherDate)
 expect(calculateWeeklyAllowance([a,b],job)).toMatchObject({status:'estimated',eligible:true,totalWorkHours:18,averageHourlyRate:12000,allowanceAmount:108000})
 expect(calculateWeeklyAllowance([{...a,daily_wage:1},b],job)).toMatchObject({status:'unknown',eligible:null,allowanceAmount:null})
})
