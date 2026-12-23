import {DEMO_ENABLED,FIXTURE_BUILD,ACQUISITION_PREVIEW} from "../../app/runtime"
import React,{useEffect,useRef,useState} from "react"
import {Pause,Play,RotateCcw} from "lucide-react"

// The actual fixture-only workspace renders inside a bounded viewport. No
// screenshot, video, imitation calendar, network, or production account.
const steps=[
 {label:"날짜를 눌러 근무기록 열기",delay:1700,run:d=>{const b=[...d.querySelectorAll(".v02-grid button")].find(x=>x.getAttribute("aria-label")?.includes("0건"));if(!b)return false;activate(d,b);return true}},
 {label:"출근 시간 입력",delay:900,run:d=>fill(d,"#startTime","09:00")},
 {label:"퇴근 시간 입력",delay:1400,run:d=>fill(d,"#endTime","15:30")},
 {label:"근무기록 저장",delay:1800,run:d=>{const b=[...d.querySelectorAll(".shift-actions button,.v02-record-action-group button")].find(x=>x.textContent.trim()==="저장");if(!b||b.disabled)return false;activate(d,b);return true}},
 {label:"월별 임금 확인",delay:2600,run:d=>{if(d.querySelector("#startTime"))return false;const b=[...d.querySelectorAll(".v02-nav button")].find(x=>x.textContent.trim()==="월급 확인");if(!b)return false;activate(d,b);return true}},
 {label:"직업별 수입과 근무 통계",delay:1800,run:d=>{if(!d.querySelector(".ledger-report-summary"))return false;const b=[...d.querySelectorAll(".v02-nav button")].find(x=>x.textContent.trim()==="통계 분석");if(!b)return false;activate(d,b);return true}},
 {label:"기록을 바탕으로 한 인사이트",delay:2000,run:d=>{const b=[...d.querySelectorAll(".analytics-tabs button")].find(x=>x.getAttribute("aria-label")==="인사이트"||x.textContent.includes("인사이트")||x.textContent.includes("팁"));if(!b)return false;activate(d,b);return true}},
]
function activate(d,e){mark(d,e);e.click()}
function mark(d,e){
 const panel=e.closest(".shift-body")||e.closest(".ledger-dialog-panel");if(panel){const target=e.getBoundingClientRect(),bounds=panel.getBoundingClientRect();if(target.bottom>bounds.bottom-12)panel.scrollTop+=target.bottom-bounds.bottom+12;else if(target.top<bounds.top+12)panel.scrollTop-=bounds.top+12-target.top}
 const r=e.getBoundingClientRect()
 let pointer=d.querySelector(".demo-touch-marker")
 if(!pointer){pointer=d.createElement("div");pointer.className="demo-touch-marker";d.body.append(pointer)}
 pointer.style.left=Math.max(12,Math.min(d.documentElement.clientWidth-12,r.left+r.width/2))+"px"
 pointer.style.top=Math.max(12,Math.min(d.documentElement.clientHeight-12,r.top+r.height/2))+"px"
 pointer.classList.remove("demo-touch-pulse");void pointer.offsetWidth;pointer.classList.add("demo-touch-pulse")
}
function fill(d,selector,value){
 const e=d.querySelector(selector);if(!e)return false
 mark(d,e)
 const w=d.defaultView
 Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,"value").set.call(e,value)
 e.dispatchEvent(new w.Event("input",{bubbles:true}));return true
}
export default function AnimatedLedgerDemo({placement="hero"}={}){return DEMO_ENABLED?<FixtureLedgerDemo placement={placement}/>:null}
function FixtureLedgerDemo({placement}){
 const frame=useRef(null),stage=useRef(null)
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
    if(steps[step].run(w.document)){setStep(n=>n+1);return}
   }catch{setFailed(true);return}
   if(++attempts<40)timer=setTimeout(run,150);else setFailed(true)
  }
  timer=setTimeout(run,step===0?1200:steps[step-1].delay)
  return()=>clearTimeout(timer)
 },[ready,playing,visible,step,failed])
 const restart=()=>{setReady(false);setFailed(false);setStep(0);setGeneration(n=>n+1);setPlaying(true)}
 return <section className="public-live-demo" data-demo-placement={placement} ref={stage} aria-label="실제 화면 사용 시연">
  <div className="demo-chrome"><strong>시급이요 사용 시연</strong><div><button className="ledger-control" type="button" aria-label={playing?"시연 일시정지":"시연 재생"} onClick={()=>setPlaying(p=>!p)} disabled={step>=steps.length||failed}>{playing?<Pause size={17}/>:<Play size={17}/>}</button><button className="ledger-control" type="button" aria-label="시연 다시 보기" onClick={restart}><RotateCcw size={17}/></button></div></div>
  <div className="demo-viewport" style={{height:650*scale}}><iframe style={{width:390,height:650,transform:"scale("+scale+")"}} key={generation} ref={frame} title="가상 근무기록으로 보는 실제 시급이요 화면" sandbox="allow-scripts allow-same-origin" src={FIXTURE_BUILD&&!ACQUISITION_PREVIEW?"/?design=v03&scenario=demo&demo=1":"/demo/"} tabIndex={-1} aria-hidden="true" onLoad={()=>setReady(true)}/></div>
  <div className="demo-caption"><span>{failed?"시연을 다시 실행해 주세요.":step===0?"날짜를 선택해 기록을 시작합니다.":steps[step-1].label}</span><span>{Math.min(step,steps.length)} / {steps.length}</span></div>
 </section>
}
