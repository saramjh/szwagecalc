import React from "react"
import "@testing-library/jest-dom"

import {render,screen,fireEvent,waitFor} from "@testing-library/react"
import WeeklyConditionFocus from "./WeeklyConditionFocus"
import {readFactHeads,saveServerWeeklyPreference} from "../onboarding/noviceServer"
jest.mock("../../supabaseClient",()=>({supabase:{}}))
jest.mock("../onboarding/noviceServer",()=>({SERVER_NOVICE_ENABLED:true,readFactHeads:jest.fn(),saveServerWeeklyPreference:jest.fn()}))
const job={id:"job-b",job_name:"매장 B"}
beforeEach(()=>{jest.clearAllMocks();readFactHeads.mockResolvedValue({weekly:3,rest:2});saveServerWeeklyPreference.mockResolvedValue({weekly:4,preference:"on"})})
test("targeted weekly confirmation requires explicit date and value, saves a weekly fact and shared preference",async()=>{
 const close=jest.fn()
 render(<WeeklyConditionFocus job={job} userId="user" reviewDate="2026-12-23" onClose={close}/>)
 expect(screen.getByRole("button",{name:"확인하고 저장"})).toBeDisabled()
 fireEvent.click(screen.getByRole("button",{name:"추정 사용"}))
 fireEvent.change(screen.getByLabelText("확인한 조건이 시작된 날"),{target:{value:"2026-12-24"}})
 expect(screen.getByRole("button",{name:"확인하고 저장"})).toBeDisabled()
 fireEvent.change(screen.getByLabelText("확인한 조건이 시작된 날"),{target:{value:"2026-12-01"}})
 await waitFor(()=>expect(screen.getByRole("button",{name:"확인하고 저장"})).toBeEnabled())
 expect(saveServerWeeklyPreference).not.toHaveBeenCalled()
 fireEvent.click(screen.getByRole("button",{name:"확인하고 저장"}))
 await waitFor(()=>expect(close).toHaveBeenCalledTimes(1))
 expect(saveServerWeeklyPreference).toHaveBeenCalledWith({},job,"2026-12-01",{enabled:true,minHours:15},3)
})

test("contextual fairy points at the actual unresolved step, not save before date completion",async()=>{
 render(<WeeklyConditionFocus job={job} userId="user" reviewDate="2026-12-23" onClose={jest.fn()}/>)
 expect(screen.getByRole("group",{name:"주휴수당 추정 선택"})).toHaveAttribute("data-context-fairy","weekly-modal-choice")
 expect(screen.queryByLabelText("확인한 조건이 시작된 날")).toBeNull()
 fireEvent.click(screen.getByRole("button",{name:"추정 사용"}))
 expect(screen.getByLabelText("확인한 조건이 시작된 날")).toHaveAttribute("data-context-fairy","weekly-modal-date")
 const date=screen.getByLabelText("확인한 조건이 시작된 날")
 fireEvent.focus(date)
 fireEvent.change(date,{target:{value:"2026-12-01"}})
 expect(screen.getByLabelText("확인한 조건이 시작된 날")).toHaveAttribute("data-context-fairy","weekly-modal-date")
 fireEvent.blur(date)
 await waitFor(()=>expect(screen.getByRole("button",{name:"확인하고 저장"})).toHaveAttribute("data-context-fairy","weekly-modal-save"))
})

test("after saved OFF, a failed refresh retries only the read, never the choice",async()=>{
 const close=jest.fn(),fetchJobs=jest.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
 saveServerWeeklyPreference.mockResolvedValue({weekly:4,preference:"off"})
 render(<WeeklyConditionFocus job={job} userId="user" reviewDate="2026-12-23" onClose={close} fetchJobs={fetchJobs}/>)
 fireEvent.click(screen.getByRole("button",{name:"추정하지 않음"}))
 fireEvent.change(screen.getByLabelText("확인한 조건이 시작된 날"),{target:{value:"2026-12-23"}})
 await waitFor(()=>expect(screen.getByRole("button",{name:"확인하고 저장"})).toBeEnabled())
 fireEvent.click(screen.getByRole("button",{name:"확인하고 저장"}))
 await waitFor(()=>expect(screen.getByRole("button",{name:"다시 불러오기"})).toBeEnabled())
 expect(screen.getByRole("button",{name:"추정하지 않음"})).toBeDisabled()
 fireEvent.click(screen.getByRole("button",{name:"다시 불러오기"}))
 await waitFor(()=>expect(close).toHaveBeenCalledTimes(1))
 expect(saveServerWeeklyPreference).toHaveBeenCalledTimes(1);expect(fetchJobs).toHaveBeenCalledTimes(2)
})

test('an existing explicit ON is selected in the dated review and only the date is pointed to',()=>{
 render(<WeeklyConditionFocus job={{...job,weekly_estimate_preference:'on',weekly_allowance_min_hours:16}} userId="user" reviewDate="2026-12-23" onClose={jest.fn()}/>)
 expect(screen.getByRole('button',{name:'추정 사용'})).toHaveAttribute('aria-pressed','true')
 expect(screen.getByLabelText('추정에 사용할 주간 근무시간 기준 (시간)')).toHaveValue(16)
 expect(screen.getByLabelText('확인한 조건이 시작된 날')).toHaveAttribute('data-context-fairy','weekly-modal-date')
 expect(screen.getByRole('group',{name:'주휴수당 추정 선택'})).not.toHaveAttribute('data-context-fairy')
 expect(screen.getByRole('button',{name:'확인하고 저장'})).toBeDisabled()
})
