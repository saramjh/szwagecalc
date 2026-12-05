import React from "react"
import {act,render,renderHook} from "@testing-library/react"
import {ReportCacheProvider,useReportCache,REPORT_CACHE_TTL} from "./ReportCacheContext"
test("cache writes do not change consumer function identities or render again",()=>{
 let renders=0,cache
 function Consumer(){cache=useReportCache();renders++;return null}
 render(<ReportCacheProvider><Consumer/></ReportCacheProvider>)
 const original=cache.getCachedReport
 act(()=>cache.setCachedReport("a:2026-12","all",[1]))
 expect(cache.getCachedReport("a:2026-12","all")).toEqual([1])
 expect(cache.getCachedReport("b:2026-12","all")).toBeUndefined()
 expect(cache.getCachedReport).toBe(original)
 expect(renders).toBe(1)
 act(()=>window.dispatchEvent(new Event("work-records-changed")))
 expect(cache.revision).toBe(1);expect(cache.getRevision()).toBe(1)
 expect(cache.getCachedReport("a:2026-12","all")).toBeUndefined()
 expect(cache.getCachedReport).toBe(original)
})
test("cache expires and evicts least recently used entries",()=>{
 jest.useFakeTimers()
 try{
  const {result}=renderHook(()=>useReportCache(),{wrapper:ReportCacheProvider})
  const c=result.current
  for(let i=0;i<20;i++)c.setCachedReport("a:"+i,"all",[i])
  expect(c.getCachedReport("a:0","all")).toEqual([0])
  c.setCachedReport("a:20","all",[20])
  expect(c.getCachedReport("a:1","all")).toBeUndefined()
  expect(c.getCachedReport("a:0","all")).toEqual([0])
  jest.advanceTimersByTime(REPORT_CACHE_TTL)
  expect(c.getCachedReport("a:0","all")).toBeUndefined()
 }finally{jest.useRealTimers()}
})
