import React from "react"
import {render,screen,fireEvent} from "@testing-library/react"
import WeeklyIncome from "./WeeklyIncome"
import dayjs from "../../utils/dayjsUtils"
import {monthWeeks,weeklyIncomeData} from "./WeeklyIncome"
test("month weeks cover every date including boundary Sundays and Saturdays",()=>{
 for(const date of ["2026-02-01","2026-05-01","2026-12-01"]){
  const weeks=monthWeeks(date)
  expect(weeks[0].day()).toBe(0)
  expect(weeks[0].isAfter(dayjs(date).startOf("month"))).toBe(false)
  expect(weeks[weeks.length-1].add(6,"day").isBefore(dayjs(date).endOf("month"),"day")).toBe(false)
  expect(weeks.length).toBeGreaterThanOrEqual(4);expect(weeks.length).toBeLessThanOrEqual(6)
 }
})
test("week includes adjacent month records, multiple jobs and no unrelated days",()=>{
 const rows=[{date:"2026-11-29",daily_wage:10000},{date:"2026-12-04",daily_wage:22000},{date:"2026-12-04",daily_wage:3000},{date:"2026-12-06",daily_wage:90000}]
 const result=weeklyIncomeData(rows,dayjs("2026-11-29"))
 expect(result.map(d=>d.total)).toEqual([10000,0,0,0,0,25000,0])
})

test("unpriced week uses existing section as a guide and restores chart after explicit wage",()=>{
 const onPendingReview=jest.fn(),pending={id:"p",job_id:"job-b",date:"2026-11-02",start:"09:00",end:"13:00",minutes:240}
 const props={month:"2026-11-01",records:[],jobs:[],pendingTimes:[pending],pendingFollowup:{date:pending.date,count:1,hasRate:false},onPendingReview}
 const {rerender}=render(<WeeklyIncome {...props}/>)
 expect(screen.queryByLabelText("일별 기록 임금")).toBeNull()
 expect(screen.getByText("시간만 남긴 근무 1건, 4시간.")).toBeTruthy()
 expect(screen.queryByText("0원")).toBeNull()
 fireEvent.click(screen.getByRole("button",{name:/급여 확인/}))
 expect(onPendingReview).toHaveBeenCalledWith(pending.date,"job-b")
 rerender(<WeeklyIncome {...props} pendingTimes={[]} pendingFollowup={null} records={[{id:"paid",date:pending.date,daily_wage:48000}]} />)
 expect(screen.getAllByRole("button",{name:/기록 임금/})).toHaveLength(7)
 expect(screen.getByText("48,000원")).toBeTruthy()
 expect(screen.queryByRole("button",{name:/급여 확인/})).toBeNull()
})

test("paid chart stays visible, existing missing-pay line is the only lead",()=>{
 const onPendingReview=jest.fn(),pending={id:"p",job_id:"job-b",date:"2026-11-02",start:"09:00",end:"13:00",minutes:240}
 render(<WeeklyIncome month="2026-11-01" records={[{id:"paid",date:"2026-11-02",daily_wage:48000}]} jobs={[]} pendingTimes={[pending]} pendingFollowup={{date:pending.date,jobId:pending.job_id,count:1,hasRate:false}} onPendingReview={onPendingReview}/>)
 expect(screen.getByLabelText("일별 기록 임금")).toBeTruthy()
 const action=screen.getByRole("button",{name:/급여 확인 1건 \(합계 제외\)/})
 fireEvent.click(action)
 expect(onPendingReview).toHaveBeenCalledWith(pending.date,"job-b")
 expect(screen.getAllByRole("button",{name:/^급여 확인 1건/})).toHaveLength(1)
})

test("each unpriced row directly opens its own job and day without a separate guide",()=>{
 const onPendingReview=jest.fn()
 const jobs=[{id:"a",job_name:"카페"},{id:"b",job_name:"편의점"}]
 const pendingTimes=[{id:"p1",job_id:"a",date:"2026-11-02",start:"09:00",end:"13:00",minutes:240},{id:"p2",job_id:"b",date:"2026-11-03",start:"09:00",end:"12:00",minutes:180}]
 render(<WeeklyIncome month="2026-11-01" records={[]} jobs={jobs} pendingTimes={pendingTimes} onPendingReview={onPendingReview}/>)
 fireEvent.click(screen.getByRole("button",{name:/편의점.*급여 확인/}))
 expect(onPendingReview).toHaveBeenLastCalledWith("2026-11-03","b")
 fireEvent.click(screen.getByRole("button",{name:/카페.*급여 확인/}))
 expect(onPendingReview).toHaveBeenLastCalledWith("2026-11-02","a")
 expect(screen.getAllByRole("button",{name:/급여 확인/})).toHaveLength(2)
})
