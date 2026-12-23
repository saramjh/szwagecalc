import {pendingTouchesWeek,pendingMonthAllowance,pendingWeeklyProgress} from "./pendingWeekImpact"
const night={job_id:"a",date:"2026-11-29",start:"22:00",minutes:360}
test("overnight crosses both ISO week boundary and job scope",()=>{
 expect(pendingTouchesWeek([night],"a","2026-11-23","2026-11-29")).toBe(true)
 expect(pendingTouchesWeek([night],"a","2026-11-30","2026-12-06")).toBe(true)
 expect(pendingTouchesWeek([night],"b","2026-11-30","2026-12-06")).toBe(false)
 expect(pendingTouchesWeek([night],"a","2026-12-07","2026-12-13")).toBe(false)
 expect(pendingMonthAllowance([night],"2026-12","a")).toBe(true)
 expect(pendingMonthAllowance([night],"2026-12","b")).toBe(false)
})
test("holds only affected estimate, original object and unaffected job intact",()=>{
 const orig={weekStart:"2026-11-30",weekEnd:"2026-12-06",eligible:true,status:"eligible",allowanceAmount:80000,totalWorkHours:18}
 expect(pendingWeeklyProgress(orig,[night],"a")).toMatchObject({status:"unknown",eligible:false,allowanceAmount:0,totalWorkHours:18,pendingTime:true})
 expect(pendingWeeklyProgress(orig,[night],"b")).toBe(orig)
 expect(pendingWeeklyProgress(orig,[],"a")).toBe(orig)
 expect(orig.allowanceAmount).toBe(80000)
})
