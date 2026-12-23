import React,{useEffect,useRef,useState} from "react"
import { ChevronLeft,ChevronRight,X,ArrowUpRight,BookOpen,Pause,Play } from "lucide-react"
import { rightsTips,reviewedAt,nextTip } from "./rightsTips"
import {seasonalMinimumWageArticle} from "./rightsFeatured"
import { useModalManager } from "../../utils/modalManager"
import RightsVerticalFeed from "./RightsVerticalFeed"
const ROTATION_MS=7000
export default function RightsNote({variant,...props}){
 return variant==="vertical"?<RightsVerticalFeed {...props}/>:<CompactRightsNote {...props}/>
}
function CompactRightsNote({compact=false,onOpenArticle}){
 const [index,setIndex]=useState(()=>{
  if(!compact)return 0
  try{
   const saved=sessionStorage.getItem("sigub-rights-index")
   const seasonal=seasonalMinimumWageArticle(rightsTips)
   return saved!==null&&/^\d+$/.test(saved)?Number(saved)%rightsTips.length:seasonal?rightsTips.indexOf(seasonal):Math.floor(Math.random()*rightsTips.length)
  }catch{return 0}
 })
 useEffect(()=>{if(compact&&document.documentElement.dataset.demo!=="true")try{sessionStorage.setItem("sigub-rights-index",String(index))}catch{}},[compact,index])
 const [direction,setDirection]=useState("next")
 const [paused,setPaused]=useState(()=>window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??false)
 const [hovered,setHovered]=useState(false)
 const [focused,setFocused]=useState(false)
 const [visible,setVisible]=useState(()=>!document.hidden)
 const [dialogOpen,setDialogOpen]=useState(false)
 const [inView,setInView]=useState(true)
 const region=useRef(null)
 const rotating=compact&&!paused&&!hovered&&!focused&&visible&&inView&&!dialogOpen
 useEffect(()=>{
  const update=()=>setVisible(!document.hidden)
  document.addEventListener("visibilitychange",update)
  const media=window.matchMedia?.("(prefers-reduced-motion: reduce)")
  const motion=e=>{if(e.matches)setPaused(true)}
  media?.addEventListener?.("change",motion)
  return()=>{document.removeEventListener("visibilitychange",update);media?.removeEventListener?.("change",motion)}
 },[])
 useEffect(()=>{
  if(!compact||typeof IntersectionObserver==="undefined")return
  const observer=new IntersectionObserver(([entry])=>setInView(entry.isIntersecting),{threshold:0.5})
  if(region.current)observer.observe(region.current)
  return()=>observer.disconnect()
 },[compact])
 useEffect(()=>{
  if(!rotating)return
  const timer=setTimeout(()=>{setDirection("next");setIndex(i=>nextTip(i,1))},ROTATION_MS)
  return()=>clearTimeout(timer)
 },[rotating,index])
 const dialog=useRef(null),trigger=useRef(null),body=useRef(null)
 const {openModal,closeModal}=useModalManager()
 const tip=rightsTips[index]
 const step=(d)=>{if(compact)setPaused(true);setDirection(d<0?"previous":"next");setIndex(i=>nextTip(i,d));if(body.current)body.current.scrollTop=0}
 function show(){if(onOpenArticle){onOpenArticle(tip.id);return}if(dialog.current&&!dialog.current.open){dialog.current.showModal();setDialogOpen(true);openModal()}}
 function close(){dialog.current?.close()}
 function closed(){setDialogOpen(false);closeModal();trigger.current?.focus()}
 useEffect(()=>()=>{if(dialog.current?.open)dialog.current.close()},[])
 return <section className={"rights-note"+(compact?" rights-note-compact":"")} ref={region} aria-label="일하는 나의 권리" aria-roledescription={compact?"캐러셀":undefined} data-direction={direction} data-rotating={rotating?"true":"false"} onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false)}}>
  {compact?<><span className="rights-label"><BookOpen size={16} aria-hidden="true"/>권리 팁</span><button className="rights-link" ref={trigger} onClick={show} title={tip.headline} aria-label={"권리 팁: "+tip.headline}><span className="rights-title-track" aria-live={rotating?"off":"polite"}><span key={tip.id} className="rights-title-slide is-active"><span className="rights-title-full">{tip.headline}</span><span className="rights-title-short">{tip.shortTitle}</span></span></span><ArrowUpRight size={13}/></button><div className="rights-pager"><button type="button" className="rights-rotation" aria-label={paused?"자동 순환 재생":"자동 순환 정지"} title={paused?"자동 순환 재생":"자동 순환 정지"} onClick={()=>setPaused(p=>!p)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button><button type="button" aria-label="이전 권리 팁" onClick={()=>step(-1)}><ChevronLeft size={15}/></button><button type="button" aria-label="다음 권리 팁" onClick={()=>step(1)}><ChevronRight size={15}/></button></div>{rotating&&<span className="rights-rotation-progress" key={tip.id} style={{"--rights-rotation-ms":ROTATION_MS+"ms"}} aria-hidden="true"/>}</>:<>
  <div className="rights-top"><span className="rights-label">일하는 나의 권리</span><div className="rights-pager"><button aria-label="이전 권리 팁" onClick={()=>step(-1)}><ChevronLeft size={16}/></button><span aria-live="polite">{index+1} / {rightsTips.length}</span><button aria-label="다음 권리 팁" onClick={()=>step(1)}><ChevronRight size={16}/></button></div></div>
  <div className="rights-message" key={tip.id} aria-live="polite">{tip.headline}</div>
  <button className="rights-link" ref={trigger} onClick={show}>자세히 보기 <ChevronRight size={15}/></button></>}
  <dialog ref={dialog} className="rights-dialog" aria-labelledby="rights-title" onClose={closed} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current){const b=e.currentTarget.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}}}>
   <div className="rights-dialog-header"><span>일하는 나의 권리 · {tip.topic}</span><button aria-label="권리 안내 닫기" onClick={close}><X size={20}/></button></div>
   <div className="rights-dialog-body" ref={body}>
    <h2 id="rights-title">{tip.headline}</h2><p>{tip.detail}</p>
    <h3>적용 조건</h3><p>{tip.condition}</p>
    <h3>이렇게 확인하세요</h3><p>{tip.action}</p>
    <div className="rights-sources"><h3>공식 출처</h3>{tip.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noreferrer noopener">{s.label}<ArrowUpRight size={14}/></a>)}<small>자료 확인일 {reviewedAt} · 개인의 법적 지위나 수급 여부를 판정하지 않습니다.</small></div>
   </div>
   <footer className="rights-dialog-footer"><button onClick={()=>step(-1)} aria-label="상세 이전 팁"><ChevronLeft size={17}/></button><span>{index+1} / {rightsTips.length}</span><button onClick={()=>step(1)} aria-label="상세 다음 팁">다음 팁 <ChevronRight size={17}/></button></footer>
  </dialog>
 </section>
}
