import React,{useEffect,useState,useRef} from "react"
import {ArrowLeft,Check,Lock,ChevronRight,Award} from "lucide-react"
import AchievementSeal from "./AchievementSeal"
import {normalizeBadgeReceipt,addBadgeAwards,setRepresentativeBadge} from "./badgeReceipt"
import {BADGES,badgeMetrics,unlockBadges,fetchBadgeRecords} from "./badges"
import {useToast} from "../../contexts/ToastContext"
import {FIXTURE_BUILD,SERVER_BADGES_ENABLED} from "../../app/runtime"
import {useServerBadgeCollection} from "./useServerBadgeCollection"
import {supabase} from "../../supabaseClient"

const empty=()=>normalizeBadgeReceipt({})
const EMPTY_RECEIPT=empty()
function load(key){
 try{return normalizeBadgeReceipt(JSON.parse(localStorage.getItem(key)||"{}"))}catch{return empty()}
}
const openArchive=()=>window.dispatchEvent(new CustomEvent("sigub-route",{detail:"badges"}))
// Preview-only account/scenario receipt. Do not save raw records or demo activity.
function useFixtureBadgeCollection({enabled,userId,route}){
 const scenario=new URLSearchParams(window.location.search).get("scenario")||"normal"
 const active=enabled&&!!userId&&scenario!=="demo"&&document.documentElement.dataset.demo!=="true"
 const key="sigub-preview-badges-v1:"+scenario+":"+userId
 const [state,setState]=useState(()=>({key,metrics:null,receipt:active?load(key):empty(),error:null}))
 const [refresh,setRefresh]=useState(0)
 const showToast=useToast()
 const initialized=useRef(false),pendingSave=useRef(false)
 const receipt=useRef(active?load(key):empty())
 useEffect(()=>{if(!active)return;window.dispatchEvent(new Event("sigub-clear-achievement-toast"));initialized.current=false;pendingSave.current=false;receipt.current=active?load(key):empty();setState({key,metrics:null,receipt:receipt.current,error:null});return()=>window.dispatchEvent(new Event("sigub-clear-achievement-toast"))},[key,active])
 useEffect(()=>{
  if(!active)return
  const update=()=>setRefresh(n=>n+1)
  const saved=()=>{pendingSave.current=true}
  window.addEventListener("sigub-badge-record-saved",saved)
  window.addEventListener("work-records-changed",update)
  return()=>{window.removeEventListener("work-records-changed",update);window.removeEventListener("sigub-badge-record-saved",saved)}
 },[active])
 useEffect(()=>{
  if(!active)return
  const activity=route==="payroll"?"report":route==="analytics"?"analytics":route.startsWith("rights")?"rights":null
  if(activity&&!receipt.current.activity[activity]){
   const current={...receipt.current,activity:{...receipt.current.activity,[activity]:1}}
   const {receipt:next,newly}=addBadgeAwards(current,unlockBadges(current.activity,current.earned))
   receipt.current=next
   try{localStorage.setItem(key,JSON.stringify(next))}catch{}
   setState(s=>({...s,receipt:next}))
   if(newly.length)showToast("새로운 뱃지 획득","achievement",{badges:newly,onOpen:openArchive})

  }
 },[active,key,route,showToast])
 useEffect(()=>{
  if(!active)return
  let canceled=false
  // Initial silent baseline; successful mutations recheck history. No month/route scans.
  fetchBadgeRecords(supabase,userId).then(records=>{
   if(canceled)return
   const metrics=badgeMetrics(records)
   const current=receipt.current
   const {receipt:next,newly}=addBadgeAwards(current,unlockBadges({...metrics,...current.activity},current.earned))
   receipt.current=next
   if((initialized.current||pendingSave.current)&&newly.length)showToast("새로운 뱃지 획득","achievement",{badges:newly,onOpen:openArchive})
   initialized.current=true;pendingSave.current=false
   try{localStorage.setItem(key,JSON.stringify(receipt.current))}catch{}
   setState({key,metrics,receipt:receipt.current,error:null})
  }).catch(e=>{if(!canceled)setState(s=>({...s,error:e.message}))})
  return()=>{canceled=true}
 },[active,key,userId,refresh,showToast])
 useEffect(()=>{
  if(!active||route!=="badges"||state.key!==key||!state.receipt.unseen.length)return
  const next={...receipt.current,unseen:[]}
  receipt.current=next
  try{localStorage.setItem(key,JSON.stringify(next))}catch{}
  setState(s=>({...s,receipt:next}))
 },[active,key,route,state.key,state.receipt.unseen])
 const visible=active&&state.key===key?state:{metrics:null,receipt:EMPTY_RECEIPT,error:null}
 const equip=id=>{
  if(!active||state.key!==key)return
  const next=setRepresentativeBadge(receipt.current,id)
  if(next===receipt.current)return
  receipt.current=next
  try{localStorage.setItem(key,JSON.stringify(next))}catch{}
  setState(s=>({...s,receipt:next}))
 }
 return {...visible,active,equip,retry:()=>setRefresh(n=>n+1)}

}


export function useBadgeCollection({enabled,userId,route}){
 const fixture=useFixtureBadgeCollection({enabled:enabled&&FIXTURE_BUILD,userId,route})
 const server=useServerBadgeCollection({enabled:enabled&&SERVER_BADGES_ENABLED,userId,route})
 return SERVER_BADGES_ENABLED?server:fixture
}

