import React,{useCallback,useEffect,useRef,useState} from "react"
import {premiumPersistenceEnabled} from "../payroll/premiumSnapshot"
import AdvancedCalculator from "./AdvancedCalculator"
import {advancedTools} from "./advancedTools"
import RegisteredRateDialog from "./RegisteredRateDialog"
import {Wallet} from "lucide-react"
import {calculatorContent} from "./calculatorContent"
import {mountCalculator} from "./calculatorController"
import {queryEffectiveRate} from "../jobs/jobRepository"
import {supabase} from "../../supabaseClient"
import dayjs from "../../utils/dayjsUtils"
const tools=[["hourly-pay","시급 계산기"],["work-time","근무시간 계산기"],["weekly-holiday-pay","주휴수당 계산기"]]
export default function CalculatorTools(props){const kind=props.route.split("/")[1];return advancedTools.some(t=>t[0]===kind)?<section className="v03-route-page calculator-workspace"><div className="seo-page calculator"><AdvancedCalculator key={kind} kind={kind} navigate={props.navigate} onCarry={premiumPersistenceEnabled?props.onCarry:undefined}/></div></section>:<BasicCalculatorTools {...props}/> }
function BasicCalculatorTools({route,navigate,jobs,userId,onCarry}){
 const kind=route.split("/")[1]||"hourly-pay"
 const root=useRef(null),controller=useRef(null),handoff=useRef(null),callback=useRef(onCarry),request=useRef(0)
 const invalidateRate=useCallback(()=>{request.current++},[])
 callback.current=onCarry
 const [jobId,setJobId]=useState("")
 const [rateStatus,setRateStatus]=useState("")
 const [busy,setBusy]=useState(false)
 const [rateOpen,setRateOpen]=useState(false)
 const [rateApplied,setRateApplied]=useState("")
 const closeRate=()=>{invalidateRate();setRateOpen(false);setBusy(false);setRateStatus("")}
 const [rateDate,setRateDate]=useState(()=>dayjs().format("YYYY-MM-DD"))
 const content=calculatorContent[kind].replaceAll("로그인 없이 무료","예상 계산").replace("무료 장부에 기록하기","근무장부에 가져오기").replace("입력값 유지 · 로그인 후 확인하여 저장","근무일·직업을 확인한 뒤 직접 저장").replace("장부로 가져오는 값은 같은 탭에서 30분간 임시 보관되며 자동 저장하지 않습니다.","장부로 가져오기를 선택해도 직접 확인하여 저장하기 전까지 실제 근무기록은 변경되지 않습니다.")
 const bodyMarkup='<div class="tool-layout">'+content.split('<div class="tool-layout">')[1]
 const title=tools.find(([key])=>key===kind)[1]
 useEffect(()=>{
  const instance=mountCalculator(root.current,{onCarry:d=>callback.current(d),onNavigate:(href,s)=>{
   const target=tools.find(([key])=>href==="/"+key+"/")
   if(target){if(kind==="work-time"&&target[0]==="hourly-pay")handoff.current=s;navigate("tools/"+target[0]);return true}
   if(href==="/"){navigate("calendar");return true}
   if(href.startsWith("/rights/")){navigate(href.slice(1,-1));return true}
   return false
  }})
  controller.current=instance
  if(kind==="hourly-pay"&&handoff.current){instance?.setShift(handoff.current);handoff.current=null}
  return()=>{invalidateRate();instance?.dispose();controller.current=null}
 },[kind,navigate,invalidateRate])
 // A changed tool/job/date invalidates an outstanding owner-scoped rate request.
 useEffect(()=>{invalidateRate();setBusy(false);setRateStatus("")},[kind,jobId,rateDate,userId,invalidateRate])
 useEffect(()=>{setRateOpen(false);setRateApplied("")},[kind,userId])
 async function loadRate(){
  if(!userId||!jobs.some(j=>j.id===jobId)||!/^\d{4}-\d{2}-\d{2}$/.test(rateDate)||!dayjs(rateDate).isValid()||busy)return
  const seq=++request.current,instance=controller.current;setBusy(true);setRateStatus("")
  try{const result=await queryEffectiveRate(supabase,userId,jobId,rateDate);if(seq!==request.current||instance!==controller.current)return;if(result.status==="ready"&&instance?.setRate(result.rate)){setRateApplied("선택한 날짜의 등록 시급을 계산기에 적용했습니다.");setRateOpen(false)}else setRateStatus(result.status==="ambiguous"?"해당 날짜의 시급 이력이 중복됩니다. 직접 입력해 주세요.":"해당 날짜에 적용할 등록 시급이 없습니다. 직접 입력해 주세요.")}
  catch{if(seq===request.current)setRateStatus("등록 시급을 불러오지 못했습니다. 직접 입력해 주세요.")}
  finally{if(seq===request.current)setBusy(false)}
 }
 return <section className="v03-route-page calculator-workspace" aria-label="계산 도구">
  <div className="seo-page calculator">
   <div className="calculator-heading"><div className="tool-heading"><div><p className="tool-kicker">시급이요 / 계산 도구</p><h1>{title}<span className="tool-period">.</span></h1></div><div className="calculator-heading-action">{kind!=="work-time"&&jobs.length>0?<button type="button" className="calculator-rate-trigger" title="등록 시급 사용" aria-label="등록 시급 사용" onClick={()=>{setRateStatus("");setRateOpen(true)}}><Wallet size={17} aria-hidden="true"/><span>등록 시급</span></button>:<span className="calculator-mode">예상 계산</span>}</div></div></div>
   <nav className="calculator-tabs" aria-label="계산 도구 선택">{tools.map(([key,title])=><button type="button" key={key} aria-current={kind===key?"page":undefined} onClick={()=>navigate("tools/"+key)}>{title}</button>)}</nav>
   <div key={kind} className="calculator-body" ref={root} dangerouslySetInnerHTML={{__html:bodyMarkup}}/>
   <details className="payroll-preview advanced-tools-menu"><summary>추가 급여 계산 도구</summary><nav className="advanced-tool-links" aria-label="추가 계산 도구">{advancedTools.map(([key,title])=><button type="button" key={key} onClick={()=>navigate("tools/"+key)}>{title}</button>)}</nav></details>
   <span className="sr-only" role="status">{rateApplied}</span>
   {rateOpen&&kind!=="work-time"&&<RegisteredRateDialog jobs={jobs} jobId={jobId} setJobId={setJobId} rateDate={rateDate} setRateDate={setRateDate} busy={busy} status={rateStatus} onApply={loadRate} onClose={closeRate}/>}
  </div>
 </section>
}
