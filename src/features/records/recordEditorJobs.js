// Archived jobs are visible only for editing their own existing record.
export function recordEditorJobs(activeJobs,historyJobs,record){
 const active=(activeJobs||[]).filter(j=>!j.is_deleted)
 if(!record)return active
 const original=(historyJobs||[]).find(j=>j.id===record.job_id)
 if(original?.is_deleted)return [original]
 // Missing historical identity must not be silently reassigned.
 if(!active.some(j=>j.id===record.job_id))return []
 return active
}
