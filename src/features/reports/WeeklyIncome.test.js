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
