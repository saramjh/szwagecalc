import {useEffect,useState} from "react"
import {supabase} from "../../supabaseClient"
import {queryEffectiveRate} from "../jobs/jobRepository"

export function useRecordRate(userId,jobId,date,isOpen,revision=0){
  const key=[userId,jobId,date,revision].join("|")
  const [result,setResult]=useState(null)
  useEffect(()=>{
    if(!isOpen||!userId||!jobId||!date)return
    let active=true
    setResult(null)
    queryEffectiveRate(supabase,userId,jobId,date).then(rate=>{
      if(active)setResult({key,...rate})
    }).catch(error=>{
      if(active){setResult({key,status:"error",rate:0,rateId:null});console.error("Rate lookup failed",error)}
    })
    return()=>{active=false}
  },[userId,jobId,date,isOpen,key])
  const rateStatus=isOpen&&result?.key===key?result:{key,status:"loading",rateId:null,rate:0}
  return {rateKey:key,rateStatus,hourlyRateForDate:rateStatus.rate}
}
