import React from "react"
import {act,render,screen,waitFor} from "@testing-library/react"
import {useCalendarRecords} from "./useCalendarRecords"
import {calendarRange} from "./calendarRepository"
const mockQuery=jest.fn(),mockRemove=jest.fn(),mockOn=jest.fn(),mockChannel=jest.fn()
jest.mock("../../supabaseClient",()=>({supabase:{channel:(...a)=>mockChannel(...a),removeChannel:(...a)=>mockRemove(...a)}}))
jest.mock("./calendarRepository",()=>({...jest.requireActual("./calendarRepository"),queryCalendarRecords:(...a)=>mockQuery(...a)}))
const A={user:{id:"a"}},B={user:{id:"b"}},dec=new Date(2026,11,1),jan=new Date(2027,0,1)
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
function Calendar({session,date}){
 const {workRecords,loadedMonth}=useCalendarRecords(session,date)
 return <output>{(loadedMonth||"-")+"|"+workRecords.map(r=>r.id).join(",")}</output>
}
beforeEach(()=>{
 for(const m of [mockQuery,mockRemove,mockOn,mockChannel])m.mockReset()
 mockChannel.mockImplementation(()=>{const c={on:(...a)=>{mockOn(...a);return c},subscribe:()=>c};return c})
})
test("three calendar months across year boundary, explicit owner scope",async()=>{
 expect(calendarRange("2026-12-01")).toEqual({start:"2026-11-01",end:"2027-01-31"})
 const q={then(resolve){resolve({data:[],error:null})}}
 for(const m of ["select","eq","gte","lte","order"])q[m]=jest.fn(()=>q)
 await jest.requireActual("./calendarRepository").queryCalendarRecords({from:()=>q},"a","2026-12-01")
 expect(q.eq).toHaveBeenCalledWith("user_id","a")
 expect(q.gte).toHaveBeenCalledWith("date","2026-11-01")
 expect(q.lte).toHaveBeenCalledWith("date","2027-01-31")
})
test("late month result cannot replace current range",async()=>{
 const old=deferred()
 mockQuery.mockImplementation((_,id,month)=>month==="2026-12-01"?old.promise:Promise.resolve([{id:"jan"}]))
 const {rerender}=render(<Calendar session={A} date={dec}/>)
 await waitFor(()=>expect(mockQuery).toHaveBeenCalledTimes(1))
 rerender(<Calendar session={A} date={jan}/>)
 await waitFor(()=>expect(screen.getByText("2027-01|jan")).toBeTruthy())
 await act(async()=>old.resolve([{id:"dec"}]))
 expect(screen.getByText("2027-01|jan")).toBeTruthy()
 expect(mockRemove).toHaveBeenCalledTimes(1)
})
test("account switch clears prior records and detaches old realtime callback",async()=>{
 const next=deferred()
 mockQuery.mockImplementation((_,id)=>id==="a"?Promise.resolve([{id:"private-a"}]):next.promise)
 const {rerender}=render(<Calendar session={A} date={dec}/>)
 await waitFor(()=>expect(screen.getByText("2026-12|private-a")).toBeTruthy())
 const oldCallback=mockOn.mock.calls[0][2]
 rerender(<Calendar session={B} date={dec}/>)
 expect(screen.getByText("-|")).toBeTruthy()
 expect(mockOn.mock.calls[1][1].filter).toBe("user_id=eq.b")
 await act(async()=>oldCallback())
 expect(mockQuery).toHaveBeenCalledTimes(2)
 await act(async()=>next.resolve([{id:"b"}]))
 expect(screen.getByText("2026-12|b")).toBeTruthy()
})
