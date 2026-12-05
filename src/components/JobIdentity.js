import React from "react"
import {resolveJobColor,getJobChipStyle} from "../constants/JobColors"

export function JobMark({job}){
 return <i className="job-identity-mark" style={{"--job-identity-color":resolveJobColor(job.color)}} aria-hidden="true"/>
}

// A record's classification is not an action. Legacy preview modes retain
// their original presentation, and selectable controls remain buttons.
export function JobIdentity({job,legacyClassName="",variant="label"}){
 if(document.documentElement.dataset.refinement!=="v03")return <span className={legacyClassName} style={getJobChipStyle(job,true)}>{job.job_name}</span>
 return <span className={"job-identity-label"+(variant==="plain"?" job-identity-plain":"")} style={{"--job-identity-color":resolveJobColor(job.color)}}><JobMark job={job}/><span>{job.job_name}</span></span>
}
export function JobChoice({job,selected,onClick}){
 const refined=document.documentElement.dataset.refinement==="v03"
 return <button type="button" onClick={onClick} aria-pressed={selected} title={job.job_name} className={refined?"job-identity-choice":"px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 hover:scale-105 transform"} style={refined?undefined:getJobChipStyle(job,selected)}>{refined&&<JobMark job={job}/>}<span>{job.job_name}</span></button>
}
