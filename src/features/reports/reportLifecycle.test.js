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
 await waitFor(()=>expect(screen.getByText("20000|20000")).toBeTruthy())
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
 await waitFor(()=>expect(screen.getByText("20000|0")).toBeTruthy())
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
