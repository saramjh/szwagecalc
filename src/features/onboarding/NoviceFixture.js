import PendingPayReview from "./PendingPayReview"
import {SERVER_NOVICE_ENABLED,useNoviceServer,SERVER_NOVICE_CHANGED,saveServerPending,deleteServerPending,markServerGuide,saveMissingServerRate} from "./noviceServer"
import {queryEffectiveRate} from "../jobs/jobRepository"
import {checkWorkRecordOverlap} from "../records/recordRepository"
import FairyCoach,{FairyPortrait} from "./FairyCoach"
import {useEffect,useLayoutEffect,useReducer,useRef,useState} from "react"
import {createPortal} from "react-dom"
import dayjs from "../../utils/dayjsUtils"
import {guideMove,initialGuide,restoreGuide,tourRoutes} from "./guideMachine.mjs"
import {supabase} from "../../supabaseClient"
import {FIXTURE_BUILD,NOVICE_DEMO_FRAME} from "../../app/runtime"
import {guideLocal,guideSession} from "./guideStorage"
import {readWeeklyPolicy,weeklyEstimateRequested,weeklyFactForPreference} from "../../utils/weeklyPolicyEvidence"
import {minimumWageForDate,minimumWage2027Notice} from "../../utils/payroll"
export const novicePreview=NOVICE_DEMO_FRAME||(FIXTURE_BUILD&&process.env.REACT_APP_SIGUB_NOVICE_PREVIEW==="1"&&["novice-preview","novice-returning"].includes(new URLSearchParams(window.location.search).get("scenario")))
const prefix="sigub-fairy-fsm-v1:"
const safeRead=(storage,key)=>{try{return JSON.parse(storage.getItem(key))||null}catch{return null}}
const today=()=>dayjs().format("YYYY-MM-DD")
const duration=(a,b)=>{const p=x=>Number(x.slice(0,2))*60+Number(x.slice(3,5));return a&&b&&a!==b?(p(b)-p(a)+1440)%1440:0}
const money=n=>Number(n).toLocaleString("ko-KR")+"원"
const tourNames={
 "tour-calendar":"1/4 캘린더", "tour-payroll":"2/4 월급 보고서", "tour-insights":"3/4 통계와 확인할 조건", "tour-more":"4/4 필요한 도구"
}
export function useNovicePreview(jobs,userId,navigate,route,workRecords=[],recordReady=false,rateRevision=0,onOpenJobManagement){
 const job=jobs[0]
 const scopeKey=job?.id&&userId?prefix+userId+":account":null
 const [data,setData]=useState({key:null,value:{}})
 const [bound,setBound]=useState(null)
 const [g,send]=useReducer((current,action)=>action.type==="load"?action.value:guideMove(current,action),initialGuide(false))
 const last=useRef(null),fairyMotion=useRef(null)
 const [reaction,setReaction]=useState("greet")
 const reactAs=value=>setReaction(value)
 const server=useNoviceServer(userId)
 const serverReady=SERVER_NOVICE_ENABLED&&server.status==="ready"
 const enabled=(novicePreview||serverReady)&&Boolean(scopeKey)&&bound===scopeKey
 const localState=data.key===scopeKey?data.value:{}
 const state=SERVER_NOVICE_ENABLED?{...localState,seen:Boolean(server.seen||localState.seen),pausedStep:server.pausedStep,startedRecording:Boolean(server.hasPaid||server.pending?.length||localState.startedRecording),jobs:server.jobs||{}}:localState
 const beginner=enabled&&(SERVER_NOVICE_ENABLED?(server.enrolled||!server.hasPaid):(NOVICE_DEMO_FRAME||new URLSearchParams(window.location.search).get("scenario")==="novice-preview"))
 const pendingRecords=SERVER_NOVICE_ENABLED?(server.pending||[]):beginner?jobs.flatMap(j=>supabase.novicePending(userId,j.id)):[]
 const lastSavedId=useRef(null)
 const pendingAttempt=useRef(null)
 const jobState=id=>state.jobs?.[id]||{}
 const datedJobSetting=(id,day,field)=>(jobState(id).jobSettingsHistory||[]).filter(r=>r.effective<=day&&r[field]).sort((a,b)=>a.effective.localeCompare(b.effective)).at(-1)
 const weeklyFor=(day,id)=>{const v=weeklyFactForPreference(jobs.find(j=>j.id===id),day,datedJobSetting(id,day,"weekly"));return v?{version:1,source:SERVER_NOVICE_ENABLED?"confirmed_job_fact":"preview_confirmed_job_condition",...(SERVER_NOVICE_ENABLED?{revision:v.revision}:{}),effective_date:v.effective,enabled:v.weekly.enabled,minimum_hours:v.weekly.minHours}:null}
 useEffect(()=>{if(!enabled||SERVER_NOVICE_ENABLED)return;const update=()=>setData({key:scopeKey,value:safeRead(guideLocal,scopeKey)||{}});window.addEventListener("sigub-preview-job-conditions-saved",update);return()=>window.removeEventListener("sigub-preview-job-conditions-saved",update)},[enabled,scopeKey])
 const [batchMessage,setBatchMessage]=useState("")
 const [,refreshPending]=useState(0)
 const [native,setNative]=useState({key:null,rates:{}})
 useEffect(()=>{if(!novicePreview)return;document.documentElement.dataset.sigubNoviceFixture="true";return()=>{delete document.documentElement.dataset.sigubNoviceFixture}},[])
 const [nativeRevision,setNativeRevision]=useState(0)
 useEffect(()=>{if(!SERVER_NOVICE_ENABLED||!userId)return;const reread=()=>setNativeRevision(v=>v+1);window.addEventListener(SERVER_NOVICE_CHANGED,reread);return()=>window.removeEventListener(SERVER_NOVICE_CHANGED,reread)},[userId])
 const [saving,setSaving]=useState(false)
 const saveLock=useRef(false)
 useEffect(()=>{if(!enabled)return;let live=true; Promise.all(jobs.map(async j=>{const {data,error}=await supabase.from("hourly_rate_history").select("id,hourly_rate,effective_date,end_date").eq("user_id",userId).eq("job_id",j.id);return [j.id,error?null:(data||[]).map(r=>({id:r.id,amount:Number(r.hourly_rate),effective:r.effective_date,end:r.end_date}))]})).then(entries=>{if(live)setNative({key:scopeKey,rates:Object.fromEntries(entries)})}).catch(()=>{});return()=>{live=false}},[enabled,scopeKey,userId,jobs,rateRevision,nativeRevision])
 const asActual=rows=>rows.filter(r=>jobs.some(j=>j.id===r.job_id)&&r.start_time&&r.end_time&&!r.is_unexcused_absence).map(r=>({id:r.id,job_id:r.job_id,date:r.date,start:r.start_time,end:r.end_time,minutes:duration(r.start_time,r.end_time),savedAmount:r.daily_wage,snapshot:r.calculation_snapshot,wageType:r.wage_type,weeklyConfirmed:Boolean(readWeeklyPolicy(r)),native:true}))
 const actualRecords=asActual(workRecords)
 const records=[...pendingRecords,...actualRecords].sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start))
 const activeRecord=records.find(r=>r.id===g.recordId)||records.at(-1)
 const rateMap=native.key===scopeKey?native.rates:{}
 const {view,date,start,end,rate:newRate,effective,scope,rest,weekly,review,notice,confirmUnknown}=g
 const lateGuide=view.startsWith("tour-followup-")
 const lateQuestion=scope?.resume==="tour-followup-apply"&&scope.route==="payroll"
 const learnedLate=["tour-followup-apply","tour-followup-open","tour-followup-return"].includes(view)
 const guideJobId=g.followupJobId||pendingRecords.slice().sort((a,b)=>a.date.localeCompare(b.date))[0]?.job_id||job?.id
 const questionJobId=scope?.jobId||activeRecord?.job_id||job?.id
 const questionState=jobState(questionJobId)
 const fromTour=g.mode==="guided",fromCalendar=g.mode==="routine"
 const firstEmpty=beginner&&recordReady&&!state.startedRecording&&records.length===0
 const fromExisting=actualRecords.length>0||pendingRecords.length>0||(SERVER_NOVICE_ENABLED&&server.hasPaid)
 useEffect(()=>{
  if(!scopeKey||(!novicePreview&&!serverReady)||bound===scopeKey)return
  if(SERVER_NOVICE_ENABLED){
   if(bound===scopeKey)return
   const priorFlow=safeRead(guideSession,scopeKey+":server-flow")
   setData({key:scopeKey,value:{}})
   send({type:"load",value:restoreGuide(priorFlow,server.seen||fromExisting,window.location.hash.replace(/^#\/?/,""))})
   setBound(scopeKey);return
  }
  const old=safeRead(guideLocal,prefix+userId+":"+job.id)||{}
  const stored=safeRead(guideLocal,scopeKey)||{seen:old.seen,startedRecording:old.startedRecording,pausedStep:old.pausedStep,jobs:{[job.id]:{restHistory:old.restHistory,conditions:old.conditions}}}
  const session=safeRead(guideSession,scopeKey+":flow")
  setData({key:scopeKey,value:stored});send({type:"load",value:restoreGuide(session,stored.seen||fromExisting,window.location.hash.replace(/^#\/?/,""))});setBound(scopeKey)
 },[scopeKey,serverReady,bound,fromExisting,job?.id,server.seen,userId]) // The existing-record gate below is checked when asynchronous records arrive.
 useEffect(()=>{if(enabled&&fromExisting&&view==="start"&&!g.explicit)send({type:"back",view:"home"})},[enabled,fromExisting,view,g.explicit])
 useEffect(()=>{if(enabled)try{guideSession.setItem(scopeKey+(SERVER_NOVICE_ENABLED?":server-flow":":flow"),JSON.stringify(g))}catch{}},[enabled,scopeKey,g])
 useEffect(()=>{
  if(!enabled||!g.target){last.current=null;return}
  if(route===g.target){last.current=null;send({type:"arrived"});return}
  if(last.current!==g.target){last.current=g.target;navigate(g.target)}
 },[enabled,g.target,navigate,route])
 useEffect(()=>{
  if(enabled&&!g.target&&tourRoutes[view]&&tourRoutes[view]!==route){
   if(lateGuide){persist({seen:true,pausedStep:null,...(learnedLate?{followupLearned:true}:{})});send({type:"finish",route})}
   else send({type:"back",view:({calendar:"tour-calendar",payroll:"tour-payroll",analytics:"tour-analytics"})[route]||"home"})
  }
 // Persist is deliberately invoked only when the route changes, not on every render.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[enabled,g.target,route,view,lateGuide,learnedLate])
 useEffect(()=>{
  if(!enabled)return
  const onPop=()=>{
   if(!g.target&&tourRoutes[view]&&!lateGuide){
    const next=window.location.hash.slice(1).replace(/^\//,"")
    if(tourRoutes[view]===next)return
    const step={calendar:"tour-calendar",payroll:"tour-payroll",analytics:"tour-analytics"}[next]
    send({type:"back",view:step||"home"})
   }
  }
  const reopen=()=>{if(g.view==="home"){const paused=SERVER_NOVICE_ENABLED?server.pausedStep:safeRead(guideLocal,scopeKey)?.pausedStep;send({type:"reopen",view:paused?.startsWith("tour-followup-")?(pendingRecords.length?"tour-followup-entry":"tour-calendar"):paused})}}
  window.addEventListener("popstate",onPop);window.addEventListener("hashchange",onPop);window.addEventListener("sigub-reopen-novice-guide",reopen)
  return()=>{window.removeEventListener("popstate",onPop);window.removeEventListener("hashchange",onPop);window.removeEventListener("sigub-reopen-novice-guide",reopen)}
 },[enabled,g.target,view,g.view,scopeKey,server.pausedStep,pendingRecords.length,lateGuide])
 // Persist only on the first record transition.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 useEffect(()=>{if(enabled&&records.length>0&&!state.startedRecording)persist({startedRecording:true})},[enabled,scopeKey,records.length,state.startedRecording])
 function persist(change){
  if(!enabled)return false
  if(SERVER_NOVICE_ENABLED){setData(prev=>({key:scopeKey,value:{...(prev.key===scopeKey?prev.value:{}),...change}}));if(change.seen)markServerGuide(supabase,change.pausedStep).catch(()=>send({type:"save-failed",reason:"안내 설정을 동기화하지 못했어요."}));return true}
  const entry={...(safeRead(guideLocal,scopeKey)||state),...change}
  try{guideLocal.setItem(scopeKey,JSON.stringify(entry));setData({key:scopeKey,value:entry});return true}
  catch{send({type:"save-failed"});return false}
 }
 const persistJob=(id,change)=>{if(SERVER_NOVICE_ENABLED)return false;const base=safeRead(guideLocal,scopeKey)||state;return persist({jobs:{...base.jobs,[id]:{...base.jobs?.[id],...change}}})}
 const field=(field)=>value=>send({type:"field",field,value})
 const setDate=field("date"),setStart=field("start"),setEnd=field("end"),setNewRate=field("rate"),setEffective=field("effective"),setRest=field("rest"),setWeekly=field("weekly")
 function time(d=today(),guided=false,routine=false){send({type:"time",date:d,mode:routine?"routine":guided?"guided":"initial"})}
 function restFor(date,jobId,minutes){
  if(!enabled||!jobs.some(j=>j.id===jobId)||!date)return null
  const flat=(jobState(jobId).restHistory||[]).filter(r=>r.effective<=date&&Number.isSafeInteger(r.minutes)&&r.minutes>=0).sort((a,b)=>a.effective.localeCompare(b.effective)).at(-1)||null
  const dated=datedJobSetting(jobId,date,"rest")
  if(!dated||(flat&&flat.effective>dated.effective))return flat
  const {enabled:restEnabled,paid,policies}=dated.rest
  if(!restEnabled||paid)return {minutes:0,effective:dated.effective}
  const policy=policies?.find(r=>minutes/60>=r.minHours&&minutes/60<r.maxHours)
  return policy?{minutes:policy.breakMinutes,effective:dated.effective}:null
 }
 function restUpdate(minutes,effective,id=questionJobId){
  return [...(jobState(id).restHistory||[]).filter(r=>r.effective!==effective),{minutes,effective,source:"contract"}]
 }
 function pending({month,range,jobId="all"}){
  if(!enabled)return []
  return pendingRecords.filter(r=>(jobId==="all"||r.job_id===jobId)&&(range?r.date>=range.start&&r.date<=range.end:r.date.startsWith(month)))
 }
 function overlapPending({date,start,end,jobId,excludeId}){
  const origin=(d,t)=>new Date(d+"T"+t.slice(0,5)+":00").getTime()
  const begin=origin(date,start),finish=begin+duration(start,end)*60000
  return pendingRecords.some(r=>{if(r.job_id!==jobId||r.id===excludeId)return false;const a=origin(r.date,r.start);return a<finish&&a+r.minutes*60000>begin})
 }
 async function saveTimeFromNative({date,start,end,jobId}){
  const minutes=duration(start,end)
  if(!enabled||!jobs.some(j=>j.id===jobId)||minutes<=0||!date)return "출근과 퇴근 시간을 확인해 주세요."
  const key=JSON.stringify([userId,jobId,date,start,end])
  const prior=SERVER_NOVICE_ENABLED&&pendingAttempt.current?.key===key?pendingAttempt.current.record:null
  const excludeId=prior?.id
  const same=prior&&pendingRecords.find(r=>r.id===prior.id&&r.job_id===jobId&&r.date===date&&r.start===start&&r.end===end)
  if(!same){
   if(overlapPending({date,start,end,jobId,excludeId}))return "같은 직업의 다른 근무기록과 시간이 겹쳐요."
   if(await checkWorkRecordOverlap(supabase,userId,null,{user_id:userId,job_id:jobId,date,start_time:start,end_time:end}))return "이미 급여를 기록한 근무시간과 겹쳐요."
   if(overlapPending({date,start,end,jobId,excludeId}))return "같은 직업의 다른 근무기록과 시간이 겹쳐요."
  }
  const record=prior||{id:SERVER_NOVICE_ENABLED?window.crypto.randomUUID():"pending-"+(window.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2,8)),date,start,end}
  if(SERVER_NOVICE_ENABLED)pendingAttempt.current={key,record}
  try{
   if(SERVER_NOVICE_ENABLED){
    const receipt=same||await saveServerPending(supabase,userId,jobId,record)
    server.applyPendingReceipt(receipt);pendingAttempt.current=null
    markServerGuide(supabase,null).catch(()=>{})
   }else{supabase.addNovicePending(userId,jobId,record);refreshPending(n=>n+1)}
   lastSavedId.current=record.id
  }catch(err){
   if(SERVER_NOVICE_ENABLED)server.reload()
   return err?.message==="overlap"||err?.code==="23P01"?"같은 직업의 다른 근무기록과 시간이 겹쳐요.":err?.message?.includes("attendance_conflict")?"결근 기록을 확인해 주세요.":"저장 결과를 확인하지 못했어요. 다시 확인해 주세요."
  }
  reactAs("ack")
  if(view==="tour-calendar")guideTo("tour-followup-entry",date,jobId)
  return null
 }
 function facts(record,day=record?.date||today()){
  const id=record?.job_id||questionJobId
  const versions=(rateMap[id]||[]).filter(r=>r.amount>0).sort((a,b)=>a.effective.localeCompare(b.effective))
  const onDate=versions.filter(r=>r.effective<=day&&(!r.end||r.end>=day))
  const matched=onDate.length===1?onDate[0]:null
  const savedRate=Number(record?.snapshot?.hourly_rate)
  const rate=savedRate>0?{amount:savedRate,effective:day}:matched
  const contractRest=restFor(day,id,record?.minutes)?.minutes
  const observed=record?.snapshot?.observed_break_minutes
  const contractRecorded=(SERVER_NOVICE_ENABLED?Boolean(record?.weeklyConfirmed):Boolean(record?.snapshot?.weekly_policy))||Boolean(weeklyFor(day,id))||jobState(id).conditions?.weekly==="checked"
  const verifiedDeduction=record?.snapshot?.confirmed_payroll_deduction?.minutes??record?.snapshot?.preview_contract_break?.confirmed_payroll_deduction_minutes
  const coveredRest=contractRest!=null||(typeof observed==="number"&&observed>=0)||(typeof verifiedDeduction==="number"&&verifiedDeduction>=0)
  const weeklyRequested=weeklyEstimateRequested(jobs.find(j=>j.id===id),day,weeklyFor)
  const needsWeekly=weeklyRequested&&!contractRecorded&&(!record?.native||record.wageType==="hourly")
  return {rate,reference:versions.find(r=>r.effective>day)||versions.at(-1),record,contractRest,observed,verifiedDeduction,coveredRest,contractRecorded,weeklyRequested,needsWeekly,next:(!record?.native&&!rate&&Array.isArray(rateMap[id]))?(onDate.length>1?"rate-conflict":versions.length?"date-gap":"rate"):record?.native&&needsWeekly?"conditions":!record&&!rate?(versions.length?"date-gap":"rate"):null}
 }
 function configure(s,amount){send({type:"open-question",question:"rate",scope:s,date:s?.date||activeRecord?.date||today(),amount})}
 function choose(s,r){
  const f=facts(r,s?.date)
  if(f.next==="rate")configure(s)
  else if(f.next==="date-gap")send({type:"open-question",question:"date-gap",scope:s,date:s?.date||r?.date||today()})
  else if(f.next==="conditions")s?conditions({...s,ask:f.coveredRest?"weekly":"rest"}):send({type:"back",view:"known-rest"})
  else if(!s)guideTo("tour-calendar")
 }
 function saveNativeWage(record){if(jobs.some(j=>j.id===record?.job_id)){if(SERVER_NOVICE_ENABLED&&beginner){markServerGuide(supabase,null).catch(()=>{});server.reload()}setNativeRevision(v=>v+1); if(view==="tour-calendar")guideTo("tour-payroll-nav")}}
 function conditions(s){send({type:"open-question",question:"conditions",scope:s,rest:restFor(s?.date,s?.jobId||questionJobId)?.minutes,weekly:jobState(s?.jobId||questionJobId).conditions?.weekly})}
 async function patch(e){
  e.preventDefault()
  const error=await saveTimeFromNative({date,start,end,jobId:job?.id})
  if(error)send({type:"invalid-time",reason:error})
  else send({type:"time-saved",id:lastSavedId.current})
 }
 const guideTo=(step,followupDate,followupJobId)=>{const portrait=document.querySelector(".novice-wizard .novice-fairy-portrait")?.getBoundingClientRect();if(portrait?.width)fairyMotion.current={x:portrait.left+portrait.width/2-27,y:portrait.top+portrait.height/2-27,key:"wizard",time:Date.now()};reactAs("point");send({type:"guide",view:step,followupDate,followupJobId})}
 const dismiss=async(destination="calendar",paused=false)=>{fairyMotion.current=null;const change={seen:true,pausedStep:paused&&tourRoutes[view]?view:null,...(learnedLate&&!paused?{followupLearned:true}:{})};if(SERVER_NOVICE_ENABLED){try{await markServerGuide(supabase,change.pausedStep);setData(prev=>({key:scopeKey,value:{...prev.value,...change}}));send({type:"finish",route:typeof destination==="string"?destination:"calendar"})}catch{send({type:"save-failed",reason:"안내 상태를 저장하지 못했어요. 다시 시도해 주세요."})}}else if(persist(change))send({type:"finish",route:typeof destination==="string"?destination:"calendar"})}
 const completeScoped=(message,restEffective)=>send({type:"question-done",notice:message,restEffective:restEffective||activeRecord?.date||today(),rest:undefined})
 const actualCoachStep=lateQuestion?(confirmUnknown?"followup-question-skip":review?"followup-question-confirm":"followup-question"):({"tour-calendar":activeRecord?"report":"date","tour-payroll-nav":"report","tour-followup-entry":"followup-entry","tour-followup-review":"followup-review","tour-followup-apply":"followup-apply","tour-followup-open":"followup-open","tour-followup-return":"followup-return","tour-payroll":"amount","tour-payroll-stats":"stats","tour-analytics":"insights","tour-insights":activeRecord&&facts(activeRecord).next?"right":"done","tour-done":"done"})[view]
 const coach=enabled&&!g.target&&((!scope&&tourRoutes[view]===route)||(lateQuestion&&route==="payroll"))&&actualCoachStep
 const wizardOpen=enabled&&!scope&&((view==="start"&&!state.seen&&!fromExisting&&recordReady)||["time","saved","rate","date-gap","known-rest"].includes(view))
 const blocked=Boolean(g.target)
 const toastBlocked=firstEmpty||wizardOpen||Boolean(coach)||Boolean(scope?.resume)
 useLayoutEffect(()=>{
  if(!enabled||!toastBlocked)return
  window.dispatchEvent(new CustomEvent("sigub-guide-toast-block",{detail:{owner:scopeKey,blocked:true}}))
  return()=>window.dispatchEvent(new CustomEvent("sigub-guide-toast-block",{detail:{owner:scopeKey,blocked:false}}))
 },[enabled,scopeKey,toastBlocked])
 const guideInRecord=view==="tour-calendar"&&!activeRecord
 const onInsightsSelected=()=>{if(view==="tour-analytics"){reactAs("ack");send({type:"back",view:"tour-insights"})}}
 const question=()=> {
  const f=facts(records.find(r=>r.id===scope?.recordId)||(scope?{date:scope.date,job_id:scope.jobId}:activeRecord),scope?.date||activeRecord?.date||effective)
  if(view==="date-gap")return <><h2>이 기록에도 같은 시급이 적용됐나요?</h2><p>{scope?.date||activeRecord?.date} 근무의 기본 급여를 계산하려면 그날 적용된 시급이 필요해요.</p>{f.reference&&<p>저장한 시급: {money(f.reference.amount)}, {f.reference.effective}부터.</p>}<p>기존에 저장된 급여는 바꾸지 않아요.</p><div className="ledger-dialog-actions">{f.reference&&<button type="button" className="sigub-primary" onClick={()=>configure(scope,f.reference.amount)}>처음부터 이 시급이었어요</button>}<button type="button" className="sigub-secondary" onClick={()=>configure(scope)}>그때는 달랐어요</button><button type="button" className="sigub-secondary" onClick={()=>lateQuestion?guideTo("tour-followup-return"):completeScoped("해당 날짜의 시급은 미확인으로 남겼어요.")}>잘 모르겠어요</button></div></>
  return <NoviceQuestions key={view} {...{view,newRate,setNewRate,effective,setEffective,scope,rest,setRest,weekly,setWeekly,state:questionState,notice,review,confirmUnknown,saving}}
   knownRest={scope&&restFor(scope.date,questionJobId)} ask={scope?.ask}
   requestReview={()=>send({type:"question-review"})} requestUnknown={()=>send({type:"unknown-confirm"})}
   cancelUnknown={()=>send({type:"cancel-review"})}
   onSave={async value=>{
    if(view!=="rate"){const delta={conditions:{...questionState.conditions,...(value.weekly?{weekly:value.weekly}:{})}};if(value.rest!==undefined&&scope?.date&&!f.contractRest&&f.contractRest!==0)delta.restHistory=restUpdate(value.rest,scope.date);if(persistJob(questionJobId,delta))completeScoped("확인한 내용만 저장했어요.");return}
    if(saveLock.current)return
    saveLock.current=true;setSaving(true)
    try{
      const basis=await queryEffectiveRate(supabase,userId,questionJobId,scope?.date||value.rate.effective)
      if(basis.status==="ambiguous"){send({type:"save-failed",reason:"시급 이력이 겹쳐 있어요. 직업의 시급 설정에서 먼저 확인해 주세요."});return}
      if(basis.status==="ready"){setNativeRevision(v=>v+1);completeScoped("해당 날짜의 시급은 이미 설정돼 있어요. 기존 설정과 기록을 그대로 유지했어요.");return}
      if(SERVER_NOVICE_ENABLED)await saveMissingServerRate(supabase,questionJobId,scope?.date||value.rate.effective,value.rate.effective,value.rate.amount);else {const {error}=await supabase.rpc("atomic_update_hourly_rate",{p_user_id:userId,p_job_id:questionJobId,p_new_rate:value.rate.amount,p_effective_date:value.rate.effective});if(error)throw error}
      setNative(prev=>{const old=prev.key===scopeKey?prev.rates[questionJobId]||[]:[];
        const {amount,effective}=value.rate
        const next=old.filter(r=>r.effective>effective).sort((a,b)=>a.effective.localeCompare(b.effective))[0]
        const prevDay=d=>dayjs(d).subtract(1,"day").format("YYYY-MM-DD")
        return {key:scopeKey,rates:{...prev.rates,[questionJobId]:[...old.filter(r=>r.effective!==effective).map(r=>r.effective<effective&&(!r.end||r.end>=effective)?{...r,end:prevDay(effective)}:r),{amount,effective,end:next?prevDay(next.effective):null}]}}
      })
      setNativeRevision(v=>v+1)
      reactAs("ack");completeScoped("시급을 저장했어요. 기존 기록의 급여는 아직 그대로예요. 아래에서 적용할 기록과 실제 차감 여부를 확인해 주세요.",value.rate.effective)
    }catch{send({type:"save-failed"})}finally{saveLock.current=false;setSaving(false)}
   }}
   onCancel={()=>{reactAs("reassure");if(lateQuestion)guideTo("tour-followup-return");else completeScoped("이 질문만 건너뛰었어요. 전에 저장한 조건은 그대로예요.")}}/> }
 const panel=wizardOpen?createPortal(<WizardShell view={view} dismiss={dismiss} blocked={blocked} reaction={reaction}>
  {notice&&view!=="rate"&&<p className="shift-hint" role="status">{notice}</p>}
  {view==="start"&&<><button type="button" className="sigub-primary novice-main" onClick={()=>{guideTo("tour-calendar");reactAs("ack")}}>일단 근무시간부터 기록할래요</button><button type="button" className="sigub-secondary" onClick={()=>{reactAs("ack");choose(null,activeRecord)}}>시급부터 설정할래요</button></>}
  {view==="time"&&<form onSubmit={patch}><h2 id="novice-heading">언제 일했나요?</h2><div className="payroll-fields payroll-two-fields">
    <label className="payroll-field">근무일<input required type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
    <label className="payroll-field">출근<input required type="time" value={start} onChange={e=>setStart(e.target.value)}/></label>
    <label className="payroll-field">퇴근<input required type="time" value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
    <p className="shift-hint">시급과 휴게시간은 나중에 추가할 수 있어요.</p>
    <div className="ledger-dialog-actions"><button type="button" className="sigub-secondary" onClick={()=>fromCalendar?dismiss():fromTour?guideTo("tour-calendar"):send({type:"back",view:"start"})}>이전</button><button type="submit" className="sigub-primary" disabled={!duration(start,end)}>시간만 저장</button><button type="button" className="sigub-secondary" onClick={()=>fromCalendar?dismiss():guideTo("tour-payroll-nav")}>기록은 나중에</button></div></form>}
  {view==="saved"&&<><h2 id="novice-heading">{fromCalendar||facts(activeRecord).rate?"근무시간을 남겼어요":facts(activeRecord).reference?"이 기록에 적용된 시급을 확인해요":"시급도 알고 있나요?"}</h2><p>{activeRecord?.date}에 일한 시간을 저장했어요. {facts(activeRecord).rate?"이미 저장한 시급을 다시 입력하지 않아도 돼요.":"아직 확정된 급여는 없어요."}</p><div className="ledger-dialog-actions"><button type="button" className="sigub-secondary" onClick={()=>send({type:"back",view:"time"})}>이전</button>{fromCalendar?<button type="button" className="sigub-primary" onClick={dismiss}>캘린더로 돌아가기</button>:facts(activeRecord).rate?<button type="button" className="sigub-primary" onClick={()=>guideTo("tour-calendar")}>사용법 계속 보기</button>:<><button type="button" className="sigub-primary" onClick={()=>choose(null,activeRecord)}>{facts(activeRecord).reference?"적용일 확인":"시급 입력"}</button><button type="button" className="sigub-secondary" onClick={()=>guideTo("tour-calendar")}>지금은 몰라요</button></>}</div></>}
  {(view==="rate"||view==="date-gap")&&question()}
  {view==="known-rest"&&SERVER_NOVICE_ENABLED&&<><h2>이 직업의 휴게와 주휴 설정</h2><p>계약에서 확인한 근로조건만 저장하고, 모르면 지금은 시간부터 남길 수 있어요.</p><button type="button" className="sigub-primary" onClick={()=>{guideTo("tour-calendar");onOpenJobManagement?.({jobId:questionJobId,section:"conditions",effective:g.restEffective||today()})}}>직업의 휴게와 주휴 설정</button><button type="button" className="sigub-secondary" onClick={()=>guideTo("tour-calendar")}>잘 모르겠어요</button></>}
  {view==="known-rest"&&!SERVER_NOVICE_ENABLED&&<form onSubmit={e=>{e.preventDefault();if(rest!==""&&g.restEffective&&persistJob(questionJobId,{restHistory:restUpdate(Number(rest),g.restEffective)}))guideTo("tour-calendar")}}>
    <h2>쉬는 시간은 급여에서 빠지나요?</h2><p>계약서의 휴게시간 항목을 보세요. 모르면 건너뛰고 기록부터 시작해도 돼요.</p>
    <label className="payroll-field">이 휴게 조건이 시작된 날<input required type="date" value={g.restEffective||""} onChange={e=>field("restEffective")(e.target.value)}/></label>
    <label className="payroll-field">급여에서 빠지는 쉬는 시간 (분)<input type="number" min="0" max="1439" value={rest} onChange={e=>setRest(e.target.value)} placeholder="예: 30"/></label>
    <div className="ledger-dialog-actions"><button type="button" className="sigub-secondary" onClick={()=>{send({type:"back",view:activeRecord?"saved":"start"})}}>이전</button><button type="submit" className="sigub-primary" disabled={rest===""||!g.restEffective}>저장하고 사용법 보기</button>{onOpenJobManagement&&<button type="button" className="sigub-secondary" onClick={()=>{guideTo("tour-calendar");onOpenJobManagement({jobId:questionJobId,section:"conditions",effective:g.restEffective||today()})}}>직업의 휴게와 주휴 설정</button>}<button type="button" className="sigub-secondary" onClick={()=>{guideTo("tour-calendar");reactAs("reassure")}}>잘 모르겠어요</button></div></form>}
 </WizardShell>,document.body):coach?createPortal(<FairyCoach motionMemory={fairyMotion} step={coach} emptyFirst={firstEmpty} completed={view==="tour-done"} entrance={reaction}
  onPause={()=>dismiss(lateGuide?"calendar":route,true)} onFinish={()=>dismiss(lateGuide||(firstEmpty&&coach==="done")?"calendar":route)}
  onNext={()=>coach==="followup-review"?guideTo("tour-followup-return"):coach==="followup-return"?guideTo("tour-payroll"):send({type:"back",view:coach==="date"?"tour-payroll-nav":"tour-payroll-stats"})}
  onBack={()=>guideTo(({"followup-review":"tour-followup-entry","followup-apply":"tour-followup-review","followup-return":"tour-followup-entry",amount:"tour-calendar",stats:"tour-payroll",insights:"tour-payroll-stats",right:"tour-analytics",done:"tour-analytics"})[coach]||"tour-calendar")}/>,document.body):null
 function scopedFacts({month,jobId="all",range,sourceRecords}){
   if(!enabled)return {inRange:[],open:[],unpriced:[]}
   const all=SERVER_NOVICE_ENABLED&&!beginner?pendingRecords:sourceRecords?[...pendingRecords,...asActual(sourceRecords)]:records
   const inRange=all.filter(r=>(jobId==="all"||r.job_id===jobId)&&(range?r.date>=range.start&&r.date<=range.end:r.date.startsWith(month)))
   const open=inRange.filter(r=>facts(r).next)
   return {inRange,open,unpriced:inRange.filter(r=>!r.native)}
 }
 const rights=({month,jobId="all",range,sourceRecords,embedded=false,weeklyReviewJobIds=[]})=>{
   const {open:allOpen,unpriced}=scopedFacts({month,jobId,range,sourceRecords})
   const open=allOpen.filter(r=>!(embedded&&r.native&&weeklyReviewJobIds.includes(r.job_id)&&facts(r).next==="conditions"))
   const period=range||{start:month+"-01",end:dayjs(month+"-01").endOf("month").format("YYYY-MM-DD")}
   const groups=jobs.map(j=>({j,unpriced:unpriced.filter(r=>r.job_id===j.id),open:open.filter(r=>r.job_id===j.id)})).filter(x=>x.unpriced.length||x.open.length)
   if(!groups.length)return batchMessage?<p className="novice-pending-ledger" role="status">{batchMessage}</p>:null
   return <section className="payroll-preview novice-preview" aria-label="이번 달 확인할 항목" data-condition-followup tabIndex={-1}>{!embedded&&<h3>이번 달 확인할 항목</h3>}
    {batchMessage&&<p role="status">{batchMessage}</p>}
    {groups.map(({j,unpriced,open})=>{
      const record=unpriced.find(r=>facts(r).next)||unpriced[0]||open[0]
      const f=facts(record),matched=f.rate
            const targeted=lateGuide&&j.id===guideJobId
      const scopeFor={month:record.date.slice(0,7),jobId:j.id,filterJobId:jobId,date:record.date,recordId:record.id,route,resume:view==="tour-insights"?"tour-done":targeted?"tour-followup-apply":null}
      return <div className="novice-job-review" key={j.id} data-review-job={j.id} tabIndex={-1}>
       <div className="novice-review-heading"><h4>{j.job_name}</h4>{unpriced.length>0&&<span>미계산 {unpriced.length}건</span>}</div>
       <p className="shift-hint">{dayjs(record.date).format("M/D")} {record.start?.slice(0,5)} - {record.end?.slice(0,5)}</p>
       {!record.native&&!matched&&f.reference&&<p className="shift-hint">저장한 시급 {money(f.reference.amount)} ({f.reference.effective}부터)</p>}

       {f.next==="rate-conflict"&&<p role="alert">이 날짜에 적용되는 시급 이력이 겹쳐 있어요. 시급 설정을 확인해 주세요.</p>}
       {record.native&&f.next==="conditions"&&<><button type="button" className="sigub-secondary" data-context-fairy={"report-conditions-"+j.id} data-coach-rights-action={route==="analytics"?"true":undefined} onClick={()=>{if(onOpenJobManagement){if(lateGuide)dismiss(route,true);onOpenJobManagement({jobId:j.id,section:"conditions",effective:record.date})}else choose(scopeFor,record)}}>근무일과 주휴 확인</button></>}
       {unpriced.length>0&&<PendingPayReview key={[route,j.id,period.start,period.end,userId].join(":")} user={userId} job={j.id} period={period} serverRows={SERVER_NOVICE_ENABLED?unpriced:null} rateMap={rateMap} rateAction={!matched&&["rate","date-gap"].includes(f.next)?{recordId:record.id,label:f.next==="date-gap"?"시급 적용일 확인":"시간당 시급",analytics:route==="analytics"}:null} onChooseRate={r=>choose({...scopeFor,date:r.date,recordId:r.id,month:r.date.slice(0,7)},r)} guideEntry={route==="payroll"&&targeted} guideActive={route==="payroll"&&targeted&&(view==="tour-followup-apply"||view==="tour-followup-open"||view==="tour-followup-review")} onGuideOpen={()=>{if(targeted)guideTo("tour-followup-open",record.date,j.id)}} onGuideClose={()=>{if(targeted)guideTo("tour-followup-return",record.date,j.id)}} complete={count=>{
        if(SERVER_NOVICE_ENABLED)server.reload();else refreshPending(n=>n+1);setBatchMessage(j.job_name+": 선택한 "+count+"건의 기본 급여를 장부에 저장했어요. 나머지 기록은 그대로예요.")
        window.dispatchEvent(new Event("work-records-changed"));window.dispatchEvent(new Event("sigub-novice-pay-promoted"))
        if(targeted){persist({followupLearned:true,followupApplied:true});guideTo("tour-followup-return",record.date,j.id)}
       }}/>}
      </div>
    })}
   </section>
 }
 useEffect(()=>{if(scope?.route&&scope.route!==route)send({type:"abandon-scope"});setBatchMessage("")},[scope?.route,route])
 return {enabled,beginner,firstEmpty,serverBlocked:SERVER_NOVICE_ENABLED&&!serverReady,serverError:server.status==="error",retryServer:server.reload,followupReviewDate:(lateGuide||lateQuestion)&&route==="payroll"?g.followupDate:null,onFollowupOpened:(date,id)=>{const row=pendingRecords.find(r=>r.job_id===id&&r.date===date)||pendingRecords.find(r=>r.date===date)||pendingRecords[0];if(enabled&&row&&(view==="tour-followup-entry"||(!scope&&route==="calendar")))guideTo("tour-followup-review",row.date,row.job_id)},pendingFollowup:pendingRecords.length?{count:pendingRecords.length,date:pendingRecords.map(r=>r.date).sort()[0],jobId:pendingRecords.slice().sort((a,b)=>a.date.localeCompare(b.date))[0]?.job_id,hasRate:pendingRecords.every(r=>Boolean(facts(r).rate))}:null,showFirstAction:firstEmpty&&view==="home"&&!scope,beginFirst:()=>guideTo("tour-calendar"),pending,reviewCount:args=>{const {open,unpriced=[]}=scopedFacts(args);return new Set([...open,...unpriced].map(r=>r.id)).size},reviewLabel:args=>{const {open,unpriced=[]}=scopedFacts(args);const count=new Set([...open,...unpriced].map(r=>r.id)).size;return !open.length&&unpriced.length?"급여 확인할 기록 "+count+"건":count>open.length?"확인할 기록 "+count+"건":"확인할 근로조건 "+count+"건"},revisePending:async(record,change)=>{if(!enabled||!jobs.some(j=>j.id===record.job_id))return "근무기록을 확인할 수 없어요.";try{if(SERVER_NOVICE_ENABLED){if(change===null){await deleteServerPending(supabase,record.job_id,record);server.applyPendingReceipt(null,[record.id])}else{const receipt=await saveServerPending(supabase,userId,record.job_id,{...record,...change},record.revision);server.applyPendingReceipt(receipt)}}else{supabase.reviseNovicePending(userId,record.job_id,record.id,change);refreshPending(n=>n+1)}return null}catch(e){if(SERVER_NOVICE_ENABLED)server.reload();return e.message==="overlap"||e.code==="23P01"?"같은 직업의 근무시간과 겹쳐요.":e.message?.includes("attendance")?"결근 기록을 먼저 확인해 주세요.":e.code==="40001"?"기록이 바뀌었어요. 다시 불러온 뒤 확인해 주세요.":SERVER_NOVICE_ENABLED?"수정 결과를 확인하지 못했어요. 다시 확인해 주세요.":"출퇴근 시간을 확인해 주세요."}},restFor,weeklyFor,overlapPending,saveTimeFromNative,abandonRights:()=>{if(scope)send({type:"abandon-scope"});else if(lateGuide)dismiss(route,true)},reopen:()=>send({type:"reopen",view:state.pausedStep?.startsWith("tour-followup-")?(pendingRecords.length?"tour-followup-entry":"tour-calendar"):state.pausedStep}),card:panel,view,guideInRecord,saveNativeWage,openTimeFromCalendar:d=>time(d,view==="tour-calendar",view!=="tour-calendar"),onInsightsSelected,restoreInsight:view==="tour-insights"||view==="tour-done"||scope?.resume==="tour-done",time,rights:args=>(["rate","date-gap","conditions"].includes(view))&&scope&&scope.route===route&&(scope.filterJobId||scope.jobId)===args.jobId&&(args.range?scope.date>=args.range.start&&scope.date<=args.range.end:scope.month===args.month)?<section className="payroll-preview novice-preview" aria-label="확인할 근로조건" data-coach-late-question={lateQuestion?"true":undefined} data-fairy-followup-inline={lateQuestion?"true":undefined}><div className="fairy-native-record-note" id={lateQuestion?"fairy-followup-copy":undefined} role={lateQuestion?"status":undefined}>{lateQuestion?<span data-fairy-record-perch aria-hidden="true"/>:<FairyPortrait reaction="point"/>}<p>{jobs.find(j=>j.id===scope.jobId)?.job_name}: {lateQuestion?(confirmUnknown?"입력만 건너뛰어요. 기록은 그대로예요.":review?"금액과 시작일을 확인해요.":"계약서나 채용 공고에서 시급을 확인해요."):<>{scope.date} 근무기록에서 이 조건만 확인해요. 저장하거나 건너뛰면 같은 화면으로 돌아와요.</>}</p></div>{question()}</section>:rights(args)}
}
function WizardShell({view,dismiss,children,blocked,reaction}){
 const first=useRef(null)
 useEffect(()=>{
   const previous=document.activeElement
   const overflow=document.body.style.overflow
   document.body.style.overflow="hidden"
   return ()=>{
     document.body.style.overflow=overflow
     if(previous&&previous!==document.body&&document.contains(previous))previous.focus({preventScroll:true})
     else document.querySelector(".calendar-cell-inner[aria-current=date]")?.focus({preventScroll:true})
   }
 },[])
 useEffect(()=>{first.current?.focus(NOVICE_DEMO_FRAME?{preventScroll:true}:undefined)},[view])
 return <div className={"novice-wizard-overlay ledger-dialog-overlay"+(tourRoutes[view]?" novice-tour-overlay":"")} onKeyDown={e=>{if(e.key==="Escape")dismiss("calendar",Boolean(tourRoutes[view]));if(e.key==="Tab"){const xs=[...e.currentTarget.querySelectorAll("button:not(:disabled),input:not(:disabled),select:not(:disabled)")];if(!xs.length)return;if(e.shiftKey&&document.activeElement===xs[0]){e.preventDefault();xs[xs.length-1].focus()}else if(!e.shiftKey&&document.activeElement===xs[xs.length-1]){e.preventDefault();xs[0].focus()}}}}>
  <section className="ledger-dialog-panel novice-wizard" aria-label="처음 설정 마법사" role="dialog" aria-modal="true">
   <div className="novice-top"><span>{tourNames[view]||"처음 시작하기"}</span><button type="button" ref={first} className="sigub-secondary" onClick={()=>dismiss("calendar",Boolean(tourRoutes[view]))}>{tourRoutes[view]?"사용법은 나중에":"전체 건너뛰기"}</button></div>
   <div className="novice-fairy-turn">
    <div className="novice-fairy-portrait" aria-hidden="true"><FairyPortrait key={view+reaction} reaction={reaction}/></div>
    <div className="novice-fairy-bubble">
     {view==="start"?<><h2 id="novice-heading">근로조건을 알고 있나요?</h2><p>시급이나 정해진 금액은 근무기록에서 입력할 수 있어요. 아직 모르면 시간만 남겨도 돼요.</p></>:<p>{view==="time"?"출근하고 퇴근한 시간만 알려주세요.":view==="saved"?"시간을 남겼으니 급여는 나중에 확인해도 괜찮아요.":view==="known-rest"?"계약서에 없는 내용은 비워도 괜찮아요.":tourRoutes[view]?"지금 보이는 화면에서 바로 할 수 있어요.":"모르는 조건은 비워도 괜찮아요. 아는 것만 알려주세요."}</p>}
    </div>
   </div>
   <fieldset className="novice-wizard-step" disabled={blocked}>{children}</fieldset>
  </section>
 </div>
}
function NoviceQuestions({view,newRate,setNewRate,effective,setEffective,state,scope,rest,setRest,weekly,setWeekly,onSave,onCancel,notice,review,confirmUnknown,saving,knownRest,ask,requestReview,requestUnknown,cancelUnknown}){
 const recordDate=scope?.date||state.record?.date
 const amount=Number(newRate)
 return <form onSubmit={e=>{e.preventDefault();if(!review){requestReview();return}if(saving)return;onSave(view==="rate"?{rate:{amount,effective}}:{...(rest===""||knownRest||ask==="weekly"?{}:{rest:Number(rest)}),weekly:ask==="rest"?null:weekly})}}>
  {view==="rate"?<><h2>시급이 얼마였나요?</h2>{!scope&&<p className="shift-hint">계약서의 임금 항목을 확인하세요.</p>}
  <label className="payroll-field">시급<input required type="number" min="1" data-coach-late-field value={newRate} onChange={e=>{setNewRate(e.target.value);}}/></label>
  <label className="payroll-field">그 시급으로 일하기 시작한 날<input required type="date" value={effective} onChange={e=>{setEffective(e.target.value);}}/></label>
  {minimumWageForDate(effective)!==null&&<p className={amount>0&&amount<minimumWageForDate(effective)?"shift-warning":"shift-hint"}>{effective.slice(0,4)}년 최저임금 {money(minimumWageForDate(effective))}/시간{amount>0&&amount<minimumWageForDate(effective)?". 적용 대상과 임금 구성을 확인해 주세요.":""}</p>}{minimumWage2027Notice(effective)&&<p className="shift-hint">{minimumWage2027Notice(effective)}</p>}
  {review&&<p role="status">{effective}부터 {money(amount)}.{recordDate&&effective>recordDate?" 새 시급은 앞선 "+recordDate+" 기록에 적용하지 않아요.":" 기존에 저장된 급여는 바꾸지 않아요."}</p>}</>:<>
  <h2>{ask==="weekly"?"계약서에 정해진 근무일을 확인했나요?":"이 날짜에 어떤 휴게 차감 조건이 적용됐나요?"}</h2><p className="shift-hint">{ask==="weekly"?"주휴수당을 확인하려면 계약서에 일하기로 정한 근무일을 먼저 알아야 해요. 이것만으로 지급 여부가 정해지지는 않아요.":"이 기록의 기본 급여를 확인하려면 급여에서 빠지는 휴게 조건만 알아야 해요. 실제 차감은 기록에 적용할 때 다시 확인해요."}</p>
  {ask==="weekly"?(knownRest?<p>저장한 계약 휴게: {knownRest.minutes}분 차감, {knownRest.effective}부터. 실제로 쉰 시간은 아직 확인하지 않았어요.</p>:<p>이 근무의 급여 차감 조건은 이미 확인했어요.</p>):<label className="payroll-field">급여에서 제외되는 휴게 (분)<input type="number" min="0" max="1439" value={rest} placeholder="모르면 비워 두세요" onChange={e=>{setRest(e.target.value);}}/></label>}
  {ask!=="rest"&&<label className="payroll-field">계약서의 근무일과 주휴 항목<select value={weekly} onChange={e=>{setWeekly(e.target.value);}}><option value="">아직 몰라요</option><option value="checked">계약서에서 확인했어요</option></select></label>}
  {review&&<p role="status">기록과 명세서를 대조할 참고 정보로만 저장해요.</p>}</>}
  {notice&&<p className="shift-hint" role="status">{notice}</p>}
  {confirmUnknown?<div><p role="status">아직 저장하지 않은 시급만 지울까요? 전에 저장한 시급은 그대로예요.</p><div className="ledger-dialog-actions"><button type="button" className="sigub-primary" onClick={cancelUnknown}>입력한 시급 계속 보기</button><button type="button" className="sigub-secondary" data-coach-late-skip onClick={onCancel}>저장 안 하고 건너뛰기</button></div></div>:<div className="ledger-dialog-actions"><button type="submit" className="sigub-primary" data-coach-late-submit={review?"true":undefined} disabled={saving||(view==="rate"&&(!amount||!effective))||(view==="conditions"&&(ask==="rest"?rest==="":!weekly))}>{review?"확인하고 저장":"적용 내용 보기"}</button><button type="button" className="sigub-secondary" onClick={view==="rate"&&newRate!==""?requestUnknown:onCancel}>아직 몰라요</button></div>}
 </form>
}
