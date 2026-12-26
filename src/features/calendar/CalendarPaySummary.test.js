import React from "react"
import {render,screen,fireEvent} from "@testing-library/react"
import CalendarPaySummary from "./CalendarPaySummary"
const rows=[{id:"b",date:"2026-05-16",job_id:"job-b"},{id:"a",date:"2026-05-13",job_id:"job-a"}]
test("time-only month replaces the absent amount with a guided real review action",()=>{
 const onPendingReview=jest.fn()
 render(<CalendarPaySummary pendingTimes={rows} onPendingReview={onPendingReview}/>)
 const action=screen.getByRole("button",{name:/급여 확인 2건/})
 expect(action.getAttribute("data-context-fairy")).toBe("calendar-pay-review")
 expect(action.hasAttribute("data-fairy-pending-review")).toBe(true)
 expect(screen.queryByText("0원")).toBeNull()
 expect(screen.queryByText(/미계산/)).toBeNull()
 fireEvent.click(action)
 expect(onPendingReview).toHaveBeenCalledWith("2026-05-13","job-a")
})
test("a mixed month retains the calculated amount and drops the lead once no review is outstanding",()=>{
 const onPendingReview=jest.fn()
 const {rerender}=render(<CalendarPaySummary pendingTimes={rows} paidCount={1} totalIncome={48000} onPendingReview={onPendingReview}/>)
 expect(screen.getByText("48,000")).toBeTruthy()
 expect(screen.getByText("이달 계산된 기록 임금")).toBeTruthy()
 expect(screen.getByRole("button",{name:/급여 확인 2건/})).toBeTruthy()
 rerender(<CalendarPaySummary pendingTimes={[]} paidCount={2} totalIncome={96000} onPendingReview={onPendingReview}/>)
 expect(screen.getByText("96,000")).toBeTruthy()
 expect(screen.queryByRole("button",{name:/급여 확인/})).toBeNull()
})
test("import failure retries the same import callback, not review",()=>{
 const onImportRefresh=jest.fn(),onPendingReview=jest.fn()
 render(<CalendarPaySummary pendingTimes={rows} summaryUnavailable importFeedback="failed" onImportRefresh={onImportRefresh} onPendingReview={onPendingReview}/>)
 fireEvent.click(screen.getByRole("button",{name:"합계 다시 불러오기"}))
 expect(onImportRefresh).toHaveBeenCalled()
 expect(onPendingReview).not.toHaveBeenCalled()
})
