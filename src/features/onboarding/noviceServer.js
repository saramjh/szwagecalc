import {useCallback,useEffect,useRef,useState} from "react"
import {supabase} from "../../supabaseClient"
import {FIXTURE_BUILD} from "../../app/runtime"
export const SERVER_NOVICE_ENABLED=!FIXTURE_BUILD&&process.env.REACT_APP_SIGUB_SERVER_NOVICE==="1"
export const SERVER_NOVICE_CHANGED="sigub-server-novice-data-changed"
const notify=()=>window.dispatchEvent(new Event(SERVER_NOVICE_CHANGED))
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isoDate=/^\d{4}-\d{2}-\d{2}$/
const hhmm=/^([01]\d|2[0-3]):[0-5]\d$/
const duration=(a,b)=>{const t=x=>Number(x.slice(0,2))*60+Number(x.slice(3,5));return(t(b)-t(a)+1440)%1440}
export function normalizePending(row,userId){
 const start=String(row.start_time||"").slice(0,5),end=String(row.end_time||"").slice(0,5)
 if(row.user_id!==userId||!uuidPattern.test(row.id)||!uuidPattern.test(row.job_id)||!isoDate.test(row.date)||!hhmm.test(start)||!hhmm.test(end)||start===end||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error("pending response invalid")
 return {id:row.id,user_id:row.user_id,job_id:row.job_id,date:row.date,start,end,revision:row.revision,minutes:duration(start,end)}
}
async function resultOf(query){const {data,error}=await query;if(error)throw error;return data}
async function paged(client,table,columns,userId,sortKeys){
 const rows=[]
 for(let from=0;from<100000;from+=250){
  let q=client.from(table).select(columns).eq("user_id",userId)
  for(const k of sortKeys)q=q.order(k,{ascending:true})
  const page=await resultOf(q.range(from,from+249))
  if(!Array.isArray(page))throw Error("read incomplete")
  rows.push(...page)
  if(page.length<250)return rows
 }
 throw Error("read requires pagination review")
}
export async function loadNoviceSnapshot(client,userId){
 if(!uuidPattern.test(userId))throw Error("owner required")
 const [pending,facts,guide,hasPaid]=await Promise.all([
  paged(client,"sigub_pending_work","id,user_id,job_id,date,start_time,end_time,revision",userId,["date","id"]),
  paged(client,"sigub_job_facts","user_id,job_id,kind,revision,effective_date,value",userId,["job_id","kind","revision"]),
  resultOf(client.from("sigub_onboarding_state").select("user_id,seen,paused_step").eq("user_id",userId).limit(1)),
  resultOf(client.from("work_records").select("id").eq("user_id",userId).limit(1))
 ])
 if(!Array.isArray(guide)||!Array.isArray(hasPaid)||guide.some(r=>r.user_id!==userId))throw Error("owner read invalid")
 const normalized=pending.map(r=>normalizePending(r,userId))
 if(new Set(normalized.map(r=>r.id)).size!==normalized.length)throw Error("pending read changed")
 const jobs={}
 for(const r of facts){
  if(r.user_id!==userId||!uuidPattern.test(r.job_id)||!["rest","weekly"].includes(r.kind)||!Number.isSafeInteger(r.revision)||r.revision<1||!isoDate.test(r.effective_date)||!r.value||typeof r.value!=="object")throw Error("fact scope invalid")
  const target=jobs[r.job_id]||(jobs[r.job_id]={jobSettingsHistory:[]})
  target.jobSettingsHistory.push({effective:r.effective_date,revision:r.revision,[r.kind]:r.value})
 }
 return {pending:normalized,jobs,seen:guide[0]?.seen===true,pausedStep:guide[0]?.paused_step||null,enrolled:Boolean(guide.length||pending.length),hasPaid:hasPaid.length>0}
}
export function useNoviceServer(userId,enabled=SERVER_NOVICE_ENABLED){
 const [snapshot,setSnapshot]=useState(null),[refresh,setRefresh]=useState(0)
 const generation=useRef(0)
 const reload=useCallback(()=>setRefresh(v=>v+1),[])
 // A validated write receipt is visible in the same render as the editor closes.
 // Invalidate an older in-flight read; a fresh server read remains authoritative.
 const applyPendingReceipt=useCallback((row,removed=[])=>{
  generation.current++
  setSnapshot(prev=>prev?.owner===userId&&prev.status==="ready"?{...prev,enrolled:true,pending:[...prev.pending.filter(r=>!removed.includes(r.id)&&r.id!==row?.id),...(row?[row]:[])].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))}:prev)
  reload()
 },[userId,reload])
 useEffect(()=>{
  if(!enabled||!userId)return
  const seq=++generation.current
  loadNoviceSnapshot(supabase,userId).then(value=>{if(seq===generation.current)setSnapshot({owner:userId,status:"ready",...value})}).catch(()=>{if(seq===generation.current)setSnapshot(prev=>({...(prev?.owner===userId?prev:{}),owner:userId,status:"error"}))})
  // This is a generation counter, not a DOM ref.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return()=>{if(seq===generation.current)generation.current++}
 },[userId,enabled,refresh])
 useEffect(()=>{
  if(!enabled||!userId)return
  window.addEventListener(SERVER_NOVICE_CHANGED,reload);window.addEventListener("focus",reload)
  return()=>{window.removeEventListener(SERVER_NOVICE_CHANGED,reload);window.removeEventListener("focus",reload)}
 },[userId,enabled,reload])
 return snapshot?.owner===userId?{...snapshot,reload,applyPendingReceipt}:{status:enabled?"loading":"off",pending:[],jobs:{},reload,applyPendingReceipt}
}
export async function saveServerPending(client,userId,jobId,row,revision=0){
 const d=await resultOf(client.rpc("sigub_save_pending",{p_job:jobId,p_id:row.id,p_date:row.date,p_start:row.start,p_end:row.end,p_expected:revision}))
 const out=normalizePending(d,userId)
 if(out.id!==row.id||out.job_id!==jobId||out.date!==row.date||out.start!==row.start||out.end!==row.end)throw Error("pending receipt mismatch")
 notify();return out
}
export async function deleteServerPending(client,jobId,row){
 const ok=await resultOf(client.rpc("sigub_delete_pending",{p_job:jobId,p_id:row.id,p_expected:row.revision}))
 if(ok!==true)throw Error("delete receipt invalid")
 notify()
}
export async function markServerGuide(client,paused){
 const ok=await resultOf(client.rpc("sigub_mark_onboarding",{p_paused:paused||null}))
 if(ok!==true)throw Error("onboarding receipt invalid")
 notify()
}
export async function saveMissingServerRate(client,jobId,day,effective,amount){
 const out=await resultOf(client.rpc("sigub_save_missing_rate",{p_job:jobId,p_record_date:day,p_effective:effective,p_rate:amount}))
 if(out?.success!==true)throw Error("rate receipt invalid")
 notify();window.dispatchEvent(new Event("work-records-changed"));return true
}
export async function readFactHeads(client,userId,jobId){
 const rows=(await Promise.all(["rest","weekly"].map(kind=>resultOf(client.from("sigub_job_facts").select("user_id,job_id,kind,revision").eq("user_id",userId).eq("job_id",jobId).eq("kind",kind).order("revision",{ascending:false}).limit(1))))).flat()
 if(!Array.isArray(rows)||rows.some(r=>r.user_id!==userId||r.job_id!==jobId))throw Error("fact owner invalid")
 return {rest:rows.find(r=>r.kind==="rest")?.revision||0,weekly:rows.find(r=>r.kind==="weekly")?.revision||0}
}
export async function saveServerFacts(client,jobId,effective,changes){
 const out=await resultOf(client.rpc("sigub_append_job_facts",{p_job:jobId,p_effective:effective,p_changes:changes}))
 if(!out||changes.some(c=>out[c.kind]!==c.expected+1))throw Error("fact receipt invalid")
 notify();return out
}
export function inspectServerPending(rows,rateMap,choices={}){
 return rows.map(r=>{
  const rates=(rateMap[r.job_id]||[]).filter(x=>x.effective<=r.date&&(!x.end||x.end>=r.date))
  const rate=rates.length===1&&Number.isSafeInteger(rates[0].amount)&&rates[0].amount>0?rates[0]:null
  if(!rate)return {...r,rate:null,status:rates.length>1?"rate-conflict":"rate-unknown"}
  const c=choices[r.id],ded=c?.kind==="no-deduction"?0:c?.kind==="deduct"?c.minutes:null
  if(ded===null||ded===undefined)return {...r,rate,status:"deduction-unknown"}
  if(!Number.isSafeInteger(ded)||ded<0||ded>=r.minutes||(c.kind==="deduct"&&ded===0))return {...r,rate,status:"deduction-invalid"}
  return {...r,rate,status:"ready",deduction:ded,gross:Math.round((r.minutes-ded)*rate.amount/60)}
 })
}
export async function reviewServerPending(client,job,period,ids,fields){
 const choices=ids.map(id=>({id,minutes:fields[id]?.kind==="no-deduction"?0:fields[id]?.minutes}))
 if(choices.some(c=>!Number.isSafeInteger(c.minutes)||c.minutes<0))throw Error("deduction required")
 const d=await resultOf(client.rpc("sigub_review_pending",{p_job:job,p_start:period.start,p_end:period.end,p_choices:choices}))
 if(d?.job!==job||!Array.isArray(d.rows)||d.rows.length!==ids.length||new Set(d.rows.map(r=>r.id)).size!==ids.length||d.rows.some(r=>!ids.includes(r.id)||!Number.isSafeInteger(r.gross)||r.gross<0))throw Error("review receipt invalid")
 return d
}
export async function commitServerPending(client,job,review,confirmation){
 const out=await resultOf(client.rpc("sigub_commit_pending",{p_job:job,p_confirmation:confirmation,p_review:review}))
 if(!Array.isArray(out?.finalIds)||out.finalIds.length!==review.rows.length||out.finalIds.some(id=>!review.rows.some(r=>r.id===id)))throw Error("commit receipt invalid")
 notify();return {receipt:out,replay:out.replay===true}
}
