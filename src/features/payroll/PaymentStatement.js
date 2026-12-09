import React,{useState,useRef,useEffect} from 'react'
import {money,deductionLabels,readPaymentEstimate,wageComposition,buildPaymentEstimate} from './paymentModel'
import {premiumPersistenceEnabled} from './premiumSnapshot'
import {supabase} from '../../supabaseClient'
import {saveJob} from '../jobs/jobRepository'
import DeductionEstimate from './DeductionEstimate'
import WageReceiptLedger from './WageReceiptLedger'
import {wageReceiptsEnabled} from './wageReceiptModel'
const swatches={base:'var(--accent)',weekly:'#81a68e',night:'var(--brand-forest)',overtime:'#b68b50',holiday:'#798ca8',meal:'#a19b86',bonus:'#b28d61',transport:'#708b8e',tip:'#9984a0',performance:'#a4b56e',other:'#9b9ca8',legacy:'#a9b5ab'}
export function WageComposition({records,gross,weekly}){
 const {total,entries,classified,unclassified}=wageComposition(records,gross,weekly)
 let offset=0
 return <section className="ledger-analytic-section payment-composition" aria-label="급여 구성"><h3>급여 구성</h3><p>{weekly>0?"기록 임금과 주휴수당 추정액의 구성입니다.":"기록 임금의 구성입니다."}</p>{total>0?<div className="payment-composition-grid"><svg viewBox="0 0 120 120" role="img" aria-label={entries.map(([n,v])=>n+' '+money(v)).join(', ')}><circle cx="60" cy="60" r="44" fill="none" stroke="var(--line)" strokeWidth="16"/>{entries.map(([name,value,key])=>{const ratio=value/total*100,start=offset;offset+=ratio;return <circle key={key} cx="60" cy="60" r="44" fill="none" stroke={swatches[key]} strokeWidth="16" pathLength="100" strokeDasharray={ratio+' '+(100-ratio)} strokeDashoffset={-start} transform="rotate(-90 60 60)"/>})}<text x="60" y="54" textAnchor="middle" fontSize="9" fill="var(--muted)">예상 세전</text><text x="60" y="69" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--ink)">{total>=10000?(total/10000).toFixed(1)+'만':total.toLocaleString()}</text></svg><dl className="payment-components">{entries.map(([name,value,key])=><div key={key}><dt><i style={{background:swatches[key]}}/>{name}</dt><dd>{money(value)}</dd></div>)}</dl></div>:<p>집계할 임금이 없습니다.</p>}{unclassified>0&&<p className="shift-hint">가산 계산 근거가 저장된 {classified}건만 세부 분류했습니다. 기존 {unclassified}건은 미분류로 표시합니다.</p>}</section>
}
export function SavedPaymentSummary({payment,recordedGross}){
 if(!payment)return null
 const changed=payment.recordedGross!==recordedGross
 return <section className="ledger-analytic-section payment-statement" aria-label="예상 급여명세서"><div className="payment-section-title"><h3>예상 급여명세서</h3><small>{payment.input.month} 지급 건</small></div><div className="payment-net-cover"><span>예상 실수령액</span><strong>{money(payment.net)}</strong><div className="payment-net-track" aria-hidden="true"><i style={{width:(payment.gross?100*payment.net/payment.gross:0)+'%'}}/></div><div className="payment-net-caption"><span>세전 {money(payment.gross)}</span><span>공제 {money(payment.totalDeduction)}</span></div></div>{changed&&<p role="status" className="shift-warning">저장 당시 장부 합계와 현재 기록이 다릅니다. 지급 조건을 다시 검토하세요.</p>}<dl className="payment-detail"><div><dt>세전 지급액</dt><dd>{money(payment.gross)}</dd></div>{Object.entries(deductionLabels).filter(([k])=>payment.items[k]>0).map(([k,n])=><div key={k}><dt>{n}</dt><dd>−{money(payment.items[k])}</dd></div>)}<div><dt>공제 합계</dt><dd>{money(payment.totalDeduction)}</dd></div><div><dt>예상 실수령액</dt><dd>{money(payment.net)}</dd></div></dl>{!wageReceiptsEnabled&&payment.actual!==null&&<dl className="payment-detail payment-actual"><div><dt>기록한 실제 입금액</dt><dd>{money(payment.actual)}</dd></div><div><dt>예상액과 차이</dt><dd>{payment.actual>payment.net?'+':''}{money(payment.actual-payment.net)}</dd></div></dl>}<p className="shift-hint">입력한 한 지급 건의 추정값이며 실제 급여명세서는 아닙니다.</p></section>
}
export default function PaymentStatement({job,workMonth,recordedGross,userId}){
 const saved=readPaymentEstimate(job?.payment_estimates?.[workMonth],job?.id,workMonth)
 const [local,setLocal]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const payment=local||saved
 const saving=useRef(false),active=useRef(true)
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[])
 async function persist(input,actual){
  if(!premiumPersistenceEnabled||!userId||!job?.id||saving.current)return
  let next=buildPaymentEstimate({jobId:job.id,workMonth,input,recordedGross,actual})
  if(!next){setMessage('지급 조건과 입력값을 다시 확인하세요.');return}
  saving.current=true;setBusy(true);setMessage('')
  try{
   // Fixture gate: production persistence requires concurrency-safe SQL migration.
   const {data,error}=await supabase.from('jobs').select('payment_estimates').eq('user_id',userId).eq('id',job.id).single()
   if(error||!data)throw error||Error('Job missing')
   if(wageReceiptsEnabled){const raw=data.payment_estimates?.[workMonth],old=readPaymentEstimate(raw,job.id,workMonth);if(raw&&!old)throw Error('Invalid saved estimate');next=buildPaymentEstimate({jobId:job.id,workMonth,input,recordedGross,actual:old?.actual??null});if(!next)throw Error('Invalid estimate')}
   await saveJob(supabase,userId,job.id,{payment_estimates:{...(data.payment_estimates||{}),[workMonth]:next}})
   if(active.current){setLocal(next);setMessage('예상 지급 내역을 저장했습니다.');window.dispatchEvent(new Event('sigub-payments-changed'))}
  }catch{if(active.current)setMessage('저장하지 못했습니다. 다시 시도하세요.')}
  finally{saving.current=false;if(active.current)setBusy(false)}
 }
 return <>{wageReceiptsEnabled&&<WageReceiptLedger job={job} workMonth={workMonth} userId={userId} legacyActual={payment?.actual}/>}<SavedPaymentSummary payment={payment} recordedGross={recordedGross}/><DeductionEstimate recordedGross={recordedGross} month={workMonth} jobName={job.job_name} defaults={job.deduction_policy} saved={payment} onSave={premiumPersistenceEnabled?persist:undefined} saving={busy} datedReceipts={wageReceiptsEnabled}/>{message&&<p className="shift-hint" role="status">{message}</p>}</>
}
