import React from 'react'
import InfoHint from './InfoHint'
import {emptyPremiumPolicy,validPremiumPolicy,selectPremiumPolicy} from './jobPremiumPolicy'
const days=['일','월','화','수','목','금','토']
export default function JobPremiumSettings({history,draft,onChange,today}){
 const current=selectPremiumPolicy(history,today)
 const update=patch=>onChange({...draft,...patch})
 return <details className="payroll-preview job-premium-settings"><summary>가산수당 근로조건</summary><div className="payroll-preview-body">
 {current&&<p className="shift-hint">현재 적용 시작일 {current.effectiveDate} · {current.coverage==='covered'?'법정 기준 확인': '미확정 또는 별도 계약'}</p>}
 {!draft?<button type="button" className="sigub-secondary" onClick={()=>onChange(current?{...current,effectiveDate:today}:emptyPremiumPolicy(today))}>{current?'새 근로조건 추가':'근로조건 설정'}</button>:<>
 <p className="shift-hint">기존 기록은 바뀌지 않습니다. 변경된 조건은 새 적용일부터 근무기록의 기본값으로 사용됩니다.</p>
 <label className="payroll-field">적용 시작일<input type="date" value={draft.effectiveDate} onChange={e=>update({effectiveDate:e.target.value})}/></label>
 <label className="payroll-field">가산 적용 사업장<select aria-label="가산 적용 사업장" value={draft.coverage} onChange={e=>update({coverage:e.target.value,confirmed:false,night:false,overtime:false,holiday:false})}><option value="unknown">확인 필요</option><option value="covered">법정 가산 적용 확인</option><option value="not-covered">일반 법정 가산 미적용</option><option value="contract">별도 계약 확인 필요</option></select></label>
 <label className="payroll-field">근로 형태<select aria-label="근로 형태" value={draft.employment} onChange={e=>update({employment:e.target.value,confirmed:false})}><option value="standard">일반 근로</option><option value="part-time">단시간 근로</option></select></label>
 <label className="payroll-field">근로주 시작 요일<select aria-label="근로주 시작 요일" value={draft.weekStart} onChange={e=>update({weekStart:Number(e.target.value),confirmed:false})}>{days.map((d,i)=><option key={d} value={i}>{d}요일</option>)}</select></label>
 {draft.employment==='part-time'&&<div className="payroll-preview-body"><p className="shift-hint">요일별 계약 근무시간(분). 휴무는 0분입니다.</p><div className="job-premium-days">{days.map((d,i)=><label key={d} className="payroll-field">{d}요일<input type="number" min="0" max="480" value={draft.dayMinutes[i]} onChange={e=>update({dayMinutes:draft.dayMinutes.map((n,j)=>j===i?Number(e.target.value):n),confirmed:false})}/></label>)}</div></div>}
 {draft.coverage==='covered'&&<><div className="payroll-option"><label><input type="checkbox" checked={draft.night} onChange={e=>update({night:e.target.checked,confirmed:false})}/>야간 가산 기본 적용</label><InfoHint id="job-night-help" label="야간 가산">22시부터 익일 06시까지 실제 근로에 가산합니다.</InfoHint></div><div className="payroll-option"><label><input type="checkbox" checked={draft.overtime} onChange={e=>update({overtime:e.target.checked,confirmed:false})}/>연장 가산 기본 적용</label><InfoHint id="job-overtime-help" label="연장 가산">법정 및 적용되는 계약상 기준을 확인합니다.</InfoHint></div><div className="payroll-option"><label><input type="checkbox" checked={draft.holiday} onChange={e=>update({holiday:e.target.checked,confirmed:false})}/>휴일 가산 기본 적용</label><InfoHint id="job-holiday-help" label="휴일 가산">확인된 법정·약정 휴일만 선택합니다.</InfoHint></div>
 {draft.holiday&&<div className="payroll-preview-body"><p className="shift-hint">확인된 정기 휴일</p><div className="job-premium-weekdays">{days.map((d,i)=><button key={d} type="button" aria-pressed={draft.holidayDays.includes(i)} onClick={()=>update({holidayDays:draft.holidayDays.includes(i)?draft.holidayDays.filter(v=>v!==i):[...draft.holidayDays,i],confirmed:false})}>{d}</button>)}</div></div>}
 <label className="payroll-confirm"><input type="checkbox" checked={draft.confirmed} onChange={e=>update({confirmed:e.target.checked})}/>근로계약 및 가산 적용 조건을 확인했습니다.</label></>}
 {!validPremiumPolicy(draft)&&<p className="shift-hint" role="status">적용 조건과 입력값을 확인하세요.</p>}
 <button type="button" className="sigub-secondary" onClick={()=>onChange(null)}>새 조건 입력 취소</button>
 </>}
 {history.length>0&&<details><summary>근로조건 이력 ({history.length})</summary><dl className="payroll-breakdown">{[...history].reverse().map(p=><div key={p.effectiveDate}><dt>{p.effectiveDate}</dt><dd>{p.coverage==='covered'?'법정 기준 확인':'미확정 또는 별도 계약'}</dd></div>)}</dl></details>}
 </div></details>
}
