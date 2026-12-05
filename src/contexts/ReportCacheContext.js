import React,{createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from "react"

const ReportCacheContext=createContext()
export const useReportCache=()=>useContext(ReportCacheContext)
export const REPORT_CACHE_TTL=60000
export function ReportCacheProvider({children}){
 const cache=useRef(new Map()),epoch=useRef(0)
 const [revision,setRevision]=useState(0)
 const getCachedReport=useCallback((month,filterId)=>{
  const key=JSON.stringify([month,filterId]),entry=cache.current.get(key)
  if(!entry)return undefined
  if(Date.now()-entry.at>=REPORT_CACHE_TTL){cache.current.delete(key);return undefined}
  // LRU, bounded, nonpersistent, with stable function identities.
  cache.current.delete(key);cache.current.set(key,entry)
  return entry.data
 },[])
 const setCachedReport=useCallback((month,filterId,data)=>{
  const key=JSON.stringify([month,filterId])
  cache.current.delete(key);cache.current.set(key,{data,at:Date.now()})
  if(cache.current.size>20)cache.current.delete(cache.current.keys().next().value)
 },[])
 const clearCache=useCallback(()=>{
  cache.current.clear();epoch.current++;setRevision(epoch.current)
 },[])
 const getRevision=useCallback(()=>epoch.current,[])
 useEffect(()=>{
  window.addEventListener("work-records-changed",clearCache)
  return()=>window.removeEventListener("work-records-changed",clearCache)
 },[clearCache])
 const value=useMemo(()=>({getCachedReport,setCachedReport,clearCache,revision,getRevision}),[getCachedReport,setCachedReport,clearCache,revision,getRevision])
 return <ReportCacheContext.Provider value={value}>{children}</ReportCacheContext.Provider>
}
