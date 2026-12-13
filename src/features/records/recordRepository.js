import {readRecordPages} from "./readRecordPages"

function requireOwner(userId){
  if(!userId)throw Error("Authentication required")
}

export async function queryDailyRecords(client,userId,date){
  requireOwner(userId)
  return readRecordPages(()=>client.from("work_records")
    .select("*, jobs(job_name, color, break_time_enabled, break_time_paid, break_time_policies)",{count:"exact"})
    .eq("date",date).eq("user_id",userId).order("start_time",{ascending:true}).order("id",{ascending:true}))
}

export async function saveRecord(client,userId,recordId,record){
  requireOwner(userId)
  if(record.user_id!==userId)throw Error("Record owner mismatch")
  const {error}=await (recordId
    ?client.from("work_records").update(record).eq("id",recordId).eq("user_id",userId)
    :client.from("work_records").insert([record]))
  if(error)throw error
}

export async function deleteRecord(client,userId,recordId){
  requireOwner(userId)
  if(!recordId)throw Error("Record required")
  const {error}=await client.from("work_records").delete().eq("id",recordId).eq("user_id",userId)
  if(error)throw error
}

export async function setJobAbsence(client,userId,jobId,date,jobName,checked){
  requireOwner(userId)
  if(!jobId||!date)throw Error("Job and date required")
  const {error}=await (checked
    ?client.from("work_records").insert({user_id:userId,job_id:jobId,date,start_time:null,end_time:null,daily_wage:0,meal_allowance:0,notes:jobName+" 무단결근",wage_type:"daily",work_description:"무단결근",is_unexcused_absence:true})
    :client.from("work_records").delete().eq("user_id",userId).eq("job_id",jobId).eq("date",date).eq("is_unexcused_absence",true))
  if(error)throw error
}

// Optional attribution only. Never fetch wages, dates or identifiers into GA;
// a currently empty ledger is not proof of the user's lifetime first record.
export async function queryLedgerPresence(client,userId){
 requireOwner(userId)
 const {data,error}=await client.from("work_records").select("id").eq("user_id",userId).limit(1)
 if(error||!Array.isArray(data))return null
 return data.length?"existing":"empty"
}


export async function observeLedgerPresence(client,userId,timeoutMs=1000){
 let timer
 try{
  return await Promise.race([queryLedgerPresence(client,userId).catch(()=>null),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),timeoutMs)})])
 }finally{clearTimeout(timer)}
}
