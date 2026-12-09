import {APP_VERSION,fetchDeployedVersion} from "../../app/version"
import FeedbackDialog from "./FeedbackDialog"
import {FIXTURE_BUILD} from "../../app/runtime"
import React,{useEffect,useRef,useState} from "react"
import {UserRound,BriefcaseBusiness,Clock,Moon,Sun,Mail,LogOut,HelpCircle,Type,Download} from "lucide-react"

export default function ProfileMenu({session,username,onJobs,onRates,onLogout,onInstall}){
 const [open,setOpen]=useState(false),[imageFailed,setImageFailed]=useState(false)
 const [dark,setDark]=useState(()=>document.documentElement.classList.contains("dark"))
 const [textJobs,setTextJobs]=useState(()=>document.documentElement.dataset.jobDisplay==="text")
 const [feedback,setFeedback]=useState(false)
 const [versionStatus,setVersionStatus]=useState("")
 const [checkingVersion,setCheckingVersion]=useState(false)
 const root=useRef(null),trigger=useRef(null),first=useRef(null)
 const avatar=session?.user?.user_metadata?.avatar_url
 const imageUrl=typeof avatar==="string"&&avatar.startsWith("https://")&&!imageFailed?avatar:null
 useEffect(()=>setImageFailed(false),[avatar])
 useEffect(()=>{
  const media=window.matchMedia("(prefers-color-scheme: dark)")
  const sync=e=>{if(!localStorage.getItem("theme")){setDark(e.matches);document.documentElement.classList.toggle("dark",e.matches)}}
  media.addEventListener("change",sync)
  return()=>media.removeEventListener("change",sync)
 },[])
 useEffect(()=>{
  if(!open)return
  first.current?.focus()
  const pointer=e=>{if(!root.current?.contains(e.target))setOpen(false)}
  const key=e=>{if(e.key==="Escape"){e.preventDefault();setOpen(false);trigger.current?.focus()}}
  document.addEventListener("pointerdown",pointer);document.addEventListener("keydown",key)
  return()=>{document.removeEventListener("pointerdown",pointer);document.removeEventListener("keydown",key)}
 },[open])
 const act=fn=>{setOpen(false);trigger.current?.focus({preventScroll:true});fn?.()}
 const groups=[
  {id:"ledger",label:"근무장부 관리",items:[
   {id:"jobs",name:"직업 관리",Icon:BriefcaseBusiness,action:onJobs,tour:"job-management"},
   {id:"rates",name:"시급 설정",Icon:Clock,action:onRates,tour:"hourly-rate"},
  ]},
  {id:"preferences",label:"환경설정",items:[
   {id:"theme",name:dark?"라이트 모드":"다크 모드",Icon:dark?Sun:Moon,action:()=>{const d=!dark;setDark(d);document.documentElement.classList.toggle("dark",d);localStorage.setItem("theme",d?"dark":"light")}},
   {id:"job-display",name:"직업명으로 표시",Icon:Type,pressed:textJobs,stayOpen:true,action:()=>{const next=!textJobs;setTextJobs(next);document.documentElement.dataset.jobDisplay=next?"text":"color";localStorage.setItem("sigub-job-display",next?"text":"color")}},
  ]},
  {id:"support",label:"정보 및 지원",items:[
   ...(onInstall?[{id:"install",name:"앱 설치",Icon:Download,action:onInstall}]:[]),
   {id:"guide",name:"사용 가이드",Icon:HelpCircle,action:()=>window.dispatchEvent(new Event("sigub-open-guide"))},
   {id:"feedback",name:"피드백 보내기",Icon:Mail,action:()=>setFeedback(true)},
  ]},
  {id:"session",label:"계정 세션",items:[
   {id:"logout",name:"로그아웃",Icon:LogOut,action:onLogout},
  ]},
 ]
 return <div ref={root} className="sigub-profile">
  <button ref={trigger} type="button" className="sigub-profile-trigger" aria-label="내 계정 및 관리" aria-expanded={open} aria-controls="sigub-profile-menu" data-tour="hamburger-menu" onClick={()=>{setOpen(v=>!v);setVersionStatus("")}}>
   <span className="sigub-avatar">{imageUrl?<img src={imageUrl} alt="" referrerPolicy="no-referrer" onError={()=>setImageFailed(true)}/>:<UserRound size={19}/>}</span>
  </button>
  {open&&<div id="sigub-profile-menu" className="sigub-profile-menu" aria-label="계정 메뉴">
   <div className="sigub-profile-identity"><strong>{username||"내 계정"}</strong>{FIXTURE_BUILD&&<small>미리보기 · 가상 계정</small>}</div>
   {groups.map((group,g)=><div key={group.id} className="sigub-profile-group" role="group" aria-label={group.label} data-group={group.id}>
    {group.items.map(({id,name,Icon,action,tour,stayOpen,pressed},i)=><button ref={g===0&&i===0?first:undefined} type="button" key={id} data-tour={tour} aria-label={pressed!==undefined?name:undefined} aria-pressed={pressed} className={id==="logout"?"sigub-profile-logout":undefined} onClick={()=>stayOpen?action():act(action)}><Icon size={17} aria-hidden="true"/><span>{name}</span>{pressed!==undefined&&<span className="job-display-state">{pressed?"켜짐":"꺼짐"}</span>}</button>)}
   </div>)}
   <div className="sigub-app-version"><p aria-label={"앱 버전 "+APP_VERSION}>현재 앱 v{APP_VERSION}</p>{!FIXTURE_BUILD&&<><button type="button" className="version-check" disabled={checkingVersion} onClick={async()=>{setCheckingVersion(true);setVersionStatus("");try{const deployed=await fetchDeployedVersion();setVersionStatus(deployed===APP_VERSION?"최신 버전입니다.":"운영 버전 v"+deployed+" · 업데이트를 확인하세요.");if(deployed!==APP_VERSION&&navigator.serviceWorker){const registration=await navigator.serviceWorker.getRegistration();await registration?.update()}}catch{setVersionStatus("운영 버전을 확인할 수 없습니다.")}finally{setCheckingVersion(false)}}}>{checkingVersion?"확인 중…":"업데이트 확인"}</button><p role="status">{versionStatus}</p></>}</div>
  </div>}
  {feedback&&<FeedbackDialog preview={FIXTURE_BUILD} onClose={()=>{setFeedback(false);trigger.current?.focus({preventScroll:true})}}/>}
 </div>
}
