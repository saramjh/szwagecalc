import {NOVICE_DEMO_FRAME} from "../../app/runtime"
import {extraBeyondMeal} from './additionalPayments'
import {estimatePremium} from './premiumEngine'
// Fixture-only until a separately validated production migration is enabled.
export const premiumPersistenceEnabled=(!NOVICE_DEMO_FRAME&&process.env.REACT_APP_SIGUB_FIXTURE==='1'&&process.env.REACT_APP_SIGUB_NOVICE_PREVIEW!=='1'&&process.env.REACT_APP_SIGUB_ACQUISITION_PREVIEW!=='1')||process.env.REACT_APP_SIGUB_PAYROLL_V2==='1'
export function buildPremiumSnapshot(base,inputs){
 if((inputs?.policyRevision!==undefined&&(!Number.isSafeInteger(inputs.policyRevision)||inputs.policyRevision<0))||!base||!base.basis_job_id||base.wage_type!=='hourly'||!inputs||inputs.rate!==base.hourly_rate||inputs.breakMinutes!==base.estimated_break_minutes||inputs.paidBreak!==base.policy?.break_time_paid)return null
 const result=estimatePremium(inputs)
 if(result.status!=='estimate'||result.base!==base.base_wage||result.span!==base.clock_minutes||result.payableMinutes!==base.payable_minutes||!(inputs.night||inputs.overtime||inputs.holiday))return null
 const {segments,...amounts}=result
 return {...base,version:2,break_basis:'confirmed_intervals',premium:{inputs:{...inputs},...amounts}}
}
export function premiumBreakdown(record){
 const s=record?.calculation_snapshot,p=s?.premium,i=p?.inputs
 if(s?.version!==2||!i||s.basis_date!==record.date||s.basis_job_id!==record.job_id||s.wage_type!=='hourly'||record.wage_type!=='hourly'||i.start!==(record.start_time||'').slice(0,5)||i.end!==(record.end_time||'').slice(0,5))return null
 const fresh=buildPremiumSnapshot(s,i)
 if(!fresh||['base','nightPay','overtimePay','holidayPay','total','workMinutes','payableMinutes','nightMinutes','overtimeMinutes','holidayHalfMinutes','holidayFullMinutes'].some(k=>fresh.premium[k]!==p[k])||Number(record.daily_wage)!==p.total+Number(record.meal_allowance||0)+extraBeyondMeal(record))return null
 return p
}
export function summarizePremiums(records){
 const result={records:0,unclassified:0,base:0,night:0,overtime:0,holiday:0,meal:0,total:0}
 for(const record of records){const p=premiumBreakdown(record);if(!p){result.unclassified++;continue}result.records++;result.base+=p.base;result.night+=p.nightPay;result.overtime+=p.overtimePay;result.holiday+=p.holidayPay;result.meal+=Number(record.meal_allowance||0);result.total+=Number(record.daily_wage)}
 return result
}
