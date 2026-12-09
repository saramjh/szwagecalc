import React from 'react'
// Store integer minutes; expose ordinary hours and minutes, never a raw duration.
export default function DurationFields({label,value,onChange,max=1439,placeholderMinutes=0,allowEmpty=false,compact=false}){
 const empty=value===''||value==null
 const valid=Number.isInteger(Number(value))&&Number(value)>=0
 const total=empty?0:valid?Number(value):0
 const hours=Math.floor(total/60),minutes=total%60
 const change=(part,raw)=>{
  if(raw===''&&allowEmpty){onChange('');return}
  const n=Number(raw)
  if(!Number.isInteger(n)||n<0||n>(part==='hours'?Math.floor(max/60):59))return
  const next=part==='hours'?n*60+minutes:hours*60+n
  if(next<=max)onChange(String(next))
  else if(part==='hours')onChange(String(n*60))
 }
 return <div className={'payroll-field duration-field'+(compact?' duration-compact':'')} role="group" aria-label={label}>
 {!compact&&<span className="duration-title">{label}</span>}
 <div className="duration-pair">
 <label><input type="number" inputMode="numeric" min="0" max={Math.floor(max/60)} step="1" aria-label={label+' 시간'} value={empty&&allowEmpty?'':hours} placeholder={String(Math.floor(placeholderMinutes/60))} onChange={e=>change('hours',e.target.value)}/><span>시간</span></label>
 <label><input type="number" inputMode="numeric" min="0" max={Math.min(59,max-hours*60)} step="1" aria-label={label+' 분'} value={empty&&allowEmpty?'':minutes} placeholder={String(placeholderMinutes%60)} onChange={e=>change('minutes',e.target.value)}/><span>분</span></label>
 </div></div>
}
