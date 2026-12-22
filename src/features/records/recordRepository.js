import {readRecordPages} from "./readRecordPages"
import {getShiftDurationMinutes} from "../../utils/time"

function requireOwner(userId){
  if(!userId)throw Error("Authentication required")
}

export async function queryDailyRecords(client,userId,date){
  requireOwner(userId)
  return readRecordPages(()=>client.from("work_records")
    .select("*, jobs(job_name, color, break_time_enabled, break_time_paid, break_time_policies)",{count:"exact"})
    .eq("date",date).eq("user_id",userId).order("start_time",{ascending:true}).order("id",{ascending:true}))
}

function dateAnchor(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const epoch = Date.parse(date+"T00:00:00Z")
  return Number.isFinite(epoch) && new Date(epoch).toISOString().slice(0,10)===date ? epoch : null
}
function shiftInterval(date,start,end) {
  const epoch=dateAnchor(date), duration=getShiftDurationMinutes(start,end)
  if (epoch===null || duration===null || duration<=0) return null
  const [h,m,s=0]=start.split(":").map(Number)
  const from=epoch/60000+h*60+m+s/60
  return {from,to:from+duration}
}

// Both adjacent dates are necessary for two shifted clocks that cross midnight.
// This client preflight is not a transaction/concurrency guard.
export async function checkWorkRecordOverlap(client,userId,recordId,record) {
  requireOwner(userId)
  if (record.user_id!==userId || !record.job_id) throw Error("Missing work record owner or job")
  const target=shiftInterval(record.date,record.start_time,record.end_time)
  if (!target) throw Error("Invalid work record time")
  const epoch=dateAnchor(record.date)
  const dateAt=offset=>new Date(epoch+offset*86400000).toISOString().slice(0,10)
  const rows=await readRecordPages(()=>client.from("work_records")
    .select("id,date,start_time,end_time,is_unexcused_absence",{count:"exact"})
    .eq("user_id",userId).eq("job_id",record.job_id).gte("date",dateAt(-1)).lte("date",dateAt(1))
    .order("date",{ascending:true}).order("id",{ascending:true}))
  for (const row of rows) {
    if (row.id===recordId || row.is_unexcused_absence || (!row.start_time && !row.end_time)) continue
    const other=shiftInterval(row.date,row.start_time,row.end_time)
    if (!other) throw Error("Invalid existing work record time")
    if (target.from<other.to && other.from<target.to) return true
  }
  return false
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
  if(checked){
    const {error}=await client.from("work_records").insert({user_id:userId,job_id:jobId,date,start_time:null,end_time:null,daily_wage:0,meal_allowance:0,notes:jobName+" 무단결근",wage_type:"daily",work_description:"무단결근",is_unexcused_absence:true})
    if(error)throw error
    return
  }
  // Only remove pure markers. Legacy rows with hours, pay or calculation evidence
  // must not disappear while resolving a stale checkbox or a conflicting day.
  const {data,error}=await client.from("work_records").delete()
    .eq("user_id",userId).eq("job_id",jobId).eq("date",date).eq("is_unexcused_absence",true)
    .is("start_time",null).is("end_time",null).eq("daily_wage",0)
    .or("meal_allowance.is.null,meal_allowance.eq.0").is("calculation_snapshot",null).select("id")
  if(error)throw error
  if(!Array.isArray(data)||!data.length)throw Error("No matching pure absence marker was removed")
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
