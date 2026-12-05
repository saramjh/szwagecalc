import {safeCsvText} from "../../utils/csv"
import {calculateHourlyWage,storedWage} from "../../utils/payroll"
import {calculateWorkAndBreakTime} from "../../utils/breakTime"

export function buildWorkRecordExportRows(records,hourlyRatesMap){
      return [
        ["date","job_name","start_time","end_time","calculated_wage","stored_wage","meal_allowance","break_minutes","notes"],
        ...records.map(r => {
          let calculatedWage = r.daily_wage || 0
          let breakMinutes = 0
          
          // 시급제인 경우 휴게시간 정책을 반영한 실시간 계산
          if (r.wage_type === "hourly" && r.start_time && r.end_time && r.jobs) {
            const actualHourlyRate = hourlyRatesMap.get(r.id) || 0
            if (actualHourlyRate > 0) {
              const workAndBreakTime = calculateWorkAndBreakTime(r.start_time, r.end_time, r.jobs)
              breakMinutes = workAndBreakTime.breakTime.breakMinutes
              
              calculatedWage = calculateHourlyWage(r.start_time, r.end_time, r.jobs, actualHourlyRate, r.meal_allowance) ?? storedWage(r)
            }
          }
          
          return [
            r.date,
            safeCsvText(r.jobs?.job_name || ""),
            r.start_time || "",
            r.end_time || "",
            calculatedWage.toString(),
            (r.daily_wage || 0).toString(),
            (r.meal_allowance || 0).toString(),
            breakMinutes.toString(),
            safeCsvText((r.notes || "").replaceAll("\n"," "))
          ]
        })
      ]
}
