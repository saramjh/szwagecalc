import dayjs from "./dayjsUtils"
import {FIXTURE_BUILD} from "../app/runtime"

const validDay=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&dayjs(value).isValid()&&dayjs(value).format("YYYY-MM-DD")===value
export function readWeeklyPolicy(record){
 const s=record?.calculation_snapshot, p=s?.weekly_policy
 if(![1,2].includes(s?.version)||s.basis_date!==record.date||s.basis_job_id!==record.job_id||s.wage_type!==record.wage_type||p?.version!==1||!validDay(record.date)||typeof p.enabled!=="boolean"||!Number.isFinite(p.minimum_hours)||p.minimum_hours<=0||p.minimum_hours>168)return null
 if(p.source==="effective_job_revision"){
  const h=s.condition_history
  if(h?.version!==1||!Number.isSafeInteger(p.revision)||p.revision<1||p.revision!==h.revision||p.effective_date!==h.effective_date||!validDay(p.effective_date)||p.effective_date>record.date)return null
 }else if(p.source==="confirmed_job_fact"){
  if(!Number.isSafeInteger(p.revision)||p.revision<1||!validDay(p.effective_date)||p.effective_date>record.date)return null
 }else if(p.source==="preview_confirmed_job_condition"){
  if(!FIXTURE_BUILD||!validDay(p.effective_date)||p.effective_date>record.date)return null
 }else if(p.source!=="job_setting_at_record"||p.captured_on!==record.date)return null
 return p
}
// Present-day job settings cannot stand in for an unrecorded historical or future policy.
export function captureWeeklyPolicy({recordToEdit, job, recordDate, today}){
 if(recordToEdit)return recordToEdit.date===recordDate&&recordToEdit.job_id===job?.id?readWeeklyPolicy(recordToEdit):null
 if(!validDay(recordDate)||recordDate!==today||typeof job?.weekly_allowance_enabled!=="boolean")return null
 const minimum=Number(job.weekly_allowance_min_hours??15)
 if(!Number.isFinite(minimum)||minimum<=0||minimum>168)return null
 return {version:1,source:"job_setting_at_record",captured_on:recordDate,enabled:job.weekly_allowance_enabled,minimum_hours:minimum}
}

export function weeklyEvidence(records,jobId){
 const scoped=records.filter(r=>r.job_id===jobId)
 const absences=scoped.filter(r=>r.is_unexcused_absence)
 const absentDates=new Set(absences.map(r=>r.date))
 if(absences.some(r=>r.start_time||r.end_time)||scoped.some(r=>!r.is_unexcused_absence&&r.start_time&&r.end_time&&absentDates.has(r.date)))return {status:"unknown",reason:"같은 날짜에 근무와 결근 기록이 충돌해요."}
 const work=scoped.filter(r=>r.wage_type==="hourly"&&r.start_time&&r.end_time&&!r.is_unexcused_absence)
 if(!work.length)return {status:"empty"}
 const policies=work.map(readWeeklyPolicy)
 if(policies.some(p=>!p))return {status:"unknown",reason:"당시 주휴 설정이 저장되지 않았어요."}
 const first=policies[0]
 if(policies.some(p=>p.enabled!==first.enabled||p.minimum_hours!==first.minimum_hours))return {status:"unknown",reason:"한 주 안의 저장된 주휴 설정이 서로 달라요."}
 return {status:first.enabled?"ready":"disabled",minimumHours:first.minimum_hours}
}
