import {useId,useRef,useState} from "react"
import {inspectServerPending,reviewServerPending,commitServerPending} from "./noviceServer"
import {supabase} from "../../supabaseClient"
const won=n=>Number(n).toLocaleString("ko-KR")+"원"
const labels={"rate-unknown":"이날 적용되는 시급을 모릅니다.","rate-conflict":"이날 시급이 둘 이상 겹칩니다.","deduction-unknown":"이 근무에 실제 적용된 급여 차감 여부를 선택해 주세요.","deduction-invalid":"차감 시간은 1분 이상, 근무시간보다 짧아야 해요.",overlap:"다른 기록과 근무시간이 겹칩니다.","ambiguous-overlap":"다른 기록의 시간이 불명확합니다.",unsupported:"급여 계산 근거를 확인해 주세요."}
const newReceipt=()=> "confirm-"+(window.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2))
export default function PendingPayReview({user,job,period,complete,guideActive=false,onGuideOpen,onGuideClose,serverRows=null,rateMap={}}){
 const label=useId(),lock=useRef(false)
 const [open,setOpen]=useState(false),[fields,setFields]=useState({}),[ids,setIds]=useState([]),[review,setReview]=useState(null),[notice,msg]=useState(""),[activeId,setActiveId]=useState(null),[confirmedMinutes,setConfirmedMinutes]=useState({})
 const [busy,setBusy]=useState(false)
 const rows=(serverRows?inspectServerPending(serverRows,rateMap,fields):supabase.inspectNovicePending(user,job,fields)).filter(r=>r.date>=period.start&&r.date<=period.end).sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start))
 const ready=rows.filter(r=>r.status==="ready"&&ids.includes(r.id)).map(r=>r.id)
 const selected=ready.length
 const activeRow=rows.find(r=>r.id===activeId)
 const firstWithRate=rows.find(r=>r.rate)
 const minutesUnconfirmed=activeRow?.rate&&fields[activeRow.id]?.kind==="deduct"&&confirmedMinutes[activeRow.id]!==fields[activeRow.id]?.minutes
 const guideStage=!open?"open":review?"save":selected?"preview":minutesUnconfirmed?"minutes":activeRow?.status==="ready"?"select":activeRow?.rate?(fields[activeRow.id]?.kind==="deduct"?"minutes":"deduction"):firstWithRate?"rest":"unknown"
 const guideAttr=(phase,match=true)=>guideActive&&match&&guideStage===phase?{"data-coach-pay-guide":phase}:{}
 const guidance={
  open:"시급을 입력한 뒤 여기를 눌러 실제 차감 여부와 급여를 넣을 기록을 확인해요.",
  rest:"이 근무의 실제 급여 차감 여부를 확인해요.",
  deduction:"급여에서 빼지 않았다면 차감하지 않았어요를 골라요.",
  minutes:"실제로 급여에서 제외된 시간만 분 단위로 입력해요.",
  select:"계산된 기본 급여를 확인하고 적용할 기록을 선택해요.",
  preview:"선택한 근무의 금액과 조건을 다시 확인해요.",
  save:"확인한 기록에만 급여를 저장해요. 다른 기록은 그대로예요.",
  unknown:"나중에 위 시급 확인부터 입력한 뒤 돌아오세요. 지금은 나중에를 눌러도 돼요."
 }
 const guideNote=(phase,match=true)=>guideActive&&match&&guideStage===phase?<div className="fairy-native-record-note" id="fairy-followup-copy" role="status"><span data-fairy-record-perch aria-hidden="true"/><p>{guidance[phase]}</p></div>:null
 if(!rows.length&&!review)return null
 const reset=()=>{setOpen(false);setFields({});setIds([]);setReview(null);setActiveId(null);setConfirmedMinutes({});msg("")}
 const close=()=>{if(lock.current)return;reset();onGuideClose?.()}
 const change=(id,val)=>{if(lock.current)return;setConfirmedMinutes(prev=>({...prev,[id]:undefined}));setFields(prev=>({...prev,[id]:{...prev[id],...val}}));setReview(null);setIds(prev=>prev.filter(x=>x!==id));msg("")}
 const preview=async()=>{
   if(lock.current)return;lock.current=true;setBusy(true)
   try{const body=serverRows?await reviewServerPending(supabase,job,period,ready,fields):supabase.reviewNovicePending(user,job,ready,fields,period);setReview({body,id:serverRows?window.crypto.randomUUID():newReceipt()});msg("")}
   catch{msg("선택한 기록이나 조건이 달라졌어요. 적용할 기록을 다시 확인해 주세요.")}
   finally{lock.current=false;setBusy(false)}
 }
 const save=async()=>{
  if(!review||lock.current)return
  lock.current=true;setBusy(true)
  try{
    const saved=serverRows?await commitServerPending(supabase,job,review.body,review.id):supabase.commitNovicePending(user,job,review.body,review.id)
    reset()
    complete(saved.receipt.finalIds.length)
  }catch(err){
    if(err?.code==="40001"||["changed-review","recheck-selection","invalid-selection","invalid-scope"].includes(err?.message)){
      setReview(null);setIds([]);msg("시급이나 기록이 달라졌어요. 저장한 내용은 없어요. 다시 확인해 주세요.")
    }else msg(serverRows?"저장 결과를 확인하지 못했어요. 같은 확인으로 다시 시도하거나 기록을 확인해 주세요.":"저장하지 못했어요. 시간 기록과 기존 급여는 그대로예요. 다시 시도해 주세요.")
  }finally{lock.current=false;setBusy(false)}
 }
 return <div className="novice-pay-review" data-fairy-followup-inline={guideActive?"true":undefined}>
   {!open?<>{guideNote("open")}<button type="button" className="sigub-secondary" data-coach-pay-open={guideActive?"true":undefined} {...guideAttr("open")} onClick={()=>{setOpen(true);onGuideOpen?.()}}>미계산 기록에 급여 적용 ({rows.length}건)</button>{guideActive&&<button type="button" className="fairy-quiet-action late-guide-finish" onClick={onGuideClose}>안내 마치기</button>}</>:<>
    <h4 id={label}>시간만 남긴 기록에 급여 넣기</h4>
    <p>기본 급여를 확인할 근무를 골라 주세요. 이전 급여나 선택하지 않은 기록은 바뀌지 않아요.</p>
    {notice&&<p role="alert">{notice}</p>}
    {!review?<><ul className="novice-pay-rows" aria-labelledby={label}>{rows.map(r=><li className="novice-pay-row" data-pending-id={r.id} key={r.id}>
     <strong>{r.date} {r.start.slice(0,5)} - {r.end.slice(0,5)}</strong>
     {r.rate&&<p>적용 시급 {won(r.rate.amount)} (시작일 {r.rate.effective})</p>}
     {guideNote("rest",r.id===firstWithRate?.id)}
     {r.rate&&activeId!==r.id&&<button type="button" className="sigub-secondary" {...guideAttr("rest",r.id===firstWithRate?.id)} disabled={busy} onClick={()=>setActiveId(r.id)}>{r.status==="ready"?"차감 다시 확인":"이 근무 차감 확인"}</button>}
     {r.rate&&activeId===r.id&&<p>이 근무의 기본 급여를 계산하려면 실제 급여에서 빠진 시간이 있었는지만 알려주세요.</p>}
     {guideNote("deduction",activeId===r.id)}
     {r.rate&&activeId===r.id&&<label>이 근무에서 차감했나요?<select {...guideAttr("deduction",activeId===r.id)} aria-label={r.date+" 차감 여부"} disabled={busy} value={fields[r.id]?.kind||""} onChange={e=>change(r.id,{kind:e.target.value,minutes:null})}><option value="">아직 몰라요</option><option value="no-deduction">차감하지 않았어요</option><option value="deduct">일부 시간을 차감했어요</option></select></label>}
     {guideNote("minutes",activeId===r.id)}
     {activeId===r.id&&fields[r.id]?.kind==="deduct"&&<label>실제 급여에서 빠진 시간 (분)<input {...guideAttr("minutes",activeId===r.id)} aria-label={r.date+" 차감 시간"} disabled={busy} type="number" min="1" max={r.minutes-1} value={fields[r.id].minutes??""} onChange={e=>change(r.id,{minutes:e.target.value===""?null:Number(e.target.value)})} onBlur={e=>{const n=Number(e.currentTarget.value);if(Number.isSafeInteger(n)&&n>0&&n<r.minutes)setConfirmedMinutes(prev=>({...prev,[r.id]:n}))}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur()}}}/></label>}
     {guideNote("select",activeId===r.id)}
     {r.status==="ready"?<label className="novice-pay-check"><input type="checkbox" {...guideAttr("select",activeId===r.id)} disabled={busy} checked={ids.includes(r.id)} onChange={e=>setIds(p=>e.target.checked?[...p,r.id]:p.filter(x=>x!==r.id))}/>장부에 넣을 기본 급여 {won(r.gross)}</label>:<p>{labels[r.status]||labels.unsupported}</p>}
    </li>)}</ul>
    {guideNote("preview")}{guideNote("unknown")}<div className="ledger-dialog-actions"><button type="button" className="sigub-primary" {...guideAttr("preview")} disabled={!selected||busy} onClick={preview}>선택한 {selected}건 확인</button><button type="button" className="sigub-secondary" {...guideAttr("unknown")} disabled={busy} onClick={close}>나중에</button></div></>:<>
    <ul className="novice-pay-rows" aria-label="저장 전에 볼 금액">{review.body.rows.map(r=><li className="novice-pay-row" key={r.id}><strong>{r.date} {r.start.slice(0,5)} - {r.end.slice(0,5)}</strong><p>시급 {won(r.rate.amount)}, 차감 {r.deduction}분, 기본 급여 {won(r.gross)}</p></li>)}</ul>
    <p role="status">선택 {review.body.rows.length}건, 기본 급여 합계 {won(review.body.rows.reduce((sum,r)=>sum+r.gross,0))}. 추가 수당, 세금과 실제 입금은 포함하지 않아요.</p>
    {guideNote("save")}<div className="ledger-dialog-actions"><button type="button" className="sigub-primary" {...guideAttr("save")} disabled={busy} onClick={save}>선택한 {review.body.rows.length}건 급여 저장</button><button type="button" className="sigub-secondary" disabled={busy} onClick={()=>{setReview(null);msg("")}}>선택 다시 보기</button><button type="button" className="sigub-secondary" disabled={busy} onClick={close}>나중에</button></div>
    </>}
   </>}
 </div>
}
