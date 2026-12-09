import {useEffect,useState} from 'react'
import {supabase} from '../../supabaseClient'
import {readRecordPages} from '../records/readRecordPages'
import {premiumPersistenceEnabled} from './premiumSnapshot'
import {receiptRows} from './additionalPayments'
// Fixture-only until a dedicated indexed receipt table and access policy are migrated.
export default function useAdditionalReceipts({userId,start,end,jobId='all',enabled=true}){
 const key=JSON.stringify([userId,start,end,jobId]),[value,setValue]=useState({}),[revision,setRevision]=useState(0)
 useEffect(()=>{if(!enabled||!premiumPersistenceEnabled)return;const reload=()=>setRevision(n=>n+1);window.addEventListener('work-records-changed',reload);return()=>window.removeEventListener('work-records-changed',reload)},[enabled])
 useEffect(()=>{if(!enabled||!premiumPersistenceEnabled||!userId||!start||!end)return
  let active=true;setValue({key,revision,status:'loading'})
  readRecordPages(()=>{let q=supabase.from('work_records').select('id,date,job_id,meal_allowance,additional_payments',{count:'exact'}).eq('user_id',userId)
   if(jobId!=='all')q=q.eq('job_id',jobId)
   return q.order('date',{ascending:true}).order('id',{ascending:true})
  }).then(rows=>{if(active)setValue({key,revision,status:'ready',rows:receiptRows(rows,start,end)})}).catch(()=>{if(active)setValue({key,revision,status:'error',rows:[]})})
  return()=>{active=false}
 },[userId,start,end,jobId,key,enabled,revision])
 return value.key===key&&value.revision===revision?value:{status:'loading',rows:[]}
}
