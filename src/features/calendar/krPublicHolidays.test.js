import {getKrPublicHoliday,publicHolidayCoverage} from "./krPublicHolidays"
test("2026 labour and constitution holidays are date scoped",()=>{
 expect(getKrPublicHoliday("2025-05-01")).toBeNull()
 expect(getKrPublicHoliday("2025-07-17")).toBeNull()
 expect(getKrPublicHoliday("2026-05-01").name).toBe("노동절")
 expect(getKrPublicHoliday("2026-07-17").name).toBe("제헌절")
})
test("substitutes, election days, combined dates and holidays",()=>{
 expect(getKrPublicHoliday("2025-01-27").name).toBe("임시공휴일")
 expect(getKrPublicHoliday("2025-06-03").name).toContain("대통령선거")
 expect(getKrPublicHoliday("2025-05-05").name).toContain("부처님오신날")
 expect(getKrPublicHoliday("2026-06-03").name).toBe("전국동시지방선거")
 expect(getKrPublicHoliday("2026-12-25").name).toBe("성탄절")
 expect(getKrPublicHoliday("2027-12-27").shortName).toBe("대체휴일")
 expect(getKrPublicHoliday("2027-07-19").name).toContain("제헌절")
 expect(getKrPublicHoliday("2027-06-07")).toBeNull()
})
test("unknown years and invalid dates do not fabricate facts",()=>{
 expect(publicHolidayCoverage("2028")).toBe(false)
 expect(publicHolidayCoverage("2026")).toBe(true)
 expect(getKrPublicHoliday("2028-01-01")).toBeNull()
 expect(getKrPublicHoliday("2026-2-17")).toBeNull()
 expect(getKrPublicHoliday("2026-02-30")).toBeNull()
 expect(getKrPublicHoliday("2026-12-24")).toBeNull()
})
test("annual named-date counts; Sundays already styled separately by weekday",()=>{
 const counts=[2025,2026,2027].map(year=>{let n=0;for(let m=1;m<=12;m++)for(let d=1;d<=31;d++){if(getKrPublicHoliday(year+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0")))n++}return n})
 expect(counts).toEqual([19,22,24])
})

test("long holiday annotations preserve semantic pieces and official accessible names",()=>{
 expect(getKrPublicHoliday("2027-05-13")).toMatchObject({name:"부처님오신날",labelParts:["부처님","오신날"]})
 expect(getKrPublicHoliday("2025-01-27").labelParts).toEqual(["임시","공휴일"])
 expect(getKrPublicHoliday("2025-05-05").labelParts).toEqual(["어린이날","외"])
 expect(getKrPublicHoliday("2027-12-27").labelParts).toEqual(["대체","휴일"])
 expect(getKrPublicHoliday("2026-12-25").labelParts).toEqual(["성탄절"])
})
