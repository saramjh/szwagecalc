import {useCallback,useEffect,useRef,useState} from "react"
import dayjs from "../../utils/dayjsUtils"
import {supabase} from "../../supabaseClient"
import {queryCalendarRecords} from "./calendarRepository"

const EMPTY=[]
export function useCalendarRecords(session,date){
  const userId=session?.user?.id
  const month=dayjs(date).format("YYYY-MM")
  const key=JSON.stringify([userId,month])
  const currentKey=useRef(key)
  currentKey.current=key
  const generation=useRef(0)
  const active=useRef(false)
  const [snapshot,setSnapshot]=useState(null)
  const fetchWorkRecords=useCallback(async()=>{
    if(!userId||!active.current||currentKey.current!==key)return
    const sequence=++generation.current
    try{
      const records=await queryCalendarRecords(supabase,userId,month+"-01")
      if(active.current&&currentKey.current===key&&generation.current===sequence)setSnapshot({userId,month,records})
    }catch(error){
      if(active.current&&currentKey.current===key&&generation.current===sequence)console.error("Error fetching work records:",error)
    }
  },[userId,month,key])
  useEffect(()=>{
    active.current=true
    if(!userId)return()=>{active.current=false}
    fetchWorkRecords()
    // Realtime supports a single equality filter. Keep owner scope on the
    // subscription; every refresh applies the existing three-month bounds.
    const channel=supabase.channel("work_records_"+userId+"_"+month)
      .on("postgres_changes",{event:"*",schema:"public",table:"work_records",filter:"user_id=eq."+userId},fetchWorkRecords).subscribe()
    window.addEventListener("work-records-changed",fetchWorkRecords)
    return()=>{
      active.current=false
      window.removeEventListener("work-records-changed",fetchWorkRecords)
      try{Promise.resolve(supabase.removeChannel(channel)).catch(()=>{})}catch{}
    }
  },[userId,month,fetchWorkRecords])
  const own=snapshot?.userId===userId
  return {workRecords:own?snapshot?.records||EMPTY:EMPTY,loadedMonth:own?snapshot?.month||null:null,fetchWorkRecords}
}
