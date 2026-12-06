const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const int=v=>Number.isSafeInteger(v)&&v>=0
const str=(v,n)=>typeof v==="string"&&v.length<=n
const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))
const date=v=>str(v,16)&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v)
const reasons=["privacy","abuse","spam","other"]
const actions=["author","trash","restore","hide","show","purge","resolve","block_add","block_remove"]
const invalid=()=>new Error("관리 요청을 확인하지 못했습니다.")
const writes=["admin_trash","admin_restore","admin_hide","admin_show","admin_purge","admin_resolve"]
export function decodeAdmin(op,data){
 if(op==="admin_author"){
  if(!exact(data,["account_id","email"])||!uuid(data.account_id)||(data.email!==null&&!str(data.email,320)))throw invalid()
  return data
 }
 if(op==="admin_words"){
  if(!exact(data,["words"])||!Array.isArray(data.words)||data.words.length>500||data.words.some(w=>!str(w,80)||w.length<2))throw invalid()
  return data
 }
 if(op==="admin_list"||op==="admin_audit"){
  if(!exact(data,["entries","offset","limit"])||!Array.isArray(data.entries)||data.entries.length>30||!int(data.offset)||data.offset>5000||data.limit!==30)throw invalid()
  for(const v of data.entries){
   if(op==="admin_list"){
    if(!exact(v,["id","kind","title","body","topic","thread_id","status","date","revision","report_count","report_reasons","appeal_pending","hidden_reason"])||!uuid(v.id)||!uuid(v.thread_id)||!["question","answer","comment"].includes(v.kind)||!["pending","visible","hidden","trash"].includes(v.status)||!str(v.title,100)||!str(v.body,3000)||!str(v.topic,40)||!date(v.date)||!int(v.revision)||!int(v.report_count)||typeof v.appeal_pending!=="boolean"||(v.hidden_reason!==null&&!reasons.includes(v.hidden_reason))||!v.report_reasons||typeof v.report_reasons!=="object"||Array.isArray(v.report_reasons)||Object.entries(v.report_reasons).some(([k,n])=>!reasons.includes(k)||!int(n)))throw invalid()
   }else if(!exact(v,["id","post_id","action","reason","date"])||!int(v.id)||(v.post_id!==null&&!uuid(v.post_id))||!actions.includes(v.action)||!str(v.reason,200)||!date(v.date))throw invalid()
  }
  return {...data,hasMore:data.entries.length===30&&data.offset+30<=5000}
 }
 if(["admin_block_add","admin_block_remove"].includes(op)&&exact(data,["ok"])&&data.ok===true)return data
 if(writes.includes(op)&&exact(data,["changed"])&&int(data.changed)&&data.changed>=1&&data.changed<=50)return data
 throw invalid()
}
export async function adminRequest(connection,op,args={}){
 if(!uuid(connection?.userId)||!["admin_list","admin_words","admin_audit","admin_author","admin_block_add","admin_block_remove",...writes].includes(op))throw invalid()
 const {data,error}=await connection.client.rpc("community_action",{expected_user:connection.userId,action:op,args})
 if(error)throw invalid()
 return decodeAdmin(op,data)
}
