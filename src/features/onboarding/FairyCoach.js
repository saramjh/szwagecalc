import {useLayoutEffect,useRef,useState} from "react"
function scrollGuideTarget(target){
 if(document.documentElement.dataset.demo==="true"){
  const r=target.getBoundingClientRect();window.scrollBy(0,r.top+r.height/2-window.innerHeight/2)
 }else target.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})
}
const steps={
 "job-conditions":{query:".ledger-job-editor [data-fairy-job-target]",title:"직업별 근로조건",body:"계약서에서 확인한 조건만 이 직업에 저장해요."},
 date:{query:'.v02-calendar .calendar-cell-inner[aria-current=date], .v02-calendar .calendar-cell-inner',preferred:'.v02-calendar .calendar-cell-inner[aria-current=date]',title:"일한 날짜부터 골라요",body:"강조된 날은 예시예요. 달력에서 실제 일한 날을 눌러 보세요."},
 report:{query:'.v02-nav [data-tour="monthly-report"]',title:"월급은 어디서 봐요?",body:"월급 탭을 눌러요. 근로조건은 달력의 주간 기록 임금에서 나중에 추가해요."},
 amount:{query:'.payroll-page .statement-cover .payroll-total-row',title:"이 금액은 뭐예요?",body:"저장된 기록을 모은 금액이에요. 급여 미계산 기록은 합계에 넣지 않아요. 통장에 들어온 금액과는 다를 수 있어요."},
 stats:{query:'.v02-nav [aria-label="통계 분석"]',title:"어떤 조건을 더 볼 수 있나요?",body:"통계를 눌러 보세요. 기간별 기록과 확인할 조건을 볼 수 있어요."},
 insights:{query:'.analytics-page button[aria-label="인사이트"]',title:"인사이트는 뭐예요?",body:"인사이트를 눌러 보세요. 기록만으로 알 수 없는 조건을 따로 찾아볼 수 있어요."},
 "followup-entry":{query:"[data-fairy-pending-review]",title:"시간은 저장됐어요",body:"나중에 시급이나 휴게조건을 알게 되면 캘린더 아래 주간 기록 임금의 이 미계산 항목을 눌러요. 근무시간을 다시 입력할 필요 없어요."},
 "followup-review":{query:".payroll-page [data-coach-followup-action], .payroll-page [data-coach-pay-open], .payroll-page [data-coach-pay-guide]",title:"나중에 여기에서 조건을 입력해요",body:"시간당 시급 또는 이 근무의 정해진 금액을 골라요. 모르면 입력은 나중에 해도 돼요."},
 "followup-question":{query:"[data-coach-late-question] [data-coach-late-field], [data-coach-late-question] .ledger-dialog-actions",preferred:"[data-coach-late-question] [data-coach-late-field]",title:"알게 된 조건만 입력해요",body:"시급과 실제 적용 시작일을 확인해요. 아직 모르면 이 질문을 건너뛰어도 근무시간은 남아요."},
 "followup-question-confirm":{query:"[data-coach-late-question] [data-coach-late-submit]",title:"적용일을 확인해요",body:"확인하고 저장하면 시급 이력에 추가해요. 미계산 근무의 급여는 아직 바뀌지 않아요."},
 "followup-question-skip":{query:"[data-coach-late-question] [data-coach-late-skip]",title:"입력은 나중에 해도 돼요",body:"저장하지 않은 값만 건너뛰어요. 전에 저장한 기록은 그대로예요."},
 "followup-apply":{query:".payroll-page [data-coach-pay-open], .payroll-page [data-coach-pay-guide]",title:"기존 기록에 급여를 넣으려면",body:"시급을 입력한 뒤 이 버튼에서 차감 여부와 적용할 근무를 골라 확인해요. 선택한 기록만 저장돼요."},
 "followup-open":{query:".payroll-page [data-coach-pay-guide]",title:"급여를 확인해요",body:"확인된 근무부터 선택하고 저장해요."},
 "followup-return":{query:'.v02-nav [data-tour="calendar"], .v02-nav [aria-label="캘린더"]',title:"다시 일상 기록으로",body:"캘린더의 주간 기록 임금에서 언제든 조건을 추가할 수 있어요. 기록을 다시 작성하지 않아도 돼요."},
 right:{query:'[data-coach-rights-action]',title:"뭘 먼저 확인하면 돼요?",body:"강조된 항목을 눌러 보세요. 이미 확인한 정보는 다시 묻지 않아요."},
 done:{query:'.analytics-page button[aria-label="인사이트"]',title:"이제 필요할 때 다시 보세요",body:"조건을 모르면 그대로 두고 근무기록부터 이어갈 수 있어요."}
}
export function FairyPortrait({reaction="idle",side=""}){
 return <span className="fairy-motion" data-reaction={reaction} data-side={side} aria-hidden="true"><img src="/sigub-fairy-guide.webp" alt="" width="112" height="112" draggable="false"/></span>
}
// The only actionable control in an interaction step is the real app control.
// The spotlight is intentionally click-through, including on other calendar dates.
const SIZE=54
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
const overlaps=(a,b,gap=0)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap
const box=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height})
const finiteRect=rect=>rect&&rect.width>0&&rect.height>0
function chooseCoachPlacement(r,bw,bh,w,top,bottom,toast,avoid,labels=[]){
 const x=clamp(r.left+r.width/2-bw/2,8,w-bw-8)
 const y=clamp(r.top+r.height/2-bh/2,top,bottom-bh)
 const candidates=gap=>[
  {x,y:r.bottom+gap,side:"below"},{x,y:r.top-bh-gap,side:"above"},
  {x:r.right+gap,y,side:"right"},{x:r.left-bw-gap,y,side:"left"}
 ]
 const fits=p=>p.x>=8&&p.y>=top&&p.x+bw<=w-8&&p.y+bh<=bottom&&!overlaps(box(p.x,p.y,bw,bh),r,6)&&(!toast||!overlaps(box(p.x,p.y,bw,bh),toast,4))
 const edge=avoid?[
  {x,y:avoid.top-bh-8,side:"away"},{x,y:avoid.bottom+8,side:"away"},
  {x:avoid.right+8,y,side:"away"},{x:avoid.left-bw-8,y,side:"away"}
 ]:[]
 const list=[...candidates(SIZE+14),...candidates(12),{x:8,y:top,side:"away"},{x:w-bw-8,y:bottom-bh,side:"away"}]
 const pick=edge.find(p=>fits(p)&&!overlaps(box(p.x,p.y,bw,bh),avoid,4))||list.find(p=>fits(p)&&(!avoid||!overlaps(box(p.x,p.y,bw,bh),avoid,4)))||list.find(fits)
 if(!pick)return null
 const card=box(pick.x,pick.y,bw,bh)
 const fx=clamp(r.left+r.width/2-SIZE/2,5,w-SIZE-5)
 const fy=clamp(r.top+r.height/2-SIZE/2,top,bottom-SIZE)
 const points={
  below:{x:fx,y:r.bottom+7},above:{x:fx,y:r.top-SIZE-7},
  right:{x:r.right+7,y:fy},left:{x:r.left-SIZE-7,y:fy}
 }
 const between=avoid?[
  {x:r.right+7,y:r.top-SIZE/2-3},{x:r.left-SIZE-7,y:r.top-SIZE/2-3},
  {x:r.right+7,y:r.bottom-SIZE/2+3},{x:r.left-SIZE-7,y:r.bottom-SIZE/2+3}
 ]:[]
 const options=[...between,points[pick.side],points.above,points.below,points.right,points.left].filter(Boolean)
 const safe=p=>p.x>=5&&p.y>=top&&p.x+SIZE<=w-5&&p.y+SIZE<=bottom&&!overlaps(box(p.x,p.y,SIZE,SIZE),r,4)&&!overlaps(box(p.x,p.y,SIZE,SIZE),card,3)&&(!toast||!overlaps(box(p.x,p.y,SIZE,SIZE),toast,4))
 const avatar=options.find(p=>safe(p)&&!labels.some(label=>overlaps(box(p.x,p.y,SIZE,SIZE),label,4)))||options.find(safe)
 return {...pick,avatar:avatar||null}
}
// A separate, non-intercepting guide cursor has a real hotspot INSIDE the
// original control. The character follows the hotspot, not a decorative line.
const payCopy={
 open:{title:"기존 기록에 급여를 넣으려면",body:"시급 또는 이 근무에 받기로 한 금액을 확인해요."},
 "fixed-amount":{title:"이번 근무 금액만 입력해요",body:"시간으로 다시 계산하지 않고 확인한 금액을 저장해요."},
 rest:{title:"실제 차감부터 확인해요",body:"이 근무에서 급여에서 제외한 시간이 있었는지 눌러 확인해요."},
 deduction:{title:"해당 근무의 차감만 확인",body:"급여에서 빼지 않았다면 차감하지 않았어요를 골라요. 모르면 비워도 돼요."},
 minutes:{title:"차감 시간은 분 단위로",body:"실제 급여에서 빠진 시간만 입력해요."},
 select:{title:"적용할 근무를 골라요",body:"계산된 기본 급여를 확인하고 선택해요. 선택하지 않은 근무는 바뀌지 않아요."},
 preview:{title:"선택한 기록 확인",body:"저장하기 전에 이 근무의 금액과 합계를 다시 확인해요."},
 save:{title:"확인한 급여만 저장",body:"이 버튼을 누른 기록만 기존 근무시간에 급여가 붙어요. 다른 기록은 그대로예요."},
 unknown:{title:"아직은 급여를 계산할 수 없어요",body:"나중에 위에서 시급을 입력한 뒤 이곳에 돌아와 차감과 기록을 선택하세요. 지금은 나중에 눌러요."}
}
export function pointCue(avatar,rect,size=SIZE){
 if(!rect)return null
 const a=avatar||{x:rect.left-40,y:rect.top-40}
 const cx=a.x+size/2,cy=a.y+size/2
 const targetX=rect.left+rect.width/2
 const facing=targetX>=cx?1:-1
 const handX=a.x+size*(facing===1?.88:.12),handY=a.y+size*.32
 const ix=Math.min(9,rect.width/4),iy=Math.min(9,rect.height/4)
 const toX=clamp(handX,rect.left+ix,rect.left+rect.width-ix)
 const toY=clamp(handY,rect.top+iy,rect.top+rect.height-iy)
 let dx=toX-handX,dy=toY-handY,len=Math.hypot(dx,dy)
 if(len<1){dx=targetX-cx;dy=rect.top+rect.height/2-cy;len=Math.hypot(dx,dy)||1}
 const ux=dx/len,uy=dy/len
 const lunge=Math.min(5,Math.max(2,len*.15))
 return {facing,handX,handY,toX,toY,angle:Math.atan2(uy,ux)*180/Math.PI+125,
  style:{"--point-x":(ux*lunge)+"px","--point-y":(uy*lunge)+"px","--point-tilt":(ux*5)+"deg"}}
}
export default function FairyCoach({step,onNext,onBack,onPause,onFinish,completed=false,entrance,emptyFirst=false,motionMemory}){
 const bubble=useRef(null),frame=useRef(0),avatarNode=useRef(null),cursorNode=useRef(null),localMemory=useRef(null)
 const memory=motionMemory||localMemory
 const [placement,setPlacement]=useState(null)
 const original=steps[step]
 const config=emptyFirst&&step==="amount"?{...original,title:"아직 기록이 없어요",body:"일한 시간을 기록하면 이곳에서 받을 급여를 확인할 수 있어요."}:emptyFirst&&step==="insights"?{...original,body:"근무기록을 남기면 기간별 기록과 확인할 근로조건을 여기서 볼 수 있어요."}:emptyFirst&&step==="done"?{...original,title:"첫 근무기록부터 시작해요",body:"아직 일하지 않았다면 나중에 기록해도 돼요. 날짜를 골라 출근과 퇴근만 먼저 남길 수 있어요."}:original
 const query=config?.query,preferred=config?.preferred,pauseRef=useRef(onPause)
 pauseRef.current=onPause
 useLayoutEffect(()=>{
  let scopedTarget=null,oldDescription=null,first=true,ro,lastAutoTarget=null
  const clear=()=>{if(scopedTarget){scopedTarget.removeAttribute("data-fairy-anchor");if(oldDescription===null)scopedTarget.removeAttribute("aria-describedby");else scopedTarget.setAttribute("aria-describedby",oldDescription);ro?.unobserve(scopedTarget);scopedTarget=null}}
  const visible=e=>Boolean(e?.getClientRects().length&&!e.closest("[hidden]")&&getComputedStyle(e).visibility!=="hidden")
  const hide=()=>{clear();setPlacement(prev=>prev===null?prev:null)}
  function update(){
   if(!bubble.current||!query){hide();return}
   const dialog=[...document.querySelectorAll('.ledger-dialog-panel[aria-modal=true]')].find(visible)
   const jobNative=step==="job-conditions"&&Boolean(dialog?.matches(".ledger-job-editor[data-fairy-job-guide=true]"))
   if(jobNative&&Number(getComputedStyle(dialog.closest(".ledger-dialog-overlay")).opacity)<.99){hide();return}
   const native=jobNative||Boolean(dialog?.matches('.shift-editor[data-fairy-record-guide=true]'))
   let perch=native?dialog.querySelector(jobNative?"[data-fairy-job-perch]":"[data-fairy-record-perch]"):null
   let target=native?dialog.querySelector(jobNative?"[data-fairy-job-target]":"[data-fairy-record-target]"):document.querySelector(preferred||query)
   if(!native&&!visible(target))target=[...document.querySelectorAll(query)].find(visible)
   if((dialog&&!native)||!visible(target)){hide();return}
   const inline=!native&&step.startsWith("followup-")?target.closest("[data-fairy-followup-inline=true]"):null
   if(inline)perch=inline.querySelector("[data-fairy-record-perch]")
   if(scopedTarget!==target){
    clear();scopedTarget=target;target.setAttribute("data-fairy-anchor","true")
    oldDescription=target.getAttribute("aria-describedby")
    target.setAttribute("aria-describedby",[oldDescription,native?(jobNative?"fairy-job-copy":"fairy-native-record-copy"):inline?"fairy-followup-copy":"fairy-coach-copy"].filter(Boolean).join(" "))
    ro?.observe(target)
   }
   const nav=document.querySelector(".v02-sidebar"),footer=nav?.getBoundingClientRect()
   const viewport=window.visualViewport,h=viewport?.height||window.innerHeight,w=viewport?.width||window.innerWidth
   const bottom=w<=700&&footer&&footer.height<120&&footer.top>0?Math.min(footer.top,h)-6:h-10
   const top=w<=700?60:66
   let r=target.getBoundingClientRect()
   const special=Boolean(w<=700&&nav?.contains(target))
   const nativeBody=native?dialog.querySelector(jobNative?".ledger-dialog-body":".shift-body"):null
   const br=nativeBody&&nativeBody.contains(target)?nativeBody.getBoundingClientRect():null
   // Move only the record sheet, once when an actual new step arrives. Never
   // fight user scrolling or keep snapping a target back into view.
   if(br&&lastAutoTarget!==target){
    lastAutoTarget=target
    const pr=perch?.getBoundingClientRect()
    let wantTop=r.top,wantBottom=r.bottom
    if(pr&&Math.max(r.bottom,pr.bottom)-Math.min(r.top,pr.top)<br.height-18){wantTop=Math.min(r.top,pr.top);wantBottom=Math.max(r.bottom,pr.bottom)}
    const dy=wantBottom>br.bottom-8?wantBottom-br.bottom+8:wantTop<br.top+8?wantTop-br.top-8:0
    if(Math.abs(dy)>2){nativeBody.scrollTop+=dy;r=target.getBoundingClientRect();request()}
   }
   const boundTop=br?Math.max(0,br.top):inline?top:0,boundBottom=br?Math.min(h,br.bottom):inline?bottom:h
   if(inline&&lastAutoTarget!==target){
    const pr=perch?.getBoundingClientRect()
    if(r.top<top||r.bottom>bottom||(pr&&pr.top<top)){lastAutoTarget=target;first=false;scrollGuideTarget(target);request();return}
   }
   if((first||(step.startsWith("followup-")&&lastAutoTarget!==target))&&!native&&!special&&(r.top<top||r.bottom>bottom)){lastAutoTarget=target;first=false;scrollGuideTarget(target);request();return}
   first=false
   if(!native)lastAutoTarget=target
   if((native&&(r.bottom<=boundTop||r.top>=boundBottom))||(!native&&!special&&(r.bottom<=top||r.top>=bottom))){hide();return}
   const left=clamp(r.left-3,3,w-3),right=clamp(r.right+3,left,w-3)
   const rt=clamp(r.top-3,Math.max(3,boundTop),Math.min(h-3,boundBottom)),rb=clamp(r.bottom+3,rt,Math.min(h-3,boundBottom))
   const ring={left,top:rt,width:right-left,height:rb-rt}
   // Prefer the input itself or the open clock picker, rather than its label.
   const hot=native?(target.querySelector('.sigub-clock-picker input[type=time]')||target.querySelector('.sigub-clock-line input')||target):target
   const hr=hot.getBoundingClientRect()
   const hl=clamp(hr.left,1,w-1),ht=clamp(hr.top,Math.max(1,boundTop),Math.min(h-1,boundBottom)),hrr=clamp(hr.right,hl,w-1),hb=clamp(hr.bottom,ht,Math.min(h-1,boundBottom))
   const choices=target.matches("[role=group]")?[...target.querySelectorAll("button")].filter(visible):[]
   const a=choices[0]?.getBoundingClientRect(),b=choices[1]?.getBoundingClientRect()
   const same=a&&b&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)
   const neutral=a&&b?(same?{left:(a.right+b.left)/2-1,top:r.top+r.height/2-1,width:2,height:2}:{left:r.left+r.width/2-1,top:(a.bottom+b.top)/2-1,width:2,height:2}):null
   const hotspot=neutral||{left:hl,top:ht,width:hrr-hl,height:hb-ht}
   let next
   if(native||inline){
    const pr=perch?.getBoundingClientRect()
    const avatar=finiteRect(pr)&&pr.top>=boundTop&&pr.bottom<=boundBottom?{x:clamp(pr.left+pr.width/2-SIZE/2,4,w-SIZE-4),y:clamp(pr.top+pr.height/2-SIZE/2,4,h-SIZE-4)}:null
    const hint=target.dataset.coachPayGuide||(target.hasAttribute("data-coach-pay-open")?"open":null)
    next={native:true,ring,hotspot,avatar,side:"above",hint,motionKey:inline?(hint?step+"-"+hint:step) :jobNative?"job-"+target.dataset.fairyJobTarget:"record-"+target.dataset.fairyRecordTarget+(hot.matches(".sigub-clock-picker input")?"-picker":"")}
   }else{
    bubble.current.style.maxWidth=Math.max(160,Math.floor(w)-16)+"px"
    const b=bubble.current.getBoundingClientRect(),toast=document.querySelector(".achievement-toast")?.getBoundingClientRect()
    const avoid=step==="date"?target.closest(".v02-grid")?.getBoundingClientRect():null
    const labels=avoid?[...target.closest(".v02-grid").querySelectorAll(".calendar-day")].flatMap(node=>{const range=document.createRange();range.selectNodeContents(node);return [...range.getClientRects()]}):[]
    const pick=chooseCoachPlacement(r,b.width,b.height,w,top,bottom,toast,avoid,labels)
    if(!pick){hide();return}
    const hint=target.dataset.coachPayGuide||(target.hasAttribute("data-coach-pay-open")?"open":null)
    next={...pick,x:Math.round(pick.x),y:Math.round(pick.y),ring,hotspot,native:false,hint,motionKey:hint?step+"-"+hint:step}
   }
   setPlacement(prev=>JSON.stringify(prev)===JSON.stringify(next)?prev:next)
  }
  const request=()=>{cancelAnimationFrame(frame.current);frame.current=requestAnimationFrame(update)}
  const observer=new MutationObserver(request)
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden","aria-pressed","aria-current","disabled","data-fairy-record-target","data-fairy-record-perch","data-fairy-record-guide","aria-expanded","data-coach-pay-guide","data-coach-late-submit","data-coach-late-field","data-fairy-job-target","data-fairy-job-guide"]})
  ro=new ResizeObserver(request)
  if(bubble.current)ro.observe(bubble.current)
  document.addEventListener("scroll",request,true)
  document.addEventListener("transitionend",request,true)
  window.addEventListener("resize",request)
  window.visualViewport?.addEventListener("resize",request)
  window.visualViewport?.addEventListener("scroll",request)
  const onEscape=e=>{if(e.key==="Escape"&&!step.startsWith("followup-question")&&scopedTarget&&!document.querySelector(".ledger-dialog-panel[aria-modal=true]")){e.preventDefault();pauseRef.current()}}
  document.addEventListener("keydown",onEscape)
  update()
  return()=>{observer.disconnect();clear();ro.disconnect();cancelAnimationFrame(frame.current);document.removeEventListener("scroll",request,true);document.removeEventListener("transitionend",request,true);window.removeEventListener("resize",request);window.visualViewport?.removeEventListener("resize",request);window.visualViewport?.removeEventListener("scroll",request);document.removeEventListener("keydown",onEscape)}
 },[step,query,preferred]) // Preserve the companion node across real app navigation.
 const a=placement?.avatar,ring=placement?.ring
 const cue=pointCue(a,placement?.hotspot)
 const avatarX=a?.x,avatarY=a?.y,motionKey=placement?.motionKey,tipX=cue?.toX,tipY=cue?.toY
 useLayoutEffect(()=>{
  if(tipX===undefined||tipY===undefined||!cursorNode.current)return
  const node=avatarNode.current,previous=memory.current
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches
  if(previous&&previous.key!==motionKey&&!reduced){
   if(node&&avatarX!==undefined&&previous.x!==undefined){
    const dx=previous.x-avatarX,dy=previous.y-avatarY
    if(Math.hypot(dx,dy)>8)node.animate([
      {transform:"translate("+dx+"px,"+dy+"px) scale(.94)",opacity:.85},
      {transform:"translate("+(dx*.28)+"px,"+(dy*.28-12)+"px) scale(1.04)",opacity:1,offset:.72},
      {transform:"translate(0,0) scale(1)",opacity:1}
    ],{duration:480,easing:"cubic-bezier(.22,.72,.24,1)"})
   }
   const px=(previous.tipX??((previous.x??tipX)+SIZE/2))-tipX
   const py=(previous.tipY??((previous.y??tipY)+SIZE/2))-tipY
   if(Math.hypot(px,py)>3)cursorNode.current.animate([
     {transform:"translate("+px+"px,"+py+"px)",opacity:.9},
     {transform:"translate("+(px*.16)+"px,"+(py*.16-5)+"px)",opacity:1,offset:.72},
     {transform:"translate(0,0)",opacity:1}
   ],{duration:390,easing:"cubic-bezier(.24,.7,.22,1)"})
  }
  memory.current={x:avatarX,y:avatarY,tipX,tipY,key:motionKey,time:Date.now()}
 },[motionKey,avatarX,avatarY,tipX,tipY,memory])
 if(!config)return null
 const actionStep=!["amount","done","followup-return"].includes(step)
 const lateStep=step.startsWith("followup-")
 const display=placement?.hint&&payCopy[placement.hint]?payCopy[placement.hint]:config
 return <div className="fairy-coach-layer" data-coach-step={step} data-native={placement?.native?"true":"false"}>
   {placement&&ring.height>0&&<span className="fairy-coach-ring" aria-hidden="true" style={ring}/>}
   {cue&&<div ref={cursorNode} className="fairy-guide-cursor" data-motion-key={motionKey} data-tip-x={cue.toX} data-tip-y={cue.toY} aria-hidden="true" style={{left:cue.toX,top:cue.toY}}>
    <svg key={motionKey} viewBox="-18 -18 46 46" width="46" height="46" focusable="false">
      <circle className="fairy-cursor-pulse" cx="0" cy="0" r="8"/>
      <g transform={"rotate("+cue.angle+")"}><path className="fairy-cursor-shape" d="M0 0 L0 15.7 L4 12 L7.5 19 L10 17.7 L6.4 10.5 L12 10.5 Z"/></g>
    </svg>
   </div>}
   {a&&cue&&<div ref={avatarNode} className="fairy-coach-avatar" data-motion-key={placement.motionKey} data-facing={cue.facing===1?"right":"left"} aria-hidden="true" style={{left:a.x,top:a.y,width:SIZE,height:SIZE,...cue.style}}>
    <span key={motionKey} className="fairy-point-pose"><span className="fairy-point-flip" style={{transform:"scaleX("+cue.facing+")"}}><FairyPortrait reaction={completed?"ack":entrance==="reassure"?"reassure":"point"} side={placement.side}/></span></span>
   </div>}
   <section ref={bubble} className="fairy-coach-card" data-action-step={actionStep?"true":"false"} data-side={placement?.side||""} aria-label="요정 사용 가이드" style={{left:placement?.x||0,top:placement?.y||0,visibility:placement&&!placement.native?"visible":"hidden"}}>
    <div className="fairy-coach-copy" id="fairy-coach-copy" role="status">
     <div key={motionKey||step}><h2>{display.title}</h2><p>{display.body}</p></div>
    </div>
    <div className="fairy-coach-controls">
      {!lateStep&&step!=="date"&&step!=="report"&&<button type="button" className="fairy-quiet-action" onClick={onBack}>이전</button>}
      {step==="amount"&&<button type="button" className="sigub-primary" onClick={onNext}>확인했어요</button>}
      {step==="done"&&<button type="button" className="sigub-primary" onClick={onFinish}>{emptyFirst?"캘린더로 돌아가기":"안내 마치기"}</button>}
      {(!lateStep||step==="followup-entry")&&<button type="button" className="fairy-quiet-action" onClick={onPause}>나중에</button>}
      {step==="followup-review"&&<button type="button" className="fairy-quiet-action" onClick={onNext}>입력은 나중에</button>}
      {step==="followup-return"&&<button type="button" className="fairy-quiet-action" onClick={onFinish}>안내 마치기</button>}
      {(step==="followup-apply"||step==="followup-open")&&<button type="button" className="fairy-quiet-action" onClick={onFinish}>안내 마치기</button>}
      {step==="date"&&<button type="button" className="fairy-quiet-action" onClick={onNext}>기록은 나중에</button>}
    </div>
   </section>
 </div>
}
