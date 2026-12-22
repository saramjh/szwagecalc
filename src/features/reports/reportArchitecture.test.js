import dayjs from "dayjs"
import {queryMonthlyReport,queryExportRecords} from "./reportRepository"
import {summarizeMonthlyRecords,summarizeBreakDeductions,recordBreakSummary,formatDuration} from "./monthlyReportModel"
import {buildWorkRecordExportRows} from "./workRecordExportModel"
import {buildAnalyticsExportRows} from "./analyticsExportModel"
import {makeCalculationSnapshot} from "../../utils/payroll"
import {analyzeRecords} from "../../utils/statistics"

function database(){
 const q={then(resolve){resolve({data:[],error:null,count:0})}}
 for(const m of ["select","eq","gte","lte","order","range"])q[m]=jest.fn(()=>q)
 return {client:{from:jest.fn(()=>q)},q}
}
test("report includes boundary weeks, export only selected month, both scoped to account and job",async()=>{
 let {client,q}=database()
 await queryMonthlyReport(client,"u","2026-12-01","j")
 expect(client.from).toHaveBeenCalledWith("work_records")
 expect(q.eq.mock.calls).toEqual([["user_id","u"],["job_id","j"]])
 expect(q.gte).toHaveBeenCalledWith("date","2026-11-30")
 expect(q.lte).toHaveBeenCalledWith("date","2027-01-03")
 ;({client,q}=database())
 await queryExportRecords(client,"u","2026-12","all")
 expect(q.eq.mock.calls).toEqual([["user_id","u"]])
 expect(q.gte).toHaveBeenCalledWith("date","2026-12-01")
 expect(q.lte).toHaveBeenCalledWith("date","2026-12-31")
 await expect(queryExportRecords(client,null,"2026-12","all")).rejects.toThrow("Authentication required")
})
const job={id:"j",job_name:"=검증",break_time_enabled:false,break_time_paid:false}
const record={id:"r",date:"2026-12-01",job_id:"j",wage_type:"hourly",daily_wage:98000,meal_allowance:2000,start_time:"22:00",end_time:"06:00",notes:" @formula\nnext",jobs:job}
test("monthly derived values retain stored wage, overnight hours and meal",()=>{
 const s=summarizeMonthlyRecords([record],new Map([["j",job]]),new Map([["r",12000]]))
 expect(s.totalGrossIncome).toBe(98000)
 expect(s.totalWorkHours).toBe(8)
 expect(s.totalMealAllowance).toBe(2000)
 expect(formatDuration("22:00","06:00")).toBe("8시간 0분")
})
test("export retains recorded and calculated amounts and protects free text",()=>{
 const rows=buildWorkRecordExportRows([record],new Map([["r",12000]]))
 expect(rows[1]).toEqual(["2026-12-01","'=검증","22:00","06:00","98000","98000","2000","","' @formula next","unknown",""])
 expect(buildWorkRecordExportRows([record],new Map())[1][4]).toBe("98000")
})
test("analytics CSV is deterministic given generation time",()=>{
 const stats=analyzeRecords([record],"3months","2026-12-05")
 const rows=buildAnalyticsExportRows({...stats,periodLabel:"최근 3개월",generatedAt:dayjs("2026-12-05T12:00:00")})
 expect(rows[0]).toEqual(["시급이요 통계 리포트","최근 3개월"])
 expect(rows[1]).toEqual(["조회 기간","2026-10-01","2026-12-05"])
 expect(rows[2]).toEqual(["생성일","2026-12-05 12:00"])
 expect(rows.find(row=>row[0]==="총 수입")[1]).toBe("98,000원")
})

test("historical rest, deduction, and CSV use saved calculation even if job and rate changed",()=>{
 const old={...job,break_time_enabled:true,break_time_paid:false,break_time_policies:[{minHours:0,maxHours:24,breakMinutes:60}]}
 const updated={...old,break_time_policies:[{minHours:0,maxHours:24,breakMinutes:30}],break_time_paid:true}
 const r={...record,start_time:"09:00",end_time:"18:00",meal_allowance:0,daily_wage:96000,jobs:updated}
 r.calculation_snapshot=makeCalculationSnapshot({date:r.date,start:r.start_time,end:r.end_time,job:old,rate:12000,wageType:"hourly",baseWage:96000})
 expect(recordBreakSummary(r)).toMatchObject({breakMinutes:60,rate:12000,isPaid:false,wageDifference:12000})
 expect(summarizeMonthlyRecords([r,record],new Map([["j",updated]]),new Map([["r",20000]]))).toMatchObject({totalBreakMinutes:60,totalWageDifference:12000,unknownBreakRecords:1})
 expect(summarizeBreakDeductions([r])).toEqual([expect.objectContaining({totalBreakMinutes:60,totalWageDifference:12000})])
 expect(buildWorkRecordExportRows([r],new Map([["r",20000]]))[1].slice(4,8)).toEqual(["96000","96000","0","60"])
 expect(recordBreakSummary({...r,calculation_snapshot:{...r.calculation_snapshot,basis_date:"2026-11-30"}})).toBeNull()
 expect(recordBreakSummary({...r,income_only:true})).toBeNull()
})
test("paid saved rest is not counted as wage deduction",()=>{
 const paid={...job,break_time_enabled:true,break_time_paid:true,break_time_policies:[{minHours:0,maxHours:24,breakMinutes:60}]}
 const r={...record,meal_allowance:0,daily_wage:96000,calculation_snapshot:makeCalculationSnapshot({date:record.date,start:record.start_time,end:record.end_time,job:paid,rate:12000,wageType:"hourly",baseWage:96000})}
 expect(recordBreakSummary(r)).toMatchObject({breakMinutes:60,isPaid:true,breakTimePaid:12000,wageDifference:0})
 expect(summarizeBreakDeductions([r])).toEqual([])
})
