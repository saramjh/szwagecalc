import React,{useState} from 'react'
import {paymentsForRecord,paymentName,receiptLabel} from './additionalPayments'
import useAdditionalReceipts from './useAdditionalReceipts'
import {reportJobName} from './wageReceiptModel'
import {premiumPersistenceEnabled} from './premiumSnapshot'
const money=n=>Number(n).toLocaleString('ko-KR')+'원'
export default function AdditionalReceiptSummary(props){
 return premiumPersistenceEnabled?<Summary {...props}/>:null
}
function Summary({userId,bounds,jobId='all',records=[],jobs=[],compact=false,receiptResult}){
 const [basis,setBasis]=useState('earned')
 const ownResult=useAdditionalReceipts({userId,...bounds,jobId,enabled:!receiptResult})
 const result=receiptResult||ownResult
 const earned=records.filter(r=>(jobId==='all'||r.job_id===jobId)&&r.date>=bounds.start&&r.date<=bounds.end).flatMap(r=>paymentsForRecord(r).map(p=>({...p,earnedDate:r.date,jobId:r.job_id,recordId:r.id})))
 const rows=basis==='earned'?earned:(result.rows||[]).filter(row=>jobId==='all'||row.jobId===jobId)
 const groups=new Map()
 for(const p of rows){const date=basis==='earned'?p.earnedDate:p.receivedDate,month=compact?date:date.slice(0,7);groups.set(month,(groups.get(month)||0)+p.amount)}
 const total=rows.reduce((s,p)=>s+p.amount,0),max=Math.max(1,...groups.values())
 const ready=basis==='earned'||result.status==='ready'
 return <section className="ledger-analytic-section additional-receipt-summary" aria-label="추가 지급액 집계">
 <div className="payment-section-title"><h3>추가 지급액</h3><div className="chart-mode" role="group" aria-label="추가 지급액 집계 기준"><button type="button" aria-pressed={basis==='earned'} onClick={()=>setBasis('earned')}>발생일</button><button type="button" aria-pressed={basis==='received'} onClick={()=>setBasis('received')}>수령일</button></div></div>
 <p className="shift-hint">{basis==='earned'?'기록 날짜 기준 식대·보너스 등입니다. 세전 급여에 이미 포함되어 있어요.':'실제 받은 날짜를 기록한 추가 지급액만 집계해요. 월급 입금 내역과는 별도입니다.'}</p>
 {ready?<><strong className="additional-receipt-total">{money(total)}</strong>{[...groups].sort().map(([m,n])=><div key={m} className="payment-compare-line"><span>{m}</span><div aria-hidden="true"><i data-kind="net" style={{width:100*n/max+'%'}}/></div><b>{money(n)}</b></div>)}{rows.length>0&&<details><summary>지급 항목별 내역 ({rows.length})</summary><dl className="payroll-breakdown">{rows.map((p,i)=><div key={p.recordId+'-'+i}><dt>{paymentName(p)} · {reportJobName(jobs.find(j=>j.id===p.jobId))}<small className="shift-hint">{p.earnedDate} 발생 · {receiptLabel(p)}</small></dt><dd>{money(p.amount)}</dd></div>)}</dl></details>}</>:<p role="status">{result.status==='error'?'수령 내역을 불러오지 못했어요.':'수령 내역을 불러오는 중이에요.'}</p>}
 </section>
}
