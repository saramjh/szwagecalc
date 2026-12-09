import {buildWorkShareModel,shareText,SHARE_WIDTH,SHARE_HEIGHT} from "./workShareModel"
test("share allowlist contains aggregate achievement only, never identifying detail",()=>{
 const stats={bounds:{start:"2026-12-01",end:"2026-12-09"},overallStats:{uniqueWorkDays:3,totalRecords:4,totalHours:24.5,missingDurations:1,totalIncome:1234567},jobAnalytics:[{jobName:"PRIVATE_JOB"}],records:[{date:"2026-12-02",owner:"PRIVATE_OWNER"}]}
 const m=buildWorkShareModel(stats)
 expect(m).toEqual({periodDays:9,recordDays:3,recordCount:4,duration:"24시간 30분",missingDuration:true,coverage:1/3})
 expect(JSON.stringify(m)+shareText(m)).not.toMatch(/PRIVATE|1234567|2026-/)
 expect([SHARE_WIDTH,SHARE_HEIGHT]).toEqual([1080,1350])
})
test("all missing duration does not manufacture a zero-hour result",()=>{
 expect(buildWorkShareModel({bounds:{start:"2026-12-01",end:"2026-12-01"},overallStats:{uniqueWorkDays:1,totalRecords:1,totalHours:0,missingDurations:1}}).duration).toBe("—")
})
