import dayjs from "dayjs"
import {queryMonthlyReport,queryExportRecords} from "./reportRepository"
import {summarizeMonthlyRecords,formatDuration} from "./monthlyReportModel"
import {buildWorkRecordExportRows} from "./workRecordExportModel"
import {buildAnalyticsExportRows} from "./analyticsExportModel"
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
 expect(rows[1]).toEqual(["2026-12-01","'=검증","22:00","06:00","98000","98000","2000","0","' @formula next"])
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
