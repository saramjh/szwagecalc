import {useEffect,useState} from 'react'
import {supabase} from '../../supabaseClient'
import {queryPriorWorkRecords,inspectPriorWorkContext} from './priorWorkContext'
export default function usePriorWorkContext({userId,jobId,date,start,end,history,defaults,editingId,enabled,holidayFact,agreedMinutes}){
 const [revision,setRevision]=useState(0)
 useEffect(()=>{if(!enabled)return;const refresh=()=>setRevision(n=>n+1);window.addEventListener('work-records-changed',refresh);return()=>window.removeEventListener('work-records-changed',refresh)},[enabled])
 const key=JSON.stringify([userId,jobId,date,start,end,history,editingId,holidayFact,agreedMinutes,revision]),[result,setResult]=useState(null)
 useEffect(()=>{if(!enabled||!defaults||!userId||!jobId||!date)return;let active=true
  queryPriorWorkRecords(supabase,userId,jobId,date,defaults.weekStart).then(rows=>{if(active)setResult({key,value:inspectPriorWorkContext({rows,history,date,start,end,editingId,jobId,holidayFact,agreedMinutes})})}).catch(()=>{if(active)setResult({key,value:{prior:null,reason:'prior'}})})
  return()=>{active=false}
 },[key,enabled,defaults,userId,jobId,date,start,end,history,editingId,holidayFact,agreedMinutes])
 return enabled&&result?.key===key?result.value:null
}
