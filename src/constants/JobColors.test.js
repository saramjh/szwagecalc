import {JOB_COLORS,jobColorKey,jobColorOwners,firstAvailableJobColor,isValidJobColor} from "./JobColors"
test("palette colors have distinct canonical identities",()=>{
 expect(new Set(JOB_COLORS.map(c=>jobColorKey(c.value))).size).toBe(JOB_COLORS.length)
})
test("aliases, case variants and missing default cannot collide",()=>{
 const jobs=[{id:"a",color:null},{id:"b",color:"#22c55e",is_deleted:true}]
 expect(jobColorOwners(jobs,"#8b5cf6").map(j=>j.id)).toEqual(["a"])
 expect(jobColorOwners(jobs,"var(--success-primary)").map(j=>j.id)).toEqual(["b"])
 expect(jobColorOwners(jobs,"#8B5CF6","a")).toEqual([])
 expect(firstAvailableJobColor(jobs)).toBe("var(--warning-primary)")
})
test("all used colors require an explicit custom choice",()=>{
 expect(firstAvailableJobColor(JOB_COLORS.map((c,i)=>({id:i,color:c.value})))).toBe("")
 expect(isValidJobColor("#001122")).toBe(true)
 expect(isValidJobColor("")).toBe(false)
 expect(isValidJobColor("url(https://example.invalid)")).toBe(false)
})
