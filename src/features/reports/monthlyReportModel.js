import {storedWage,recordedBreakBasis} from "../../utils/payroll"
import {getShiftDurationMinutes} from "../../utils/time"
import {premiumBreakdown} from "../payroll/premiumSnapshot"

export {formatShiftDuration as formatDuration} from "../../utils/formatDuration"

export const formatTotalHours = (totalHours) => {
    if (!Number.isFinite(totalHours) || totalHours === 0) return '0시간 0분';

    const wholeMinutes = Math.round(totalHours * 60);
    const hours = Math.floor(wholeMinutes / 60);
    const minutes = wholeMinutes % 60;

    let formatted = '';
    if (hours > 0) {
        formatted += `${hours}시간 `;
    }
    formatted += `${minutes}분`;

    return formatted.trim();
  };



// Historical reporting is a read of saved evidence, never a recalculation under
// today's job policy or rate history. Null means no reliable recorded basis.
export function recordBreakSummary(record){
 const basis=recordedBreakBasis(record)
 if(!basis||(basis.snapshot.version===2&&!premiumBreakdown(record)))return null
 const {breakMinutes,isPaid,rate}=basis
 const breakWage=rate===null?null:Math.round(breakMinutes*rate/60)
 return {breakMinutes,isPaid,rate,breakTimePaid:isPaid?breakWage:0,wageDifference:isPaid?0:breakWage}
}

export function summarizeMonthlyRecords(records){
 let totalIncome=0,totalHours=0,totalMeal=0,totalBreak=0,totalDiff=0,unknownBreakRecords=0
 for(const record of records){
  totalIncome+=storedWage(record)
  totalMeal+=Number(record.meal_allowance||0)
  if(record.income_only)continue
  const span=getShiftDurationMinutes(record.start_time,record.end_time)
  if(!span)continue
  totalHours+=span/60
  const saved=recordBreakSummary(record)
  if(saved){totalBreak+=saved.breakMinutes;totalDiff+=saved.wageDifference??0}
  else unknownBreakRecords++
 }
 return {totalGrossIncome:totalIncome,totalWorkHours:totalHours,totalMealAllowance:totalMeal,totalBreakMinutes:totalBreak,totalWageDifference:totalDiff,unknownBreakRecords}
}

export function summarizeDailyEvidence(records){
 let recordedWage=0,breakMinutes=0,breakDeduction=0,unknownBreakRecords=0
 for(const record of records){
  recordedWage+=storedWage(record)
  if(record.income_only||record.is_unexcused_absence||!getShiftDurationMinutes(record.start_time,record.end_time))continue
  const saved=recordBreakSummary(record)
  if(!saved){unknownBreakRecords++;continue}
  breakMinutes+=saved.breakMinutes
  if(record.wage_type==="hourly")breakDeduction+=saved.wageDifference??0
 }
 return {recordedWage,breakMinutes,breakDeduction,unknownBreakRecords}
}

export function summarizeBreakDeductions(records){
 const groups=new Map()
 for(const record of records){
  if(record.wage_type!=="hourly")continue
  const saved=recordBreakSummary(record)
  if(!saved||saved.wageDifference<=0)continue
  const job=record.jobs
  if(!groups.has(record.job_id))groups.set(record.job_id,{jobName:job?.job_name||"알 수 없는 직업",jobColor:job?.color||"#6B7280",totalWageDifference:0,totalBreakMinutes:0,recordCount:0})
  const g=groups.get(record.job_id)
  g.totalWageDifference+=saved.wageDifference
  g.totalBreakMinutes+=saved.breakMinutes
  g.recordCount++
 }
 return [...groups.values()]
}

// Archived identities are retained in storage; only the report's choices are
// projected from the selected month's complete, owner-scoped evidence.
export function monthlyReportJobs(jobs,month,monthRecords,weeklySummary,receiptResult,fixturePayments=false){
 const relevant=new Set(monthRecords.map(r=>r.job_id))
 for(const pending of weeklySummary.pendingWeeks||[])relevant.add(pending.jobId)
 for(const allowance of weeklySummary.jobAllowances)if(allowance.totalAmount>0)relevant.add(allowance.jobId)
 for(const week of weeklySummary.attendanceReviewWeeks??[])for(const job of week.jobs)relevant.add(job.jobId)
 if(fixturePayments){
  for(const row of receiptResult?.rows||[])relevant.add(row.jobId)
  for(const job of jobs){
   if(Object.hasOwn(job.payment_estimates||{},month)||Object.hasOwn(job.wage_receipts||{},month))relevant.add(job.id)
  }
  // On incomplete receipt reads, do not make potentially saved history inaccessible.
  if(receiptResult?.status==='error')return jobs
 }
 return jobs.filter(job=>!job.is_deleted||relevant.has(job.id))
}

// One direct action in the existing withheld estimate message. Base-pay pending
// records already have a separate existing wage guide, so do not duplicate it.
export function weeklyReportReviewActions(pendingWeeks=[],jobs=[]){
 const actions=new Map()
 for(const row of pendingWeeks){
  if(row.reviewKind==="payroll")continue
  const job=jobs.find(j=>j.id===row.jobId);if(!job)continue
  const kind=row.reviewKind==="weekly"&&!job.is_deleted?"weekly":row.reviewKind==="attendance"?"attendance":"record"
  const date=row.reviewDates?.[0]||row.weekStart,key=job.id+":"+kind
  if(!actions.has(key)||date<actions.get(key).date)actions.set(key,{job,jobId:job.id,kind,date,reason:row.reason})
 }
 return [...actions.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.jobId.localeCompare(b.jobId))
}
