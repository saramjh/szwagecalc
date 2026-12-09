import React from 'react'
// Native radios, with large tap targets and clear selected state.
export default function GuideQuestion({name,title,help,options,value,onChange}){
 return <fieldset className="guide-question"><legend>{title}</legend>{help&&<p className="shift-hint">{help}</p>}<div className="guide-choices">{options.map(([v,label,description])=><label key={v} className="guide-choice" data-selected={value===v}><input type="radio" name={name} value={v} checked={value===v} onChange={()=>onChange(v)}/><span>{label}{description&&<small>{description}</small>}</span></label>)}</div></fieldset>
}
