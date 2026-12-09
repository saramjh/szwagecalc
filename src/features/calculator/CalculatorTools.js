import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from "react"
import {createPortal} from "react-dom"
import {calculatorContent} from "./calculatorContent"
import {mountCalculator} from "./calculatorController"
import {queryEffectiveRate} from "../jobs/jobRepository"
import {supabase} from "../../supabaseClient"
import dayjs from "../../utils/dayjsUtils"
const tools=[["hourly-pay","시급 계산기"],["work-time","근무시간 계산기"],["weekly-holiday-pay","주휴수당 계산기"]]
export default function CalculatorTools({route,navigate,jobs,userId,onCarry}){
 const kind=route.split("/")[1]||"hourly-pay"
 const root=useRef(null),controller=useRef(null),handoff=useRef(null),callback=useRef(onCarry),request=useRef(0)
 const invalidateRate=useCallback(()=>{request.current++},[])
 callback.current=onCarry
 const [jobId,setJobId]=useState("")
 const [rateStatus,setRateStatus]=useState("")
 const [busy,setBusy]=useState(false)
 const [rateSlot,setRateSlot]=useState(null)
 const [rateDate,setRateDate]=useState(()=>dayjs().format("YYYY-MM-DD"))
 const content=calculatorContent[kind].replaceAll("로그인 없이 무료","예상 계산").replace("무료 장부에 기록하기","근무장부에 가져오기").replace("입력값 유지 · 로그인 후 확인하여 저장","근무일·직업을 확인한 뒤 직접 저장").replace("장부로 가져오는 값은 같은 탭에서 30분간 임시 보관되며 자동 저장하지 않습니다.","장부로 가져오기를 선택해도 직접 확인하여 저장하기 전까지 실제 근무기록은 변경되지 않습니다.")
 const [heading,body]=content.split('<div class="tool-layout">')
 const bodyMarkup=('<div class="tool-layout">'+body).replace(kind==="hourly-pay"?'<div class="tool-field"><label for="break">':'<div><label for="holiday-hours">',match=>'<div data-calculator-rate-slot></div>'+match)
 useLayoutEffect(()=>{setRateSlot(root.current?.querySelector("[data-calculator-rate-slot]")||null)},[kind])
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
 async function loadRate(){
  if(!userId||!jobs.some(j=>j.id===jobId)||!/^\d{4}-\d{2}-\d{2}$/.test(rateDate)||!dayjs(rateDate).isValid()||busy)return
  const seq=++request.current,instance=controller.current;setBusy(true);setRateStatus("")
  try{const result=await queryEffectiveRate(supabase,userId,jobId,rateDate);if(seq!==request.current||instance!==controller.current)return;if(result.status==="ready"&&instance?.setRate(result.rate))setRateStatus("선택한 날짜의 등록 시급을 계산기에 적용했습니다.");else setRateStatus(result.status==="ambiguous"?"해당 날짜의 시급 이력이 중복됩니다. 직접 입력해 주세요.":"해당 날짜에 적용할 등록 시급이 없습니다. 직접 입력해 주세요.")}
  catch{if(seq===request.current)setRateStatus("등록 시급을 불러오지 못했습니다. 직접 입력해 주세요.")}
  finally{if(seq===request.current)setBusy(false)}
 }
 return <section className="v03-route-page calculator-workspace" aria-label="계산 도구">
  <div className="seo-page calculator">
   <div className="calculator-heading" dangerouslySetInnerHTML={{__html:heading}}/>
   <nav className="calculator-tabs" aria-label="계산 도구 선택">{tools.map(([key,title])=><button type="button" key={key} aria-current={kind===key?"page":undefined} onClick={()=>navigate("tools/"+key)}>{title}</button>)}</nav>
   <div key={kind} className="calculator-body" ref={root} dangerouslySetInnerHTML={{__html:bodyMarkup}}/>
   {kind!=="work-time"&&jobs.length>0&&rateSlot&&rateSlot.closest(".calculator-body")===root.current&&createPortal(<details className="calculator-rate-disclosure"><summary>등록 시급 사용</summary><div className="calculator-rate-picker"><label htmlFor="calculator-job">직업</label><select id="calculator-job" value={jobId} onChange={e=>setJobId(e.target.value)}><option value="">직업 선택</option>{jobs.map(j=><option key={j.id} value={j.id}>{j.job_name}</option>)}</select><label htmlFor="calculator-rate-date">시급 기준일</label><input id="calculator-rate-date" type="date" value={rateDate} onChange={e=>setRateDate(e.target.value)}/><button type="button" className="sigub-secondary" disabled={!jobs.some(j=>j.id===jobId)||!rateDate||busy} onClick={loadRate}>{busy?"불러오는 중…":"등록 시급 불러오기"}</button><p role="status">{rateStatus||"계산기에만 적용되며 직업 설정은 변경되지 않습니다."}</p></div></details>,rateSlot)}
  </div>
 </section>
}
