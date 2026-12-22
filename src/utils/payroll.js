import {extraBeyondMeal} from "../features/payroll/additionalPayments"
import { getShiftBreakForCalculation } from "./breakTime"
import { getShiftDurationMinutes } from "./time"

export function storedWage(record) {
  const amount = Number(record?.daily_wage ?? 0)
  return Number.isFinite(amount) ? amount : 0
}

export function calculateHourlyWage(start, end, job, rate, meal = 0) {
  const duration = getShiftDurationMinutes(start, end)
  const breakTime = getShiftBreakForCalculation(duration, job)
  if (!breakTime) return null
  const payableMinutes = duration - (breakTime.isPaid ? 0 : breakTime.breakMinutes)
  const amount = Number(rate), allowance = Number(meal ?? 0)
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(allowance) || allowance < 0) return null
  return Math.round((payableMinutes * amount) / 60) + allowance
}

const MINIMUM_WAGE = {2025: 10030, 2026: 10320, 2027: 10700}
export function minimumWageForDate(date) {
  const year = typeof date === "string" ? Number(date.slice(0, 4)) : NaN
  return MINIMUM_WAGE[year] ?? null
}

export function hasUnchangedWageInputs(record, {jobId, date, start, end, wageType, fixedDailyWage}) {
  if (!record || record.job_id !== jobId || record.date !== date ||
    (record.wage_type || "hourly") !== wageType ||
    (record.start_time || "").slice(0, 5) !== start ||
    (record.end_time || "").slice(0, 5) !== end) return false
  return wageType !== "daily" || Number(fixedDailyWage) === storedWage(record) - Number(record.meal_allowance ?? 0) - extraBeyondMeal(record)
}

// New records retain the exact rate and policy used at calculation time.
// Null snapshots on legacy rows deliberately mean "unknown", not current policy.
export function recordedCalculation(record, jobId, date) {
  const snap=record?.calculation_snapshot
  return record?.job_id===jobId && record?.date===date && [1,2].includes(snap?.version) && snap?.basis_date===date ? snap : null
}
export function recordedBreakBasis(record) {
  const s=recordedCalculation(record,record?.job_id,record?.date)
  const span=getShiftDurationMinutes(record?.start_time,record?.end_time)
  if(record?.income_only||!s||!span||s.clock_minutes!==span||s.wage_type!==record.wage_type||
     (s.basis_job_id!=null&&s.basis_job_id!==record.job_id)||
     !Number.isFinite(s.estimated_break_minutes)||s.estimated_break_minutes<0||
     s.estimated_break_minutes>span||typeof s.policy?.break_time_paid!=="boolean")return null
  const breakMinutes=s.estimated_break_minutes,isPaid=s.policy.break_time_paid
  const rate=record.wage_type==="hourly"?s.hourly_rate:null
  if(record.wage_type==="hourly"&&(!Number.isFinite(rate)||rate<0||s.payable_minutes!==span-(isPaid?0:breakMinutes)))return null
  return {snapshot:s,span,breakMinutes,isPaid,rate}
}
export function makeCalculationSnapshot({date,start,end,job,rate,rateId,wageType,baseWage}) {
  const duration=getShiftDurationMinutes(start,end)
  if(duration==null||duration<=0||!Number.isFinite(baseWage)||baseWage<0)return null
  const breakTime=getShiftBreakForCalculation(duration,job)
  if(!breakTime)return null
  const policy={
    break_time_enabled:job?.break_time_enabled!==false,
    break_time_paid:job?.break_time_paid===true,
    break_time_policies:Array.isArray(job?.break_time_policies)?job.break_time_policies.map(p=>({...p})):null
  }
  return {version:1,basis_date:date,wage_type:wageType,
    rate_history_id:wageType==="hourly"?rateId??null:null,
    hourly_rate:wageType==="hourly"?Number(rate):null,
    policy,clock_minutes:duration,estimated_break_minutes:breakTime.breakMinutes,
    payable_minutes:wageType==="hourly"?duration-(breakTime.isPaid?0:breakTime.breakMinutes):null,
    base_wage:baseWage,break_basis:"configured_policy_not_observed"}
}
