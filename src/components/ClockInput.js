import React,{useState,useRef} from "react"
import {Clock3} from "lucide-react"

import {validClock,normalizeClockDraft} from "../utils/clockDraft"

export default function ClockInput({id,value,onChange}){
 const [touched,setTouched]=useState(false)
 const [picker,setPicker]=useState(false)
 const composing=useRef(false)
 const input=useRef(null)
 const invalid=touched&&!!value&&!validClock(value)
 return <div className="sigub-clock-input">
  <div className="sigub-clock-line">
   <input ref={input} id={id} type="text" inputMode="numeric" autoComplete="off" spellCheck={false} placeholder="09:30" value={value}
    aria-invalid={invalid} aria-describedby={invalid?id+"-error":undefined}
    onCompositionStart={()=>{composing.current=true}} onCompositionEnd={e=>{composing.current=false;onChange(normalizeClockDraft(e.currentTarget.value))}}
    onChange={e=>onChange(composing.current?e.target.value:normalizeClockDraft(e.target.value))}
    onBlur={()=>setTouched(true)} />
   <button type="button" aria-label={(id==="startTime"?"출근":"퇴근")+" 시간 선택"} aria-expanded={picker} onClick={()=>setPicker(v=>!v)}><Clock3 size={18}/></button>
  </div>
  {picker&&<div className="sigub-clock-picker">
   <input type="time" aria-label={(id==="startTime"?"출근":"퇴근")+" 시간 선택기"} step="60" value={validClock(value)?value:""} onChange={e=>{onChange(e.target.value);setTouched(true)}}/>
   <button type="button" onClick={()=>{setPicker(false);input.current?.focus()}}>완료</button>
  </div>}
  {invalid&&<small id={id+"-error"} role="status">00:00~23:59 형식</small>}
 </div>
}
