import {useEffect} from "react"
import dayjs from "dayjs"
import {supabase} from "../../supabaseClient"
import {downloadCsv} from "../../utils/csv"
import {fetchHourlyRateMap} from "../../utils/rateLookup"
import {queryExportRecords} from "./reportRepository"
import {buildWorkRecordExportRows} from "./workRecordExportModel"

export function useWorkRecordExport(session,showToast){
  const userId=session?.user?.id
  useEffect(() => {
    let exporting = false
    let active=true
    const handler = async (event) => {
      if (!userId || exporting) return
      const requested=event?.detail?.month
      if(requested!=null&&(!/^\d{4}-(0[1-9]|1[0-2])$/.test(requested))){showToast("조회 월을 확인해 주세요","error");return}
      const month=requested||dayjs().format("YYYY-MM")
      const jobId=event?.detail?.jobId||"all"
      exporting=true
      try {
      const {data,error}=await queryExportRecords(supabase,userId,month,jobId)
      if(error)throw error
      if(!active)return

      let hourlyRatesMap = new Map()
      try { hourlyRatesMap = await fetchHourlyRateMap(supabase, userId, data || []) }
      catch (error) { console.error("Rate estimate unavailable", error) }

      const rows=buildWorkRecordExportRows(data||[],hourlyRatesMap)
      if(!active)return
      downloadCsv(rows, `work_records_${month.replace("-","")+(jobId==="all"?"":"_filtered")}.csv`)
      showToast("근무기록 다운로드를 요청했습니다","success")
      }catch(error){console.error("CSV export failed",error);if(active)showToast("근무기록을 내보내지 못했습니다","error")}finally{exporting=false}
    }
    window.addEventListener("export-csv", handler)
    return () => {active=false;window.removeEventListener("export-csv",handler)}
  }, [userId,showToast])

}
