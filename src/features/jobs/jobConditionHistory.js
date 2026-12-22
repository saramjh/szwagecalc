import dayjs from "../../utils/dayjsUtils"
export const CONDITION_HISTORY_ENABLED=process.env.REACT_APP_SIGUB_CONDITION_HISTORY==="1"
export const validConditionDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>="1900-01-01"&&dayjs(d).isValid()&&dayjs(d).format("YYYY-MM-DD")===d
export function prepareConditionSettings(settings){
 const {break_enabled,break_paid,break_policies,weekly_enabled,weekly_min_hours}=settings||{}
 if(typeof break_enabled!=="boolean"||typeof break_paid!=="boolean"||typeof weekly_enabled!=="boolean"||!Array.isArray(break_policies)||break_policies.length>24||
   !Number.isFinite(weekly_min_hours)||weekly_min_hours<=0||weekly_min_hours>168||
   (break_enabled?break_policies.length===0:break_paid||break_policies.length>0))return null
 let priorMax=0
 const next=[]
 for(const row of break_policies){
  const {minHours,maxHours,breakMinutes}=row||{}
  if(!Number.isFinite(minHours)||!Number.isFinite(maxHours)||minHours<priorMax||maxHours<=minHours||maxHours>24||
    !Number.isSafeInteger(breakMinutes)||breakMinutes<0||(breakMinutes>0&&breakMinutes>=minHours*60))return null
  priorMax=maxHours
  next.push({minHours,maxHours,breakMinutes})
 }
 return {break_enabled,break_paid,break_policies:next,weekly_enabled,weekly_min_hours}
}
export function datedConditions(row,date){
 if(!row||!Number.isSafeInteger(row.revision)||row.revision<1||!validConditionDate(row.effective_date)||!validConditionDate(date)||row.effective_date>date)return null
 const conditions=prepareConditionSettings(row)
 return conditions&&{...conditions,revision:row.revision,effective_date:row.effective_date}
}
const fields="revision,effective_date,break_enabled,break_paid,break_policies,weekly_enabled,weekly_min_hours"
const scoped=(client,userId,jobId)=>client.from("job_condition_history").select(fields).eq("user_id",userId).eq("job_id",jobId)
export async function queryConditionForDate(client,userId,jobId,date){
 if(!userId||!jobId||!validConditionDate(date))throw Error("condition scope required")
 const {data,error}=await scoped(client,userId,jobId).lte("effective_date",date).order("effective_date",{ascending:false}).order("revision",{ascending:false}).limit(1)
 if(error)throw error
 if(!Array.isArray(data))throw Error("condition result invalid")
 if(!data.length)return {status:"unknown",value:null}
 const value=datedConditions(data[0],date)
 if(!value)throw Error("condition row invalid")
 return {status:"ready",value}
}
export async function queryConditionHead(client,userId,jobId){
 if(!userId||!jobId)throw Error("condition scope required")
 const {data,error}=await scoped(client,userId,jobId).order("revision",{ascending:false}).limit(1)
 if(error)throw error
 if(!Array.isArray(data))throw Error("condition result invalid")
 if(!data.length)return {revision:0,latest:null}
 const latest=datedConditions(data[0],data[0].effective_date)
 if(!latest)throw Error("condition row invalid")
 return {revision:latest.revision,latest}
}
export async function appendConditionRevision(client,{jobId,effectiveDate,expectedRevision,settings}){
 const value=prepareConditionSettings(settings)
 if(!jobId||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||!validConditionDate(effectiveDate)||!value)throw Error("invalid conditions")
 const {data,error}=await client.rpc("append_job_conditions",{
  p_job:jobId,p_effective:effectiveDate,p_expected_revision:expectedRevision,p_break_enabled:value.break_enabled,p_break_paid:value.break_paid,
  p_break_policies:value.break_policies,p_weekly_enabled:value.weekly_enabled,p_weekly_min:value.weekly_min_hours})
 if(error)throw error
 if(!Number.isSafeInteger(data)||data!==expectedRevision+1)throw Error("unverified condition revision")
 return data
}
export function combineDatedJob(job,conditions){
 return {...job,break_time_policy_explicit:true,break_time_enabled:conditions.break_enabled,break_time_paid:conditions.break_paid,break_time_policies:conditions.break_policies,
  weekly_allowance_enabled:conditions.weekly_enabled,weekly_allowance_min_hours:conditions.weekly_min_hours}
}
