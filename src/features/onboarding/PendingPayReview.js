import {useId,useReducer,useRef} from "react"
import {derivePendingReview,initialPendingReview,pendingReviewReducer} from "./pendingPayReviewState"
import {inspectServerPending,reviewServerPending,commitServerPending} from "./noviceServer"
import {supabase} from "../../supabaseClient"
const won=n=>Number(n).toLocaleString("ko-KR")+"원"
const labels={"fixed-unknown":"이번 근무 금액을 입력해 주세요.","rate-unknown":"이날 적용되는 시급을 모릅니다.","rate-conflict":"이날 시급이 둘 이상 겹칩니다.","deduction-unknown":"이 근무에 실제 적용된 급여 차감 여부를 선택해 주세요.","deduction-invalid":"차감 시간은 1분 이상, 근무시간보다 짧아야 해요.",overlap:"다른 기록과 근무시간이 겹칩니다.","ambiguous-overlap":"다른 기록의 시간이 불명확합니다.",unsupported:"급여 계산 근거를 확인해 주세요."}
const newReceipt=()=> "confirm-"+(window.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2))
export default function PendingPayReview({user,job,period,complete,guideActive=false,onGuideOpen,onGuideClose,serverRows=null,rateMap={},rateAction,onChooseRate,guideEntry=false}){
 const label=useId(),lock=useRef(false)
 const [state,dispatch]=useReducer(pendingReviewReducer,undefined,initialPendingReview)
 const {open,fields,ids,review,notice,activeId,busy}=state
 const rows=(serverRows?inspectServerPending(serverRows,rateMap,fields):supabase.inspectNovicePending(user,job,fields)).filter(r=>r.date>=period.start&&r.date<=period.end).sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start))
 const {singleFixed,ready,selected,guideStage,firstWithRate}=derivePendingReview(state,rows)
 const guideAttr=(phase,match=true)=>guideActive&&match&&guideStage===phase?{"data-coach-pay-guide":phase}:{}
 const guidance={
  open:"시간당 시급 또는 이번 근무의 정해진 금액을 확인해요.",
  "fixed-amount":"이 근무에 받기로 한 금액만 입력해요.",
  rest:"급여에서 빠진 시간이 있었나요?",
  deduction:"빼지 않았다면 차감하지 않았어요를 선택해요.",
  minutes:"실제로 급여에서 제외된 시간만 분 단위로 입력해요.",
  select:"금액을 보고 적용할 근무를 골라요.",
  preview:"선택한 근무의 금액과 조건을 다시 확인해요.",
  save:"확인한 기록에만 급여를 저장해요. 다른 기록은 그대로예요.",
  unknown:"나중에 위 시급 확인부터 입력한 뒤 돌아오세요. 지금은 나중에를 눌러도 돼요."
 }
 const guideNote=(phase,match=true)=>guideActive&&match&&guideStage===phase?<div className="fairy-native-record-note" id="fairy-followup-copy" role="status"><span data-fairy-record-perch aria-hidden="true"/><p>{guidance[phase]}</p></div>:null
 if(!rows.length&&!review)return null
 const change=(id,value)=>{if(!lock.current)dispatch({type:"edit",id,value})}
 const activate=id=>{if(!lock.current)dispatch({type:"activate",id})}
 const close=()=>{if(lock.current)return;dispatch({type:"close"});onGuideClose?.()}
 const chooseFixed=r=>{if(fields[r.id]?.kind!=="fixed")change(r.id,{kind:"fixed",amount:null,minutes:null});else activate(r.id)}
 const chooseHourly=r=>{if(!r.rate){onChooseRate?.(r);return}if(fields[r.id]?.kind==="fixed")change(r.id,{kind:"",amount:null,minutes:null});else activate(r.id)}
 const startFixed=()=>{const row=rows.find(r=>r.id===rateAction?.recordId)||rows[0];if(!row)return;dispatch({type:"open"});chooseFixed(row);onGuideOpen?.()}
 const preview=async()=>{
   if(lock.current||!ready.length)return
   lock.current=true;dispatch({type:"start"})
   try{
    const body=serverRows?await reviewServerPending(supabase,job,period,ready,fields):supabase.reviewNovicePending(user,job,ready,fields,period)
    dispatch({type:"reviewed",review:{body,id:serverRows?window.crypto.randomUUID():newReceipt()}})
   }catch{dispatch({type:"failed",notice:"선택한 기록이나 조건이 달라졌어요. 적용할 기록을 다시 확인해 주세요."})}
   finally{lock.current=false;dispatch({type:"end"})}
 }
 const save=async()=>{
  if(!review||lock.current)return
  lock.current=true;dispatch({type:"start"})
  try{
    const saved=serverRows?await commitServerPending(supabase,job,review.body,review.id):supabase.commitNovicePending(user,job,review.body,review.id)
    dispatch({type:"committed"})
    complete(saved.receipt.finalIds.length)
  }catch(err){
    const stale=err?.code==="40001"||["changed-review","recheck-selection","invalid-selection","invalid-scope"].includes(err?.message)
    dispatch({type:"failed",stale,notice:stale?"시급이나 기록이 달라졌어요. 저장한 내용은 없어요. 다시 확인해 주세요.":serverRows?"저장 결과를 확인하지 못했어요. 같은 확인으로 다시 시도하거나 기록을 확인해 주세요.":"저장하지 못했어요. 시간 기록과 기존 급여는 그대로예요. 다시 시도해 주세요."})
  }finally{lock.current=false;dispatch({type:"end"})}
 }
 return <div className="novice-pay-review" data-fairy-followup-inline={guideActive?"true":undefined}>
   {!open?<>{guideNote("open")}{rateAction?<div className="pending-pay-choice" role="group" aria-label="미계산 근무 급여 방식" data-context-fairy={"report-pay-choice-"+job} data-coach-followup-action={guideEntry?"true":undefined} data-coach-rights-action={rateAction.analytics?"true":undefined} {...guideAttr("open")}><button type="button" className="ledger-control" onClick={()=>onChooseRate?.(rows.find(r=>r.id===rateAction.recordId)||rows[0])}>{rateAction.label}</button><button type="button" className="ledger-control" onClick={startFixed}>이번 근무 정액</button></div>:<button type="button" className="sigub-secondary" data-context-fairy={"report-apply-"+job} data-coach-pay-open={guideActive?"true":undefined} {...guideAttr("open")} onClick={()=>{dispatch({type:"open"});if(!firstWithRate&&rows[0])chooseFixed(rows[0]);onGuideOpen?.()}}>미계산 기록에 급여 적용 ({rows.length}건)</button>}{guideActive&&<button type="button" className="fairy-quiet-action late-guide-finish" onClick={onGuideClose}>안내 마치기</button>}</>:<>
    <h4 id={label}>시간만 남긴 기록에 급여 넣기</h4>

    {notice&&<p role="alert">{notice}</p>}
    {!review?<><ul className="novice-pay-rows" aria-labelledby={label}>{rows.map(r=><li className="novice-pay-row" data-pending-id={r.id} key={r.id}>
     <strong>{r.date} {r.start.slice(0,5)} - {r.end.slice(0,5)}</strong>
     {r.rate&&fields[r.id]?.kind!=="fixed"&&<p>적용 시급 {won(r.rate.amount)} (시작일 {r.rate.effective})</p>}
     {guideNote("rest",r.id===firstWithRate?.id)}
     <div className="pending-pay-choice" role="group" aria-label={r.date+" 급여 방식"}><button type="button" className="ledger-control" aria-pressed={fields[r.id]?.kind!=="fixed"&&activeId===r.id} {...guideAttr("rest",r.id===firstWithRate?.id)} disabled={busy||(!r.rate&&r.status==="rate-conflict")} onClick={()=>chooseHourly(r)}>{r.rate?(r.status==="ready"?"차감 다시 확인":"이 근무 차감 확인"):"시급으로 계산"}</button><button type="button" className="ledger-control" aria-pressed={fields[r.id]?.kind==="fixed"} disabled={busy} onClick={()=>chooseFixed(r)}>정액 입력</button></div>
     {guideNote("fixed-amount",activeId===r.id)}
     {fields[r.id]?.kind==="fixed"&&<label className="payroll-field">이번 근무에 받는 금액<input {...guideAttr("fixed-amount",activeId===r.id)} aria-label={r.date+" 정액"} disabled={busy} type="number" inputMode="numeric" min="1" max="100000000" step="1" value={fields[r.id].amount??""} onChange={e=>change(r.id,{amount:e.target.value===""?null:Number(e.target.value)})} onBlur={e=>{const n=Number(e.currentTarget.value);if(Number.isSafeInteger(n)&&n>0&&n<=100000000)dispatch({type:"confirm",id:r.id,value:n})}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur()}}}/></label>}
     {guideNote("deduction",activeId===r.id)}
     {r.rate&&activeId===r.id&&fields[r.id]?.kind!=="fixed"&&<label>이 근무에서 차감했나요?<select {...guideAttr("deduction",activeId===r.id)} aria-label={r.date+" 차감 여부"} disabled={busy} value={fields[r.id]?.kind||""} onChange={e=>change(r.id,{kind:e.target.value,minutes:null})}><option value="">아직 몰라요</option><option value="no-deduction">차감하지 않았어요</option><option value="deduct">일부 시간을 차감했어요</option></select></label>}
     {guideNote("minutes",activeId===r.id)}
     {activeId===r.id&&fields[r.id]?.kind==="deduct"&&<label>실제 급여에서 빠진 시간 (분)<input {...guideAttr("minutes",activeId===r.id)} aria-label={r.date+" 차감 시간"} disabled={busy} type="number" min="1" max={r.minutes-1} value={fields[r.id].minutes??""} onChange={e=>change(r.id,{minutes:e.target.value===""?null:Number(e.target.value)})} onBlur={e=>{const n=Number(e.currentTarget.value);if(Number.isSafeInteger(n)&&n>0&&n<r.minutes)dispatch({type:"confirm",id:r.id,value:n})}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur()}}}/></label>}
     {guideNote("select",activeId===r.id)}
     {r.status==="ready"?singleFixed?<p>기본 급여 {won(r.gross)}</p>:<label className="novice-pay-check"><input type="checkbox" {...guideAttr("select",activeId===r.id)} disabled={busy} checked={ids.includes(r.id)} onChange={e=>dispatch({type:"select",id:r.id,checked:e.target.checked})}/>장부에 넣을 기본 급여 {won(r.gross)}</label>:r.status==="fixed-unknown"?null:<p>{labels[r.status]||labels.unsupported}</p>}
    </li>)}</ul>
    {guideNote("preview")}{guideNote("unknown")}<div className="ledger-dialog-actions pending-review-actions"><button type="button" className="sigub-primary" {...guideAttr("preview")} disabled={!selected||busy} onClick={preview}>{singleFixed?"금액 확인":`선택한 ${selected}건 확인`}</button><button type="button" className="sigub-secondary" {...guideAttr("unknown")} disabled={busy} onClick={close}>나중에</button></div></>:<>
    <ul className="novice-pay-rows" aria-label="저장 전에 볼 금액">{review.body.rows.map(r=><li className="novice-pay-row" key={r.id}><strong>{r.date} {r.start.slice(0,5)} - {r.end.slice(0,5)}</strong><p>{r.wageType==="daily"?"이번 근무 정액 "+won(r.gross):"시급 "+won(r.rate.amount)+", 차감 "+r.deduction+"분, 기본 급여 "+won(r.gross)}</p></li>)}</ul>
    <p role="status">선택 {review.body.rows.length}건, 기본 급여 합계 {won(review.body.rows.reduce((sum,r)=>sum+r.gross,0))}. 추가 수당, 세금과 실제 입금은 포함하지 않아요.</p>
    {guideNote("save")}<div className="ledger-dialog-actions pending-review-actions"><button type="button" className="sigub-primary" {...guideAttr("save")} disabled={busy} onClick={save}>선택한 {review.body.rows.length}건 급여 저장</button><button type="button" className="sigub-secondary" disabled={busy} onClick={()=>{dispatch({type:"back"})}}>선택 다시 보기</button><button type="button" className="sigub-secondary" disabled={busy} onClick={close}>나중에</button></div>
    </>}
   </>}
 </div>
}
