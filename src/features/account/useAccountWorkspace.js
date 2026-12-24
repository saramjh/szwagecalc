import {useCallback,useEffect,useMemo,useRef,useState} from "react"
import {supabase} from "../../supabaseClient"
import {warmupBreakTimeCache} from "../../utils/breakTime"
import {ensureProfile,ensureDefaultJob,queryJobs,updateHourlyRate} from "./accountRepository"

const EMPTY_JOBS=[]
export function useAccountWorkspace(session,showToast){
  const user=session?.user
  const userId=user?.id
  const scope=useRef(null)
  const [profile,setProfile]=useState(null)
  const [jobState,setJobState]=useState(null)
  const [historyError,setHistoryError]=useState(null)
  const request=useRef(0)
  const currentId=useRef(userId)
  currentId.current=userId

  const fetchJobs=useCallback(async()=>{
    const token=scope.current
    if(!userId||!token||token.userId!==userId||currentId.current!==userId)return false
    const sequence=++request.current
    try{
      const jobs=await queryJobs(supabase,userId)
      if(scope.current!==token||currentId.current!==userId||sequence!==request.current)return false
      warmupBreakTimeCache(jobs)
      setJobState({userId,jobs});setHistoryError(null);return true
    }catch(error){if(scope.current===token&&sequence===request.current){setHistoryError(userId);console.error("Error fetching jobs:",error)}return false}
  },[userId])

  useEffect(()=>{
    if(!userId)return
    const token={userId}
    scope.current=token
    const isCurrent=()=>scope.current===token&&currentId.current===userId
    ensureProfile(supabase,{id:userId,email:user?.email},isCurrent).then(username=>{
      if(isCurrent())setProfile({userId,username})
    }).catch(error=>{if(isCurrent())console.error("Error initializing profile:",error)})
    // Initialization must finish before listing jobs, otherwise the new default
    // job can be absent from the first view until the next manual refresh.
    ensureDefaultJob(supabase,userId,isCurrent).catch(error=>{
      if(isCurrent())console.error("Error initializing jobs:",error)
    }).then(()=>{if(isCurrent())fetchJobs()})
    return()=>{if(scope.current===token)scope.current=null}
  },[userId,user?.email,fetchJobs])

  useEffect(()=>{if(!userId)return;window.addEventListener("sigub-payments-changed",fetchJobs);return()=>window.removeEventListener("sigub-payments-changed",fetchJobs)},[userId,fetchJobs])

  const saveHourlyRate=async(jobId,newRate,effectiveDate,{quiet=false}={})=>{
    const token=scope.current
    if(!userId||!token||token.userId!==userId||!jobId||!effectiveDate||!Number.isFinite(Number(newRate))||Number(newRate)<=0){
      showToast("시급과 적용일을 확인해주세요.","error")
      return false
    }
    const isCurrent=()=>scope.current===token&&currentId.current===userId
    try{
      await updateHourlyRate(supabase,userId,jobId,newRate,effectiveDate)
      if(!isCurrent())return false
      if(!quiet)showToast("시급을 저장했어요","success")
      fetchJobs()
      window.dispatchEvent(new Event("work-records-changed"))
      return true
    }catch(error){
      if(isCurrent()){
        console.error("Error saving hourly rate:",error)
        showToast(error?.code==="23514"?"시급 이력의 적용 기간이 겹칩니다. 기존 기록을 보존하기 위해 저장을 중단했어요.":"시급을 저장하지 못했어요. 기존 이력은 변경되지 않았습니다.","error")
      }
      return false
    }
  }
  const historyJobs=jobState?.userId===userId?jobState?.jobs||EMPTY_JOBS:EMPTY_JOBS
  const jobs=useMemo(()=>historyJobs.filter(j=>!j.is_deleted),[historyJobs])
  return {username:profile?.userId===userId?profile?.username:null,jobs,historyJobs,historyJobsReady:!!userId&&jobState?.userId===userId&&historyError!==userId,fetchJobs,saveHourlyRate}
}
