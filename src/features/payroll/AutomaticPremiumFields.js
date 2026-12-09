import React from 'react'
import DurationFields from './DurationFields'
import InfoHint from './InfoHint'
import {paymentTotals,normalizeAdditionalPayments} from './additionalPayments'
import {formatDurationMinutes} from '../../utils/formatDuration'
const money=n=>Number(n||0).toLocaleString('ko-KR')+'원'
const messages={policy:'일터의 수당 지급 조건을 아직 확인하지 않았어요. 직업 관리에서 아는 내용만 설정할 수 있어요.',employment:'계약한 시간이 같은 일을 하는 보통 직원보다 짧은지 확인해 주세요.',week:'일터에서 일주일 근무시간을 어느 요일부터 계산하는지 확인해 주세요.',prior:'이번 주 근무기록 중 아직 확인할 수 없는 시간이 있어요. 수당을 0원으로 확정하지 않아요.',schedule:'오늘 약속한 근무시간을 입력하면 계산할 수 있어요.','break-time':'실제로 쉰 시각과 시간을 입력해 주세요.','break-total':'쉬는 시간 합계가 실제 휴게시간과 일치해야 해요.','break-overlap':'쉬는 시간이 서로 겹쳐 있어요.','break-outside':'쉬는 시간은 근무시간 안에 있어야 해요.',shift:'근무시간과 시급을 확인해 주세요.',holiday:'오늘이 정해진 휴일인지 확인해 주세요.'}
export default function AutomaticPremiumFields({policy,auto,saved,applied,restOverride,setRestOverride,breakMinutes,breakRows,setBreakRows,holidayFact,setHolidayFact,agreedMinutes,setAgreedMinutes,base,additionalPayments,restInvalid}){
 const result=applied||saved,confirmed=!!policy?.confirmed&&['covered','contract'].includes(policy.coverage)
 const changeBreak=(i,patch)=>setBreakRows(breakRows.map((r,j)=>i===j?{...r,...patch}:r))
 const pending=!result&&auto?.status==='pending'
 return <>
 <section className="shift-section record-facts"><div className="shift-section-title"><h3>실제 근무 상황</h3><InfoHint id="actual-rest-help" label="휴게시간">직업에 등록된 휴게시간을 기본으로 사용합니다. 실제로 다르게 쉬었다면 직접 수정하세요.</InfoHint></div>
 <DurationFields label="실제 쉬는 시간" value={restOverride} placeholderMinutes={breakMinutes} allowEmpty onChange={v=>{setRestOverride(v);setBreakRows([])}}/>
 {restOverride!==''&&<button type="button" className="sigub-secondary duration-reset" onClick={()=>{setRestOverride('');setBreakRows([])}}>직업의 휴게시간 설정 사용</button>}
 <p className="shift-hint">{restInvalid?'근무시간보다 짧은 휴게시간을 입력하세요.':restOverride===''?'직업 설정: '+formatDurationMinutes(breakMinutes):'실제 휴게시간을 적용합니다.'}</p>
 {confirmed&&<><label className="payroll-field">오늘은 계약서나 일터에서 정한 휴일인가요?<select aria-label="오늘 근무일 구분" value={holidayFact} onChange={e=>setHolidayFact(e.target.value)}><option value="">{policy.guidance&&!policy.guidance.holidayKnown?"아직 모르는 상태":"직업의 휴일 설정 사용"}</option><option value="no">일반 근무일</option><option value="yes">정해진 휴일에 출근</option><option value="unknown">잘 모르겠어요</option></select></label>
 {policy.employment==='part-time'&&policy.schedule==='variable'&&<DurationFields label="오늘 약속한 근무시간" value={agreedMinutes} max={480} allowEmpty onChange={setAgreedMinutes}/>}
 {breakMinutes>0&&<details className="premium-advanced-rates" open={(pending&&auto?.reason?.startsWith('break'))||undefined}><summary>실제로 쉰 시각 (수당 계산에 필요)</summary><div className="payroll-preview-body">{breakRows.map((b,i)=><div className="premium-rest-row" key={i}><label className="payroll-field">쉰 시각<input aria-label={'쉰 시각 '+(i+1)} type="time" value={b.start} onChange={e=>changeBreak(i,{start:e.target.value})}/></label><DurationFields label={'쉰 시간 '+(i+1)} value={b.minutes} max={breakMinutes} onChange={v=>changeBreak(i,{minutes:v})}/><button className="sigub-secondary" type="button" onClick={()=>setBreakRows(breakRows.filter((_,j)=>i!==j))}>삭제</button></div>)}<button className="sigub-secondary" type="button" disabled={breakRows.length>=24} onClick={()=>setBreakRows([...breakRows,{start:'',minutes:String(breakRows.length?0:breakMinutes)}])}>쉬는 시간 추가</button></div></details>}</>}
 </section>
 <section className="shift-section automatic-premium"><div className="shift-section-title"><h3>급여 계산 내역</h3><span className="shift-hint">{result?(saved?'저장된 계산':'직업 설정 자동 반영'):auto?.status==='not-applicable'?'직업 설정 반영':'확인 필요'}</span></div>
 <dl className="payroll-breakdown"><div><dt>{result?'기본 근무급':'현재 계산된 근무급'}</dt><dd>{money(result?result.base:base)}</dd></div>{[['야간수당','nightPay','night'],['연장수당','overtimePay','overtime'],['휴일수당','holidayPay','holiday']].map(([n,k,id])=><div key={k}><dt>{n} <InfoHint id={'auto-'+id} label={n}>{id==='night'?'밤 10시~아침 6시 근무에 대한 추가 임금입니다.':id==='overtime'?'법정 또는 적용되는 계약상 근무 기준 초과분입니다.':'확인된 휴일에 근무한 시간에 대한 추가 임금입니다.'}</InfoHint></dt><dd>{result?money(result[k]):auto?.status==='not-applicable'?'미적용':'확인 필요'}</dd></div>)}<div><dt>추가 지급액</dt><dd>{money(paymentTotals(normalizeAdditionalPayments(additionalPayments)||[]).total)}</dd></div></dl>
 {pending&&<div className="guide-pending" role="status">{auto.possible?.nightClockMinutes>0&&<p><strong>밤 10시~아침 6시 사이 {formatDurationMinutes(auto.possible.nightClockMinutes)}</strong> 근무 구간이 있어요. 쉬는 시간과 지급 조건에 따라 야간수당이 추가될 수 있어요.</p>}{auto.possible?.longShift&&<p><strong>하루 8시간을 넘게 일한 구간이 있어요.</strong> 적용 조건에 따라 연장수당이 추가될 수 있어요.</p>}<p>{messages[auto.reason]||'근무 조건을 확인해 주세요.'} 현재 합계에는 미확인 수당이 포함되지 않아요. 새 근무는 기본 급여와 추가 지급액부터 기록할 수 있어요.</p><div className="guide-links"><a href="/rights/night-work/" target="_blank" rel="noreferrer">야간수당 알아보기</a><a href="/rights/overtime/" target="_blank" rel="noreferrer">연장수당 알아보기</a><a href="/rights/contract/" target="_blank" rel="noreferrer">계약 확인 방법</a></div></div>}
 </section>
 </>
}
