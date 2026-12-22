import {premiumPersistenceEnabled} from "../payroll/premiumSnapshot"
import dayjs from "dayjs"
import {dateCalc} from "../../utils/dayjsUtils"
import {readRecordPages} from "../records/readRecordPages"

function scopedRecords(client,userId,bounds,fields,jobId="all"){
 if(!userId)throw new Error("Authentication required")
 return readRecordPages(()=>{
  let q=client.from("work_records").select(fields,{count:"exact"})
    .eq("user_id",userId).gte("date",bounds.start).lte("date",bounds.end)
  if(jobId!=="all")q=q.eq("job_id",jobId)
  return q.order("date",{ascending:true}).order("id",{ascending:true})
 })
}

export async function fetchAnalyticsRecords(client,userId,bounds){
 return scopedRecords(client,userId,bounds,"id,date,job_id,wage_type,daily_wage,meal_allowance,start_time,end_time,is_unexcused_absence,calculation_snapshot,jobs(job_name,color)"+(premiumPersistenceEnabled?",additional_payments,income_only,premium_review":""))
}

export async function queryMonthlyReport(client,userId,selectedMonth,selectedJobFilterId){
 const {startDate,endDate}=dateCalc.getReportBoundaries(dayjs(selectedMonth).year(),dayjs(selectedMonth).month())
 const first=premiumPersistenceEnabled?dayjs(selectedMonth).startOf("month").subtract(7,"day"):startDate
 const next=dayjs(selectedMonth).endOf("month").add(1,"day")
 const last=premiumPersistenceEnabled&&next.isAfter(endDate)?next:endDate
 const data=await scopedRecords(client,userId,{start:first.format("YYYY-MM-DD"),end:last.format("YYYY-MM-DD")},"*, jobs(job_name, color)",selectedJobFilterId)
 return {data,error:null}
}

export async function queryExportRecords(client,userId,month,jobId){
 const date=dayjs(month+"-01")
 const data=await scopedRecords(client,userId,{start:date.startOf("month").format("YYYY-MM-DD"),end:date.endOf("month").format("YYYY-MM-DD")},"id,date,start_time,end_time,daily_wage,meal_allowance,notes,wage_type,job_id,is_unexcused_absence,calculation_snapshot,jobs(job_name,break_time_enabled,break_time_paid,break_time_policies)"+(premiumPersistenceEnabled?",additional_payments,income_only,premium_review":""),jobId)
 return {data,error:null}
}
