import React from 'react'
import {Plus,Trash2} from 'lucide-react'
import {paymentKinds,paymentName,validRecurringPayments} from './additionalPayments'
export default function RecurringPaymentFields({rows=[],meal=0,onChange}){
 const patch=(i,value)=>onChange(rows.map((r,j)=>i===j?{...r,...value}:r))
 const valid=validRecurringPayments(rows,meal)
 return <details className="guide-advanced recurring-payment-settings" open={rows.length>0||undefined}><summary>매 근무마다 받는 추가 지급액{rows.length?' ('+rows.length+'개)':''}</summary>
 <div className="payroll-preview-body"><p className="shift-hint">교통비처럼 근무할 때마다 정해진 금액만 등록하세요. 월 단위 수당이나 가끔 받는 보너스는 근무기록에서 직접 추가하세요.</p>
 {rows.map((r,i)=><div className="additional-payment-row" key={i}><div className="additional-payment-main"><label className="payroll-field">명목<select aria-label={'반복 지급 항목 '+(i+1)} value={r.kind} onChange={e=>patch(i,{kind:e.target.value,label:''})}>{paymentKinds.filter(([k])=>k!=='meal').map(([k,n])=><option value={k} key={k}>{n}</option>)}</select></label><label className="payroll-field">금액(원)<input aria-label={'반복 지급 금액 '+(i+1)} type="number" inputMode="numeric" min="1" max="1000000000" step="1" value={r.amount||''} onChange={e=>patch(i,{amount:Number(e.target.value)})}/></label><button type="button" className="ledger-icon-action ledger-danger" aria-label={'반복 지급 '+(i+1)+' 삭제'} onClick={()=>onChange(rows.filter((_,j)=>i!==j))}><Trash2 size={16}/></button></div>{r.kind==='other'&&<label className="payroll-field">직접 입력한 명목<input aria-label={'반복 지급 명목 '+(i+1)} maxLength={80} value={r.label} onChange={e=>patch(i,{label:e.target.value})} onBlur={e=>patch(i,{label:e.target.value.trim()})}/></label>}</div>)}
 <button type="button" className="sigub-secondary" disabled={rows.length>=12} onClick={()=>onChange([...rows,{kind:paymentKinds.find(([k])=>k!=='meal'&&k!=='other'&&!rows.some(r=>r.kind===k))?.[0]||'other',amount:0,label:''}])}><Plus size={15}/> 반복 항목 추가</button>
 {!valid&&<p className="shift-warning" role="status">중복 명목, 금액 또는 직접 입력한 명목을 확인하세요.</p>}
 <p className="shift-hint">새 근무기록에만 자동 입력되고 실제 수령일은 비워 둡니다.</p></div></details>
}
export function recurringPaymentSummary(policy){
 return (policy?.recurringPayments||[]).map(p=>paymentName(p)+' '+p.amount.toLocaleString('ko-KR')+'원').join(' · ')
}
