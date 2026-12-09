import React from 'react'
import DurationFields from './DurationFields'
import {formatDurationMinutes} from '../../utils/formatDuration'
export const mondayFirst=[1,2,3,4,5,6,0]
const names=['일','월','화','수','목','금','토']
const weekdayPreset=[0,480,480,480,480,480,0]
export function weeklyContractMinutes(p){
 if(p.schedule==='variable')return null
 if(p.schedule==='fixed')return Array.isArray(p.fixedDays)&&p.fixedDays.length?p.fixedDays.length*(p.fixedMinutes??480):null
 return p.dayMinutes.reduce((n,v)=>n+v,0)
}
export default function ContractScheduleFields({draft,update}){
 const schedule=draft.schedule||'weekday',sum=weeklyContractMinutes(draft)
 const change=patch=>update({...patch,confirmed:false})
 const setDay=(i,v)=>change({dayMinutes:draft.dayMinutes.map((n,j)=>i===j?Number(v):n)})
 return <div className="contract-schedule">
 <label className="payroll-field">평소 근무 일정<select aria-label="평소 근무 일정" value={schedule} onChange={e=>change({schedule:e.target.value,...(e.target.value==='fixed'&&!Array.isArray(draft.fixedDays)?{fixedDays:[]}:{} )})}><option value="fixed">정해진 근무일에 같은 시간</option><option value="weekday">요일마다 다른 시간</option><option value="variable">매번 달라지는 일정 / 아직 모름</option></select></label>
 {schedule==='variable'?<p className="shift-hint">실제 출퇴근 시간을 매번 기록해요. 단시간 근로라면 그날 약속한 시간도 입력할 수 있어요.</p>:<>
 <p className="shift-hint">계약서에 정한 근무시간이에요. 실제로 더 일하거나 일찍 퇴근한 날에는 기록에서 실제 시간을 입력하면 됩니다.</p>
 <button type="button" className="sigub-secondary schedule-preset" onClick={()=>change(schedule==='fixed'?{fixedDays:[1,2,3,4,5],fixedMinutes:480}:{dayMinutes:[...weekdayPreset]})}>월~금 8시간 예시 적용</button>
 {schedule==='fixed'?<>
 <DurationFields label="하루 계약 근무시간" value={draft.fixedMinutes??480} max={480} onChange={v=>change({fixedMinutes:Number(v)})}/>
 <div className="contract-day-picker"><span className="duration-title">평소 근무하는 요일</span><div className="job-premium-weekdays">{mondayFirst.map(i=><button type="button" key={i} aria-label={names[i]+'요일 근무'} aria-pressed={draft.fixedDays?.includes(i)||false} onClick={()=>change({fixedDays:(draft.fixedDays||[]).includes(i)?draft.fixedDays.filter(v=>v!==i):[...(draft.fixedDays||[]),i]})}>{names[i]}</button>)}</div><p className="shift-hint">{Array.isArray(draft.fixedDays)?"선택하지 않은 요일은 근무 예정이 없는 날이에요.":"기존 설정에 근무요일이 없어요. 새 조건을 저장하기 전에 선택해 주세요."}</p></div>
 </>:<div className="contract-weekday-list">{mondayFirst.map(i=><div key={i} className="contract-day-row" data-off={draft.dayMinutes[i]===0}><span className="contract-day-name">{names[i]}요일</span><DurationFields compact label={names[i]+'요일 계약 근무시간'} value={draft.dayMinutes[i]} max={480} onChange={v=>setDay(i,v)}/><button type="button" className="contract-day-toggle" aria-label={names[i]+'요일 '+(draft.dayMinutes[i]===0?'근무 설정':'휴무 설정')} aria-pressed={draft.dayMinutes[i]===0} onClick={()=>setDay(i,draft.dayMinutes[i]===0?480:0)}>{draft.dayMinutes[i]===0?'휴무':'근무'}</button></div>)}</div>}
 <div className="contract-week-total"><span>주간 계약 근무시간</span><strong aria-live="polite">{sum===null?'근무요일 선택 필요':formatDurationMinutes(sum)}</strong></div>
 {sum>2400&&<p className="shift-hint" role="status">주간 합계가 40시간을 넘어요. 계약시간을 다시 확인해 주세요.</p>}
 <p className="shift-hint">근무 예정이 없는 날과 수당이 적용되는 계약상 휴일은 서로 다를 수 있어요.</p>
 </>}
 </div>
}
