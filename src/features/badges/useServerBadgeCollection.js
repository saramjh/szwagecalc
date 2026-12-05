import {useEffect,useRef,useState} from "react"
import {syncBadgeState} from "./badgeServer"
import {normalizeBadgeReceipt} from "./badgeReceipt"
import {useToast} from "../../contexts/ToastContext"
import {supabase} from "../../supabaseClient"

const EMPTY={metrics:null,receipt:normalizeBadgeReceipt({}),error:null}
const pageEvent=route=>route==="payroll"?"report":route==="analytics"?"analytics":route.startsWith("rights")?"rights":null
export function useServerBadgeCollection({enabled,userId,route}){
 const active=enabled&&!!userId
 const [state,setState]=useState(null)
 const scope=useRef(null),latestRoute=useRef(route)
 latestRoute.current=route
 const showToast=useToast()
 useEffect(()=>{
  if(!active)return
  const session={userId,closed:false,queue:Promise.resolve(),state:EMPTY,initialized:false,pendingSave:false,pendingRefresh:false,pendingAck:false,events:new Set()}
  scope.current=session
  setState({userId,...EMPTY})
  const valid=()=>!session.closed&&scope.current===session
  const submit=(options={})=>{
   const action=options.action||"refresh",event=options.pageEvent||null
   if(!valid())return
   if(action==="refresh"&&!event&&session.pendingRefresh)return
   if(event&&(session.events.has(event)||session.state.receipt.earned[event]))return
   if(action==="ack"&&session.pendingAck)return
   if(action==="refresh"&&!event)session.pendingRefresh=true
   if(event)session.events.add(event)
   if(action==="ack")session.pendingAck=true
   session.queue=session.queue.then(async()=>{
    if(!valid())return
    // Reset refresh coalescing at start so a save during an in-flight scan triggers a follow-up.
    if(action==="refresh"&&!event)session.pendingRefresh=false
    try{
     const result=await syncBadgeState(supabase,userId,options)
     if(!valid())return
     const next={receipt:result.receipt,metrics:result.metrics||session.state.metrics,error:null}
     session.state=next
     setState({userId,...next})
     if((session.initialized||session.pendingSave||event)&&result.newly.length)showToast("새로운 뱃지 획득","achievement",{badges:result.newly,onOpen:()=>window.dispatchEvent(new CustomEvent("sigub-route",{detail:"badges"}))})
     if(action==="refresh"){session.initialized=true;session.pendingSave=false}
    }catch{
     if(valid()){session.state={...session.state,error:"뱃지 정보를 동기화하지 못했습니다."};setState({userId,...session.state})}
    }finally{
     if(event)session.events.delete(event)
     if(action==="ack")session.pendingAck=false
    }
   })
  }
  session.submit=submit
  const refresh=()=>submit()
  const saved=()=>{session.pendingSave=true;refresh()}
  const refreshOnVisible=()=>{if(document.visibilityState==="visible")refresh()}
  window.addEventListener("work-records-changed",refresh)
  window.addEventListener("sigub-badge-record-saved",saved)
  document.addEventListener("visibilitychange",refreshOnVisible)
  refresh()
  const initialEvent=pageEvent(latestRoute.current)
  if(initialEvent)submit({pageEvent:initialEvent})
  return()=>{
   session.closed=true
   window.removeEventListener("work-records-changed",refresh)
   window.removeEventListener("sigub-badge-record-saved",saved)
   document.removeEventListener("visibilitychange",refreshOnVisible)
   window.dispatchEvent(new Event("sigub-clear-achievement-toast"))
   if(scope.current===session)scope.current=null
  }
 },[active,userId,showToast])
 useEffect(()=>{
  const event=pageEvent(route)
  if(active&&event&&scope.current?.userId===userId)scope.current.submit({pageEvent:event})
 },[active,userId,route])
 useEffect(()=>{
  if(active&&route==="badges"&&state?.userId===userId&&!state.error&&state.receipt.unseen.length&&scope.current?.userId===userId)
   scope.current.submit({action:"ack",seenIds:state.receipt.unseen})
 },[active,userId,route,state])
 const visible=active&&state?.userId===userId?state:EMPTY
 const send=options=>{if(active&&scope.current?.userId===userId)scope.current.submit(options)}
 return {...visible,active,equip:id=>send({action:"equip",badge:id}),retry:()=>send({pageEvent:pageEvent(route)})}
}
