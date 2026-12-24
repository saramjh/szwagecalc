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

test("explicit OFF does not turn a pending wage into a weekly pay guide",()=>{
 const orig={status:"disabled",allowanceAmount:0,weekStart:"2026-11-30",weekEnd:"2026-12-06"}
 const off={id:"a",weekly_allowance_enabled:false,weekly_estimate_preference:"off"}
 expect(pendingWeeklyProgress(orig,[night],"a",undefined,undefined,off)).toBe(orig)
 const dated=(date,id)=>id==="a"?{version:1,source:"confirmed_job_fact",revision:1,effective_date:"2026-11-28",enabled:false,minimum_hours:15}:null
 expect(pendingWeeklyProgress(orig,[night],"a",undefined,undefined,{...off,weekly_allowance_enabled:true,weekly_estimate_preference:null},dated)).toBe(orig)
 const on={...off,weekly_allowance_enabled:true,weekly_estimate_preference:"on"}
 expect(pendingWeeklyProgress(orig,[night],"a",undefined,undefined,on)).toMatchObject({status:"unknown",reviewKind:"payroll"})
})

test("current OFF is a guide preference even with earlier confirmed ON; partial active historical estimate withheld without lead",()=>{
 const orig={status:"estimated",allowanceAmount:80000,eligible:true,weekStart:"2026-11-30",weekEnd:"2026-12-06",totalWorkHours:16}
 const off={id:"a",weekly_allowance_enabled:false,weekly_estimate_preference:"off"}
 const dated=()=>({version:1,source:"confirmed_job_fact",revision:1,effective_date:"2026-11-28",enabled:true,minimum_hours:15})
 expect(pendingWeeklyProgress(orig,[night],"a",undefined,undefined,off,dated)).toMatchObject({status:"excluded",allowanceAmount:null,eligible:null})
 expect(orig.allowanceAmount).toBe(80000)
 expect(pendingWeeklyProgress(orig,[],"a",undefined,undefined,off,dated)).toBe(orig)
})

test.each([false,true,null])("untouched legacy default %s does not suppress unconfirmed pending wage",legacy=>{
 const orig={status:"empty",weekStart:"2026-11-30",weekEnd:"2026-12-06"}
 expect(pendingWeeklyProgress(orig,[night],"a",undefined,undefined,{id:"a",weekly_allowance_enabled:legacy,weekly_estimate_preference:null})).toMatchObject({status:"unknown",reviewKind:"payroll"})
})
