import {useEffect,useState} from 'react'
import {supabase} from '../../supabaseClient'
import {queryPriorWorkRecords,suggestPriorWorkContext} from './priorWorkContext'
export default function usePriorWorkContext({userId,jobId,date,start,end,history,defaults,editingId,enabled,holidayFact}){
 const key=JSON.stringify([userId,jobId,date,start,end,history,editingId,holidayFact]),[result,setResult]=useState(null)
 useEffect(()=>{if(!enabled||!defaults||!userId||!jobId||!date)return;let active=true
  queryPriorWorkRecords(supabase,userId,jobId,date,defaults.weekStart).then(rows=>{if(active)setResult({key,value:suggestPriorWorkContext({rows,history,date,start,end,editingId,jobId,holidayFact})})}).catch(()=>{if(active)setResult({key,value:null})})
  return()=>{active=false}
 },[key,enabled,defaults,userId,jobId,date,start,end,history,editingId,holidayFact])
 return result?.key===key?result.value:null
}
