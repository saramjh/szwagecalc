import {analyzeRecords,median,periodBounds,koreaToday} from "./statistics"
import {fetchAnalyticsRecords} from "../features/reports/reportRepository"
const row=(id,date,wage,start="09:00",end="10:00",meal=0,job="j")=>({id,date,daily_wage:wage,start_time:start,end_time:end,meal_allowance:meal,job_id:job,wage_type:"hourly",jobs:{job_name:"같은 이름"}})
test("three, six, twelve calendar months including this month; KST date",()=>{
  expect(periodBounds("3months","2026-12-03")).toEqual({start:"2026-10-01",end:"2026-12-03"})
  expect(periodBounds("6months","2026-12-03").start).toBe("2026-07-01")
  expect(periodBounds("1year","2026-12-03").start).toBe("2026-01-01")
  expect(koreaToday(new Date("2026-12-02T15:00:00Z"))).toBe("2026-12-03")
})
test("daily groups, weighted hours, numeric strings, median and empty month",()=>{
 const r=analyzeRecords([row("a","2026-10-05","10000"),row("b","2026-10-05",21000,"10:00","12:00",1000),row("c","2026-10-12",90000,"09:00","18:00"),row("d","2026-12-04",999999),row("e","2026-09-30",999999)],"3months","2026-12-03")
 expect(r.overallStats.totalIncome).toBe(121000)
 expect(r.overallStats.uniqueWorkDays).toBe(2)
 expect(r.overallStats.avgDailyIncome).toBe(60500)
 expect(r.overallStats.medianDailyIncome).toBe(60500)
 expect(r.overallStats.avgHourlyRate).toBe(10000)
 expect(r.weekdayAnalysis[1].count).toBe(2)
 expect(r.weekdayAnalysis[1].avgIncome).toBe(60500)
 expect(r.monthlyTrends.map(m=>m.income)).toEqual([121000,0,0])
 expect(r.jobAnalytics.reduce((a,j)=>a+j.totalIncome,0)).toBe(r.overallStats.totalIncome)
 expect(r.weekdayAnalysis.reduce((a,d)=>a+d.income,0)).toBe(r.overallStats.totalIncome)
})
test("median odd, even, empty and no mutation",()=>{
 const a=[100,3,10];expect(median(a)).toBe(10);expect(a).toEqual([100,3,10]);expect(median([1,9])).toBe(5);expect(median([])).toBeNull()
})
test("compare same elapsed days, not a full preceding month",()=>{
 const r=analyzeRecords([row("a","2026-11-01",10000),row("b","2026-11-30",90000),row("c","2026-12-02",20000)],"3months","2026-12-03")
 expect(r.incomeAnalysis.changePercent).toBe(100)
 expect(r.incomeAnalysis.previous).toBe(10000)
 expect(analyzeRecords([],"3months","2026-12-03").incomeAnalysis.changePercent).toBeNull()
})
test("invalid duration and missing wages not coerced into paired rate or complete-day median",()=>{
 const r=analyzeRecords([row("a","2026-12-01",10000,"25:00","10:00"),row("b","2026-12-02",null),row("c","2026-12-03",20000,"23:00","01:00")],"3months","2026-12-03")
 expect(r.overallStats.avgHourlyRate).toBe(10000)
 expect(r.overallStats.medianDailyIncome).toBe(15000)
 expect(r.overallStats.missingWages).toBe(1)
 expect(r.overallStats.missingDurations).toBe(1)
 expect(r.productivityAnalysis.bestHour).toBeNull()
})
test("page beyond first 500 rows and correct user/time scope",async()=>{
 const range=jest.fn().mockResolvedValueOnce({data:Array.from({length:500},(_,i)=>({id:String(i)})),error:null,count:501}).mockResolvedValueOnce({data:[{id:"500"}],error:null,count:501})
 const q={select:jest.fn().mockReturnThis(),eq:jest.fn().mockReturnThis(),gte:jest.fn().mockReturnThis(),lte:jest.fn().mockReturnThis(),order:jest.fn().mockReturnThis(),range}
 const db={from:jest.fn().mockReturnValue(q)}
 expect(await fetchAnalyticsRecords(db,"u",{start:"2026-01-01",end:"2026-12-03"})).toHaveLength(501)
 expect(q.eq).toHaveBeenCalledWith("user_id","u")
 expect(range.mock.calls).toEqual([[0,499],[500,999]])
})

test("skewed daily data distinguishes median from arithmetic average",()=>{
 const r=analyzeRecords([row("a","2026-12-01",10000),row("b","2026-12-02",20000),row("c","2026-12-03",90000)],"3months","2026-12-03")
 expect(r.overallStats.avgDailyIncome).toBe(40000)
 expect(r.overallStats.medianDailyIncome).toBe(20000)
})
test("same job name does not merge distinct jobs; duplicate page IDs do not double count",()=>{
 const a=row("a","2026-12-01",10000),b=row("b","2026-12-02",20000,"09:00","10:00",0,"different")
 const r=analyzeRecords([a,a,b],"3months","2026-12-03")
 expect(r.jobAnalytics).toHaveLength(2)
 expect(r.overallStats.totalRecords).toBe(2)
 expect(r.overallStats.totalIncome).toBe(30000)
})
test("incomplete or changing pagination rejects partial statistics",async()=>{
 const q={select:jest.fn().mockReturnThis(),eq:jest.fn().mockReturnThis(),gte:jest.fn().mockReturnThis(),lte:jest.fn().mockReturnThis(),order:jest.fn().mockReturnThis(),range:jest.fn().mockResolvedValue({data:[{id:1}],count:2,error:null})}
 await expect(fetchAnalyticsRecords({from:()=>q},"u",{start:"2026-01-01",end:"2026-12-03"})).rejects.toThrow("Records changed")
})
test("custom bounds are inclusive and exclude future and out-of-range records",()=>{
 const period={start:"2026-10-12",end:"2026-11-03"}
 const r=analyzeRecords([row("before","2026-10-11",999),row("first","2026-10-12",100),row("last","2026-11-03",200),row("after","2026-11-04",999)],period,"2026-12-04")
 expect(r.bounds).toEqual(period)
 expect(r.overallStats.totalIncome).toBe(300)
 expect(r.monthlyTrends.map(m=>[m.month,m.income])).toEqual([["2026-10",100],["2026-11",200]])
 expect(r.incomeAnalysis.changePercent).toBeNull()
})
test("custom date range rejects invalid/reversed/future ranges",()=>{
 for(const period of [{start:"2026-02-30",end:"2026-03-01"},{start:"2026-11-02",end:"2026-11-01"},{start:"2026-12-01",end:"2026-12-05"},{start:"2010-01-01",end:"2026-12-04"}])expect(()=>periodBounds(period,"2026-12-04")).toThrow(RangeError)
 expect(periodBounds({start:"2026-12-04",end:"2026-12-04"},"2026-12-04")).toEqual({start:"2026-12-04",end:"2026-12-04"})
})
test('income-only records count toward income, never work days, hours or average work duration',()=>{
 const r=analyzeRecords([row('work','2026-12-01',80000,'09:00','17:00'),{...row('bonus','2026-12-08',50000),income_only:true,start_time:null,end_time:null}], '3months','2026-12-09')
 expect(r.overallStats).toMatchObject({totalIncome:130000,totalHours:8,uniqueWorkDays:1,missingDurations:0})
 expect(r.monthlyTrends.at(-1).workDays).toBe(1)
 expect(r.jobAnalytics[0].workDays).toBe(1)
 expect(r.weekdayAnalysis[2].avgHours).toBe(8)
})
