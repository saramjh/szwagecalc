import React,{useLayoutEffect,useRef} from "react"
import {formatDurationMinutes} from "../../utils/formatDuration"

// Fit to the actual slot, not the screen width. Measure rendered glyphs, including
// decimal digits and the unit. Keep the full value and a circular record count.
// A rare long value gets a two-line badge rather than unreadably tiny type.
export default function FittedDayBadge({count,hours,minutes}){
 const pill=useRef(null),slot=useRef(null),value=useRef(null),counter=useRef(null)
 useLayoutEffect(()=>{
  const p=pill.current,s=slot.current,v=value.current,c=counter.current
  if(!p||!s||!v||!c)return
  let disposed=false
  const fit=()=>{
   if(disposed||p.clientWidth===0)return
   p.dataset.stacked="false";p.dataset.wrapped="false"
   const rootSize=parseFloat(getComputedStyle(document.documentElement).fontSize)||16
   const countSize=rootSize*11/16
   c.style.fontSize=countSize+"px"
   c.style.setProperty("--badge-count-size",Math.max(countSize+4,Math.ceil(c.textContent.length*countSize*.72)+4)+"px")
   const preferred=rootSize*(p.clientWidth>=72?13:12)/16
   const floor=rootSize*11/16
   v.style.fontSize=preferred+"px"
   // Layout dimensions are not affected by the button's press/transition transform.
   const fits=()=>v.scrollWidth<=s.clientWidth
   v.textContent=formatDurationMinutes(minutes)
   if(fits())return
   v.textContent=hours+"h"
   if(fits())return
   v.style.fontSize=floor+"px"
   if(fits())return
   p.dataset.stacked="true"
   v.style.fontSize=preferred+"px"
   if(!fits())v.style.fontSize=floor+"px"
   // Very large accessibility text may require a wrapped value. Never shrink
   // below the minimum; the containing date cell can grow vertically.
   p.dataset.wrapped=String(!fits())

  }
  fit()
  // Observe inline size only. A badge's own wrapping can change the cell height;
  // writing dimensions synchronously inside ResizeObserver causes WebKit loops.
  let frame=0,lastWidth=-1,lastSlotWidth=-1
  const schedule=()=>{if(disposed)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(fit)}
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(entries=>{
   let changed=false
   for(const entry of entries){
    const width=entry.contentRect.width
    if(entry.target===p.parentElement&&width!==lastWidth){lastWidth=width;changed=true}
    if(entry.target===s&&width!==lastSlotWidth){lastSlotWidth=width;changed=true}
   }
   if(changed)schedule()
  }):null
  observer?.observe(p.parentElement)
  observer?.observe(s)
  window.addEventListener("resize",schedule)
  document.fonts?.ready?.then(schedule)
  return()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener("resize",schedule)}
 },[count,hours,minutes])
 return <span className="badge-pill fitted-day-badge" ref={pill}>
  <span className="badge-count" ref={counter}>{count}</span>
  <span className="badge-hours-slot" ref={slot}><span className="badge-text" ref={value}>{hours}h</span></span>
 </span>
}