export default function BadgeCollection({collection,navigate}){
 const {receipt,metrics,error,retry,equip}=collection
 const earned=receipt.earned,values={report:0,analytics:0,rights:0,...(metrics||{}),...receipt.activity}
 const count=BADGES.filter(b=>earned[b.id]).length
 const groups=[...new Set(BADGES.map(b=>b.group))]
 const [filter,setFilter]=useState("all")
 return <section className="v03-route-page achievements-page">
  <button className="achievement-back" onClick={()=>navigate("calendar")}><ArrowLeft size={16}/>캘린더</button>
  <header className="achievement-masthead"><div><span>시급이요 / 나의 기록</span><h1>기록의 발자취<span>.</span></h1><p>많이 일하는 것보다, 나를 위해 기록하는 습관.</p></div></header>
  <div className="achievement-overview"><div><span>수집한 뱃지</span><strong>{count}<small> / {BADGES.length}</small></strong></div><div><div className="achievement-track" role="progressbar" aria-label="뱃지 수집 진행률" aria-valuemin={0} aria-valuemax={BADGES.length} aria-valuenow={count}><i style={{width:count/BADGES.length*100+"%"}}/></div><p>{receipt.equipped?"대표 뱃지는 내 프로필에 표시됩니다.":"획득한 뱃지를 프로필에 장착할 수 있습니다."}</p></div></div>
  <div className="achievement-filter" role="group" aria-label="뱃지 보기">{[["all","전체"],["earned","획득"],["locked","미획득"]].map(([key,label])=><button key={key} type="button" aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label}</button>)}</div>
  {error?<p role="alert">{error} <button onClick={retry}>다시 시도</button></p>:!metrics?<p role="status">전체 근무기록을 확인하고 있습니다.</p>:null}
  {groups.map(group=>{
   const badges=BADGES.filter(b=>b.group===group&&(filter==="all"||(filter==="earned"?!!earned[b.id]:!earned[b.id])))
   return badges.length>0&&<section className="achievement-group" key={group}><h2>{group}</h2><div className="achievement-grid">{badges.map(b=>{
    const done=!!earned[b.id],value=values[b.metric],progress=value==null?null:Math.min(value,b.target)
    return <div key={b.id} className="achievement-item" data-badge={b.id} data-earned={done}><AchievementSeal badge={b} earned={done}/><div><h3>{b.title}</h3><p>{b.description}</p><div className="achievement-meta">{done?<><Check size={13}/>획득 완료</>:progress==null?"확인 중":<><Lock size={12}/>{progress} / {b.target}</>}</div>{done&&<button type="button" className="achievement-equip" aria-pressed={receipt.equipped===b.id} onClick={()=>equip(receipt.equipped===b.id?null:b.id)}>{receipt.equipped===b.id?"대표 뱃지 · 해제":"대표 뱃지로 장착"}</button>}{!done&&progress!=null&&b.target>1&&<div className="achievement-small-track"><i style={{width:progress/b.target*100+"%"}}/></div>}</div></div>
   })}</div></section>
  })}
  {filter==="earned"&&!count&&<p className="achievement-empty">첫 기록을 남기면 첫 뱃지를 모을 수 있어요.</p>}
  {filter==="locked"&&count===BADGES.length&&<p className="achievement-empty">모든 뱃지를 모았습니다.</p>}
  <div className="achievement-footnote"><p>{FIXTURE_BUILD?"인큐베이터 · 가상 데이터. 획득 상태는 이 브라우저에 저장됩니다.":"획득 상태는 내 계정에 저장됩니다."} 휴일이나 휴식에 따른 불이익은 없습니다. 획득 후 기록을 수정해도 수집한 뱃지는 유지됩니다.</p><button onClick={()=>navigate("calendar")}>근무장부로 돌아가기 <ChevronRight size={16}/></button></div>
 </section>
}

// Compact private discovery entry below the existing calendar/weekly content.
export function AchievementEntry({collection,onOpen}){
 if(!collection.active)return null
 const {receipt,metrics}=collection
 const count=Object.keys(receipt.earned).length
 const featured=BADGES.find(b=>b.id===receipt.equipped)
 const values={...metrics,...receipt.activity}
 const next=metrics&&BADGES.filter(b=>!receipt.earned[b.id]&&b.target>1).sort((a,b)=>(values[b.metric]||0)/b.target-(values[a.metric]||0)/a.target)[0]
 return <button type="button" className="achievement-entry" onClick={onOpen}>
  {featured?<AchievementSeal badge={featured} earned compact/>:<Award size={24} strokeWidth={1.5} aria-hidden="true"/>}
  <span className="achievement-entry-info"><strong>나의 기록 발자취</strong><small>{count} / {BADGES.length} 수집{next?" · 다음 목표: "+next.title:""}</small><span className="achievement-entry-track" aria-hidden="true"><i style={{width:count/BADGES.length*100+"%"}}/></span></span>
  {receipt.unseen.length>0&&<span className="achievement-unread-label">새 뱃지 {receipt.unseen.length}</span>}<ChevronRight size={18} aria-hidden="true"/>
 </button>
}
