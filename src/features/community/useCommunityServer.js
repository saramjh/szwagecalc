import {useCallback,useEffect,useRef,useState} from "react"
import {communityRequest} from "./communityServer"
import {createUnreadPoll} from "./communityUnreadPoll"
import {COMMUNITY_SQL_QA,SERVER_COMMUNITY_ENABLED} from "../../app/runtime"
import {supabase} from "../../supabaseClient"
const QA_IDS={a:"00000000-0000-0000-0000-0000000000a1",b:"00000000-0000-0000-0000-0000000000a2",moderator:"00000000-0000-0000-0000-0000000000a3"}
const QA_CLIENTS=Object.fromEntries(Object.keys(QA_IDS).map(actor=>[actor,{rpc:async(name,args)=>{
 const response=await fetch("/__community_qa/"+actor,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,...args})})
 if(!response.ok)return {error:true}
 return response.json()
}}]))
export function getCommunityConnection(userId){
 if(COMMUNITY_SQL_QA){
  const actor=new URLSearchParams(window.location.search).get("actor")||"a"
  if(!Object.hasOwn(QA_IDS,actor))return null
  return {userId:QA_IDS[actor],qa:true,moderator:actor==="moderator",client:QA_CLIENTS[actor]}
 }
 return SERVER_COMMUNITY_ENABLED&&userId?{userId,client:supabase,qa:false}:null
}
const empty={entries:[],hasMore:false,offset:0,loading:true,error:""}
export function useCommunityPage(connection,action,args){
 const client=connection.client
 const key=JSON.stringify([connection.userId,action,args])
 const keyRef=useRef(key);keyRef.current=key
 const scope=useRef(null)
 const [state,setState]=useState({...empty,key})
 const [revision,setRevision]=useState(0)
 const read=useCallback(async(token,offset,append)=>{
  try{
   const [account,operation,params]=JSON.parse(key)
   const result=await communityRequest(client,account,operation,{...params,offset})
   if(scope.current!==token||keyRef.current!==key)return
   setState(prev=>({key,entries:append?[...new Map([...prev.entries,...result.entries].map(e=>[e.id,e])).values()]:result.entries,offset:result.offset,hasMore:result.hasMore,loading:false,error:""}))
  }catch{
   if(scope.current===token&&keyRef.current===key)setState(()=>({...empty,key,loading:false,error:"정보를 불러오지 못했습니다. 다시 시도해 주세요."}))
  }
 },[key,client])
 useEffect(()=>{
  const token={};scope.current=token;setState(prev=>prev.key===key?{...prev,loading:true,error:""}:{...empty,key});read(token,0,false)
  return()=>{if(scope.current===token)scope.current=null}
 },[read,revision,key])
 const refresh=()=>setRevision(v=>v+1)
 const visible=state.key===key?state:{...empty,key}
 const more=()=>{if(!visible.loading&&visible.hasMore&&scope.current){setState(s=>({...s,loading:true}));read(scope.current,visible.offset+30,true)}}
 const mutate=async(actionName,payload)=>{
  const token=scope.current
  const result=await communityRequest(client,connection.userId,actionName,payload)
  if(scope.current!==token||keyRef.current!==key)throw new Error("화면이 변경되었습니다.")
  // A successful post belongs at the end of a chronological detail/article
  // stream. Keep the confirmed projection visible even after a 30-row page;
  // merge by id on subsequent pagination instead of dropping the new reply.
  if(actionName==="post"&&["detail","article"].includes(action)&&result.entry){
   setState(prev=>prev.key===key&&!prev.loading?{...prev,entries:[...new Map([...prev.entries,result.entry].map(e=>[e.id,e])).values()]}:prev)
   if(visible.loading)refresh()
  }else refresh()
  return result
 }
 return {...visible,refresh,more,mutate}
}

// Invalidate the unread count only after a successful server-side read.
export const activityChanged=()=>window.dispatchEvent(new Event("sigub-community-activity"))
export function useCommunityUnread(userId,route){
 const connection=getCommunityConnection(userId)
 const client=connection?.client,account=connection?.userId
 const [state,setState]=useState({account:null,count:null})
 const controller=useRef(null),routeRef=useRef(route)
 routeRef.current=route
 useEffect(()=>{
  setState({account:null,count:null})
  if(!client||!account)return
  const poll=createUnreadPoll({account,initialRoute:routeRef.current,
   read:async()=>(await communityRequest(client,account,"activity_count")).count,
   onCount:count=>setState({account,count})})
  controller.current=poll
  return()=>{poll.stop();controller.current=null}
 },[client,account])
 useEffect(()=>{controller.current?.setRoute(route)},[route])
 return account&&state.account===account?state.count:null
}
