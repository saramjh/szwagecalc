import React from "react"
import {act,render,screen,waitFor} from "@testing-library/react"
import {useDailyRecords} from "./useDailyRecords"
import {useRecordRate} from "./useRecordRate"
const mockRecords=jest.fn(),mockRates=jest.fn(),mockEffective=jest.fn()
jest.mock("../../supabaseClient",()=>({supabase:{}}))
jest.mock("./recordRepository",()=>({queryDailyRecords:(...args)=>mockRecords(...args)}))
jest.mock("../../utils/rateLookup",()=>({fetchHourlyRateMap:(...args)=>mockRates(...args)}))
jest.mock("../jobs/jobRepository",()=>({queryEffectiveRate:(...args)=>mockEffective(...args)}))
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
function Day({userId,date}){
 const {dailyRecords,hourlyRatesMap}=useDailyRecords(userId,date,true)
 return <output>{dailyRecords.map(r=>r.id+":"+(hourlyRatesMap.get(r.id)||0)).join(",")||"empty"}</output>
}
function Rate({userId,jobId,date,revision=0,open=true}){
 const {rateStatus}=useRecordRate(userId,jobId,date,open,revision)
 return <output>{rateStatus.status+":"+rateStatus.rate}</output>
}
beforeEach(()=>{for(const m of [mockRecords,mockRates,mockEffective])m.mockReset()})
test("late record lookup cannot overwrite current account/date",async()=>{
 const old=deferred()
 mockRecords.mockImplementation((_,u)=>u==="a"?old.promise:Promise.resolve([{id:"b"}]))
 mockRates.mockResolvedValue(new Map([["b",12000]]))
 const {rerender}=render(<Day userId="a" date="2026-12-04"/>)
 await waitFor(()=>expect(mockRecords).toHaveBeenCalledTimes(1))
 rerender(<Day userId="b" date="2026-12-05"/>)
  expect(await screen.findByText("b:12000")).toBeTruthy()
 await act(async()=>old.resolve([{id:"private-a"}]))
 expect(screen.getByText("b:12000")).toBeTruthy()
})
test("late estimate cannot replace current record-set rate map",async()=>{
 const old=deferred()
 mockRecords.mockImplementation((_,u,date)=>Promise.resolve([{id:date}]))
 mockRates.mockImplementation((_,u,rows)=>rows[0].id==="2026-12-04"?old.promise:Promise.resolve(new Map([["2026-12-05",12000]])))
 const {rerender}=render(<Day userId="a" date="2026-12-04"/>)
 await waitFor(()=>expect(mockRates).toHaveBeenCalledTimes(1))
 rerender(<Day userId="a" date="2026-12-05"/>)
  expect(await screen.findByText("2026-12-05:12000")).toBeTruthy()
 await act(async()=>old.resolve(new Map([["2026-12-05",99999]])))
 expect(screen.getByText("2026-12-05:12000")).toBeTruthy()
})
test("selected job change discards delayed effective rate response",async()=>{
 const old=deferred()
 mockEffective.mockImplementation((_,u,j)=>j==="a"?old.promise:Promise.resolve({status:"ready",rate:12000,rateId:"b-rate"}))
 const {rerender}=render(<Rate userId="u" jobId="a" date="2026-12-05"/>)
 await waitFor(()=>expect(mockEffective).toHaveBeenCalledTimes(1))
 rerender(<Rate userId="u" jobId="b" date="2026-12-05"/>)
  expect(await screen.findByText("ready:12000")).toBeTruthy()
 await act(async()=>old.resolve({status:"ready",rate:99999,rateId:"a-rate"}))
 expect(screen.getByText("ready:12000")).toBeTruthy()
})
test("open daily list refreshes after successful mutation event",async()=>{
 mockRecords.mockResolvedValueOnce([{id:"before"}]).mockResolvedValueOnce([{id:"after"}])
 mockRates.mockResolvedValue(new Map())
 render(<Day userId="a" date="2026-12-05"/>)
  expect(await screen.findByText("before:0")).toBeTruthy()
 await act(async()=>window.dispatchEvent(new Event("work-records-changed")))
 expect(screen.getByText("after:0")).toBeTruthy()
 expect(mockRecords).toHaveBeenCalledTimes(2)
})

test("rate retry and disabled scope cannot display a stale ready rate",async()=>{
 mockEffective.mockResolvedValueOnce({status:"ready",rate:12000,rateId:"old"}).mockResolvedValueOnce({status:"ready",rate:13000,rateId:"new"})
 const props={userId:"u",jobId:"j",date:"2026-12-05"}
 const {rerender}=render(<Rate {...props}/>)
 expect(await screen.findByText("ready:12000")).toBeTruthy()
 rerender(<Rate {...props} open={false}/>)
 expect(screen.getByText("loading:0")).toBeTruthy()
 rerender(<Rate {...props} revision={1}/>)
 expect(await screen.findByText("ready:13000")).toBeTruthy()
 expect(mockEffective).toHaveBeenCalledTimes(2)
})
