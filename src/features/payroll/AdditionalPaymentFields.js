import React from 'react'
import {paymentKinds,defaultMeal} from './additionalPayments'
import {Plus,Trash2} from 'lucide-react'
import {koreaToday} from '../../utils/time'
export default function AdditionalPaymentFields({rows,onChange,date,presetReview,onReloadPresets}){
 const today=koreaToday()
 const change=(i,patch)=>onChange(rows.map((r,j)=>i===j?{...r,...patch}:r))
 return <section className="shift-section additional-payment-section"><div className="shift-section-title"><h3>추가 지급 항목</h3><button type="button" className="sigub-secondary" onClick={()=>onChange([...rows,{...defaultMeal(0),kind:'bonus'}])} disabled={rows.length>=50}><Plus size={15}/>항목 추가</button></div>
 <p className="shift-hint">식대나 보너스처럼 근무급 외의 돈을 기록해요. 받은 날짜는 실제로 받은 경우에만 입력하세요.</p>
 {presetReview&&<div className="shift-warning" role="status"><p>직업 또는 기록 종류가 바뀌었어요. 직접 입력한 지급액은 유지했습니다. 아래 버튼을 누르면 현재 입력액이 새 기본 항목으로 바뀝니다.</p><button type="button" className="sigub-secondary" onClick={onReloadPresets}>기본 항목으로 바꾸기</button></div>}
 {rows.map((r,i)=><div className="additional-payment-row" key={i}>
 <div className="additional-payment-main"><label className="payroll-field">명목<select aria-label={'지급 항목 '+(i+1)} value={r.kind} onChange={e=>change(i,{kind:e.target.value})}>{paymentKinds.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label><label className="payroll-field">금액(원)<input aria-label={'지급 금액 '+(i+1)} type="number" inputMode="numeric" min="0" max="1000000000" placeholder="0" value={r.amount} onChange={e=>change(i,{amount:e.target.value})}/></label><button type="button" className="ledger-icon-action ledger-danger" aria-label={'지급 항목 '+(i+1)+' 삭제'} onClick={()=>onChange(rows.filter((_,j)=>j!==i))}><Trash2 size={16}/></button></div>
 {r.kind==='other'&&<label className="payroll-field">직접 입력한 명목<input value={r.label} maxLength={80} onChange={e=>change(i,{label:e.target.value})}/></label>}
 {Number(r.amount)>0&&<div className="additional-payment-date"><label className="payroll-field">받은 날짜<input aria-label={'받은 날짜 '+(i+1)} type="date" max={today} value={r.receivedDate||''} onChange={e=>change(i,{receivedDate:e.target.value})}/></label><button type="button" className="sigub-secondary" disabled={!r.receivedDate&&date>today} onClick={()=>change(i,{receivedDate:r.receivedDate?'':date})}>{r.receivedDate?'미수령':'근무일에 받음'}</button></div>}
 {r.receivedDate>today&&<p className="shift-warning" role="status">받은 날짜는 오늘 이후일 수 없어요.</p>}
 </div>)}
 </section>
}
