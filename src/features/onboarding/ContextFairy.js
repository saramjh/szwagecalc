import {useLayoutEffect,useRef,useState} from "react"
import {createPortal} from "react-dom"
import {FairyPortrait,pointCue} from "./FairyCoach"

// Passive companion for existing unresolved-data controls. No scrolling,
// scrim, additional control, focus capture or change to the guide FSM.
const SIZE=44
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))
const box=(x,y,w,h)=>({left:x,top:y,right:x+w,bottom:y+h,width:w,height:h})
const usable=e=>Boolean(e?.getClientRects().length&&!e.closest("[hidden],[aria-hidden=true]")&&getComputedStyle(e).visibility!=="hidden"&&!e.disabled)
function bounds(){
 const w=window.visualViewport?.width||window.innerWidth,h=window.visualViewport?.height||window.innerHeight
 const nav=document.querySelector(".v02-sidebar")?.getBoundingClientRect()
 return {w,h,top:w<=700?57:60,bottom:w<=700&&nav?.top>0&&nav.height<120?Math.min(h,nav.top)-4:h-6}
}
function visibleTarget(e,b,modal){
 if(!usable(e))return null
 const r=e.getBoundingClientRect(),top=modal?6:b.top,bottom=modal?b.h-6:b.bottom
 if(r.width<8||r.height<8||r.top<top||r.bottom>bottom||r.left<0||r.right>b.w)return null
 const body=modal?.querySelector(".ledger-dialog-body")
 if(body?.contains(e)){const br=body.getBoundingClientRect();if(r.top<br.top||r.bottom>br.bottom)return null}
 const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
 return hit&&(hit===e||e.contains(hit))?r:null
}
function textRects(scope){
 const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT)
 const out=[];let node
 while((node=walker.nextNode())){
  if(!node.textContent.trim()||!usable(node.parentElement))continue
  const range=document.createRange();range.selectNodeContents(node)
  out.push(...range.getClientRects())
 }
 return out
}
function speechFor(key){
 if(key==="weekly-modal-choice")return "계약서에서 근무일과 시간을 확인해요."
 if(key==="weekly-modal-hours")return "계약서의 주간 근무시간을 확인해요."
 if(key==="weekly-modal-date")return "이 조건이 시작된 날을 골라요."
 if(key==="weekly-modal-save")return "이 날짜부터 주휴 추정에만 반영해요."
 if(key==="weekly-modal-retry")return "저장된 조건을 다시 불러와요."
 if(key==="calendar-pay-review"||key.startsWith("weekly-pay"))return "근무시간은 남아 있어요. 급여만 확인해요."
 if(key.startsWith("weekly-"))return "알게 된 조건을 확인해 봐요."
 if(key.startsWith("report-pay-choice"))return "시급이나 이번 근무의 정해진 금액을 골라요."
 if(key.startsWith("report-rate"))return "계약서의 시급을 확인해요."
 if(key.startsWith("report-apply"))return "확인한 급여를 기존 근무에 넣어요."
 if(key.startsWith("report-weekly-"))return "이 직업의 주휴 계산에 필요한 내용을 확인해요."
 if(key.startsWith("report-rest-"))return "알게 된 휴게 조건만 입력해요."
 if(key.startsWith("report-conditions"))return "알게 된 휴게와 주휴 조건만 입력해요."
 return null
}
function speechPlacement(target,r,avatar,b,modal,scope,texts,controls){
 const message=speechFor(target.dataset.contextFairy)
 if(!message||!avatar)return null
 const width=Math.min(190,b.w-20),height=47,ar=box(avatar.x,avatar.y,SIZE,SIZE)
 const top=modal?8:b.top,bottom=modal?b.h-8:b.bottom
 const sr=scope.getBoundingClientRect(),mr=modal?.getBoundingClientRect()
 const ax=avatar.x+SIZE/2,ay=avatar.y+SIZE/2
 const options=[[ar.right+8,ay-height/2],[ar.left-width-8,ay-height/2],[ax-width/2,ar.top-height-7],[ax-width/2,ar.bottom+7],[r.right-width,r.top-height-7],[r.left,r.bottom+7]]
 if(mr)options.push([ax-width/2,mr.top-height-8],[ax-width/2,mr.bottom+8])
 const candidates=options.map(([x,y])=>box(clamp(x,8,b.w-width-8),y,width,height)).filter(q=>q.top>=top&&q.bottom<=bottom&&!overlap(q,r)&&!overlap(q,ar)&&!controls.some(t=>overlap(q,t)>0)&&!texts.some(t=>overlap(q,t)>0)&&(modal||(sr.left<=q.left&&sr.right>=q.right&&sr.top<=q.top&&sr.bottom>=q.bottom)))
 if(!candidates.length)return null
 const q=candidates.reduce((best,p)=>Math.hypot(p.left+width/2-ax,p.top+height/2-ay)<Math.hypot(best.left+width/2-ax,best.top+height/2-ay)?p:best)
 const dx=ax-(q.left+width/2),dy=ay-(q.top+height/2)
 const tail=Math.abs(dx/width)>Math.abs(dy/height)?dx>0?"right":"left":dy>0?"bottom":"top"
 return {message,x:q.left,y:q.top,width,tail}
}
function place(target,r,b,modal){
 const top=modal?6:b.top,bottom=modal?b.h-6:b.bottom
 const summary=target.closest(".v02-summary")
 const scope=modal||summary||target.closest(".ledger-section,.ledger-allowance-summary,.payment-composition")||target.parentElement
 // The monthly pay action sits above the next dashboard element. Protect its
 // adjacent content too; a fairy may not perch on a neighbouring tip.
 const scopes=[scope,...(!modal&&summary?.nextElementSibling?[summary.nextElementSibling]:[])]
 const texts=scopes.flatMap(textRects)
 const controls=scopes.flatMap(el=>[...el.querySelectorAll("button,input,select,a")]).filter(e=>usable(e)&&e!==target&&!target.contains(e)).map(e=>e.getBoundingClientRect())
 const ownInput=target.matches("input,select")?target:target.querySelector("input,select")
 const choiceRects=target.matches("[role=group]")?[...target.querySelectorAll("button")].map(e=>e.getBoundingClientRect()):[]
 const protectedRects=ownInput?[ownInput.getBoundingClientRect()]:choiceRects
 // Point at the gap between equal choices, never suggest a particular answer.
 const first=choiceRects[0],second=choiceRects[1]
 const sameLine=first&&second&&Math.min(first.bottom,second.bottom)>Math.max(first.top,second.top)
 const neutral=first&&second?(sameLine?box((first.right+second.left)/2-1,r.top+r.height/2-1,2,2):box(r.left+r.width/2-1,(first.bottom+second.top)/2-1,2,2)):r
 const hotspot=ownInput?ownInput.getBoundingClientRect():neutral
 const candidates=[
  [r.right+5,r.top+(r.height-SIZE)/2],[r.left-SIZE-5,r.top+(r.height-SIZE)/2],
  [r.right-SIZE,r.top-SIZE-5],[r.left,r.bottom+5],
  [r.right-SIZE,r.bottom+5],[r.left,r.top-SIZE-5],
  [r.right-SIZE-4,r.top+(r.height-SIZE)/2],[r.left+4,r.top+(r.height-SIZE)/2]
 ].map(([x,y])=>({x:clamp(x,4,b.w-SIZE-4),y:clamp(y,top,bottom-SIZE)}))
 const score=p=>{const rect=box(p.x,p.y,SIZE,SIZE);return texts.reduce((n,t)=>n+overlap(rect,t)*8,0)+controls.reduce((n,t)=>n+overlap(rect,t)*2,0)+protectedRects.reduce((n,t)=>n+overlap(rect,t)*12,0)+overlap(rect,r)*.12+Math.hypot(p.x+SIZE/2-hotspot.left-hotspot.width/2,p.y+SIZE/2-hotspot.top-hotspot.height/2)*.6}
 let avatar=candidates.reduce((best,p)=>!best||score(p)<score(best)?p:best,null)
 let speech=speechPlacement(target,r,avatar,b,modal,scope,texts,controls)
 // One transient in-modal speech perch, next to the actual stage, replaces
 // the former static paragraphs. No duplicate annotation or extra button.
 const perch=modal&&[...modal.querySelectorAll("[data-context-fairy-perch]")].find(el=>el.dataset.contextFairyPerch===target.dataset.contextFairy)
 if(perch){
  const pr=perch.getBoundingClientRect(),body=modal.querySelector(".ledger-dialog-body"),br=body?.contains(perch)?body.getBoundingClientRect():null
  if(pr.width>=160&&pr.height>=SIZE&&pr.top>=6&&pr.bottom<=b.h-6&&(!br||(pr.top>=br.top&&pr.bottom<=br.bottom))){
   avatar={x:pr.left,y:pr.top+(pr.height-SIZE)/2}
   speech={message:speechFor(target.dataset.contextFairy),x:pr.left+SIZE+8,y:pr.top+2,width:pr.width-SIZE-8,tail:"left"}
  }
 }
 return {key:target.dataset.contextFairy,avatar,speech,ring:{left:r.left-2,top:r.top-2,width:r.width+4,height:r.height+4},hotspot:{left:hotspot.left,top:hotspot.top,width:hotspot.width,height:hotspot.height}}
}
export default function ContextFairy({route}){
 const [position,setPosition]=useState(null),frame=useRef(0),active=useRef(null),hovered=useRef(null),avatarNode=useRef(null),cursorNode=useRef(null),memory=useRef(null)
 useLayoutEffect(()=>{
  let ro,lastModalKey=null
  const clear=()=>{if(active.current){active.current.removeAttribute("data-context-fairy-active");ro?.unobserve(active.current);active.current=null}}
  const hide=()=>{clear();setPosition(prev=>prev===null?prev:null)}
  const update=()=>{
   if(!["calendar","payroll","analytics"].includes(route)){hide();return}
   const modal=[...document.querySelectorAll(".ledger-dialog-panel[aria-modal=true]")].find(usable)
   if(modal&&!modal.matches('[data-job-section="weekly"]')){hide();return}
   const guided=document.querySelector('.fairy-coach-layer:not([data-context=true])')
   if(guided&&(!modal||guided.querySelector(".fairy-coach-ring"))){hide();return}
   const b=bounds(),scope=modal||document
   if(!modal)lastModalKey=null
   else{
    const next=modal.querySelector("[data-context-fairy]"),body=modal.querySelector(".ledger-dialog-body")
    if(next&&body?.contains(next)&&lastModalKey!==next.dataset.contextFairy){
     lastModalKey=next.dataset.contextFairy
     const r=next.getBoundingClientRect(),br=body.getBoundingClientRect(),perch=[...modal.querySelectorAll("[data-context-fairy-perch]")].find(el=>el.dataset.contextFairyPerch===next.dataset.contextFairy)?.getBoundingClientRect()
     const wantTop=perch&&r.bottom-perch.top<br.height-20?Math.min(r.top,perch.top):r.top
     const delta=r.bottom>br.bottom-10?r.bottom-br.bottom+12:wantTop<br.top+10?wantTop-br.top-12:0
     if(Math.abs(delta)>2){body.scrollTop+=delta;request();return}
    }
   }
   const matches=[...scope.querySelectorAll("[data-context-fairy]")].flatMap(el=>{const rect=visibleTarget(el,b,modal);return rect?[{el,rect}]:[]})
   if(!matches.length){hide();return}
   const focus=document.activeElement
   const picked=matches.find(x=>x.el===focus||x.el.contains(focus))||matches.find(x=>x.el===hovered.current)||matches.reduce((best,x)=>Math.abs(x.rect.top+x.rect.height/2-(b.top+b.bottom)/2)<Math.abs(best.rect.top+best.rect.height/2-(b.top+b.bottom)/2)?x:best)
   if(active.current!==picked.el){clear();active.current=picked.el;active.current.setAttribute("data-context-fairy-active","true");ro?.observe(active.current)}
   const next=place(picked.el,picked.rect,b,modal)
   setPosition(prev=>JSON.stringify(prev)===JSON.stringify(next)?prev:next)
  }
  const request=()=>{cancelAnimationFrame(frame.current);frame.current=requestAnimationFrame(update)}
  const hover=e=>{hovered.current=e.target.closest?.("[data-context-fairy]")||null;request()}
  const observer=new MutationObserver(request)
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-context-fairy","aria-hidden","hidden","disabled","aria-pressed","aria-expanded"]})
  if(typeof ResizeObserver!=="undefined")ro=new ResizeObserver(request)
  document.addEventListener("scroll",request,true);document.addEventListener("focusin",request);document.addEventListener("pointerover",hover);window.addEventListener("resize",request);window.visualViewport?.addEventListener("resize",request)
  update()
  return()=>{observer.disconnect();clear();ro?.disconnect();cancelAnimationFrame(frame.current);document.removeEventListener("scroll",request,true);document.removeEventListener("focusin",request);document.removeEventListener("pointerover",hover);window.removeEventListener("resize",request);window.visualViewport?.removeEventListener("resize",request)}
 },[route])
 const a=position?.avatar, cue=pointCue(a,position?.hotspot,SIZE),key=position?.key
 const x=a?.x,y=a?.y,tipX=cue?.toX,tipY=cue?.toY
 useLayoutEffect(()=>{
  if(tipX===undefined||tipY===undefined)return
  const prev=memory.current
  if(prev&&prev.key!==key&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
   avatarNode.current?.animate?.([{transform:"translate("+(prev.x-x)+"px,"+(prev.y-y)+"px)",opacity:.8},{transform:"translate(0,0)",opacity:1}],{duration:360,easing:"cubic-bezier(.22,.72,.24,1)"})
   cursorNode.current?.animate?.([{transform:"translate("+(prev.tipX-tipX)+"px,"+(prev.tipY-tipY)+"px)"},{transform:"translate(0,0)"}],{duration:320,easing:"ease-out"})
  }
  memory.current={key,x,y,tipX,tipY}
 },[key,x,y,tipX,tipY])
 if(!position||!a||!cue)return null
 return createPortal(<div className="fairy-coach-layer context-fairy-layer" data-context="true" data-native="true" data-context-step={key} aria-hidden="true">
  <span className="fairy-coach-ring" style={position.ring}/>
  {position.speech&&<span className="context-fairy-speech" data-tail={position.speech.tail} style={{left:position.speech.x,top:position.speech.y,width:position.speech.width}}>{position.speech.message}</span>}
  <div ref={cursorNode} className="fairy-guide-cursor" data-motion-key={key} data-tip-x={tipX} data-tip-y={tipY} style={{left:tipX,top:tipY}}><svg viewBox="-18 -18 46 46" width="38" height="38" focusable="false"><circle className="fairy-cursor-pulse" cx="0" cy="0" r="8"/><g transform={"rotate("+cue.angle+")"}><path className="fairy-cursor-shape" d="M0 0 L0 15.7 L4 12 L7.5 19 L10 17.7 L6.4 10.5 L12 10.5 Z"/></g></svg></div>
  <div ref={avatarNode} className="fairy-coach-avatar" data-motion-key={key} style={{left:x,top:y,width:SIZE,height:SIZE,...cue.style}}><span className="fairy-point-pose"><span className="fairy-point-flip" style={{transform:"scaleX("+cue.facing+")"}}><FairyPortrait reaction="point"/></span></span></div>
 </div>,document.body)
}
