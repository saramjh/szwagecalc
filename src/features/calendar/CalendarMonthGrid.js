import React,{useLayoutEffect,useRef} from "react"
import {ChevronLeft,ChevronRight} from "lucide-react"
import dayjs from "../../utils/dayjsUtils"
import {calendarGestureAxis,calendarSwipeDirection,calendarDragOffset} from "./calendarPresentation"

// The viewport owns horizontal touch recognition. Only the track is animated.
// A pending tap or vertical scroll is never captured or prevented.
export default function CalendarMonthGrid({month,date,calendar,onPrev,onNext,onToday}){
 const viewport=useRef(null),track=useRef(null),gesture=useRef(null)
 const direction=useRef(0),suppressedClick=useRef(false)
 const frame=useRef(0),timer=useRef(0)
 const clearMotion=()=>{
  cancelAnimationFrame(frame.current);clearTimeout(timer.current)
 }
 const motion=(phase,x)=>{
  if(viewport.current)viewport.current.dataset.calendarGesture=phase
  if(track.current)track.current.style.setProperty("--calendar-offset",x+"px")
 }
 const settle=()=>{
  clearMotion();motion("settling",0)
  timer.current=setTimeout(()=>motion("idle",0),210)
 }
 const cancelGesture=()=>{
  const horizontal=gesture.current?.axis==="horizontal"
  if(horizontal)suppressedClick.current=true
  gesture.current=null
  if(horizontal)settle()
  else{clearMotion();motion("idle",0)}
 }
 const navigate=(step,action)=>{
  if(gesture.current)cancelGesture()
  clearMotion();direction.current=step;action()
 }
 useLayoutEffect(()=>{
  cancelAnimationFrame(frame.current);clearTimeout(timer.current)
  const step=direction.current;direction.current=0;gesture.current=null
  if(!step||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){
   if(viewport.current)viewport.current.dataset.calendarGesture="idle"
   track.current?.style.setProperty("--calendar-offset","0px")
  }else{
   // Commit a new month once, then enter from the direction of travel.
   const root=viewport.current,node=track.current
   if(root&&node){
    root.dataset.calendarGesture="entering"
    node.style.setProperty("--calendar-offset",step*32+"px")
    frame.current=requestAnimationFrame(()=>{
     frame.current=requestAnimationFrame(()=>{
      root.dataset.calendarGesture="settling"
      node.style.setProperty("--calendar-offset","0px")
      timer.current=setTimeout(()=>{if(viewport.current)viewport.current.dataset.calendarGesture="idle"},210)
     })
    })
   }
  }
  return()=>{cancelAnimationFrame(frame.current);clearTimeout(timer.current)}
 },[month])
 const onPointerDown=e=>{
  if(e.pointerType!=="touch"){if(e.isPrimary&&!gesture.current)suppressedClick.current=false;return}
  if(gesture.current&&gesture.current.id!==e.pointerId){cancelGesture();return}
  if(!e.isPrimary)return
  suppressedClick.current=false;clearMotion();motion("idle",0)
  gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,axis:null}
 }
 const onPointerMove=e=>{
  const g=gesture.current
  if(!g||g.id!==e.pointerId)return
  const dx=e.clientX-g.x,dy=e.clientY-g.y
  if(!g.axis){
   g.axis=calendarGestureAxis(dx,dy)
   if(g.axis==="horizontal"){
    suppressedClick.current=true
    // Capture only after unmistakable horizontal intent.
    try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
   }
  }
  if(g.axis!=="horizontal")return
  if(e.cancelable)e.preventDefault()
  motion("dragging",calendarDragOffset(dx,e.currentTarget.clientWidth))
 }
 const onPointerUp=e=>{
  const g=gesture.current
  if(!g||g.id!==e.pointerId)return
  gesture.current=null
  if(g.axis!=="horizontal")return
  suppressedClick.current=true
  if(e.cancelable)e.preventDefault()
  const step=calendarSwipeDirection(e.clientX-g.x,e.clientY-g.y,e.currentTarget.clientWidth)
  if(step)navigate(step,step>0?onNext:onPrev)
  else settle()
 }
 const onPointerCancel=e=>{if(gesture.current?.id===e.pointerId)cancelGesture()}
 const onClickCapture=e=>{
  if(!suppressedClick.current)return
  // Keyboard/assistive clicks are independent from a preceding gesture.
  if(e.detail===0)return
  suppressedClick.current=false;e.preventDefault();e.stopPropagation()
 }
 const today=()=>{const now=dayjs().format("YYYY-MM");if(now===month){onToday();return}navigate(now>month?1:-1,onToday)}
 return <>
  <div className="v02-month-controls"><h1 aria-live="polite" aria-atomic="true">{dayjs(date).format("YYYY년 M월")}</h1><div><button onClick={()=>navigate(-1,onPrev)} aria-label="이전 달"><ChevronLeft/></button><button onClick={today}>오늘</button><button onClick={()=>navigate(1,onNext)} aria-label="다음 달"><ChevronRight/></button></div></div>
  <div className="v02-weekdays">{["일","월","화","수","목","금","토"].map(d=><span key={d}>{d}</span>)}</div>
  <div className="calendar-swipe-viewport" role="group" aria-label="날짜 선택" ref={viewport} data-calendar-gesture="idle" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onLostPointerCapture={e=>{if(e.target===e.currentTarget)onPointerCancel(e)}} onClickCapture={onClickCapture}>
   <div className="calendar-motion-track" ref={track}><div className="calendar-grid v02-grid" key={month} data-weeks={calendar.length/7}>{calendar}</div></div>
  </div>
 </>
}
