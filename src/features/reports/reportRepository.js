import dayjs from "dayjs"
import {dateCalc} from "../../utils/dayjsUtils"

export async function fetchAnalyticsRecords(client,userId,bounds){
  if(!userId)throw new Error("Authentication required")
  const result=[],pageSize=500
  let expectedCount=null
  for(let offset=0;;offset+=pageSize){
    const {data,error,count}=await client.from("work_records").select("id,date,job_id,wage_type,daily_wage,meal_allowance,start_time,end_time,jobs(job_name,color)",{count:"exact"})
      .eq("user_id",userId).gte("date",bounds.start).lte("date",bounds.end).order("date",{ascending:true}).order("id",{ascending:true}).range(offset,offset+pageSize-1)
    if(error)throw error
    if(!Array.isArray(data))throw new Error("Unexpected records response")
    if(count!=null){if(expectedCount!==null&&expectedCount!==count)throw new Error("Record count changed during pagination; retry");expectedCount=count}
    result.push(...data)
    if(data.length<pageSize)break
  }
  if((expectedCount!==null&&expectedCount!==result.length)||new Set(result.map(r=>r.id)).size!==result.length)throw new Error("Records changed during pagination; retry")
  return result
}

export async function queryMonthlyReport(client,userId,selectedMonth,selectedJobFilterId){
  if(!userId)throw new Error("Authentication required")
    const { startDate: reportStartDate, endDate: reportEndDate } = dateCalc.getReportBoundaries(dayjs(selectedMonth).year(), dayjs(selectedMonth).month());

    let query = client.from("work_records").select("*, jobs(job_name, color)").eq("user_id", userId).gte("date", reportStartDate.format("YYYY-MM-DD")).lte("date", reportEndDate.format("YYYY-MM-DD"));

    if (selectedJobFilterId !== "all") {
      query = query.eq("job_id", selectedJobFilterId);
    }

    return query.order("date", { ascending: true });
}

export async function queryExportRecords(client,userId,month,jobId){
  if(!userId)throw new Error("Authentication required")
      const startOfMonth = dayjs(month+"-01").startOf("month").format("YYYY-MM-DD")
      const endOfMonth = dayjs(month+"-01").endOf("month").format("YYYY-MM-DD")
      
      // 근무기록과 직업정보, 휴게시간 정책 정보 함께 조회
      let query = client
        .from("work_records")
        .select("id,date,start_time,end_time,daily_wage,meal_allowance,notes,wage_type,job_id,jobs(job_name,break_time_enabled,break_time_paid,break_time_policies)")
        .eq("user_id", userId)
        .gte("date", startOfMonth)
        .lte("date", endOfMonth)
        .order("date", { ascending: true })
      if(jobId!=="all")query=query.eq("job_id",jobId)
      return query

}
