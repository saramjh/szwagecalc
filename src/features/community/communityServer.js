// Server contract candidate; not activated until production moderation and API gates pass.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const KINDS=new Set(["question","answer","comment"]),STATES=new Set(["pending","visible","hidden","deleted"])
const fields=new Set(["id","thread_id","kind","title","topic","body","status","alias_no","is_mine","is_author","date","article_id","answer_count","report_count","review_revision","hidden_reason","appeal_pending","appeal_used","report_reasons","unread_count","is_unread","parent_id","parent_alias_no"])
const REASONS=new Set(["privacy","abuse","spam","other"])
const validId=v=>typeof v==="string"&&UUID.test(v)
const int=v=>Number.isSafeInteger(v)&&v>=0
const invalid=()=>new Error("커뮤니티 정보를 확인하지 못했습니다.")
export function decodeCommunityEntry(v){
 if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).some(k=>!fields.has(k))||
  !validId(v.id)||!validId(v.thread_id)||!KINDS.has(v.kind)||!STATES.has(v.status)||
  typeof v.title!=="string"||v.title.length>100||typeof v.topic!=="string"||v.topic.length>40||
  typeof v.body!=="string"||v.body.length>3000||!int(v.alias_no)||v.alias_no===0||
  typeof v.is_mine!=="boolean"||typeof v.is_author!=="boolean"||
  typeof v.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||
  (v.article_id!==null&&(typeof v.article_id!=="string"||! /^[a-z0-9-]{1,80}$/.test(v.article_id)))||
  ((v.parent_id===undefined)!==(v.parent_alias_no===undefined))||
  (v.parent_id!==undefined&&v.parent_id!==null&&(!validId(v.parent_id)||v.parent_id===v.id||v.kind==="question"))||
  (v.parent_alias_no!==undefined&&v.parent_alias_no!==null&&(!v.parent_id||!int(v.parent_alias_no)||v.parent_alias_no===0))||
  !int(v.answer_count)||!int(v.review_revision)||typeof v.appeal_pending!=="boolean"||typeof v.appeal_used!=="boolean"||
  (v.hidden_reason!==null&&!REASONS.has(v.hidden_reason))||
  (v.report_reasons!==undefined&&(!v.report_reasons||typeof v.report_reasons!=="object"||Array.isArray(v.report_reasons)||Object.entries(v.report_reasons).some(([k,n])=>!REASONS.has(k)||!int(n))))||
  (v.report_count!==undefined&&!int(v.report_count))||(v.unread_count!==undefined&&!int(v.unread_count))||(v.is_unread!==undefined&&typeof v.is_unread!=="boolean"))throw invalid()
 // Keep only the audited projection; do not derive or accept a global author key.
 const {id,thread_id,kind,title,topic,body,status,alias_no,is_mine,is_author,date,article_id,answer_count,report_count,review_revision,hidden_reason,appeal_pending,appeal_used,report_reasons}=v
 return {id,threadId:thread_id,kind,title,topic,body,status,aliasNo:alias_no,isMine:is_mine,isAuthor:is_author,date,articleId:article_id,parentId:v.parent_id??null,parentAliasNo:v.parent_alias_no??null,answerCount:answer_count,reviewRevision:review_revision,hiddenReason:hidden_reason,appealPending:appeal_pending,appealUsed:appeal_used,unreadCount:v.unread_count||0,isUnread:v.is_unread===true,...(report_reasons===undefined?{}:{reportReasons:report_reasons}),...(report_count===undefined?{}:{reportCount:report_count})}
}
export function decodeCommunityResponse(action,data){
 if(!data||typeof data!=="object"||Array.isArray(data))throw invalid()
 if(action==="activity_count"&&Object.keys(data).length===1&&int(data.count))return {count:data.count}
 if(action==="activity"){
  if(Object.keys(data).some(k=>!["entries","offset","limit"].includes(k))||!Array.isArray(data.entries)||data.entries.length>30||!int(data.offset)||data.offset>5000||data.limit!==30)throw invalid()
  const entries=data.entries.map(v=>{
   if(!v||Object.keys(v).some(k=>!["thread_id","target_post_id","title","excerpt","unread_count","date"].includes(k))||!validId(v.thread_id)||!validId(v.target_post_id)||typeof v.title!=="string"||v.title.length>100||typeof v.excerpt!=="string"||v.excerpt.length>240||!int(v.unread_count)||v.unread_count===0||typeof v.date!=="string"||!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v.date))throw invalid()
   return {id:v.thread_id,threadId:v.thread_id,targetId:v.target_post_id,title:v.title,excerpt:v.excerpt,unreadCount:v.unread_count,date:v.date}
  })
  return {entries,offset:data.offset,hasMore:entries.length===30&&data.offset+30<=5000}
 }
 if(["list","detail","article","mine","queue","activity_target"].includes(action)){
  if(Object.keys(data).some(k=>!["entries","offset","limit"].includes(k))||!Array.isArray(data.entries)||data.entries.length>30||!int(data.offset)||data.offset>5000||data.limit!==30)throw invalid()
  const entries=data.entries.map(decodeCommunityEntry)
  if(entries.some(e=>e.status==="deleted"))throw invalid()
  if(action==="mine"&&entries.some(e=>!e.isMine))throw invalid()
  if(action!=="queue"&&entries.some(e=>e.reportCount!==undefined||e.reportReasons!==undefined||(!e.isMine&&(e.status!=="visible"||e.hiddenReason!==null||e.appealPending||e.appealUsed))))throw invalid()
  if(action==="activity_target"){
   const [parent,reply]=entries
   if(entries.length!==2||!parent.isMine||reply.isMine||entries.some(e=>e.status!=="visible")||parent.threadId!==reply.threadId||
    (reply.parentId===null?!(parent.kind==="question"&&reply.kind==="answer"):!(parent.id===reply.parentId&&parent.kind===reply.kind&&reply.kind!=="question")))throw invalid()
  }
  return {entries,offset:data.offset,hasMore:entries.length===30&&data.offset+30<=5000}
 }
 if(action==="capabilities"&&Object.keys(data).length===2&&typeof data.moderator==="boolean"&&typeof data.posting_open==="boolean")return {moderator:data.moderator,postingOpen:data.posting_open}
 if(action==="post"&&Object.keys(data).length===1){
  const entry=decodeCommunityEntry(data.entry)
  if(!entry.isMine||entry.reportCount!==undefined||entry.reportReasons!==undefined)throw invalid()
  return {entry}
 }
 const key={delete:"deleted",report:"reported",moderate:"moderated",appeal:"appealed",activity_read:"read"}[action]
 if(key&&Object.keys(data).length===1&&data[key]===true)return {[key]:true}
 throw invalid()
}
export async function communityRequest(client,userId,action,args={}){
 if(!validId(userId)||!["list","detail","article","mine","queue","capabilities","post","delete","report","moderate","appeal","activity","activity_count","activity_target","activity_read"].includes(action)||!args||typeof args!=="object"||Array.isArray(args))throw invalid()
 const versioned=["list","detail","article","mine","queue","post","activity","activity_count","activity_target","activity_read"].includes(action)
 const {data,error}=await client.rpc("community_action",{expected_user:userId,action:versioned?"v2_"+action:action,args})
 if(error){if(action==="post"&&error.code==="22023"&&error.message==="community blocked word"){const e=invalid();e.code="BLOCKWORD";throw e}throw invalid()}
 return decodeCommunityResponse(action,data)
}
