import dayjs from "../../utils/dayjsUtils"

export function calendarRange(month){
  const date=dayjs(month)
  return {start:date.subtract(1,"month").startOf("month").format("YYYY-MM-DD"),end:date.add(1,"month").endOf("month").format("YYYY-MM-DD")}
}

export async function queryCalendarRecords(client,userId,month){
  if(!userId)throw Error("Authentication required")
  const {start,end}=calendarRange(month)
  const {data,error}=await client.from("work_records").select("*, jobs(job_name, color)")
    .eq("user_id",userId).gte("date",start).lte("date",end).order("date",{ascending:false})
  if(error)throw error
  return Array.isArray(data)?data:[]
}
