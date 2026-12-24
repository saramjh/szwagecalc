import {readRecordPages} from '../records/readRecordPages'
import {wageReceiptsEnabled} from "../payroll/wageReceiptModel"
import {premiumPersistenceEnabled} from "../payroll/premiumSnapshot"
const JOB_FIELDS="id, job_name, description, payday, color, break_time_enabled, break_time_paid, break_time_policies, weekly_allowance_enabled, weekly_allowance_min_hours, weekly_estimate_preference, weekly_estimate_preference_since"

// Preserve the original owner-scoped initialization and mutation contracts.
export async function ensureProfile(client,user,isCurrent){
  const {data,error}=await client.from("profiles").select("username").eq("user_id",user.id).single()
  if(!isCurrent())return null
  if(error&&error.code!=="PGRST116")throw error
  if(data)return data.username
  const username=user.email?.split("@")[0]
  if(!username)return null
  const {error:insertError}=await client.from("profiles").insert([{user_id:user.id,username}])
  if(insertError)throw insertError
  return username
}

export async function ensureDefaultJob(client,userId,isCurrent){
  const {data,error}=await client.from("jobs").select("id").eq("user_id",userId)
  if(error)throw error
  if(!isCurrent()||data?.length!==0)return
  const {data:job,error:insertError}=await client.from("jobs")
    .insert([{user_id:userId,job_name:"기본 직업"}]).select().single()
  if(insertError)throw insertError
  // Do not start any subsequent migration after the account changes.
  for(const table of ["hourly_rate_history","work_records"]){
    if(!isCurrent())return
    const {error:updateError}=await client.from(table).update({job_id:job.id}).is("job_id",null).eq("user_id",userId)
    if(updateError)console.error("Error migrating "+table,updateError)
  }
}

export async function queryJobs(client,userId){
  if(!userId)throw Error("Authentication required")
  // All existing-schema job identities remain available for historical reports.
  // New work choices are projected separately by useAccountWorkspace.
  const fields=JOB_FIELDS+", is_deleted"+(premiumPersistenceEnabled?", premium_policy_history, deduction_policy, payment_estimates":"")+(wageReceiptsEnabled?", payment_estimates_revision, wage_receipts, wage_receipts_revision":"")
  return readRecordPages(()=>client.from("jobs").select(fields,{count:"exact"}).eq("user_id",userId).order("created_at",{ascending:true}).order("id",{ascending:true}))
}

export async function updateHourlyRate(client,userId,jobId,rate,effectiveDate){
  const {data,error}=await client.rpc("atomic_update_hourly_rate",{
    p_user_id:userId,p_job_id:jobId,p_new_rate:Number(rate),p_effective_date:effectiveDate
  })
  if(error||data?.success!==true)throw error||Error("Rate save failed")
}
