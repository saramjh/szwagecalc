import React,{useEffect,useRef,useState} from "react"
import {supabase} from "../../supabaseClient"
import {JobIdentity} from "../../components/JobIdentity"
import {FIXTURE_BUILD} from "../../app/runtime"
import {SERVER_NOVICE_ENABLED,readFactHeads,saveServerWeeklyPreference} from "../onboarding/noviceServer"
import {validConditionDate} from "./jobConditionHistory"
import {saveJob} from "./jobRepository"
import {guideLocal} from "../onboarding/guideStorage"

export default function WeeklyConditionFocus({job,userId,reviewDate,onClose,fetchJobs}){
 const [enabled,setEnabled]=useState(job.weekly_estimate_preference==="on"?true:job.weekly_estimate_preference==="off"?false:null),[minimum,setMinimum]=useState(()=>{const n=Number(job.weekly_allowance_min_hours??15);return String(n>0&&n<=168?n:15)}),[effective,setEffective]=useState("")
 const [dateCommitted,setDateCommitted]=useState(false)
 const [saved,setSaved]=useState(false)
 const [heads,setHeads]=useState(null),[retry,setRetry]=useState(0),[saving,setSaving]=useState(false),[error,setError]=useState("")
 const lock=useRef(false),titleRef=useRef(null)
 useEffect(()=>{titleRef.current?.focus({preventScroll:true})},[])
 useEffect(()=>{
  if(!SERVER_NOVICE_ENABLED)return
  let live=true;setHeads(null)
  readFactHeads(supabase,userId,job.id).then(v=>{if(live)setHeads(v)}).catch(()=>{if(live)setHeads({error:true})})
  return()=>{live=false}
 },[userId,job.id,retry])
 const hours=Number(minimum)
 const valid=enabled!==null&&validConditionDate(effective)&&effective<=reviewDate&&(!enabled||(Number.isFinite(hours)&&hours>0&&hours<=168))&&(!SERVER_NOVICE_ENABLED||(heads&&!heads.error))
 const stage=saving||saved?null:enabled===null?"choice":enabled&&(!Number.isFinite(hours)||hours<=0||hours>168)?"hours":!validConditionDate(effective)||effective>reviewDate||!dateCommitted?"date":valid?"save":heads?.error?"retry":null
 const target=name=>stage===name?"weekly-modal-"+name:undefined
 const perch=name=>stage===name?<span className="weekly-focus-perch" data-context-fairy-perch={target(name)} aria-hidden="true"/>:null
 const save=async()=>{
  if((!valid&&!saved)||lock.current)return
  lock.current=true;setSaving(true);setError("")
  const value={enabled,minHours:enabled?hours:15}
  let committed=saved
  try{
   if(!saved){
   if(SERVER_NOVICE_ENABLED)await saveServerWeeklyPreference(supabase,job,effective,value,heads.weekly)
   else if(FIXTURE_BUILD){
    const key="sigub-fairy-fsm-v1:"+userId+":account"
    const current=JSON.parse(guideLocal.getItem(key)||"{}"),previous=current.jobs?.[job.id]||{}
    const history=previous.jobSettingsHistory||[]
    const existing=history.find(r=>r.effective===effective)||{}
    const next={...current,jobs:{...current.jobs,[job.id]:{...previous,jobSettingsHistory:[...history.filter(r=>r.effective!==effective),{...existing,effective,weekly:value}]}}}
    await saveJob(supabase,userId,job.id,{weekly_estimate_preference:enabled?"on":"off",weekly_estimate_preference_since:effective,weekly_allowance_enabled:enabled,weekly_allowance_min_hours:value.minHours})
    guideLocal.setItem(key,JSON.stringify(next))
    window.dispatchEvent(new Event("sigub-preview-job-conditions-saved"))
   }else throw Error("condition history unavailable")
   committed=true;setSaved(true)
   }
   const refreshed=await fetchJobs?.()
   if(refreshed===false){setError("선택은 저장됐지만 새 설정을 불러오지 못했어요. 다시 불러와 주세요.");return}
   onClose()
  }catch(e){
   if(committed){setError("새 설정을 불러오지 못했어요. 다시 불러와 주세요.");return}
   if(e?.code==="40001"){setHeads(null);setRetry(v=>v+1);setError("다른 곳에서 설정이 바뀌었어요. 내용을 다시 확인해 주세요.")}
   else setError("저장 결과를 확인하지 못했어요. 다시 시도해 주세요.")
  }finally{lock.current=false;setSaving(false)}
 }
 return <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-layer-modal ledger-dialog-overlay p-4">
  <div role="dialog" aria-modal="true" aria-labelledby="weekly-focus-title" className="ledger-dialog-panel ledger-job-editor bg-cream-white dark:bg-gray-900 rounded-lg shadow-lg w-full max-w-md flex flex-col max-h-[90dvh]" data-job-section="weekly" onKeyDown={e=>{if(e.key==="Escape"&&!saving)onClose()}}>
   <div className="ledger-dialog-heading flex justify-between items-center weekly-focus-heading"><h2 ref={titleRef} tabIndex={-1} id="weekly-focus-title" className="text-xl font-bold">주휴수당 설정 확인</h2><button type="button" aria-label="닫기" onClick={onClose} className="ledger-control" disabled={saving}><span aria-hidden="true" className="ledger-close-mark">×</span></button></div>
   <div className="ledger-dialog-body flex-1 overflow-y-auto weekly-focus-body">
    <div className="weekly-focus-context"><JobIdentity job={job}/><span>{reviewDate} 근무</span></div>
    <div className="weekly-focus-field"><h3>주휴수당을 추정할까요?</h3>{job.weekly_estimate_preference==null&&<p className="shift-hint">독립 프리랜서 등 주휴 추정이 필요 없는 일이면 추정하지 않음을 선택해요. <a className="ledger-inline-link" href="/rights/worker/" target="_blank" rel="noreferrer">근로자 적용 기준</a></p>}{perch("choice")}
     <div className="weekly-focus-choice" role="group" aria-label="주휴수당 추정 선택" data-context-fairy={target("choice")}><button type="button" className="ledger-control" aria-pressed={enabled===true} onClick={()=>setEnabled(true)} disabled={saving||saved}>추정 사용</button><button type="button" className="ledger-control" aria-pressed={enabled===false} onClick={()=>setEnabled(false)} disabled={saving||saved}>추정하지 않음</button></div>
    </div>
    {enabled!==null&&<div className="weekly-focus-fields">
     {perch("hours")}{enabled===true&&<label className="weekly-focus-threshold">주간 근무시간 기준 <span><input aria-label="추정에 사용할 주간 근무시간 기준 (시간)" data-context-fairy={target("hours")} type="number" min="0.5" max="168" step="0.5" value={minimum} onChange={e=>setMinimum(e.target.value)} disabled={saving||saved}/>시간</span></label>}
     {perch("date")}<label className="payroll-field">적용 시작일<input aria-label="확인한 조건이 시작된 날" type="date" data-context-fairy={target("date")} max={reviewDate} value={effective} onFocus={()=>setDateCommitted(false)} onBlur={()=>setDateCommitted(true)} onChange={e=>{setEffective(e.target.value);setDateCommitted(false)}} disabled={saving||saved}/></label>
     {effective&&(!validConditionDate(effective)||effective>reviewDate)&&<p className="shift-warning" role="alert">근무일 이전 또는 당일을 선택해 주세요.</p>}
    </div>}
    {SERVER_NOVICE_ENABLED&&!heads&&<p role="status" className="shift-hint">이력 확인 중</p>}
    {heads?.error&&<button type="button" className="ledger-control" data-context-fairy={target("retry")} onClick={()=>setRetry(v=>v+1)}>조건 이력 다시 읽기</button>}
    {error&&<p role="alert" className="shift-warning">{error}</p>}
   </div>
   <footer className="ledger-dialog-footer weekly-focus-footer flex-shrink-0">{perch("save")}<p>이 직업의 추정 설정에 저장돼요. 기존 급여는 그대로예요.</p><div className="ledger-dialog-actions"><button type="button" className="sigub-secondary" onClick={onClose} disabled={saving}>나중에</button><button type="button" className="sigub-primary" data-context-fairy={target("save")} disabled={(!valid&&!saved)||saving} onClick={save}>{saving?"처리 중":saved?"다시 불러오기":"확인하고 저장"}</button></div></footer>
  </div>
 </div>
}
