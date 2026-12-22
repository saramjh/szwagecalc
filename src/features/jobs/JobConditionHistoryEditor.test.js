import React from "react"
import {fireEvent,render,screen,waitFor} from "@testing-library/react"
import JobConditionHistoryEditor from "./JobConditionHistoryEditor"
const mockRpc=jest.fn()
const mockSelect=jest.fn()
jest.mock("../../supabaseClient",()=>({supabase:{from:()=>({select:()=>mockSelect()}),rpc:(...args)=>mockRpc(...args)}}))
const setup=async()=>{
 render(<JobConditionHistoryEditor userId="owner" jobId="job"/>)
 await waitFor(()=>expect(mockSelect).toHaveBeenCalledTimes(1))
 fireEvent.change(screen.getByLabelText("적용 시작일"),{target:{value:"2026-12-22"}})
 fireEvent.change(screen.getByLabelText("휴게와 급여"),{target:{value:"none"}})
 fireEvent.change(screen.getByLabelText("주휴수당 장부 추정"),{target:{value:"estimate"}})
 fireEvent.change(screen.getByLabelText("주간 추정 기준 (시간)"),{target:{value:"15"}})
}
beforeEach(()=>{
 mockRpc.mockReset();mockSelect.mockReset()
 const q={eq:()=>q,order:()=>q,limit:async()=>({data:[],error:null})}
 mockSelect.mockReturnValue(q)
})
test("neutral initial form and incomplete conditions cannot issue a write",async()=>{
 render(<JobConditionHistoryEditor userId="owner" jobId="job"/>)
 await waitFor(()=>expect(mockSelect).toHaveBeenCalledTimes(1))
 expect(screen.getByLabelText("휴게와 급여").value).toBe("")
 expect(screen.getByLabelText("주휴수당 장부 추정").value).toBe("")
 expect(screen.getByRole("button",{name:"변경 내용 확인"}).disabled).toBe(true)
 expect(mockRpc).not.toHaveBeenCalled()
})
test("input, review, then explicit effective-date save exactly once",async()=>{
 mockRpc.mockResolvedValue({data:1,error:null})
 await setup()
 fireEvent.click(screen.getByRole("button",{name:"변경 내용 확인"}))
 expect(screen.getByRole("status").textContent).toContain("2026-12-22")
 expect(mockRpc).not.toHaveBeenCalled()
 fireEvent.click(screen.getByRole("button",{name:"적용일 확인하고 저장"}))
 await waitFor(()=>expect(screen.getByRole("status").textContent).toContain("기존 근무기록은 바꾸지 않았어요"))
 expect(mockRpc).toHaveBeenCalledTimes(1)
 expect(mockRpc.mock.calls[0][1]).toMatchObject({p_expected_revision:0,p_effective:"2026-12-22",p_break_enabled:false,p_weekly_enabled:true})
})
test("another session wins, old draft cannot silently retry",async()=>{
 mockRpc.mockResolvedValue({data:null,error:{code:"40001"}})
 await setup()
 fireEvent.click(screen.getByRole("button",{name:"변경 내용 확인"}))
 fireEvent.click(screen.getByRole("button",{name:"적용일 확인하고 저장"}))
 await waitFor(()=>expect(screen.getByRole("status").textContent).toContain("다른 곳에서 설정이 바뀌었어요"))
 expect(screen.getByRole("button",{name:"변경 내용 확인"}).disabled).toBe(true)
 expect(screen.getByLabelText("적용 시작일").value).toBe("2026-12-22")
 expect(mockRpc).toHaveBeenCalledTimes(1)
})
