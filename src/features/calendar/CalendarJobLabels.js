import React from "react"
import {resolveJobColor} from "../../constants/JobColors"

// Distinct jobs, not distinct display strings or number of shifts.
// Prefer current settings so a color change is reflected consistently.
export function getCalendarJobs(records,jobs){
 const byId=new Map(jobs.map(j=>[j.id,j]))
 const result=new Map()
 for(const record of records){
  const key=record.job_id??"unassigned"
  if(result.has(key))continue
  const job=byId.get(key)||record.jobs
  result.set(key,{id:key,name:job?.job_name||"직업 미설정",color:resolveJobColor(job?.color)})
 }
 return [...result.values()]
}
export default function CalendarJobLabels({jobs}){
 return <div className="calendar-job-identity" aria-hidden="true" title={jobs.map(j=>j.name).join(", ")}>
  <div className="calendar-job-colors">{jobs.map(j=><i key={j.id} style={{"--job-color":j.color}} title={j.name}/>)}</div>
  <div className="calendar-job-names">
   <span className="calendar-job-first">{jobs[0]?.name}</span>
   {jobs.length>1&&<span className="calendar-job-extra">+{jobs.length-1}</span>}
  </div>
 </div>
}
