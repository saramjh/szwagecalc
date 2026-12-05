import {getCalendarJobs} from "./CalendarJobLabels"
import {resolveJobColor} from "../../constants/JobColors"
test("deduplicates shifts by job ID, not by job name, prefers live assignment",()=>{
 const records=[{job_id:"a",jobs:{job_name:"old",color:"#ffffff"}},{job_id:"a"},{job_id:"b",jobs:{job_name:"매장",color:"#2563EB"}}]
 expect(getCalendarJobs(records,[{id:"a",job_name:"매장",color:"#087D61"}])).toEqual([{id:"a",name:"매장",color:"#087D61"},{id:"b",name:"매장",color:"#2563EB"}])
})
test("unknown or unsafe color falls back to existing palette",()=>{
 expect(resolveJobColor("var(--success-primary)")).toBe("var(--success-primary)")
 expect(resolveJobColor("url(https://example.invalid)")).toBe("var(--accent-primary)")
 expect(getCalendarJobs([{job_id:null}],[])).toEqual([{id:"unassigned",name:"직업 미설정",color:"var(--accent-primary)"}])
})
