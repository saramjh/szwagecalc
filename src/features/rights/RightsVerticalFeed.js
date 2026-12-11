import React,{useCallback,useEffect,useRef,useState} from "react"
import {ArrowUpRight,ChevronDown,ChevronUp,Pause,Play} from "lucide-react"
import {rightsTips,nextTip} from "./rightsTips"

const INTERVAL=4000, TRANSITION=420
const MOBILE="(max-width: 700px)", REDUCED="(prefers-reduced-motion: reduce)"
const KEY="sigub-public-rights-index"
const initialIndex=()=>{try{const n=sessionStorage.getItem(KEY);return n!==null&&/^\d+$/.test(n)?Number(n)%rightsTips.length:0}catch{return 0}}
export default function RightsVerticalFeed({onOpenArticle}){
 const [index,setIndex]=useState(initialIndex)
 const [mobile,setMobile]=useState(()=>Boolean(window.matchMedia?.(MOBILE)?.matches))
 const [reduced,setReduced]=useState(()=>Boolean(window.matchMedia?.(REDUCED)?.matches))
 const [paused,setPaused]=useState(reduced)
 const [hovered,setHovered]=useState(false),[focused,setFocused]=useState(false)
 const [visible,setVisible]=useState(()=>!document.hidden),[inView,setInView]=useState(true)
 const [direction,setDirection]=useState(0)
 const region=useRef(null),viewport=useRef(null),transition=useRef(null),moving=useRef(false),touchStart=useRef(null)
 const count=mobile?3:4
 const finish=useCallback(d=>{setIndex(i=>nextTip(i,d));setDirection(0);moving.current=false;transition.current=null},[])
 const step=useCallback(d=>{
  if(moving.current)return
  if(reduced){finish(d);return}
  moving.current=true;setDirection(d)
  transition.current=setTimeout(()=>finish(d),TRANSITION)
 },[finish,reduced])
 useEffect(()=>()=>{clearTimeout(transition.current);moving.current=false},[])
 useEffect(()=>{try{sessionStorage.setItem(KEY,String(index))}catch{}},[index])
 useEffect(()=>{
  const update=()=>setVisible(!document.hidden)
  const width=window.matchMedia?.(MOBILE),motion=window.matchMedia?.(REDUCED)
  const resize=e=>setMobile(e.matches),preference=e=>{setReduced(e.matches);if(e.matches)setPaused(true)}
  document.addEventListener("visibilitychange",update)
  width?.addEventListener?.("change",resize);motion?.addEventListener?.("change",preference)
  return()=>{document.removeEventListener("visibilitychange",update);width?.removeEventListener?.("change",resize);motion?.removeEventListener?.("change",preference)}
 },[])
 useEffect(()=>{
  if(typeof IntersectionObserver==="undefined")return
  const observer=new IntersectionObserver(([entry])=>setInView(entry.isIntersecting),{threshold:.25})
  if(region.current)observer.observe(region.current)
  return()=>observer.disconnect()
 },[])
 const rotating=!paused&&!hovered&&!focused&&visible&&inView
 useEffect(()=>{
  if(!rotating)return
  const timer=setInterval(()=>step(1),INTERVAL)
  return()=>clearInterval(timer)
 },[rotating,step])
 const manual=d=>{setPaused(true);step(d)}
 const items=Array.from({length:count+2},(_,i)=>rightsTips[nextTip(index,i-1)])
 return <section className="rights-vertical-feed" aria-label="권리 가이드 순환 목록" aria-roledescription="캐러셀" ref={region}
  data-visible-count={count} data-rotating={rotating?"true":"false"}
  onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)}
  onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false)}}>
  <div className="rights-feed-toolbar"><span>근로계약 · 임금 · 휴게 · 사회보험</span><div className="rights-feed-controls">
   <button type="button" aria-label={paused?"자동 순환 재생":"자동 순환 정지"} title={paused?"자동 순환 재생":"자동 순환 정지"} onClick={()=>setPaused(p=>!p)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>
   <button type="button" aria-label="이전 권리 가이드" onClick={()=>manual(-1)}><ChevronUp size={18}/></button>
   <button type="button" aria-label="다음 권리 가이드" onClick={()=>manual(1)}><ChevronDown size={18}/></button>
  </div></div>
  <div data-testid="rights-feed-viewport" className="rights-feed-viewport" ref={viewport} onTouchStart={e=>{touchStart.current=e.touches[0].clientY;setPaused(true)}} onTouchEnd={e=>{if(touchStart.current===null)return;const distance=touchStart.current-e.changedTouches[0].clientY;touchStart.current=null;if(Math.abs(distance)>30)manual(distance>0?1:-1)}} onTouchCancel={()=>{touchStart.current=null}}>
   <div data-testid="rights-feed-track" className="rights-feed-track" data-direction={direction} data-moving={direction!==0?"true":"false"} aria-live="off">
    {items.map((tip,i)=>{const visibleRow=i>=1&&i<=count;return <a key={tip.id} href={"#/rights/"+tip.id} className="rights-feed-entry" data-guide-id={tip.id} aria-hidden={!visibleRow||undefined} tabIndex={visibleRow?0:-1} title={tip.headline} onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();setPaused(true);onOpenArticle(tip.id)}}>
      <span className="rights-feed-copy"><span className="rights-feed-category">{tip.category}</span><strong>{tip.headline}</strong></span><ArrowUpRight size={17} aria-hidden="true"/>
     </a>})}
   </div>
  </div>
 </section>
}
