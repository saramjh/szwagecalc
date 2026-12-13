import React from "react"
import {act,render,screen,waitFor} from "@testing-library/react"
import {useMonthlyReport} from "./useMonthlyReport"
import {useWorkRecordExport} from "./useWorkRecordExport"
const mockMonthly=jest.fn(),mockExport=jest.fn(),mockRate=jest.fn(),mockDownload=jest.fn()
const mockGet=jest.fn(),mockSet=jest.fn(),mockEpoch=()=>0
jest.mock("../../supabaseClient",()=>({supabase:{}}))
jest.mock("./reportRepository",()=>({queryMonthlyReport:(...args)=>mockMonthly(...args),queryExportRecords:(...args)=>mockExport(...args)}))
jest.mock("../../contexts/ReportCacheContext",()=>({useReportCache:()=>({getCachedReport:mockGet,setCachedReport:mockSet,revision:0,getRevision:mockEpoch})}))
jest.mock("../../utils/rateLookup",()=>({fetchHourlyRateMap:(...args)=>mockRate(...args)}))
jest.mock("../../utils/csv",()=>({...jest.requireActual("../../utils/csv"),downloadCsv:(...args)=>mockDownload(...args)}))
const A={user:{id:"a"}},B={user:{id:"b"}},month=new Date(2026,11,1),jobs=[{id:"j",job_name:"검증용",break_time_enabled:false}]
const record=(id,wage)=>({id,date:"2026-12-01",job_id:"j",daily_wage:wage,meal_allowance:0,wage_type:"hourly",start_time:"09:00",end_time:"10:00",jobs:jobs[0]})
function deferred(){let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}}
function Report({session}){
 const r=useMonthlyReport({isOpen:true,selectedMonth:month,session,jobs})
 return <output>{r.loadedKey===r.reportKey?r.totalGrossIncome+"|"+(r.hourlyRatesMap.get("b")||0):"loading"}</output>
}
function Export({session,toast}){useWorkRecordExport(session,toast);return null}
beforeEach(()=>{for(const mock of [mockMonthly,mockExport,mockRate,mockDownload,mockGet,mockSet])mock.mockReset()})
test("account switch discards delayed report and rate results",async()=>{
 const oldRate=deferred()
 mockMonthly.mockImplementation(async(_,id)=>({data:[record(id,id==="a"?10000:20000)],error:null}))
 mockRate.mockImplementation((_,id)=>id==="a"?oldRate.promise:Promise.resolve(new Map([["b",20000]])))
 const {rerender}=render(<Report session={A}/>)
 await waitFor(()=>expect(mockRate).toHaveBeenCalledWith(expect.anything(),"a",expect.any(Array)))
 rerender(<Report session={B}/>)
  expect(await screen.findByText("20000|20000")).toBeTruthy()
 await act(async()=>oldRate.resolve(new Map([["b",999999]])))
 expect(screen.getByText("20000|20000")).toBeTruthy()
})
test("late monthly query cannot replace current account or enter its cache",async()=>{
 const old=deferred()
 mockMonthly.mockImplementation((_,id)=>id==="a"?old.promise:Promise.resolve({data:[record("b",20000)],error:null}))
 mockRate.mockResolvedValue(new Map())
 const {rerender}=render(<Report session={A}/>)
 await waitFor(()=>expect(mockMonthly).toHaveBeenCalledTimes(1))
 rerender(<Report session={B}/>)
  expect(await screen.findByText("20000|0")).toBeTruthy()
 await act(async()=>old.resolve({data:[record("a",999999)],error:null}))
 expect(screen.getByText("20000|0")).toBeTruthy()
 expect(mockSet.mock.calls.every(([key])=>key.startsWith("b:"))).toBe(true)
})
test("late export is discarded after account switch",async()=>{
 const old=deferred(),toast=jest.fn()
 mockExport.mockImplementation((_,id)=>id==="a"?old.promise:Promise.resolve({data:[record("b",20000)],error:null}))
 mockRate.mockResolvedValue(new Map())
 const {rerender}=render(<Export session={A} toast={toast}/>)
 await act(async()=>window.dispatchEvent(new CustomEvent("export-csv",{detail:{month:"2026-12",jobId:"all"}})))
 expect(mockExport).toHaveBeenCalledTimes(1)
 rerender(<Export session={B} toast={toast}/>)
 await act(async()=>old.resolve({data:[record("a",999999)],error:null}))
 expect(mockDownload).not.toHaveBeenCalled()
 await act(async()=>window.dispatchEvent(new CustomEvent("export-csv",{detail:{month:"2026-12",jobId:"all"}})))
 await waitFor(()=>expect(mockDownload).toHaveBeenCalledTimes(1))
 expect(mockDownload.mock.calls[0][0][1][5]).toBe("20000")
})

