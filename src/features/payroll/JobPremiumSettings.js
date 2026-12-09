import React from 'react'
import {standardPremiumRates} from './premiumEngine'
import {emptyPremiumPolicy,validPremiumPolicy,selectPremiumPolicy} from './jobPremiumPolicy'
const days=['일','월','화','수','목','금','토']
export default function JobPremiumSettings({history,draft,onChange,today}){
 const current=selectPremiumPolicy(history,today)
 const update=patch=>onChange({...draft,...patch})
 return <details className="payroll-preview job-premium-settings"><summary>추가 수당 설정</summary><div className="payroll-preview-body">
 {current&&<p className="shift-hint">현재 적용 시작일 {current.effectiveDate} · {current.coverage==='covered'?'법정 기준 확인':current.coverage==='contract'?'계약상 가산율':'미확정'}</p>}
 {!draft?<button type="button" className="sigub-secondary" onClick={()=>onChange(current?{...current,effectiveDate:today}:emptyPremiumPolicy(today))}>{current?'새 근로조건 추가':'근로조건 설정'}</button>:<>
 <p className="shift-hint">기존 기록은 바뀌지 않습니다. 변경된 조건은 새 적용일부터 근무기록의 기본값으로 사용됩니다.</p>
 <label className="payroll-field">적용 시작일<input type="date" value={draft.effectiveDate} onChange={e=>update({effectiveDate:e.target.value})}/></label>
 <label className="payroll-field">수당을 받을 수 있는 일터인가요?<select aria-label="가산 적용 사업장" value={draft.coverage} onChange={e=>update({coverage:e.target.value,confirmed:false,night:['covered','contract'].includes(e.target.value),overtime:['covered','contract'].includes(e.target.value),holiday:['covered','contract'].includes(e.target.value),rates:e.target.value==='contract'?{...standardPremiumRates,mode:'contract'}:undefined})}><option value="unknown">잘 모르겠어요</option><option value="covered">법정 수당을 받는 조건이에요</option><option value="not-covered">법정 수당 대상이 아니에요</option><option value="contract">별도 계약으로 수당을 받아요</option></select></label><p className="shift-hint">보통 상시 직원 5명 이상인 곳이 법정 수당 대상입니다. 계약서나 사업장에 확인하고, 모르면 나중에 설정해도 됩니다.</p>
 <label className="payroll-field">일하는 방식<select aria-label="근로 형태" value={draft.employment} onChange={e=>update({employment:e.target.value,confirmed:false})}><option value="standard">일반 근로 (하루 8시간 기준)</option><option value="part-time">단시간 근로 (계약한 시간 기준)</option></select></label>
 <label className="payroll-field">일주일 근무 계산 시작 요일<select aria-label="근로주 시작 요일" value={draft.weekStart} onChange={e=>update({weekStart:Number(e.target.value),confirmed:false})}>{days.map((d,i)=><option key={d} value={i}>{d}요일</option>)}</select></label>
 <label className="payroll-field">평소 근무 일정<select aria-label="평소 근무 일정" value={draft.schedule||'weekday'} onChange={e=>update({schedule:e.target.value,confirmed:false})}><option value="fixed">매일 정해진 시간</option><option value="weekday">요일마다 다른 시간</option><option value="variable">매번 달라지는 일정</option></select></label>
 {draft.schedule==='fixed'&&<label className="payroll-field">하루 계약 근무시간(분)<input type="number" min="0" max="480" value={draft.fixedMinutes??480} onChange={e=>update({fixedMinutes:Number(e.target.value),confirmed:false})}/></label>}
 {(!draft.schedule||draft.schedule==='weekday')&&<div className="payroll-preview-body"><p className="shift-hint">계약서에 정한 요일별 시간입니다. 실제 근무시간을 제한하지 않아요.</p><div className="job-premium-days">{days.map((d,i)=><label key={d} className="payroll-field">{d}요일<input type="number" min="0" max="480" value={draft.dayMinutes[i]} onChange={e=>update({dayMinutes:draft.dayMinutes.map((n,j)=>j===i?Number(e.target.value):n),confirmed:false})}/></label>)}</div></div>}
 {draft.schedule==='variable'&&<p className="shift-hint">실제 출퇴근 시간을 매번 입력해요. 단시간 근로라면 그날 약속한 시간도 확인할 수 있어요.</p>}
 <label className="payroll-field">기본 식대(원)<input type="number" min="0" max="1000000000" value={draft.mealDefault||''} placeholder="0" onChange={e=>update({mealDefault:Number(e.target.value)})}/></label>
 {['covered','contract'].includes(draft.coverage)&&<>
 {draft.coverage==='covered'&&<label className="payroll-confirm"><input type="checkbox" checked={!!draft.rates} onChange={e=>update({rates:e.target.checked?{...standardPremiumRates,mode:'statutory-plus'}:undefined,confirmed:false})}/>법정 기준보다 높은 계약상 가산율 적용</label>}
 {draft.rates&&<div className="payroll-preview-body"><p className="shift-hint">기본 임금에 더할 가산율(%)입니다. 법정 기준이 적용되는 경우 법정 최소율 이상만 설정할 수 있습니다.</p><div className="payroll-fields payroll-two-fields">{[['night','야간'],['overtime','연장'],['holidayHalf','휴일 8시간 이내'],['holidayFull','휴일 8시간 초과']].map(([k,n])=><label key={k} className="payroll-field">{n} 가산율(%)<input type="number" min={draft.coverage==='covered'?standardPremiumRates[k]:0} max="300" value={draft.rates[k]} onChange={e=>update({rates:{...draft.rates,[k]:e.target.value===''?-1:Number(e.target.value)},confirmed:false})}/></label>)}</div></div>}<dl className="payroll-breakdown">{[['야간수당','밤 10시~아침 6시'],['연장수당','기준 초과 근무'],['휴일수당','확인된 휴일 근무']].map(([n,t])=><div key={n}><dt>{n}<small className="shift-hint"> · {t}</small></dt><dd>자동 계산</dd></div>)}</dl>
 <div className="payroll-preview-body"><p className="shift-hint">정해진 휴일 (주말이라고 자동 적용하지 않아요)</p><div className="job-premium-weekdays">{days.map((d,i)=><button key={d} type="button" aria-pressed={draft.holidayDays.includes(i)} onClick={()=>update({holidayDays:draft.holidayDays.includes(i)?draft.holidayDays.filter(v=>v!==i):[...draft.holidayDays,i],confirmed:false})}>{d}</button>)}</div></div>
 <label className="payroll-confirm"><input type="checkbox" checked={draft.confirmed} onChange={e=>update({confirmed:e.target.checked})}/>근로계약 및 가산 적용 조건을 확인했습니다.</label></>}
 {draft.coverage==='not-covered'&&<label className="payroll-confirm"><input type="checkbox" checked={draft.confirmed} onChange={e=>update({confirmed:e.target.checked})}/>법정 가산 대상 및 별도 계약 여부를 확인했어요.</label>}
 {!validPremiumPolicy(draft)&&<p className="shift-hint" role="status">적용 조건과 입력값을 확인하세요.</p>}
 <button type="button" className="sigub-secondary" onClick={()=>onChange(null)}>새 조건 입력 취소</button>
 </>}
 {history.length>0&&<details><summary>근로조건 이력 ({history.length})</summary><dl className="payroll-breakdown">{[...history].reverse().map(p=><div key={p.effectiveDate}><dt>{p.effectiveDate}</dt><dd>{p.coverage==='covered'?'법정 기준 확인':'미확정 또는 별도 계약'}</dd></div>)}</dl></details>}
 </div></details>
}
