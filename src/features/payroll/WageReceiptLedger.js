import React,{useEffect,useRef,useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {koreaToday} from '../../utils/time'
import {supabase} from '../../supabaseClient'
import {money} from './paymentModel'
import {emptyWageLedger,normalizeWageLedger,readWageLedger,wageLedgerTotals} from './wageReceiptModel'
import {readReceiptState,saveReceiptState} from './wageReceiptRepository'
const draftFrom=ledger=>({target:ledger.target===null?'':String(ledger.target),receipts:ledger.receipts.map(r=>({...r,amount:String(r.amount)}))})
const parseDraft=d=>({version:1,target:d.target===''?null:Number(d.target),receipts:d.receipts.map(r=>({date:r.date,amount:r.amount===''?NaN:Number(r.amount)}))})
export default function WageReceiptLedger({job,userId,workMonth,legacyActual}){
 const initial=readWageLedger(job.wage_receipts,workMonth),today=koreaToday()
 const [base,setBase]=useState(()=>({ledger:initial,revision:job.wage_receipts_revision}))
 const [draft,setDraft]=useState(()=>draftFrom(initial||emptyWageLedger()))
 const [editing,setEditing]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[conflict,setConflict]=useState(false)
 const locked=useRef(false),active=useRef(true)
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[])
 const current=base.ledger,totals=current?wageLedgerTotals(current):null
 const valid=normalizeWageLedger(parseDraft(draft),today)
 const change=(i,patch)=>setDraft(d=>({...d,receipts:d.receipts.map((r,j)=>i===j?{...r,...patch}:r)}))
 async function reload(){
  if(locked.current)return;locked.current=true;setBusy(true)
  try{const fresh=await readReceiptState(supabase,userId,job.id,workMonth);if(active.current){setBase(fresh);setDraft(draftFrom(fresh.ledger));setConflict(false);setMessage('최신 수령 내역을 불러왔어요.')}}catch{if(active.current)setMessage('수령 내역을 불러오지 못했어요.')}
  finally{locked.current=false;if(active.current)setBusy(false)}
 }
 async function save(){
  if(!valid||locked.current||!current)return
  locked.current=true;setBusy(true);setMessage('')
  try{const next=await saveReceiptState(supabase,{userId,jobId:job.id,month:workMonth,baseRevision:base.revision,ledger:valid});if(active.current){setBase(next);setDraft(draftFrom(next.ledger));setEditing(false);setConflict(false);setMessage('수령 내역을 저장했어요.');window.dispatchEvent(new Event('sigub-payments-changed'))}}
  catch(e){if(active.current){setConflict(e.code==='RECEIPT_CONFLICT');setMessage(e.code==='RECEIPT_CONFLICT'?'다른 곳에서 내역이 변경됐어요. 최신 내역을 확인한 뒤 다시 입력해 주세요.':'저장하지 못했어요. 입력값은 유지됩니다.')}}
  finally{locked.current=false;if(active.current)setBusy(false)}
 }
 if(!current||!Number.isSafeInteger(base.revision))return <p className="shift-warning" role="alert">월급 수령 내역을 확인할 수 없어요. 기존 내역을 보호하기 위해 저장하지 않습니다.</p>
 return <section className="ledger-analytic-section payment-statement wage-receipt-ledger" aria-label="월급 수령 내역"><div className="payment-section-title"><h3>월급 수령 내역</h3><small>{workMonth} 근무분</small></div>
 <p className="shift-hint">근무월에 해당하는 실제 입금만 기록하세요. 따로 기록한 식대·보너스 등은 제외합니다.</p>
 <dl className="payment-detail"><div><dt>받기로 확인한 월급</dt><dd>{current.target===null?'미확인':money(current.target)}</dd></div><div><dt>기록한 수령액</dt><dd>{current.receipts.length?money(totals.received):'미기록'}</dd></div><div><dt>남은 금액 (기록 기준)</dt><dd>{totals.remaining===null?'미확인':money(totals.remaining)}</dd></div>{totals.excess>0&&<div><dt>확인 금액 초과 수령</dt><dd>{money(totals.excess)}</dd></div>}</dl>
 {current.target!==null&&current.target>0&&<div className="payment-compare-line wage-receipt-progress"><span>수령</span><div aria-hidden="true"><i data-kind="net" style={{width:Math.min(100,100*totals.received/current.target)+'%'}}/></div><b>{Math.round(100*totals.received/current.target)}%</b></div>}
 {legacyActual!=null&&<p className="shift-hint">이전 입금 기록 {money(legacyActual)} (날짜 미기록, 위 합계에는 미포함). 실제 날짜를 확인해 새 내역에 기록하세요.</p>}
 {!editing&&<><dl className="payment-detail payment-detail-list wage-receipt-rows">{current.receipts.map((r,i)=><div key={i}><dt>{r.date}</dt><dd>{money(r.amount)}</dd></div>)}</dl><button type="button" className="sigub-secondary" onClick={()=>{setDraft(draftFrom(current));setEditing(true);setMessage('')}}>수령 내역 {current.receipts.length||current.target!==null?'편집':'기록'}</button></>}
 {editing&&<div className="payroll-preview-body wage-receipt-editor"><label className="payroll-field">받기로 확인한 실수령액 (원) · 선택<input type="number" min="0" max="1000000000" step="1" inputMode="numeric" placeholder="모르면 비워 두세요" disabled={busy} value={draft.target} onChange={e=>setDraft(d=>({...d,target:e.target.value}))}/></label>
 <p className="shift-hint">급여명세서나 약정으로 확인한 금액만 입력하세요. 예상 실수령액과는 별도입니다.</p>
 <div className="payment-section-title"><h4>실제 입금</h4><button className="sigub-secondary" type="button" disabled={busy||draft.receipts.length>=50} onClick={()=>setDraft(d=>({...d,receipts:[...d.receipts,{date:'',amount:''}]}))}><Plus size={16}/> 입금 추가</button></div>
 {draft.receipts.map((r,i)=><div className="wage-receipt-input-row" key={i}><div className="payroll-fields payroll-two-fields"><label className="payroll-field">받은 날짜<input aria-label={'월급 입금일 '+(i+1)} type="date" max={today} disabled={busy} value={r.date} onChange={e=>change(i,{date:e.target.value})}/></label><label className="payroll-field">입금액 (원)<input aria-label={'월급 입금액 '+(i+1)} type="number" min="1" max="1000000000" step="1" inputMode="numeric" disabled={busy} value={r.amount} onChange={e=>change(i,{amount:e.target.value})}/></label></div><button className="ledger-icon-action ledger-danger" aria-label={'입금 '+(i+1)+' 삭제'} type="button" disabled={busy} onClick={()=>setDraft(d=>({...d,receipts:d.receipts.filter((_,j)=>i!==j)}))}><Trash2 size={16}/></button></div>)}
 {!valid&&<p className="shift-warning" role="status">금액은 양의 정수, 입금일은 오늘까지의 실제 날짜로 입력하세요.</p>}
 {valid&&<dl className="payment-detail"><div><dt>수령액 합계</dt><dd>{money(wageLedgerTotals(valid).received)}</dd></div><div><dt>남은 금액</dt><dd>{money(wageLedgerTotals(valid).remaining)}</dd></div></dl>}
 <div className="payroll-fields payroll-two-fields"><button type="button" className="sigub-secondary" disabled={busy} onClick={()=>{setEditing(false);setDraft(draftFrom(current));setMessage('');setConflict(false)}}>취소</button><button type="button" className="sigub-primary" disabled={busy||!valid||conflict} onClick={save}>수령 내역 저장</button></div>{conflict&&<button type="button" className="sigub-secondary" disabled={busy} onClick={reload}>최신 내역 다시 불러오기 (입력 취소)</button>}</div>}
 {message&&<p className="shift-hint" role="status">{message}</p>}</section>
}
