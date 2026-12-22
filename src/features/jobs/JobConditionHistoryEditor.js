import React,{useEffect,useRef,useState} from "react"
import {supabase} from "../../supabaseClient"
import {appendConditionRevision,queryConditionHead,prepareConditionSettings,validConditionDate} from "./jobConditionHistory"

const blankTier=()=>({minHours:"",maxHours:"",breakMinutes:""})
export default function JobConditionHistoryEditor({userId,jobId}){
 const [head,setHead]=useState(null),[status,setStatus]=useState(""),[refresh,setRefresh]=useState(0)
 const [effective,setEffective]=useState(""),[breakMode,setBreakMode]=useState(""),[tiers,setTiers]=useState([]),[weekly,setWeekly]=useState(""),[minimum,setMinimum]=useState("")
 const [saving,setSaving]=useState(false),[confirm,setConfirm]=useState(false),lock=useRef(false)
 const current=useRef(null),key=userId+":"+jobId
 current.current=key
 useEffect(()=>{
  let keep=true;setHead(null)
  queryConditionHead(supabase,userId,jobId).then(h=>{if(keep)setHead({...h,key})}).catch(()=>{if(keep)setStatus("저장된 설정을 불러오지 못했어요.")})
  return ()=>{keep=false}
 },[userId,jobId,key,refresh])
 const confirmedHead=head?.key===key?head:null
 const draft=prepareConditionSettings({
  break_enabled:breakMode?breakMode!=="none":null,break_paid:breakMode==="paid",
  break_policies:breakMode==="none"?[]:tiers.map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,v===""?null:Number(v)]))),
  weekly_enabled:weekly===""?null:weekly==="estimate",weekly_min_hours:weekly==="off"?15:minimum===""?null:Number(minimum)
 })
 const revise=fn=>{setConfirm(false);setStatus("");fn()}
 const save=async()=>{
  if(lock.current||!confirm||!draft||!validConditionDate(effective)||!confirmedHead)return
  lock.current=true;setSaving(true);setStatus("")
  try{
   const revision=await appendConditionRevision(supabase,{jobId,effectiveDate:effective,expectedRevision:confirmedHead.revision,settings:draft})
   if(current.current!==key)return
   setStatus("적용일 "+effective+" 설정을 저장했어요. 기존 근무기록은 바꾸지 않았어요.")
   setHead({key,revision,latest:{...draft,revision,effective_date:effective}});setConfirm(false)
   window.dispatchEvent(new Event("sigub-condition-history-changed"))
  }catch(e){
   if(current.current!==key)return
   setStatus(e?.code==="40001"?"다른 곳에서 설정이 바뀌었어요. 새로 읽고 비교한 뒤 다시 확인하세요.":"설정을 저장하지 못했어요. 다시 시도해 주세요.")
   if(e?.code==="40001")setHead(null)
   setConfirm(false)
  }finally{lock.current=false;if(current.current===key)setSaving(false)}
 }
 return <section className="space-y-3 ledger-policy-panel" aria-label="적용일별 근로조건">
  <h3>적용일별 근로조건</h3>
  <p className="shift-hint">계약이나 근무조건에서 확인한 것만 저장하세요. 기존에 저장한 근무기록은 이 변경으로 다시 계산되지 않아요.</p>
  {confirmedHead?.latest&&<p className="shift-hint">마지막 저장 적용일: {confirmedHead.latest.effective_date}</p>}
  {!confirmedHead&&<button type="button" className="sigub-secondary" onClick={()=>setRefresh(n=>n+1)}>저장된 설정 다시 읽기</button>}
  <fieldset disabled={saving} className="space-y-3">
   <label className="block">적용 시작일<input type="date" value={effective} onChange={e=>revise(()=>setEffective(e.target.value))}/></label>
   <label className="block">휴게와 급여<select value={breakMode} onChange={e=>revise(()=>setBreakMode(e.target.value))}><option value="">확인 후 선택</option><option value="none">휴게시간 없음</option><option value="paid">휴게는 유급</option><option value="unpaid">휴게는 무급</option></select></label>
   {(breakMode==="paid"||breakMode==="unpaid")&&<div className="space-y-2">
    {tiers.map((t,i)=><div key={i} className="space-y-1">
     {Object.entries({minHours:"시작 기준 (시간)",maxHours:"다음 기준 미만 (시간)",breakMinutes:"휴게 (분)"}).map(([k,label])=><label key={k} className="block">{label}<input type="number" step={k==="breakMinutes"?"1":"any"} min="0" value={t[k]} onChange={e=>revise(()=>setTiers(list=>list.map((row,j)=>j===i?{...row,[k]:e.target.value}:row)))}/></label>)}
     <button type="button" className="sigub-secondary" onClick={()=>revise(()=>setTiers(list=>list.filter((_,j)=>j!==i)))}>구간 삭제</button>
    </div>)}
    <button type="button" className="sigub-secondary" onClick={()=>revise(()=>setTiers(list=>[...list,blankTier()]))}>휴게 구간 추가</button>
   </div>}
   <label className="block">주휴수당 장부 추정<select value={weekly} onChange={e=>revise(()=>setWeekly(e.target.value))}><option value="">확인 후 선택</option><option value="estimate">기록 기준으로 추정</option><option value="off">추정하지 않음</option></select></label>
   {weekly==="estimate"&&<label className="block">주간 추정 기준 (시간)<input type="number" min="0.5" max="168" step="0.5" value={minimum} onChange={e=>revise(()=>setMinimum(e.target.value))}/></label>}
   <p className="shift-hint">장부의 주휴 추정 설정은 법정 지급 여부를 정하지 않아요.</p>
  </fieldset>
  {status&&<p role="status">{status}</p>}
  {confirm&&<p role="status">{effective}부터 이 설정을 적용할 새 계산에 사용합니다. 이미 저장한 금액은 그대로예요.</p>}
  <button type="button" disabled={saving||!confirmedHead||!draft||!validConditionDate(effective)} className="sigub-primary" onClick={confirm?save:()=>setConfirm(true)}>{confirm?"적용일 확인하고 저장":"변경 내용 확인"}</button>
 </section>
}
