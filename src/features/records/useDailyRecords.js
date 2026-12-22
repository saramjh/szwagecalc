import {useCallback,useEffect,useRef,useState} from "react"
import {supabase} from "../../supabaseClient"
import {queryDailyRecords} from "./recordRepository"

const EMPTY=[]
export function useDailyRecords(userId,date,isOpen){
  const key=JSON.stringify([userId,date])
  const current=useRef(key)
  current.current=key
  const active=useRef(null)
  const sequence=useRef(0)
  const [snapshot,setSnapshot]=useState(null)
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
  return {dailyRecords,fetchDailyRecords}
}
