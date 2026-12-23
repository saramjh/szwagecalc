import {SERVER_NOVICE_ENABLED,saveMissingServerRate} from "./noviceServer"
import {useEffect,useRef,useState} from "react"
import dayjs from "dayjs"
import {supabase} from "../../supabaseClient"
import {queryEffectiveRate,queryLatestRate} from "../jobs/jobRepository"
import {minimumWageForDate,minimumWage2027Notice} from "../../utils/payroll"

// The first-record route shares the existing account-scoped rate writer.
// Do not overwrite a rate that appeared while this form was open.
export default function InlineKnownRate({userId,jobId,recordDate,onSaveRate,onCancel,onBusy,refreshRate,guideTarget,guideNote}){
 const [amount,setAmount]=useState(""),[amountConfirmed,setAmountConfirmed]=useState(false),[dateEditing,setDateEditing]=useState(false)
 const [effective,setEffective]=useState(recordDate)
 const [history,setHistory]=useState({status:"loading",latest:null})
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("")
 const [saved,setSaved]=useState(false),lock=useRef(false)
 useEffect(()=>{
  let live=true
  queryLatestRate(supabase,userId,jobId).then(latest=>{if(live)setHistory({status:"ready",latest})}).catch(()=>{if(live)setHistory({status:"error",latest:null})})
  return()=>{live=false}
 },[userId,jobId])
 const validDate=/^\d{4}-\d{2}-\d{2}$/.test(effective)&&dayjs(effective).isValid()&&dayjs(effective).format("YYYY-MM-DD")===effective&&effective<=recordDate
 const n=Number(amount),validAmount=Number.isFinite(n)&&n>0&&n<=100000000
 const minimum=minimumWageForDate(effective)
 const phase=!amountConfirmed||!validAmount?"rate-entry":dateEditing||!validDate?"rate-date":"rate-save"
 const canSave=history.status==="ready"&&!busy&&!saved&&validDate&&validAmount&&(!history.latest||effective===recordDate)
 const save=async()=>{
  if(!canSave||lock.current)return
  lock.current=true;setBusy(true);onBusy?.(true);setMessage("")
  try{
   const latest=await queryLatestRate(supabase,userId,jobId)
   const current=await queryEffectiveRate(supabase,userId,jobId,recordDate)
   const atStart=effective===recordDate?current:await queryEffectiveRate(supabase,userId,jobId,effective)
   if(JSON.stringify(latest)!==JSON.stringify(history.latest)||current.status!=="missing"||atStart.status!=="missing"){
    setMessage("시급 이력이 바뀌었어요. 기존 시급을 다시 확인해 주세요.");refreshRate?.();return
   }
   if(SERVER_NOVICE_ENABLED?await saveMissingServerRate(supabase,jobId,recordDate,effective,n):await onSaveRate(jobId,n,effective,{quiet:true})){
    setSaved(true);setMessage("시급을 저장했어요. 이 기록에 적용할 시급을 확인 중이에요.")
    refreshRate?.()
   }else setMessage("시급을 저장하지 못했어요. 입력한 근무시간은 그대로예요. 다시 시도해 주세요.")
  }catch{setMessage("시급 이력을 확인하지 못했어요. 기존 시급은 변경하지 않았어요.")}
  finally{lock.current=false;setBusy(false);onBusy?.(false)}
 }
 return <div className="novice-inline-rate" aria-label="이 근무에 적용되는 시급 입력">
   {guideTarget&&guideNote?.(phase)}
   <label className="shift-field" htmlFor="novice-known-rate">시간당 시급 (원)</label>
   <div className="shift-money-input"><input id="novice-known-rate" type="number" inputMode="decimal" min="1" max="100000000" value={amount} placeholder="예: 12000" data-fairy-record-target={guideTarget&&phase==="rate-entry"?"rate-entry":undefined} disabled={busy||saved} onChange={e=>{setAmount(e.target.value);setAmountConfirmed(false)}} onBlur={e=>{if(validAmount)setAmountConfirmed(true);if(e.relatedTarget?.id==="novice-rate-effective")setDateEditing(true)}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();if(validAmount){setAmountConfirmed(true);e.currentTarget.blur()}}}}/><span>원</span></div>
   <label className="shift-field" htmlFor="novice-rate-effective">이 시급으로 일하기 시작한 날</label>
   <input id="novice-rate-effective" type="date" value={effective} max={recordDate} readOnly={Boolean(history.latest)} disabled={busy||saved||history.status!=="ready"} data-fairy-record-target={guideTarget&&phase==="rate-date"?"rate-date":undefined} onFocus={()=>setDateEditing(true)} onBlur={()=>setDateEditing(false)} onChange={e=>setEffective(e.target.value)}/>
   <p className="shift-hint">{history.latest?"이 근무일의 빠진 시급만 추가해요.":"더 일찍 시작한 시급이면 날짜를 바꿔요. 기존 저장 급여는 그대로예요."}</p>
   {minimum!==null&&<p className={validAmount&&n<minimum?"shift-warning":"shift-hint"}>{effective.slice(0,4)}년 최저임금 {minimum.toLocaleString("ko-KR")}원/시간{validAmount&&n<minimum?". 적용 대상과 임금 구성을 확인해 주세요.":""}</p>}
   {minimumWage2027Notice(effective)&&<p className="shift-hint">2027년 1월 1일부터 10,700원/시간</p>}
   {history.status==="loading"&&<p role="status">기존 시급 확인 중이에요.</p>}
   {history.status==="error"&&<p role="alert">시급 이력을 읽지 못했어요. 다시 열어 주세요.</p>}
   {message&&<p role="status">{message}</p>}
   <div className="novice-inline-rate-actions"><button type="button" className="sigub-secondary" onClick={onCancel} disabled={busy}>닫기</button><button type="button" className="sigub-primary" data-fairy-record-target={guideTarget&&phase==="rate-save"?"rate-save":undefined} disabled={!canSave} onClick={save}>{busy?"저장 중":saved?"저장했어요":"시급 저장"}</button></div>
 </div>
}
