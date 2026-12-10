import React from 'react'
import RecurringPaymentFields,{recurringPaymentSummary} from './RecurringPaymentFields'
import ContractScheduleFields,{mondayFirst} from './ContractScheduleFields'
import GuideQuestion from './GuideQuestion'
import {standardPremiumRates,validPremiumRates} from './premiumEngine'
import {emptyPremiumPolicy,validPremiumPolicy,selectPremiumPolicy} from './jobPremiumPolicy'
import {guidedDraft,initialGuidance,missingJobFacts} from './jobGuidance'
const days=['일','월','화','수','목','금','토']
const covered=p=>['covered','contract'].includes(p.coverage)
const status=p=>!p?.confirmed||p.coverage==='unknown'?'확인 필요':p.coverage==='not-covered'?'확인한 조건으로 미적용':missingJobFacts(p)?'일부 조건 확인 필요':'확인한 조건으로 자동 계산'
export default function JobPremiumSettings({history,draft,onChange,today}){
 const current=selectPremiumPolicy(history,today)
 const g=draft?initialGuidance(draft):null
 const update=patch=>{const next={...draft,...patch};if(!next.confirmed){next.night=false;next.overtime=false;next.holiday=false}onChange(next)}
 const facts=patch=>update({guidance:{...g,...patch}})
 const setCoverage=value=>update({coverage:value,confirmed:value!=='unknown'&&value!=='contract',night:value==='covered',overtime:value==='covered',holiday:value==='covered',rates:value==='contract'?{mode:'contract'}:undefined})
 const skipCoverage=()=>setCoverage('unknown')
 const last=history[history.length-1]
 return <details className="payroll-preview job-premium-settings"><summary>추가 수당 설정</summary><div className="payroll-preview-body">
 <p className="shift-hint">모르는 항목은 넘어가도 근무기록과 식대·보너스를 사용할 수 있어요. 확인된 조건만 자동 계산에 반영합니다.</p>
 {current&&<><p className="shift-hint">현재 적용 시작일 {current.effectiveDate} · {status(current)}</p>{current.recurringPayments?.length>0&&<p className="shift-hint">매 근무: {recurringPaymentSummary(current)}</p>}</>}
 {!draft?<button type="button" className="sigub-secondary" onClick={()=>onChange(guidedDraft(current?{...current,effectiveDate:today}:emptyPremiumPolicy(today)))}>{current?'새 근로조건 추가':'근로조건 설정'}</button>:<>
 <div className="guide-step"><h3>1. 평소 어떻게 일하나요?</h3><ContractScheduleFields draft={draft} update={patch=>{const {confirmed,...rest}=patch;update(rest)}}/>
 <label className="payroll-field">출근할 때 받는 식대(원)<input aria-label="기본 식대" type="number" min="0" max="1000000000" value={draft.mealDefault||''} placeholder="0" onChange={e=>update({mealDefault:Number(e.target.value)})}/></label><p className="shift-hint">정해진 식대가 있으면 입력하세요. 실제 받은 날짜와 금액은 근무기록에서 바꿀 수 있어요.</p><RecurringPaymentFields rows={draft.recurringPayments} meal={draft.mealDefault||0} onChange={recurringPayments=>update({recurringPayments})}/></div>
 <div className="guide-step"><h3>2. 수당에 대해 아는 내용이 있나요?</h3>
 <GuideQuestion name="workplace-staff" title="평소 직원이 몇 명 정도 일하나요?" help="동시에 일하는 인원과 법에서 정하는 상시 근로자 수는 다를 수 있어요. 이 답만으로 수당 적용 여부를 결정하지 않습니다." options={[['under-five','5명 미만'],['five-plus','5명 이상'],['unknown','잘 모르겠어요']]} value={g.staff} onChange={v=>facts({staff:v})}/>
 {g.staff!=='unknown'&&<p className="shift-hint">{g.staff==='five-plus'?'법정 추가 수당 적용 조건을 확인해 볼 필요가 있어요.':'직원 수 외에 계약상 지급 약정이나 적용되는 예외도 확인해야 해요.'} 아직 지급 조건을 확인하지 않았다면 아래에서 모름을 선택해도 돼요.</p>}
 <GuideQuestion name="workplace-agreement" title="계약서에 추가 수당이 따로 정해져 있나요?" options={[['separate','별도로 정한 수당이 있어요'],['none','별도 약정은 없다고 확인했어요'],['unknown','잘 모르겠어요']]} value={g.agreement} onChange={v=>facts({agreement:v})}/>
 <label className="payroll-field">계약서나 일터에서 수당 적용 조건을 확인했나요?<select aria-label="가산 적용 사업장" value={draft.coverage} onChange={e=>setCoverage(e.target.value)}><option value="unknown">아직 확인하지 않았어요</option><option value="covered">법정 야간·연장·휴일수당 적용을 확인했어요</option><option value="not-covered">법정 수당과 별도 약정 모두 없음을 확인했어요</option><option value="contract">법정 기준 미적용, 별도 지급 약정을 확인했어요</option></select></label>
 <p className="shift-hint">계약서나 급여명세서를 확인하거나 일터에 물어보세요. <a className="guide-link" href="/rights/contract/" target="_blank" rel="noreferrer">근로계약서 확인 방법</a> · <a className="guide-link" href="/rights/night-work/" target="_blank" rel="noreferrer">야간수당 안내</a></p>
 {covered(draft)&&<><GuideQuestion name="contract-comparison" title="같은 일을 하는 보통 직원보다 계약한 근무시간이 짧나요?" help="알바·일용직이라는 이름만으로 결정하지 않아요. 계약한 주간 근무시간을 비교해 주세요." options={[['standard','아니요 · 일반 근로 기준을 확인했어요'],['part-time','네 · 단시간 근로 조건을 확인했어요'],['unknown','비교하기 어렵거나 잘 모르겠어요']]} value={g.employmentKnown?draft.employment:'unknown'} onChange={v=>update({employment:v==='part-time'?'part-time':'standard',guidance:{...g,employmentKnown:v!=='unknown'}})}/>
 <GuideQuestion name="holiday-known" title="수당 계산에 적용되는 휴일을 알고 있나요?" help="출근하지 않는 날 모두가 수당이 적용되는 휴일은 아니에요. 계약서나 일터에 확인하세요." options={[['known','정기 휴일 또는 정기 휴일이 없음을 확인했어요'],['unknown','아직 모르겠어요']]} value={g.holidayKnown?'known':'unknown'} onChange={v=>facts({holidayKnown:v==='known'})}/>
 {g.holidayKnown&&<div className="payroll-preview-body"><span className="duration-title">확인한 정기 휴일만 선택 (없으면 선택하지 않음)</span><div className="job-premium-weekdays">{mondayFirst.map(i=><button key={i} type="button" aria-label={days[i]+'요일 휴일'} aria-pressed={draft.holidayDays.includes(i)} onClick={()=>update({holidayDays:draft.holidayDays.includes(i)?draft.holidayDays.filter(v=>v!==i):[...draft.holidayDays,i]})}>{days[i]}</button>)}</div></div>}
 <label className="payroll-field">일터에서 일주일 근무시간을 어느 요일부터 계산하나요? <select aria-label="근로주 시작 요일" value={g.weekKnown?String(draft.weekStart):''} onChange={e=>update({weekStart:e.target.value===''?draft.weekStart:Number(e.target.value),guidance:{...g,weekKnown:e.target.value!==''}})}><option value="">잘 모르겠어요</option>{mondayFirst.map(i=><option key={i} value={i}>{days[i]}요일</option>)}</select></label><p className="shift-hint">일주일에 얼마나 더 일했는지 계산하는 기준이에요. 급여명세서나 일터에 확인하세요.</p>
 <details className="guide-advanced" open={draft.coverage==='contract'||undefined}><summary>계약서에 다른 수당 비율이 있는 경우</summary>
 {draft.coverage==='covered'&&<label className="payroll-confirm"><input type="checkbox" checked={!!draft.rates} onChange={e=>update({rates:e.target.checked?{...standardPremiumRates,mode:'statutory-plus'}:undefined,confirmed:!e.target.checked})}/>법정 기준보다 높은 비율을 따로 약속했어요</label>}
 {draft.rates&&<div className="payroll-preview-body"><p className="shift-hint">추가로 지급하는 비율이에요. 50%를 더 받으면 시급의 1.5배입니다. 계약서에서 확인한 비율만 입력하세요.</p><div className="payroll-fields payroll-two-fields">{[['night','야간'],['overtime','연장'],['holidayHalf','휴일 8시간 이내'],['holidayFull','휴일 8시간 초과']].map(([k,n])=><label key={k} className="payroll-field">{n} 추가 비율(%)<input type="number" min={draft.coverage==='covered'?standardPremiumRates[k]:0} max="300" value={draft.rates[k]??''} onChange={e=>update({rates:{...draft.rates,[k]:e.target.value===''?undefined:Number(e.target.value)},confirmed:false})}/></label>)}</div><label className="payroll-confirm"><input type="checkbox" disabled={!validPremiumRates(draft.rates)} checked={draft.confirmed} onChange={e=>update({confirmed:e.target.checked})}/>계약서에서 이 비율을 확인했어요.</label><button type="button" className="sigub-secondary" onClick={skipCoverage}>비율을 모르겠어요 · 나중에 확인</button></div>}
 </details></>}
 </div>
 <div className="guide-step guide-result"><h3>3. 현재 가능한 계산</h3><dl className="payroll-breakdown"><div><dt>기본 근무급</dt><dd>자동 계산</dd></div><div><dt>야간·연장·휴일수당</dt><dd>{status(draft)}</dd></div><div><dt>식대·보너스</dt><dd>기록 가능</dd></div></dl>
 <details className="guide-advanced"><summary>언제부터 이 조건을 적용할까요?</summary><label className="payroll-field">적용 시작일<input type="date" value={draft.effectiveDate} onChange={e=>update({effectiveDate:e.target.value})}/></label><p className="shift-hint">현재 {draft.effectiveDate}부터 적용합니다. 기존 기록은 자동으로 다시 계산하지 않아요.{last?' 마지막 설정일 '+last.effectiveDate+'과 같으면 정정 이력이 추가되며, 이전 기록은 유지됩니다.':''}</p></details>
 <p className="shift-hint">모르는 항목이 남아 있어도 저장할 수 있어요. 확인되지 않은 수당은 0원으로 확정하지 않습니다.</p></div>
 {(!validPremiumPolicy(draft)||(draft.schedule==='weekday'&&!draft.dayMinutes.some(v=>v>0))||(draft.schedule==='fixed'&&(!draft.fixedDays?.length||!draft.fixedMinutes)))&&<p className="shift-warning" role="status">입력한 일정 또는 수당 비율을 확인하거나, 아직 모르는 항목은 나중에 확인으로 선택해 주세요.</p>}
 <button type="button" className="sigub-secondary" onClick={()=>onChange(null)}>새 조건 입력 취소</button>
 </>}
 {history.length>0&&<details><summary>근로조건 이력 ({history.length})</summary><dl className="payroll-breakdown">{[...history].reverse().map(p=><div key={p.effectiveDate+":"+(p.policyRevision??0)}><dt>{p.effectiveDate}{p.policyRevision>0?" · 정정 "+p.policyRevision:""}</dt><dd>{status(p)}</dd></div>)}</dl></details>}
 </div></details>
}
