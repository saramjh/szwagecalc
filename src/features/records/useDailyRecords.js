import {useCallback,useEffect,useRef,useState} from "react"
import {supabase} from "../../supabaseClient"
import {fetchHourlyRateMap} from "../../utils/rateLookup"
import {queryDailyRecords} from "./recordRepository"

const EMPTY=[]
const EMPTY_RATES=new Map()
export function useDailyRecords(userId,date,isOpen){
  const key=JSON.stringify([userId,date])
  const current=useRef(key)
  current.current=key
  const active=useRef(null)
  const sequence=useRef(0)
  const [snapshot,setSnapshot]=useState(null)
  const [rates,setRates]=useState(null)
  const fetchDailyRecords=useCallback(async()=>{
    const token=active.current
    if(!token||!userId||!date||current.current!==key)return
    const request=++sequence.current
    try{
      const records=await queryDailyRecords(supabase,userId,date)
      if(active.current===token&&current.current===key&&sequence.current===request)setSnapshot({key,records})
    }catch(error){if(active.current===token&&current.current===key)console.error("Error fetching daily records:",error)}
  },[userId,date,key])
  useEffect(()=>{
    if(!isOpen)return
    const token={}
    active.current=token
    fetchDailyRecords()
    window.addEventListener("work-records-changed",fetchDailyRecords)
    return()=>{window.removeEventListener("work-records-changed",fetchDailyRecords);if(active.current===token)active.current=null}
  },[isOpen,fetchDailyRecords])
  const dailyRecords=snapshot?.key===key?snapshot.records:EMPTY
  useEffect(()=>{
    if(!isOpen||!userId||!dailyRecords.length)return
    let valid=true
    fetchHourlyRateMap(supabase,userId,dailyRecords).then(map=>{
      if(valid)setRates({key,records:dailyRecords,map})
    }).catch(error=>{if(valid){setRates({key,records:dailyRecords,map:EMPTY_RATES});console.error("Rate estimate unavailable",error)}})
    return()=>{valid=false}
  },[isOpen,userId,key,dailyRecords])
  const hourlyRatesMap=rates?.key===key&&rates.records===dailyRecords?rates.map:EMPTY_RATES
  return {dailyRecords,hourlyRatesMap,fetchDailyRecords}
}
