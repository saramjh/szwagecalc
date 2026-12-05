import {analyzeRecords} from "../../utils/statistics"
import {buildLedgerInsights} from "./buildLedgerInsights"
const rows=[
 {id:"1",date:"2026-12-01",job_id:"a",jobs:{job_name:"카페"},start_time:"09:00",end_time:"15:00",daily_wage:72000,meal_allowance:0},
 {id:"2",date:"2026-12-01",job_id:"b",jobs:{job_name:"매장"},start_time:"23:00",end_time:"01:00",daily_wage:24000,meal_allowance:0},
 {id:"3",date:"2026-12-02",job_id:"a",jobs:{job_name:"카페"},start_time:"09:00",end_time:"17:00",daily_wage:96000,meal_allowance:0},
 {id:"4",date:"2026-12-03",job_id:"a",jobs:{job_name:"카페"},start_time:"09:00",end_time:"15:00",daily_wage:72000,meal_allowance:0},
 {id:"5",date:"2026-11-01",job_id:"a",jobs:{job_name:"카페"},start_time:"09:00",end_time:"15:00",daily_wage:72000,meal_allowance:0}
]
const build=r=>buildLedgerInsights(analyzeRecords(r,"3months","2026-12-04"),r)
test("observed income, multiple jobs, overnight, duration and streak insights",()=>{
 const m=Object.fromEntries(build(rows).map(x=>[x.id,x.value]))
 expect(m.multi).toBe("1일");expect(m.overnight).toBe("1건");expect(m.longest).toBe("8시간");expect(m.streak).toBe("3일");expect(m.concentration).toBe("93%");expect(m.month).toBe("+266.7%");expect(m.weekday).toBeUndefined()
})
test("empty and incomplete data do not create fabricated comparisons",()=>{expect(build([])).toEqual([]);const m=build([{...rows[0],daily_wage:null}]);expect(m.some(x=>x.id==="quality")).toBe(true);expect(m.some(x=>["month","concentration","weekday"].includes(x.id))).toBe(false)})
