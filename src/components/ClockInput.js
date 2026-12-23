import React,{useState,useRef} from "react"
import {Clock3} from "lucide-react"

import {validClock,normalizeClockDraft} from "../utils/clockDraft"

export default function ClockInput({id,value,onChange,placeholder="09:30",onConfirm}){
 const [touched,setTouched]=useState(false)
 const [picker,setPicker]=useState(false)
 const composing=useRef(false)
 const input=useRef(null),source=useRef("text"),openingPicker=useRef(false)
 const invalid=touched&&!!value&&!validClock(value)
 // A syntactically valid draft is not an instruction to move the guide.
 // Only leaving the text entry, explicit Enter, or the picker Done commits it.
 const confirm=(v)=>{if(validClock(v)){onConfirm?.(v);source.current="text";return true}return false}
 return <div className="sigub-clock-input" onBlur={e=>{
  if(!onConfirm||picker||openingPicker.current||source.current==="picker"||e.currentTarget.contains(e.relatedTarget))return
  confirm(input.current?.value||"")
 }}>
  <div className="sigub-clock-line">
   <input ref={input} id={id} type="text" inputMode="numeric" autoComplete="off" spellCheck={false} placeholder={placeholder} value={value} enterKeyHint={onConfirm?"done":undefined}
    aria-invalid={invalid} aria-describedby={invalid?id+"-error":undefined}
    onCompositionStart={()=>{composing.current=true;source.current="text"}} onCompositionEnd={e=>{composing.current=false;onChange(normalizeClockDraft(e.currentTarget.value))}}
    onChange={e=>{source.current="text";onChange(composing.current?e.target.value:normalizeClockDraft(e.target.value))}}
    onKeyDown={e=>{if(onConfirm&&e.key==="Enter"&&!composing.current){e.preventDefault();setTouched(true);if(confirm(input.current?.value||"")){setPicker(false);input.current?.blur()}}}}
    onBlur={()=>setTouched(true)} />
   <button type="button" aria-label={(id==="startTime"?"출근":"퇴근")+" 시간 선택"} aria-expanded={picker} onPointerDown={()=>{openingPicker.current=true}} onPointerCancel={()=>{openingPicker.current=false}} onClick={()=>{setPicker(v=>!v);openingPicker.current=false}}><Clock3 size={18}/></button>
  </div>
  {picker&&<div className="sigub-clock-picker">
   <input type="time" aria-label={(id==="startTime"?"출근":"퇴근")+" 시간 선택기"} step="60" value={validClock(value)?value:""} onChange={e=>{source.current="picker";onChange(e.target.value);setTouched(true)}}/>
   <button type="button" onClick={()=>{confirm(value);setPicker(false);input.current?.focus()}}>완료</button>
  </div>}
  {invalid&&<small id={id+"-error"} role="status">00:00~23:59 형식</small>}
 </div>
}
