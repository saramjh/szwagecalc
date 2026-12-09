import React,{useEffect,useRef,useState} from 'react'
import {Info} from 'lucide-react'
// Hover, keyboard focus, touch/click; stays outside the field's layout flow.
export default function InfoHint({id,label,children}){
 const [open,setOpen]=useState(false),root=useRef(null)
 useEffect(()=>{if(!open)return;const outside=e=>{if(!root.current?.contains(e.target))setOpen(false)};const esc=e=>{if(e.key==='Escape')setOpen(false)};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',esc)}},[open])
 return <span ref={root} className="payroll-hint" onMouseEnter={()=>setOpen(true)} onMouseLeave={()=>setOpen(false)}><button type="button" className="payroll-hint-trigger" aria-label={label+' 설명'} aria-expanded={open} aria-describedby={open?id:undefined} onFocus={()=>setOpen(true)} onBlur={()=>setOpen(false)} onClick={()=>setOpen(true)}><Info size={16} aria-hidden="true"/></button>{open&&<span id={id} role="tooltip" className="payroll-hint-panel">{children}</span>}</span>
}
