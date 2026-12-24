import {buildRecord} from "../features/records/recordModel"
export const prepState=data=>({...data,novice_pending:data.novice_pending||[],novice_receipts:data.novice_receipts||[]})
const clone=x=>JSON.parse(JSON.stringify(x))
const problem=(code)=>{throw Error(code)}
const dateKey=/^\d{4}-\d{2}-\d{2}$/
const clockKey=/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/
function interval(date,start,end){
 if(typeof date!=="string"||!dateKey.test(date)||!clockKey.test(start)||!clockKey.test(end))return null
 const d=Date.parse(date+"T00:00:00Z"),a=Date.parse(date+"T"+start+"Z"),b=Date.parse(date+"T"+end+"Z")
 if(!Number.isFinite(a)||!Number.isFinite(b)||!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==date||a===b)return null
 return [a,b<a?b+86400000:b]
}
const owner=(row,user,job)=>row.user_id===user&&row.job_id===job
const present=(data,user,job)=>data.jobs.some(j=>j.id===job&&j.user_id===user&&j.is_deleted!==true)
const overlap=(a,b)=>a[0]<b[1]&&b[0]<a[1]
function assertInterval(data,r,exclude){
 const a=interval(r.date,r.start,r.end)
 if(!a)problem("invalid-clock")
 const midnight=Date.parse(r.date+"T00:00:00Z")
 for(const other of [...data.novice_pending,...data.work_records]){
  if(other.id===exclude||!owner(other,r.user_id,r.job_id))continue
  if(other.is_unexcused_absence&&other.date===r.date)problem("attendance-conflict")
  if(!other.start_time&&!other.end_time&&!other.start&&!other.end)continue
  const d=Date.parse(other.date+"T00:00:00Z")
  if(!Number.isFinite(d))problem("ambiguous-overlap")
  if(Math.abs(midnight-d)>86400000)continue
  const b=interval(other.date,other.start||other.start_time,other.end||other.end_time)
  if(!b||other.is_unexcused_absence)problem("ambiguous-overlap")
  if(overlap(a,b))problem("overlap")
 }
 return a
}
export function addNovicePending(input,user,job,row){
 const d=prepState(input)
 if(!present(d,user,job)||!(/^pending-[a-zA-Z0-9-]+$/).test(row?.id))problem("invalid-scope")
 if([...d.novice_pending,...d.novice_receipts.flatMap(r=>r.origins)].some(r=>r.id===row.id))problem("pending-id-exists")
 const origin={id:row.id,user_id:user,job_id:job,date:row.date,start:row.start,end:row.end}
 const span=assertInterval(d,origin)
 return {...d,novice_pending:[...d.novice_pending,{...origin,minutes:(span[1]-span[0])/60000}]}
}
export function reviseNovicePending(input,user,job,id,change){
 const d=prepState(input),row=d.novice_pending.find(r=>r.id===id&&owner(r,user,job))
 if(!row||!present(d,user,job))problem("invalid-scope")
 if(change===null)return {...d,novice_pending:d.novice_pending.filter(r=>r!==row)}
 const next={...row,start:change.start,end:change.end}
 const span=assertInterval(d,next,id)
 return {...d,novice_pending:d.novice_pending.map(r=>r===row?{...next,minutes:(span[1]-span[0])/60000}:r)}
}
export function inspectNovicePending(input,user,job,choices={}){
 const d=prepState(input)
 if(!present(d,user,job))problem("invalid-scope")
 return d.novice_pending.filter(r=>owner(r,user,job)).map(r=>{
  const found=d.hourly_rate_history.filter(x=>owner(x,user,job)&&x.effective_date<=r.date&&(!x.end_date||x.end_date>=r.date))
  const rate=found.length===1&&Number.isSafeInteger(Number(found[0].hourly_rate))&&Number(found[0].hourly_rate)>0?found[0]:null
  const c=choices[r.id],base={...r,rate:rate?{id:rate.id,amount:Number(rate.hourly_rate),effective:rate.effective_date,end:rate.end_date||null}:null}
  if(c?.kind==="fixed"){
   if(!Number.isSafeInteger(c.amount)||c.amount<=0||c.amount>100000000)return {...base,wageType:"daily",status:"fixed-unknown"}
   try{assertInterval(d,r,r.id)}catch(err){return {...base,status:err.message}}
   const out=buildRecord({userId:user,selectedJobId:job,recordDate:r.date,wageType:"daily",startTime:r.start,endTime:r.end,effectiveStart:r.start,effectiveEnd:r.end,calculationJob:{id:job,break_time_enabled:false,break_time_paid:false,break_time_policies:[]},appliedRate:null,appliedRateId:null,mealAllowance:0,fixedDailyWage:c.amount,notes:"",preserveWage:false})
   if(out.error)return {...base,status:"unsupported"}
   return {...base,wageType:"daily",status:"ready",gross:out.record.daily_wage,prepared:{id:"pay-"+r.id,...out.record}}
  }
  if(!rate)return {...base,status:found.length>1?"rate-conflict":"rate-unknown"}
  if(!c||!["deduct","no-deduction"].includes(c.kind))return {...base,status:"deduction-unknown"}
  const minutes=c.kind==="no-deduction"?0:c.minutes
  if(!Number.isSafeInteger(minutes)||minutes<0||minutes>=r.minutes||(c.kind==="deduct"&&minutes===0))return {...base,status:"deduction-invalid"}
  try { assertInterval(d,r,r.id) } catch (err) {return {...base,status:err.message}}
  const policy={id:job,break_time_enabled:minutes>0,break_time_paid:false,break_time_policy_explicit:true,break_time_policies:minutes>0?[{minHours:0,maxHours:24,breakMinutes:minutes}]:[]}
  const out=buildRecord({userId:user,selectedJobId:job,recordDate:r.date,wageType:"hourly",startTime:r.start,endTime:r.end,effectiveStart:r.start,effectiveEnd:r.end,calculationJob:policy,appliedRate:Number(rate.hourly_rate),appliedRateId:rate.id,mealAllowance:0,notes:"",preserveWage:false})
  if(out.error)return {...base,status:"unsupported"}
  return {...base,status:"ready",gross:out.record.daily_wage,deduction:minutes,prepared:{id:"pay-"+r.id,...out.record,calculation_snapshot:{...out.record.calculation_snapshot,preview_contract_break:{scope:c.kind,confirmed_payroll_deduction_minutes:minutes}}}}
 })
}
export function reviewNovicePending(data,user,job,ids,choices,scope){
 if(!scope||!dateKey.test(scope.start)||!dateKey.test(scope.end)||scope.start>scope.end||!Array.isArray(ids)||ids.length<1||new Set(ids).size!==ids.length)problem("invalid-selection")
 const all=inspectNovicePending(data,user,job,choices)
 const rows=ids.map(id=>all.find(x=>x.id===id))
 if(rows.some(r=>!r||r.status!=="ready"||r.date<scope.start||r.date>scope.end))problem("recheck-selection")
 const selectedChoices=Object.fromEntries(ids.map(i=>[i,choices[i]]))
 return {user,job,scope,ids,choices:selectedChoices,rows}
}
export function commitNovicePending(input,user,job,review,confirmationId){
 if(!review||review.user!==user||review.job!==job||typeof confirmationId!=="string"||!/^confirm-[a-zA-Z0-9-]+$/.test(confirmationId))problem("invalid-confirmation")
 const data=prepState(input)
 const past=data.novice_receipts.find(r=>r.confirmationId===confirmationId)
 if(past){
  if(past.review!==JSON.stringify(review))problem("replay-conflict")
  return {data,receipt:past,replay:true}
 }
 const current=reviewNovicePending(data,user,job,review.ids,review.choices,review.scope)
 if(JSON.stringify(current)!==JSON.stringify(review))problem("changed-review")
 const receipt={confirmationId,user_id:user,job_id:job,review:JSON.stringify(current),origins:clone(data.novice_pending.filter(r=>review.ids.includes(r.id))),finalIds:current.rows.map(r=>r.prepared.id)}
 if(receipt.finalIds.some(i=>data.work_records.some(r=>r.id===i)))problem("promoted-id-exists")
 return {data:{...data,novice_pending:data.novice_pending.filter(r=>!review.ids.includes(r.id)),work_records:[...data.work_records,...current.rows.map(r=>r.prepared)],novice_receipts:[...data.novice_receipts,receipt]},receipt,replay:false}
}
