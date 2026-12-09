import React from 'react'
import InfoHint from './InfoHint'
import {emptyDeductionPolicy} from './paymentModel'
import TaxModeGuide,{taxOptions} from './TaxModeGuide'
export const coverageOptions=[['','잘 모르겠어요'],['no','급여에서 떼지 않아요'],['yes','급여에서 떼요']]
export const coverageValue=v=>v===null||v===undefined?'':v?'yes':'no'
export default function JobDeductionSettings({policy,onChange}){
 const p=policy||emptyDeductionPolicy(),update=patch=>onChange({...p,...patch})
 const updateInsurance=(k,field,value)=>update({insurance:{...p.insurance,[k]:{...p.insurance[k],[field]:value===''?null:value==='yes'}}})
 return <details className="payroll-preview job-deduction-settings"><summary>세금·보험 공제 설정</summary><div className="payroll-preview-body">
 <p className="shift-hint">급여에서 세금이나 보험료를 빼고 받는 경우에 설정해요. 아직 모른다면 설정하지 않아도 됩니다. 실제 금액은 월급 보고서에서 확인해요.</p>
 <label className="payroll-field">급여명세서에 어떤 소득으로 표시되나요?<select aria-label="직업 소득 유형" value={p.mode} onChange={e=>update({mode:e.target.value})}>{taxOptions.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><TaxModeGuide mode={p.mode}/>
 {p.mode==='employee'&&<details className="guide-advanced"><summary>가족 수와 세금 계산 비율 (아는 경우)</summary><p className="shift-hint">공제 대상 가족은 단순히 함께 사는 가족 수가 아니에요. 모르면 나중에 월급 보고서에서 확인하세요. 현재 입력값은 지급액 계산 시 다시 확인해야 해요.</p><div className="payroll-fields payroll-two-fields"><label className="payroll-field">공제대상 가족 수<select value={p.family} onChange={e=>update({family:Number(e.target.value),children:Math.min(p.children,Number(e.target.value)-1)})}>{Array.from({length:11},(_,i)=><option key={i} value={i+1}>{i+1}명</option>)}</select></label><label className="payroll-field">8~20세 공제대상 자녀 수<input type="number" min="0" max={p.family-1} value={p.children} onChange={e=>update({children:Number(e.target.value)})}/></label></div><label className="payroll-field">원천징수 비율<select value={p.withholdingPercent} onChange={e=>update({withholdingPercent:Number(e.target.value)})}>{[80,100,120].map(x=><option key={x} value={x}>{x}%</option>)}</select></label><label className="payroll-confirm"><input type="checkbox" checked={p.secondary} onChange={e=>update({secondary:e.target.checked,...(e.target.checked?{family:1,children:0}:{})})}/>다른 주된 직장이 있어요</label></details>}
 {p.mode&&p.mode!=='business'&&<><h3 className="payroll-subheading">급여명세서에 빠지는 보험료 <InfoHint id="job-insurance-info" label="가입 보험">산재보험은 일반 근로자가 부담하지 않습니다. 명세서의 국민연금, 건강보험, 고용보험 항목에 공제 금액이 있는지 확인하세요. 모르는 보험은 그대로 두세요.</InfoHint></h3>{[['pension','국민연금'],['health','건강보험'],['employment','고용보험']].map(([k,n])=><label key={k} className="payroll-field">{n}<select aria-label={'직업 '+n} value={coverageValue(p.insurance[k].included)} onChange={e=>updateInsurance(k,'included',e.target.value)}>{coverageOptions.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>)}{p.insurance.health.included===true&&<label className="payroll-field">장기요양보험<select value={coverageValue(p.insurance.health.careIncluded)} onChange={e=>updateInsurance('health','careIncluded',e.target.value)}>{coverageOptions.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>}</>}
 </div></details>
}
