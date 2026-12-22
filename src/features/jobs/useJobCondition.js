import {useEffect,useRef,useState} from "react"
import {supabase} from "../../supabaseClient"
import {CONDITION_HISTORY_ENABLED,queryConditionForDate} from "./jobConditionHistory"
export function useJobCondition(userId,jobId,date,enabled){
 const key=enabled?JSON.stringify([userId,jobId,date]):null
 const scope=useRef(null)
 if(!scope.current||scope.current.key!==key)scope.current={key}
 const stamp=scope.current
 const [result,setResult]=useState(null),[revision,setRevision]=useState(0)
 useEffect(()=>{
  if(!CONDITION_HISTORY_ENABLED||!enabled)return
  const invalidate=()=>setRevision(n=>n+1)
  window.addEventListener("sigub-condition-history-changed",invalidate)
  return ()=>window.removeEventListener("sigub-condition-history-changed",invalidate)
 },[enabled])
 useEffect(()=>{
  if(!CONDITION_HISTORY_ENABLED||!enabled||!userId||!jobId||!date)return
  let live=true
  queryConditionForDate(supabase,userId,jobId,date).then(r=>{if(live)setResult({...r,stamp,revision})}).catch(()=>{if(live)setResult({status:"error",value:null,stamp,revision})})
  return ()=>{live=false}
 },[enabled,userId,jobId,date,stamp,revision])
 if(!CONDITION_HISTORY_ENABLED||!enabled)return {status:"off",value:null}
 return result?.stamp===stamp&&result.revision===revision?result:{status:"loading",value:null}
}
