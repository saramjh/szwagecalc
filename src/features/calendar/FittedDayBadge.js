import React,{useLayoutEffect,useRef} from "react"
import {formatDurationMinutes} from "../../utils/formatDuration"
import {compactCalendarHours} from "./calendarPresentation"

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
   const rootSize=parseFloat(getComputedStyle(document.documentElement).fontSize)||16
   // On truly narrow cells use a consistent two-slot badge for every record,
   // not a duration-dependent layout. The duration itself always stays one line.
   const narrowLayout=p.clientWidth<43*rootSize/16
   p.dataset.stacked=String(narrowLayout)
   const narrow=p.clientWidth<70
   const countSize=rootSize*(narrow?10:11)/16
   c.style.fontSize=countSize+"px"
   c.style.setProperty("--badge-count-size",Math.max(countSize+(narrow?2:4),Math.ceil(c.textContent.length*countSize*.72)+(narrow?2:4))+"px")
   const preferred=rootSize*(p.clientWidth>=72?13:12)/16
   const floor=rootSize*(narrow?10.5:11)/16
   v.style.fontSize=preferred+"px"
   // Layout dimensions are not affected by the button's press/transition transform.
   const fits=()=>v.scrollWidth<=s.clientWidth
   v.textContent=p.clientWidth>=70?formatDurationMinutes(minutes):compactCalendarHours(hours)
   if(fits())return
   v.textContent=compactCalendarHours(hours)
   if(fits())return
   v.style.fontSize=floor+"px"
   if(fits())return
   p.dataset.stacked="true"
   v.style.fontSize=preferred+"px"
   if(!fits())v.style.fontSize=floor+"px"
   // The full precise duration remains in the cell label/title. At extreme
   // widths use an honest compact upper/lower bound, never a split numeral.
   if(!fits())v.textContent=Number(hours)>=1000?"999h+":"…h"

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
 return <span className="badge-pill fitted-day-badge" ref={pill} title={formatDurationMinutes(minutes)}>
  <span className="badge-count" ref={counter}>{count}</span>
  <span className="badge-hours-slot" ref={slot}><span className="badge-text" ref={value}>{compactCalendarHours(hours)}</span></span>
 </span>
}
