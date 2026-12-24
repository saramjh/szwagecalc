import dayjs from "../../utils/dayjsUtils"
import {weeklyEstimateRequested} from "../../utils/weeklyPolicyEvidence"
// A pending shift is real attendance, never an earned amount or eligibility decision.
// UTC here represents the recorded local wall-clock components, not a timezone conversion.
const midnight=d=>Date.parse(d+"T00:00:00Z")
export function pendingTouchesWeek(rows,jobId,start,end){
 const lo=midnight(start),hi=midnight(end)+86400000
 return rows.some(r=>{
  if(jobId&&jobId!=="all"&&r.job_id!==jobId)return false
  const a=Date.parse(r.date+"T"+r.start+"Z"),b=a+Number(r.minutes)*60000
  return Number.isFinite(a)&&Number.isFinite(b)&&b>a&&a<hi&&b>lo
 })
}
export function pendingMonthAllowance(rows,month,jobId){
 const date=dayjs(month+"-01")
 for(let d=date.startOf("isoWeek");d.endOf("isoWeek").isSameOrBefore(date.endOf("month"),"day");d=d.add(1,"week")){
  if(pendingTouchesWeek(rows,jobId,d.format("YYYY-MM-DD"),d.endOf("isoWeek").format("YYYY-MM-DD")))return true
 }
 return false
}
export function pendingWeeklyProgress(result,rows,jobId,start=result.weekStart,end=result.weekEnd,job,confirmedWeeklyFor){
 const touching=rows.filter(r=>pendingTouchesWeek([r],jobId,start,end))
 const relevant=touching.filter(r=>weeklyEstimateRequested(job,r.date,confirmedWeeklyFor))
 if(result.needsAttendanceReview||!touching.length)return result
 if(!relevant.length){
  // Do not show a partial active historical estimate if the week also contains
  // an unpriced shift. The user chose not to be led into weekly estimation.
  if(result.status==="estimated"||result.eligible)return {...result,status:"excluded",eligible:null,allowanceAmount:null,totalWorkHours:0,legacyReferenceAmount:0,reason:"미계산 근무가 있어 주휴 추정을 제외했어요.",progressPercent:null,hoursNeeded:null}
  return result
 }
 return {...result,status:"unknown",eligible:false,allowanceAmount:0,legacyReferenceAmount:0,reason:"급여 미계산 근무가 있어서 주휴수당 추정을 보류했어요.",pendingTime:true,reviewKind:"payroll",reviewDates:relevant.map(r=>r.date).sort(),progressPercent:null,hoursNeeded:null}
}
