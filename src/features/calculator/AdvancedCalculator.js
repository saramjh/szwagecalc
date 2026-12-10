import React,{useState} from 'react'
import DurationFields from '../payroll/DurationFields'
import PremiumEstimate from '../payroll/PremiumEstimate'
import DeductionEstimate from '../payroll/DeductionEstimate'
import {advancedTools} from './advancedTools'
import {premiumPersistenceEnabled} from '../payroll/premiumSnapshot'
import {estimatePremium} from '../payroll/premiumEngine'
export default function AdvancedCalculator({kind,onCarry,navigate,standalone=false}){
 const tool=advancedTools.find(t=>t[0]===kind),premium=['night-pay','overtime-pay','holiday-pay'].includes(kind)
 const [start,setStart]=useState(kind==='night-pay'?'22:00':'09:00'),[end,setEnd]=useState(kind==='night-pay'?'06:00':'18:00'),[rate,setRate]=useState('12000'),[rest,setRest]=useState('0'),[notice,setNotice]=useState('')
 const defaults={night:kind==='night-pay',overtime:kind==='overtime-pay',holiday:kind==='holiday-pay',dailyLimitMinutes:480}
 function carry(inputs){
  if(!inputs)return
  const result=estimatePremium(inputs)
  if(result.status!=='estimate')return
  const draft={version:2,createdAt:Date.now(),start:inputs.start,end:inputs.end,rate:inputs.rate,breakMinutes:inputs.breakMinutes,amount:result.total,premiumInputs:inputs}
  if(onCarry?.(draft)===false)setNotice('먼저 이전에 가져온 근무를 확인하거나 취소하세요.')
 }
 return <div className="advanced-calculator"><div className="calculator-heading"><div className="tool-heading"><div><p className="tool-kicker">시급이요 / 계산 도구</p><h1>{tool[1]}<span className="tool-period">.</span></h1></div></div></div>
 <p className="advanced-tool-description">{tool[2]}</p>
 <nav className="advanced-tool-links" aria-label="추가 계산 도구">{advancedTools.map(([k,n])=>standalone?<a key={k} href={'/'+k+'/'} aria-current={k===kind?'page':undefined}>{n}</a>:<button type="button" key={k} aria-current={k===kind?'page':undefined} onClick={()=>navigate('tools/'+k)}>{n}</button>)}</nav>
 {premium?<section className="ledger-analytic-section advanced-tool-form"><div className="payroll-fields payroll-two-fields"><label className="payroll-field">시급(원)<input type="number" min="1" max="100000000" value={rate} onChange={e=>setRate(e.target.value)}/></label><DurationFields label="무급 휴게시간" value={rest} max={1439} onChange={setRest}/><label className="payroll-field">출근<input type="time" value={start} onChange={e=>setStart(e.target.value)}/></label><label className="payroll-field">퇴근<input type="time" value={end} onChange={e=>setEnd(e.target.value)}/></label></div><PremiumEstimate key={[kind,start,end,rate,rest].join('|')} start={start} end={end} rate={Number(rate)} breakMinutes={rest===''?-1:Number(rest)} defaults={defaults} initialOpen onApply={onCarry?carry:undefined} applyLabel={standalone?"미리보기 장부에서 확인":"이 근무를 장부에 가져오기"}/>{!standalone&&!premiumPersistenceEnabled&&<p className="shift-hint">계산 결과는 확인용입니다. 가산수당을 장부에 자동 저장하지 않습니다.</p>}{notice&&<p role="status">{notice}</p>}</section>:<section className="ledger-analytic-section advanced-tool-form"><DeductionEstimate key={kind} recordedGross={2000000} month="2026-12" jobName="입력한 지급액" initialMode={kind==='withholding-tax'?'business':kind==='social-insurance'?'none':''} alwaysOpen/>{!standalone&&<button type="button" className="sigub-secondary" onClick={()=>navigate('payroll')}>{premiumPersistenceEnabled?"월급 보고서에서 직업별 지급 내역 저장":"월급 보고서에서 직업별 실수령액 검토"}</button>}</section>}
 {standalone?<a className="sigub-secondary" href="/">근무장부 이용하기</a>:<button type="button" className="sigub-secondary" onClick={()=>navigate('tools/hourly-pay')}>기본 계산 도구로 돌아가기</button>}
 </div>
}
