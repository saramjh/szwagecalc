import {useCallback,useEffect,useRef,useState} from "react"
import dayjs from "../../utils/dayjsUtils"
import {supabase} from "../../supabaseClient"
import {queryCalendarRecords} from "./calendarRepository"

const EMPTY=[],COALESCE_MS=250,RESUME_TTL_MS=60000
export function useCalendarRecords(session,date){
 const userId=session?.user?.id,month=dayjs(date).format("YYYY-MM")
 const key=JSON.stringify([userId,month])
 const currentKey=useRef(key);currentKey.current=key
 const current=useRef(null)
 const [snapshot,setSnapshot]=useState(null)
 const [refreshFailure,setRefreshFailure]=useState(null)
 const fetchWorkRecords=useCallback(()=>current.current?.invalidate(),[])
 useEffect(()=>{
  if(!userId)return
  let active=true,inFlight=false,pending=false,timer=null,lastSuccess=-Infinity
  const valid=()=>active&&currentKey.current===key
  const clear=()=>{if(timer!==null){clearTimeout(timer);timer=null}}
  function schedule(){
   if(!valid()||inFlight||!pending||timer!==null)return
   timer=setTimeout(()=>{timer=null;read()},COALESCE_MS)
  }
  async function read(){
   if(!valid()||inFlight)return
   clear();pending=false;inFlight=true
   const requestedAt=Date.now()
   try{
    const records=await queryCalendarRecords(supabase,userId,month+"-01")
    if(valid()&&!pending){lastSuccess=Date.now();setSnapshot({userId,month,records,requestedAt});setRefreshFailure(null)}
   }catch(error){if(valid()&&!pending){setRefreshFailure({key,requestedAt});console.error("Error fetching work records:",error)}}
   finally{inFlight=false;schedule()}
  }
  const scope={userId,invalidate:()=>{if(valid()){pending=true;schedule()}},resume:()=>{
   if(valid()&&!document.hidden&&navigator.onLine!==false&&Date.now()-lastSuccess>=RESUME_TTL_MS&&!inFlight){
    pending=true;schedule()
   }
  }}
  current.current=scope
  read()
  return()=>{active=false;clear();if(current.current===scope)current.current=null}
 },[key,userId,month])
 useEffect(()=>{
  if(!userId)return
  const scope=()=>current.current?.userId===userId?current.current:null
  const refresh=()=>scope()?.invalidate()
  const resume=()=>scope()?.resume()
  // work_records is not in the production Realtime publication. Do not open
  // an unused websocket subscription. Local mutations invalidate directly;
  // foreground returns refresh stale data from another device.
  window.addEventListener("work-records-changed",refresh)
  window.addEventListener("focus",resume)
  window.addEventListener("pageshow",resume)
  window.addEventListener("online",resume)
  document.addEventListener("visibilitychange",resume)
  return()=>{
   window.removeEventListener("work-records-changed",refresh)
   window.removeEventListener("focus",resume)
   window.removeEventListener("pageshow",resume)
   window.removeEventListener("online",resume)
   document.removeEventListener("visibilitychange",resume)
  }
 },[userId])
 const own=snapshot?.userId===userId
 return {workRecords:own?snapshot?.records||EMPTY:EMPTY,loadedMonth:own?snapshot?.month||null:null,loadedAt:own?snapshot?.requestedAt??null:null,refreshFailedAt:refreshFailure?.key===key?refreshFailure.requestedAt:null,fetchWorkRecords}
}