function ScopedReport({session,month:displayMonth,scopeJobs,ready=true}){
 const r=useMonthlyReport({isOpen:true,selectedMonth:displayMonth,session,jobs:scopeJobs,historyJobsReady:ready})
 return <><output aria-label="report state">{r.loadedKey===r.reportKey&&ready?r.selectedJobFilterId+"|"+r.totalGrossIncome:"loading"}</output>
 <button onClick={()=>r.setSelectedJobFilterId("all")}>all jobs</button>
 {r.visibleJobs.map(j=><button key={j.id} onClick={()=>r.setSelectedJobFilterId(j.id)}>{j.id}</button>)}</>
}
const scopedJobs=[{id:"j",job_name:"현재"},{id:"archived",job_name:"종료",is_deleted:true},{id:"unused",job_name:"기본 직업",is_deleted:true}]
test("monthly choices use all records, local selection performs no requery, and absent selection resets after month load",async()=>{
 const december=[record("r",10000),{...record("a",30000),job_id:"archived"}]
 const pending=deferred()
 mockMonthly.mockImplementation((_,id,m)=>m==="2026-12-01"?Promise.resolve({data:december,error:null}):pending.promise)
 mockRate.mockResolvedValue(new Map())
 const {rerender}=render(<ScopedReport session={A} month={month} scopeJobs={scopedJobs}/>)
 expect(await screen.findByText("all|40000")).toBeTruthy()
 expect(screen.queryByRole("button",{name:"unused"})).toBeNull()
 await act(async()=>screen.getByRole("button",{name:"archived"}).click())
 expect(screen.getByText("archived|30000")).toBeTruthy()
 expect(screen.getByRole("button",{name:"j"})).toBeTruthy()
 expect(mockMonthly).toHaveBeenCalledTimes(1)
 expect(mockMonthly).toHaveBeenCalledWith(expect.anything(),"a","2026-12-01","all")
 rerender(<ScopedReport session={A} month={new Date(2027,0,1)} scopeJobs={scopedJobs}/>)
 expect(screen.getByText("loading")).toBeTruthy()
 await act(async()=>pending.resolve({data:[{...record("jan",20000),date:"2027-01-02"}],error:null}))
 expect(await screen.findByText("all|20000")).toBeTruthy()
 expect(screen.queryByRole("button",{name:"archived"})).toBeNull()
 expect(mockMonthly).toHaveBeenCalledTimes(2)
})
test("a selected archived job remains selected when the next loaded month has its records",async()=>{
 mockMonthly.mockImplementation(async(_,id,m)=>({data:[{...record("r",10000),date:m,job_id:"archived"}],error:null}))
 mockRate.mockResolvedValue(new Map())
 const {rerender}=render(<ScopedReport session={A} month={month} scopeJobs={scopedJobs}/>)
 expect(await screen.findByText("all|10000")).toBeTruthy()
 await act(async()=>screen.getByRole("button",{name:"archived"}).click())
 expect(screen.getByText("archived|10000")).toBeTruthy()
 rerender(<ScopedReport session={A} month={new Date(2027,0,1)} scopeJobs={scopedJobs}/>)
 expect(await screen.findByText("archived|10000")).toBeTruthy()
 expect(mockMonthly).toHaveBeenCalledTimes(2)
})
