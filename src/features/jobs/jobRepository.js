function requireOwner(userId){
  if(!userId)throw Error("Authentication required")
}
export async function queryReservedColors(client,userId){
  requireOwner(userId)
  const {data,error}=await client.from("jobs").select("id,job_name,color,is_deleted").eq("user_id",userId)
  if(error)throw error
  return data||[]
}
export async function saveJob(client,userId,jobId,job){
  requireOwner(userId)
  if(Object.hasOwn(job,"user_id"))throw Error("Unexpected owner field")
  const {error}=await (jobId
    ?client.from("jobs").update(job).eq("id",jobId).eq("user_id",userId)
    :client.from("jobs").insert([{...job,user_id:userId}]).select())
  if(error)throw error
}
export async function archiveJob(client,userId,jobId){
  requireOwner(userId)
  if(!jobId)throw Error("Job required")
  const {error}=await client.from("jobs").update({is_deleted:true}).eq("id",jobId).eq("user_id",userId)
  if(error)throw error
}
export async function queryLatestRate(client,userId,jobId){
  requireOwner(userId)
  const {data,error}=await client.from("hourly_rate_history").select("hourly_rate, effective_date").eq("user_id",userId).eq("job_id",jobId).order("effective_date",{ascending:false}).limit(1)
  if(error)throw error
  return data?.[0]||null
}
export async function queryEffectiveRate(client,userId,jobId,date){
  requireOwner(userId)
  const {data,error}=await client.from("hourly_rate_history").select("id,hourly_rate").eq("user_id",userId).eq("job_id",jobId)
    .lte("effective_date",date).or("end_date.gte."+date+",end_date.is.null").order("effective_date",{ascending:false}).limit(2)
  if(error)throw error
  const rate=Number(data?.[0]?.hourly_rate)
  const status=data?.length>1?"ambiguous":data?.length===1&&Number.isFinite(rate)&&rate>0?"ready":"missing"
  return {status,rate:status==="ready"?rate:0,rateId:status==="ready"?data[0].id:null}
}
