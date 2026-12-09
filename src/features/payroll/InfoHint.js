import React,{useEffect,useRef,useState} from 'react'
import {Info} from 'lucide-react'
// Native pointer type keeps synthetic touch hover/leave from closing the tooltip.
export default function InfoHint({id,label,children}){
 const [open,setOpen]=useState(false),root=useRef(null)
 const pointer=useRef(''),focused=useRef(false)
 useEffect(()=>{if(!open)return;const outside=e=>{if(!root.current?.contains(e.target))setOpen(false)};const esc=e=>{if(e.key==='Escape')setOpen(false)};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',esc)}},[open])
 return <span ref={root} className="payroll-hint" onPointerEnter={e=>{if(e.pointerType==='mouse'){pointer.current='mouse';setOpen(true)}}} onPointerLeave={e=>{if(e.pointerType==='mouse'&&pointer.current!=='touch'&&!focused.current)setOpen(false)}}><button type="button" className="payroll-hint-trigger" aria-label={label+' 설명'} aria-expanded={open} aria-describedby={open?id:undefined} onPointerDown={e=>{pointer.current=e.pointerType}} onFocus={()=>{focused.current=true;setOpen(true)}} onBlur={()=>{focused.current=false;if(pointer.current!=='touch')setOpen(false)}} onClick={()=>setOpen(true)}><Info size={16} aria-hidden="true"/></button>{open&&<span id={id} role="tooltip" className="payroll-hint-panel">{children}</span>}</span>
}
