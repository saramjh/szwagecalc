import { calculateHourlyWage, minimumWageForDate, storedWage, hasUnchangedWageInputs } from "./payroll"
test("one minute of work is not rounded to 0.02 hours", () => {
  expect(calculateHourlyWage("09:00", "09:01", {break_time_enabled:false}, 10320)).toBe(172)
})
test("paid and unpaid rest, numeric strings, and overnight are calculated consistently", () => {
  expect(calculateHourlyWage("20:00","01:01",{break_time_paid:false},"10320","1000")).toBe(47612)
  expect(calculateHourlyWage("09:00","18:00",{break_time_paid:true},10320,1000)).toBe(93880)
})
test("minimum wage is determined by record date, not current year", () => {
  expect(minimumWageForDate("2026-12-31")).toBe(10320)
  expect(minimumWageForDate("2027-01-01")).toBe(10700)
  expect(minimumWageForDate("2028-01-01")).toBeNull()
})
test("historical notes-only edit does not recompute stored wage", () => {
  const record={job_id:"j",date:"2026-01-01",start_time:"09:00:30",end_time:"10:00:45",wage_type:"hourly",daily_wage:"12345",meal_allowance:1000}
  const fields={jobId:"j",date:record.date,start:"09:00",end:"10:00",wageType:"hourly"}
  expect(storedWage(record)).toBe(12345)
  expect(hasUnchangedWageInputs(record,fields)).toBe(true)
  expect(hasUnchangedWageInputs(record,{...fields,end:"10:01"})).toBe(false)
})
test("fixed daily amount excludes the stored meal allowance exactly once", () => {
  const record={job_id:"j",date:"2026-01-01",start_time:"09:00",end_time:"18:00",wage_type:"daily",daily_wage:110000,meal_allowance:10000}
  expect(hasUnchangedWageInputs(record,{jobId:"j",date:record.date,start:"09:00",end:"18:00",wageType:"daily",fixedDailyWage:100000})).toBe(true)
})
test("contract-date boundary preserves old amount after same-date rate or policy edits",()=>{
 const {makeCalculationSnapshot,recordedCalculation}=require("./payroll")
 const oldPolicy={break_time_enabled:false,break_time_paid:false}
 const old=makeCalculationSnapshot({date:"2026-11-30",start:"09:00",end:"17:00",job:oldPolicy,rate:10000,rateId:"old",wageType:"hourly",baseWage:80000})
 const r={job_id:"j",date:"2026-11-30",daily_wage:80000,calculation_snapshot:old}
 const saved=recordedCalculation(r,"j","2026-11-30")
 expect(saved.hourly_rate).toBe(10000)
 expect(calculateHourlyWage("09:00","18:00",saved.policy,saved.hourly_rate)).toBe(90000)
 expect(calculateHourlyWage("09:00","17:00",oldPolicy,12000)).toBe(96000)
 expect(recordedCalculation(r,"j","2026-12-01")).toBeNull()
 expect(storedWage(r)).toBe(80000)
 expect(recordedCalculation({...r,calculation_snapshot:null},"j","2026-11-30")).toBeNull()
})

test("official minimum wage history and 2027 transition never substitutes for an input",()=>{
 const {MINIMUM_WAGE,minimumWage2027Notice}=require("./payroll")
 expect(Object.keys(MINIMUM_WAGE)).toHaveLength(11)
 expect(minimumWageForDate("2017-01-01")).toBe(6470)
 expect(minimumWageForDate("2026-02-30")).toBeNull()
 expect(minimumWageForDate("2027")).toBeNull()
 const now=new Date("2026-12-23T00:00:00Z")
 expect(minimumWage2027Notice("2026-12-31",now)).toContain("10,700원")
 expect(minimumWage2027Notice("2027-01-01",now)).toContain("자동으로 변경하지")
 expect(minimumWage2027Notice("2028-01-01",now)).toBeNull()
})
