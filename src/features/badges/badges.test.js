import {BADGES,METRIC_CAPS,badgeMetrics,unlockBadges,fetchBadgeRecords,careProgress} from "./badges"
const row=(id,date,extra={})=>({id,date,start_time:"23:00",end_time:"01:00",...extra})
test("excludes duplicate IDs, absence and future dates; counts records and distinct days separately",()=>{
 const a=row("1","2026-11-01"),b=row("2","2026-11-01")
 expect(badgeMetrics([a,a,b,row("3","2026-12-05"),row("4","2026-11-02",{is_unexcused_absence:true}),row("5","2026-11-03",{end_time:"23:00"}),row("6","2026-02-30")],"2026-12-04")).toEqual({records:3,days:2,weeks:2,months:1,clock:2,active_weeks:2,active_months:1,return_gap:0})
})
test("weekly and monthly continuity does not require working on every day",()=>{
 const d=["2026-10-30","2026-11-06","2026-11-13","2026-11-20","2026-12-04"]
 const m=badgeMetrics(d.map((x,i)=>row(String(i),x)),"2026-12-04")
 expect(m.weeks).toBe(4);expect(m.months).toBe(3)
 expect(unlockBadges(m,{},"2026-12-04")).toMatchObject({"weeks-4":"2026-12-04","months-3":"2026-12-04"})
})
test("earned receipts stay collected; no reward for missing data or inflated activity",()=>{
 expect(unlockBadges({records:0},{"first":"2026-10-01"},"2026-12-04")).toEqual({first:"2026-10-01"})
 expect(unlockBadges({clock:9,records:0},{},"2026-12-04")).toEqual({})
})
test("full history is owner filtered and paginated",async()=>{
 const data=Array.from({length:501},(_,i)=>row(String(i),"2026-11-01"))
 const q={select:jest.fn(()=>q),eq:jest.fn(()=>q),lte:jest.fn(()=>q),order:jest.fn(()=>q),range:jest.fn((a,b)=>Promise.resolve({data:data.slice(a,b+1),error:null}))}
 expect(await fetchBadgeRecords({from:()=>q},"owner","2026-12-04")).toHaveLength(501)
 expect(q.eq).toHaveBeenCalledWith("user_id","owner");expect(q.range).toHaveBeenCalledTimes(2)
})

test("year boundaries use Monday weeks and calendar months, independent of duplicate shifts",()=>{
 const dates=["2025-11-30","2025-12-15","2025-12-22","2025-12-29","2026-01-05"]
 const records=dates.map((d,i)=>row(String(i),d))
 const m=badgeMetrics([...records,row("extra","2025-12-29")],"2026-01-05")
 expect(m).toEqual({records:6,days:5,weeks:4,months:3,clock:6,active_weeks:5,active_months:3,return_gap:0})
})
test("malformed clock and equal clock values do not unlock time-record milestone",()=>{
 const records=[...Array.from({length:9},(_,i)=>row(String(i),"2026-11-01")),row("invalid","2026-11-02",{start_time:"24:00"}),row("equal","2026-11-03",{start_time:"01:00"}),row("missing","2026-11-03",{end_time:null})]
 const m=badgeMetrics(records,"2026-12-04")
 expect(m.clock).toBe(9)
 expect(unlockBadges(m)).not.toHaveProperty("clock-10")
 expect(unlockBadges(badgeMetrics([...records,row("valid","2026-11-04",{start_time:"23:00:00",end_time:"01:00:00"})],"2026-12-04"))).toHaveProperty("clock-10")
})
test("a later page error rejects the complete history instead of issuing partial awards",async()=>{
 const rows=Array.from({length:500},(_,i)=>row(String(i),"2026-11-01"))
 const q={select:()=>q,eq:()=>q,lte:()=>q,order:()=>q,range:jest.fn().mockResolvedValueOnce({data:rows,error:null}).mockResolvedValueOnce({data:null,error:{message:"fixture error"}})}
 await expect(fetchBadgeRecords({from:()=>q},"owner","2026-12-04")).rejects.toThrow("기록을 불러오지 못했습니다.")
 expect(q.range).toHaveBeenCalledTimes(2)
})

test("shared SQL fixture matches JS capped progress and earned record badges",()=>{
 const fs=require('fs'),path=require('path')
 const fixture=JSON.parse(fs.readFileSync(path.join(process.cwd(),'design/badge-db-fixture/parity_cases.json'),'utf8'))
 const m=badgeMetrics(fixture.rows,fixture.today),limits={records:100,days:7,weeks:4,months:3,clock:10}
 expect(Object.fromEntries(Object.entries(limits).map(([k,v])=>[k,Math.min(m[k],v)]))).toEqual(fixture.capped_metrics)
 expect(Object.keys(unlockBadges(m,{},fixture.today)).sort()).toEqual(fixture.earned)
})


test("26 unique badges and exactly the approved metric caps",()=>{
 expect(BADGES).toHaveLength(26)
 expect(new Set(BADGES.map(b=>b.id)).size).toBe(26)
 expect(METRIC_CAPS).toEqual({records:500,days:200,weeks:4,months:3,clock:100,active_weeks:26,active_months:24,return_gap:1,care_all:1})
})
test("cumulative weeks and months do not require consecutive work; exactly 30 empty dates for return",()=>{
 const short=badgeMetrics([row("1","2026-01-01"),row("2","2026-01-31")],"2026-12-04")
 expect(short.return_gap).toBe(0)
 const long=badgeMetrics([row("1","2026-01-01"),row("2","2026-02-01"),row("3","2026-04-03"),row("4","2026-04-03"),row("5","2026-05-04",{is_unexcused_absence:true})],"2026-12-04")
 expect(long).toMatchObject({records:4,days:3,active_weeks:3,active_months:3,return_gap:1,weeks:1,months:2})
 expect(unlockBadges(long,{},"2026-12-04")).toHaveProperty("return-30")
})
test("new thresholds and care award require qualifying existing receipts; keep historical awards",()=>{
 const now="2026-12-04",earned={report:now,analytics:now}
 expect(unlockBadges({records:49,days:29,clock:29,active_months:5,active_weeks:11},earned,now)).not.toHaveProperty("records-50")
 const expanded=unlockBadges({...METRIC_CAPS,report:1,analytics:1,rights:1},earned,now)
 expect(Object.keys(expanded)).toHaveLength(26)
 expect(careProgress(expanded)).toBe(1)
 expect(unlockBadges({},expanded,now)).toEqual(expanded)
 expect(unlockBadges({care_all:1},earned,now)).not.toHaveProperty("care-all")
})
