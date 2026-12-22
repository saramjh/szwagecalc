import {analyzeRecords} from "../../utils/statistics"
import {buildAnalyticsExportRows} from "./analyticsExportModel"
import {buildLedgerInsights} from "./buildLedgerInsights"
import {formatTotalHours} from "./monthlyReportModel"
import {fetchAnalyticsRecords} from "./reportRepository"
const period={start:"2026-12-01",end:"2026-12-31"}
const analyze=rows=>analyzeRecords(rows,period,"2026-12-31")
const rec=(id,date,job="a",w=72000)=>({date,id,wage_type:"hourly",job_id:job,start_time:"12:00",end_time:"18:00",daily_wage:w,meal_allowance:0,jobs:{job_name:job}})
const abs={id:"abs",date:"2026-12-02",job_id:"b",wage_type:"daily",start_time:null,end_time:null,daily_wage:0,meal_allowance:0,is_unexcused_absence:true}
test("fetches real database absence flag in live V1 or fixture V2",async()=>{
 const q={range:jest.fn().mockResolvedValue({data:[abs],error:null,count:1})}
 for(const name of ["select","eq","gte","lte","order"])q[name]=jest.fn().mockReturnValue(q)
 expect(await fetchAnalyticsRecords({from:()=>q},"u",period)).toEqual([abs])
 expect(q.select.mock.calls[0][0].split(",")).toContain("is_unexcused_absence")
})
test("explicit absence is not work, missing time, or a continuous shift sequence",()=>{
 const rows=[rec("a","2026-12-01"),abs,rec("c","2026-12-03")]
 const out=analyze(rows)
 expect(out.overallStats).toMatchObject({totalIncome:144000,uniqueWorkDays:2,totalRecords:2,avgDailyIncome:72000,completeDays:2,missingDurations:0,absences:1,conflictingAbsences:0})
 expect(out.productivityAnalysis.maxStreak).toBe(1)
 expect(out.jobAnalytics.map(x=>x.jobId)).toEqual(["a"])
 const csv=buildAnalyticsExportRows({...out,periodLabel:"test"})
 expect(csv.find(x=>x[0]==="근무일수")).toEqual(["근무일수","2일"])
 expect(csv.find(x=>x[0]==="집계 제외")).toEqual(["집계 제외","결근 1건","내용이 충돌하는 결근 0건"])
})
test("one actual job and one absence, contradictory absence, or income-only job are not two jobs worked",()=>{
 const rows=[rec("a","2026-12-02"),abs,{...rec("bad","2026-12-02","c"),is_unexcused_absence:true},{...rec("income","2026-12-02","d",50000),income_only:true,start_time:null,end_time:null}]
 const stats=analyze(rows)
 expect(stats.overallStats).toMatchObject({totalIncome:122000,totalHours:6,uniqueWorkDays:1,totalRecords:2,absences:1,conflictingAbsences:1,missingDurations:0})
 expect(buildLedgerInsights(stats,rows).find(x=>x.id==="multi")).toBeUndefined()
})
test("CSV reports partial and missing coverage without misleading zero",()=>{
 const rows=[rec("a","2026-12-01"),rec("b","2026-12-02","a",null)]
 const csv=buildAnalyticsExportRows({...analyze(rows),periodLabel:"test"})
 expect(csv.find(x=>x[0]==="총 수입")).toBeUndefined()
 expect(csv.find(x=>x[0]==="확인 가능한 기록 임금 합계")).toEqual(["확인 가능한 기록 임금 합계","72,000원"])
 expect(csv.find(x=>x[0]==="임금 집계 범위")).toEqual(["임금 집계 범위","1/2건","임금 누락 1건","시간 누락 0건"])
 const empty=buildAnalyticsExportRows({...analyze([rows[1]]),periodLabel:"test"})
 expect(empty.find(x=>x[0]==="확인 가능한 기록 임금 합계")[1]).toBe("")
})
test("month summary carries a rounded minute into hours",()=>{
 const rows=[{...rec("a","2026-12-01"),start_time:"12:00:00",end_time:"12:59:45"}]
 expect(formatTotalHours(analyze(rows).overallStats.totalHours)).toBe("1시간 0분")
})
