import React from 'react'
import InfoHint from './InfoHint'
import {emptyDeductionPolicy} from './paymentModel'
export const taxOptions=[['','확인 필요'],['none','세금을 떼지 않는 경우'],['business','사업소득으로 3.3%를 떼는 경우'],['daily','일용근로소득으로 신고되는 일급'],['employee','일반 근로소득으로 신고되는 월급'],['manual','급여명세서 세금 직접 입력']]
export const coverageOptions=[['','확인 필요'],['no','미공제'],['yes','가입·공제']]
export const coverageValue=v=>v===null||v===undefined?'':v?'yes':'no'
export default function JobDeductionSettings({policy,onChange}){
 const p=policy||emptyDeductionPolicy(),update=patch=>onChange({...p,...patch})
 const updateInsurance=(k,field,value)=>update({insurance:{...p.insurance,[k]:{...p.insurance[k],[field]:value===''?null:value==='yes'}}})
 return <details className="payroll-preview job-deduction-settings"><summary>세금·보험 공제 설정</summary><div className="payroll-preview-body">
 <p className="shift-hint">직업별 기본값입니다. 실제 지급월의 과세급여와 보험 산정 기준은 월급 보고서에서 확인합니다.</p>
 <label className="payroll-field">급여가 어떻게 신고되나요?<select aria-label="직업 소득 유형" value={p.mode} onChange={e=>update({mode:e.target.value})}>{taxOptions.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
 {p.mode==='employee'&&<><div className="payroll-fields payroll-two-fields"><label className="payroll-field">공제대상 가족 수<select value={p.family} onChange={e=>update({family:Number(e.target.value),children:Math.min(p.children,Number(e.target.value)-1)})}>{Array.from({length:11},(_,i)=><option key={i} value={i+1}>{i+1}명</option>)}</select></label><label className="payroll-field">8~20세 공제대상 자녀 수<input type="number" min="0" max={p.family-1} value={p.children} onChange={e=>update({children:Number(e.target.value)})}/></label></div><label className="payroll-field">원천징수 비율<select value={p.withholdingPercent} onChange={e=>update({withholdingPercent:Number(e.target.value)})}>{[80,100,120].map(x=><option key={x} value={x}>{x}%</option>)}</select></label><label className="payroll-confirm"><input type="checkbox" checked={p.secondary} onChange={e=>update({secondary:e.target.checked,...(e.target.checked?{family:1,children:0}:{})})}/>다른 주된 직장이 있어요</label></>}
 {p.mode&&p.mode!=='business'&&<><h3 className="payroll-subheading">가입 보험 <InfoHint id="job-insurance-info" label="가입 보험">산재보험은 일반 근로자가 부담하지 않습니다. 가입 여부가 확인된 보험만 선택하세요.</InfoHint></h3>{[['pension','국민연금'],['health','건강보험'],['employment','고용보험']].map(([k,n])=><label key={k} className="payroll-field">{n}<select aria-label={'직업 '+n} value={coverageValue(p.insurance[k].included)} onChange={e=>updateInsurance(k,'included',e.target.value)}>{coverageOptions.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>)}{p.insurance.health.included===true&&<label className="payroll-field">장기요양보험<select value={coverageValue(p.insurance.health.careIncluded)} onChange={e=>updateInsurance('health','careIncluded',e.target.value)}>{coverageOptions.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>}</>}
 </div></details>
}
