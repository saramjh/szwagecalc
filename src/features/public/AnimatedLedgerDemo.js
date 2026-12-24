import {DEMO_ENABLED,FIXTURE_BUILD,ACQUISITION_PREVIEW} from "../../app/runtime"
import React,{useEffect,useRef,useState} from "react"
import {Pause,Play,RotateCcw} from "lucide-react"

// The actual fixture-only workspace renders inside a bounded viewport. No
// screenshot, video, imitation calendar, network, or production account.
const legacySteps=[
 {label:"날짜를 눌러 근무기록 열기",delay:1700,run:d=>{const b=[...d.querySelectorAll(".v02-grid button")].find(x=>x.getAttribute("aria-label")?.includes("0건"));if(!b)return false;activate(d,b);return true}},
 {label:"출근 시간 입력",delay:900,run:d=>fill(d,"#startTime","09:00")},
 {label:"퇴근 시간 입력",delay:1400,run:d=>fill(d,"#endTime","15:30")},
 {label:"근무기록 저장",delay:1800,run:d=>{const b=[...d.querySelectorAll(".shift-actions button,.v02-record-action-group button")].find(x=>x.textContent.trim()==="저장");if(!b||b.disabled)return false;activate(d,b);return true}},
 {label:"월별 임금 확인",delay:2600,run:d=>{if(d.querySelector("#startTime"))return false;const b=[...d.querySelectorAll(".v02-nav button")].find(x=>x.textContent.trim()==="월급 확인");if(!b)return false;activate(d,b);return true}},
 {label:"직업별 수입과 근무 통계",delay:1800,run:d=>{if(!d.querySelector(".ledger-report-summary"))return false;const b=[...d.querySelectorAll(".v02-nav button")].find(x=>x.textContent.trim()==="통계 분석");if(!b)return false;activate(d,b);return true}},
 {label:"기록을 바탕으로 한 인사이트",delay:2000,run:d=>{const b=[...d.querySelectorAll(".analytics-tabs button")].find(x=>x.getAttribute("aria-label")==="인사이트"||x.textContent.includes("인사이트")||x.textContent.includes("팁"));if(!b)return false;activate(d,b);return true}},
]
// Every action below uses the same actual controls and persisted-in-memory
// synthetic ledger as the real onboarding. No fake amounts or fake screens.
const noviceSteps=[
 {label:"조건을 몰라도 기록부터 시작",delay:1600,run:d=>press(d,"일단 근무시간부터 기록할래요")},
 {label:"오늘 날짜를 선택",delay:1300,run:d=>act(d,'.calendar-cell-inner[aria-current=date]')},
 {label:"출근 시간을 입력하고 확인",delay:950,run:d=>clock(d,"#startTime","09:00","time-end")},
 {label:"퇴근 시간을 입력하고 확인",delay:1200,run:d=>clock(d,"#endTime","13:00","pay-choice")},
 {label:"조건을 모르면 시간만 저장",delay:2000,run:d=>press(d,"시간만 저장")},
 {label:"미계산 기록은 그대로 남아요",delay:1800,run:d=>d.querySelector('[data-fairy-pending-review]')&&act(d,'[data-fairy-pending-review]')},
 {label:"나중에 알게 된 시급을 확인",delay:1300,run:d=>act(d,'[data-coach-followup-action] button:first-child')},
 {label:"시급 12,000원 입력",delay:1000,run:d=>fill(d,"[data-coach-late-field]","12000",true)},
 {label:"이 날짜의 시급 적용 내용을 확인",delay:950,run:d=>press(d,"적용 내용 보기")},
 {label:"시급 이력만 저장",delay:1400,run:d=>act(d,"[data-coach-late-submit]")},
 {label:"미계산 기록에 급여 적용",delay:1100,run:d=>act(d,"[data-coach-pay-open]")},
 {label:"실제 급여 차감 여부를 확인",delay:850,run:d=>act(d,'[data-coach-pay-guide=rest]')},
 {label:"차감하지 않았어요",delay:850,run:d=>fill(d,'[data-coach-pay-guide=deduction]',"no-deduction")},
 {label:"계산된 급여 48,000원 선택",delay:1000,run:d=>act(d,'[data-coach-pay-guide=select]')},
 {label:"선택한 기록의 급여 확인",delay:1200,run:d=>act(d,'[data-coach-pay-guide=preview]')},
 {label:"확인한 기록에만 급여 저장",delay:1600,run:d=>act(d,'[data-coach-pay-guide=save]')},
 {label:"다시 캘린더로 돌아가기",delay:1800,run:d=>d.querySelector('.ledger-report-summary[data-recorded-total="48000"]')&&act(d,'.v02-nav [data-tour=calendar],.v02-nav [aria-label=캘린더]')},
 {label:"시간은 그대로, 기록 임금 48,000원",delay:1800,run:d=>Boolean(d.querySelector('[data-week-total="48000"]')&&!d.querySelector('[data-fairy-pending-review]'))}
]
function act(d,selector){const e=d.querySelector(selector);if(!e||e.disabled||!e.getClientRects().length)return false;activate(d,e);return true}
function press(d,label){const b=[...d.querySelectorAll("button")].find(x=>x.textContent.trim()===label&&!x.disabled&&x.getClientRects().length);if(!b)return false;activate(d,b);return true}
function clock(d,selector,value,next){
 const phase=d.querySelector("[data-record-guide-stage]")?.dataset.recordGuideStage
 if(phase===next)return true
 const e=d.querySelector(selector);if(!e||!e.getClientRects().length)return false
 if(e.value!==value){e.focus({preventScroll:true});fill(d,selector,value);return false}
 e.focus({preventScroll:true});e.dispatchEvent(new d.defaultView.KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:true,cancelable:true}));return false
}
function activate(d,e){
 mark(d,e)
 // The preview iframe's sandbox deliberately disallows native form
 // submission. Invoke the real React submit handler after native validation,
 // never relax the network/form-action boundary.
 if(e.type==="submit"&&e.form){if(e.form.checkValidity())e.form.dispatchEvent(new d.defaultView.Event("submit",{bubbles:true,cancelable:true}));return}
 e.click()
}
function mark(d,e){
 const panel=e.closest(".shift-body")||e.closest(".ledger-dialog-panel");if(panel){const target=e.getBoundingClientRect(),bounds=panel.getBoundingClientRect();if(target.bottom>bounds.bottom-12)panel.scrollTop+=target.bottom-bounds.bottom+12;else if(target.top<bounds.top+12)panel.scrollTop-=bounds.top+12-target.top}
 let r=e.getBoundingClientRect()
 if(!panel&&(r.top<52||r.bottom>d.documentElement.clientHeight-60)){d.defaultView.scrollBy(0,r.top+r.height/2-d.documentElement.clientHeight/2);r=e.getBoundingClientRect()}
 let pointer=d.querySelector(".demo-touch-marker")
 if(!pointer){pointer=d.createElement("div");pointer.className="demo-touch-marker";d.body.append(pointer)}
 pointer.style.left=Math.max(12,Math.min(d.documentElement.clientWidth-12,r.left+r.width/2))+"px"
 pointer.style.top=Math.max(12,Math.min(d.documentElement.clientHeight-12,r.top+r.height/2))+"px"
 pointer.classList.remove("demo-touch-pulse");void pointer.offsetWidth;pointer.classList.add("demo-touch-pulse")
}
function fill(d,selector,value,commit=false){
 const e=d.querySelector(selector);if(!e||e.disabled||!e.getClientRects().length)return false
 mark(d,e)
 if(commit)e.focus({preventScroll:true})
 const w=d.defaultView
 const proto=e.tagName==="SELECT"?w.HTMLSelectElement.prototype:w.HTMLInputElement.prototype
 Object.getOwnPropertyDescriptor(proto,"value").set.call(e,value)
 e.dispatchEvent(new w.Event("input",{bubbles:true}));e.dispatchEvent(new w.Event("change",{bubbles:true}));if(commit)e.blur();return true
}
export default function AnimatedLedgerDemo({placement="hero"}={}){return DEMO_ENABLED?<FixtureLedgerDemo placement={placement}/>:null}
function FixtureLedgerDemo({placement}){
 const frame=useRef(null),stage=useRef(null)
 const useLegacy=FIXTURE_BUILD&&!ACQUISITION_PREVIEW
 const steps=useLegacy?legacySteps:noviceSteps
 const [generation,setGeneration]=useState(0),[ready,setReady]=useState(false),[step,setStep]=useState(0),[visible,setVisible]=useState(false)
 const [playing,setPlaying]=useState(()=>!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
 const [failed,setFailed]=useState(false)
 const [scale,setScale]=useState(1)
 useEffect(()=>{const box=stage.current?.querySelector(".demo-viewport");if(!box)return;const resize=()=>setScale(Math.min(1,box.clientWidth/390));const obs=new ResizeObserver(resize);obs.observe(box);resize();return()=>obs.disconnect()},[])
 useEffect(()=>{const observer=new IntersectionObserver(es=>setVisible(es[0].isIntersecting),{threshold:.15});if(stage.current)observer.observe(stage.current);return()=>observer.disconnect()},[])
 useEffect(()=>{
  if(!ready||!playing||!visible||step>=steps.length||failed)return
  let attempts=0,timer
  const run=()=>{
   if(document.hidden){timer=setTimeout(run,500);return}
   try{
    const w=frame.current?.contentWindow
    if(!w)throw Error("Not demo")
    const child=w.document.documentElement.dataset
    if(child.fixtureClient!=="true"||child.demo!=="true"||(!FIXTURE_BUILD&&w.location.pathname!=="/demo/"))throw Error("Not isolated demo")
    if((useLegacy||child.sigubNoviceFixture==="true")&&steps[step].run(w.document)){setStep(n=>n+1);return}
   }catch{setFailed(true);return}
   if(++attempts<40)timer=setTimeout(run,150);else setFailed(true)
  }
  timer=setTimeout(run,step===0?1200:steps[step-1].delay)
  return()=>clearTimeout(timer)
 },[ready,playing,visible,step,failed,steps,useLegacy])
 const restart=()=>{setReady(false);setFailed(false);setStep(0);setGeneration(n=>n+1);setPlaying(true)}
 return <section className="public-live-demo" data-demo-placement={placement} data-demo-step={step} data-demo-state={failed?"failed":step===steps.length?"complete":"running"} ref={stage} aria-label="실제 화면 사용 시연">
  <div className="demo-chrome"><strong>시급이요 사용 시연</strong><div><button className="ledger-control" type="button" aria-label={playing?"시연 일시정지":"시연 재생"} onClick={()=>setPlaying(p=>!p)} disabled={step>=steps.length||failed}>{playing?<Pause size={17}/>:<Play size={17}/>}</button><button className="ledger-control" type="button" aria-label="시연 다시 보기" onClick={restart}><RotateCcw size={17}/></button></div></div>
  <div className="demo-viewport" style={{height:650*scale}}><iframe style={{width:390,height:650,transform:"scale("+scale+")"}} key={generation} ref={frame} title="가상 근무기록으로 보는 실제 시급이요 화면" sandbox="allow-scripts allow-same-origin" src={FIXTURE_BUILD&&!ACQUISITION_PREVIEW?"/?design=v03&scenario=demo&demo=1":"/demo/?novice=1"} tabIndex={-1} aria-hidden="true" onLoad={()=>setReady(true)}/></div>
  <div className="demo-caption"><span>{failed?"시연을 다시 실행해 주세요.":step===0?(useLegacy?"날짜를 선택해 기록을 시작합니다.":"시급을 몰라도 먼저 기록할 수 있어요."):steps[step-1].label}</span><span>{useLegacy?Math.min(step,steps.length)+" / "+steps.length:(step===0?1:step<=4?1:step<=6?2:step<=10?3:4)+" / 4"}</span></div>
 </section>
}
