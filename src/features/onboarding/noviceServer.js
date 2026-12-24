import {useCallback,useEffect,useRef,useState} from "react"
import {supabase} from "../../supabaseClient"
import {FIXTURE_BUILD} from "../../app/runtime"
export const SERVER_NOVICE_ENABLED=!FIXTURE_BUILD&&process.env.REACT_APP_SIGUB_SERVER_NOVICE==="1"
export const SERVER_NOVICE_CHANGED="sigub-server-novice-data-changed"
const notify=()=>window.dispatchEvent(new Event(SERVER_NOVICE_CHANGED))
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isoDate=/^\d{4}-\d{2}-\d{2}$/
const validDate=value=>{
 if(typeof value!=="string"||!isoDate.test(value)||value<"1900-01-01"||value>"9999-12-31")return false
 const date=new Date(value+"T00:00:00Z")
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value
}
const MAX_AMOUNT=100000000
const isRevision=value=>Number.isSafeInteger(value)&&value>0&&value<=2147483647
const isAmount=value=>Number.isSafeInteger(value)&&value>0&&value<=MAX_AMOUNT
const validId=id=>typeof id==="string"&&uuidPattern.test(id)
const validRecordClock=value=>typeof value==="string"&&(hhmm.test(value)||(/^([01]\d|2[0-3]):[0-5]\d:00$/).test(value))
const hhmm=/^([01]\d|2[0-3]):[0-5]\d$/
const duration=(a,b)=>{const t=x=>Number(x.slice(0,2))*60+Number(x.slice(3,5));return(t(b)-t(a)+1440)%1440}
export function normalizePending(row,userId){
 if(!row||row.user_id!==userId||!validId(row.id)||!validId(row.job_id)||!validDate(row.date)||row.date==="9999-12-31"||!validRecordClock(row.start_time)||!validRecordClock(row.end_time)||!isRevision(row.revision))throw Error("pending response invalid")
 const start=row.start_time.slice(0,5),end=row.end_time.slice(0,5)
 if(start===end)throw Error("pending response invalid")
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
 if(!validId(userId))throw Error("owner required")
 const [pending,facts,guide,hasPaid]=await Promise.all([
  paged(client,"sigub_pending_work","id,user_id,job_id,date,start_time,end_time,revision",userId,["date","id"]),
  paged(client,"sigub_job_facts","user_id,job_id,kind,revision,effective_date,value",userId,["job_id","kind","revision"]),
  resultOf(client.from("sigub_onboarding_state").select("user_id,seen,paused_step").eq("user_id",userId).limit(1)),
  resultOf(client.from("work_records").select("id,user_id").eq("user_id",userId).limit(1))
 ])
 if(!Array.isArray(guide)||guide.length>1||!Array.isArray(hasPaid)||hasPaid.length>1||guide.some(r=>r?.user_id!==userId)||hasPaid.some(r=>r?.user_id!==userId||!validId(r.id)))throw Error("owner read invalid")
 const normalized=pending.map(r=>normalizePending(r,userId))
 if(new Set(normalized.map(r=>r.id)).size!==normalized.length)throw Error("pending read changed")
 const jobs={}
 for(const r of facts){
  if(r.user_id!==userId||!validId(r.job_id)||!["rest","weekly"].includes(r.kind)||!isRevision(r.revision)||!validDate(r.effective_date)||!r.value||typeof r.value!=="object"||Array.isArray(r.value))throw Error("fact scope invalid")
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
 return enabled&&snapshot?.owner===userId?{...snapshot,reload,applyPendingReceipt}:{status:enabled?"loading":"off",pending:[],jobs:{},reload,applyPendingReceipt}
}
export async function saveServerPending(client,userId,jobId,row,revision=0){
 const d=await resultOf(client.rpc("sigub_save_pending",{p_job:jobId,p_id:row.id,p_date:row.date,p_start:row.start,p_end:row.end,p_expected:revision}))
 const out=normalizePending(d,userId)
 if(out.id!==row.id||out.job_id!==jobId||out.date!==row.date||out.start!==row.start||out.end!==row.end||!(out.revision===revision+1||(revision>0&&out.revision===revision)))throw Error("pending receipt mismatch")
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
 const kinds=["rest","weekly"]
 const pages=await Promise.all(kinds.map(kind=>resultOf(client.from("sigub_job_facts").select("user_id,job_id,kind,revision").eq("user_id",userId).eq("job_id",jobId).eq("kind",kind).order("revision",{ascending:false}).limit(1))))
 if(pages.some((page,i)=>!Array.isArray(page)||page.length>1||page.some(r=>r?.user_id!==userId||r.job_id!==jobId||r.kind!==kinds[i]||!isRevision(r.revision))))throw Error("fact owner invalid")
 const rows=pages.flat()
 return {rest:rows.find(r=>r.kind==="rest")?.revision||0,weekly:rows.find(r=>r.kind==="weekly")?.revision||0}
}
export async function saveServerFacts(client,jobId,effective,changes){
 const out=await resultOf(client.rpc("sigub_append_job_facts",{p_job:jobId,p_effective:effective,p_changes:changes}))
 if(!out||changes.some(c=>out[c.kind]!==c.expected+1))throw Error("fact receipt invalid")
 notify();return out
}
export async function saveServerWeeklyPreference(client,job,effective,value,expected){
 const preference=value.enabled?"on":"off"
 const out=await resultOf(client.rpc("sigub_choose_weekly_estimate",{p_job:job.id,p_effective:effective,p_enabled:value.enabled,p_min_hours:value.minHours,p_expected:expected,p_expected_preference:job.weekly_estimate_preference??null}))
 if(out?.weekly!==expected+1||out.preference!==preference)throw Error("weekly choice receipt invalid")
 notify();return out
}
export function inspectServerPending(rows,rateMap,choices={}){
 return rows.map(r=>{
  const rates=(rateMap[r.job_id]||[]).filter(x=>x.effective<=r.date&&(!x.end||x.end>=r.date))
  const rate=rates.length===1&&isAmount(rates[0].amount)?rates[0]:null
  const c=choices[r.id]
  if(c?.kind==="fixed")return isAmount(c.amount)?{...r,rate,wageType:"daily",status:"ready",gross:c.amount}:{...r,rate,wageType:"daily",status:"fixed-unknown"}
  if(!rate)return {...r,rate:null,status:rates.length>1?"rate-conflict":"rate-unknown"}
  const ded=c?.kind==="no-deduction"?0:c?.kind==="deduct"?c.minutes:null
  if(ded===null||ded===undefined)return {...r,rate,status:"deduction-unknown"}
  if(!Number.isSafeInteger(ded)||ded<0||ded>=r.minutes||(c.kind==="deduct"&&ded===0))return {...r,rate,status:"deduction-invalid"}
  return {...r,rate,status:"ready",deduction:ded,gross:Math.round((r.minutes-ded)*rate.amount/60)}
 })
}
// Validate server-computed receipts before they ever reach the confirmation UI.
const validPeriod=period=>period&&validDate(period.start)&&validDate(period.end)&&period.start<=period.end&&(Date.parse(period.end)-Date.parse(period.start))/86400000<=366
const validSelection=ids=>Array.isArray(ids)&&ids.length>=1&&ids.length<=100&&ids.every(validId)&&new Set(ids).size===ids.length
const choiceValid=c=>c&&validId(c.id)&&(Object.prototype.hasOwnProperty.call(c,"fixedAmount")?Object.keys(c).length===2&&isAmount(c.fixedAmount):Object.keys(c).length===2&&Number.isSafeInteger(c.minutes)&&c.minutes>=0&&c.minutes<=1439)
function validReview(receipt,job,period,choices){
 if(!receipt||receipt.job!==job||receipt.start!==period.start||receipt.end!==period.end||!Array.isArray(receipt.choices)||!Array.isArray(receipt.rows)||receipt.choices.length!==choices.length||receipt.rows.length!==choices.length)return false
 const expected=new Map(choices.map(c=>[c.id,c]))
 if(!validSelection(receipt.choices.map(c=>c?.id))||!validSelection(receipt.rows.map(r=>r?.id)))return false
 if(receipt.choices.some(c=>!choiceValid(c)||!expected.has(c.id)||c.fixedAmount!==expected.get(c.id).fixedAmount||c.minutes!==expected.get(c.id).minutes))return false
 return receipt.rows.every(row=>{
  const choice=expected.get(row.id)
  if(!choice||!isRevision(row.revision)||!validDate(row.date)||row.date<period.start||row.date>period.end||!hhmm.test(row.start)||!hhmm.test(row.end)||row.start===row.end||row.minutes!==duration(row.start,row.end)||!Number.isSafeInteger(row.gross)||row.gross<0)return false
  if("fixedAmount" in choice)return row.wageType==="daily"&&row.gross===choice.fixedAmount&&row.deduction===undefined&&row.rate===undefined
  const rate=row.rate
  return row.wageType===undefined&&row.deduction===choice.minutes&&row.deduction<row.minutes&&rate&&validId(rate.id)&&isAmount(rate.amount)&&validDate(rate.effective)&&rate.effective<=row.date&&(rate.end===null||(validDate(rate.end)&&rate.end>=row.date))&&row.gross===Math.round((row.minutes-row.deduction)*rate.amount/60)
 })
}
export async function reviewServerPending(client,job,period,ids,fields){
 if(!validId(job)||!validPeriod(period)||!validSelection(ids))throw Error("review scope invalid")
 const choices=ids.map(id=>{
  const field=fields?.[id]
  if(field?.kind==="fixed")return {id,fixedAmount:field.amount}
  if(field?.kind==="deduct")return {id,minutes:field.minutes}
  return {id,minutes:field?.kind==="no-deduction"?0:null}
 })
 if(choices.some(c=>!choiceValid(c)))throw Error("amount or deduction required")
 const d=await resultOf(client.rpc("sigub_review_pending",{p_job:job,p_start:period.start,p_end:period.end,p_choices:choices}))
 if(!validReview(d,job,period,choices))throw Error("review receipt invalid")
 return d
}
export async function commitServerPending(client,job,review,confirmation){
 const choices=review?.choices
 if(!validId(job)||!validId(confirmation)||!validPeriod(review)||!Array.isArray(choices)||!validSelection(choices.map(c=>c?.id))||!choices.every(choiceValid)||!validReview(review,job,review,choices))throw Error("review receipt invalid")
 const out=await resultOf(client.rpc("sigub_commit_pending",{p_job:job,p_confirmation:confirmation,p_review:review}))
 if(!validSelection(out?.finalIds)||out.finalIds.length!==review.rows.length||out.finalIds.some(id=>!review.rows.some(r=>r.id===id))||typeof out.replay!=="boolean")throw Error("commit receipt invalid")
 notify();return {receipt:out,replay:out.replay}
}
