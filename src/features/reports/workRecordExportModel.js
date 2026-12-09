import {paymentsForRecord,paymentTotals,extraBeyondMeal,paymentName} from "../payroll/additionalPayments"
import {premiumBreakdown} from "../payroll/premiumSnapshot"
import {safeCsvText} from "../../utils/csv"
import {calculateHourlyWage,storedWage} from "../../utils/payroll"
import {calculateWorkAndBreakTime} from "../../utils/breakTime"

export function buildWorkRecordExportRows(records,hourlyRatesMap){
      const extended=records.some(r=>r.calculation_snapshot?.version===2)
      const payments=records.some(r=>Array.isArray(r.additional_payments))
      return [
        ["date","job_name","start_time","end_time","calculated_wage","stored_wage","meal_allowance","break_minutes","notes",...(extended?["base_wage","night_premium","overtime_premium","holiday_premium","calculation_basis"]:[]),...(payments?["record_kind","additional_payments","additional_total","confirmed_additional_receipts"]:[])],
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
          
          const premium=premiumBreakdown(r)
          if(r.calculation_snapshot?.version===2){calculatedWage=premium?premium.total+Number(r.meal_allowance||0)+extraBeyondMeal(r):storedWage(r);breakMinutes=premium?premium.inputs.breakMinutes:0}
          if(Array.isArray(r.additional_payments))calculatedWage=storedWage(r)
          const items=paymentsForRecord(r),totals=paymentTotals(items)
          return [
            r.date,
            safeCsvText(r.jobs?.job_name || ""),
            r.start_time || "",
            r.end_time || "",
            calculatedWage.toString(),
            (r.daily_wage || 0).toString(),
            (r.meal_allowance || 0).toString(),
            breakMinutes.toString(),
            safeCsvText((r.notes || "").replaceAll("\n"," ")),...(extended?(premium?[premium.base,premium.nightPay,premium.overtimePay,premium.holidayPay,"saved_v2"].map(String):["","","","",r.calculation_snapshot?.version===2?"needs_review":"legacy"]):[]),...(payments?[r.income_only?"income_only":"work",safeCsvText(JSON.stringify(items.map(p=>({name:paymentName(p),amount:p.amount,receivedDate:p.receivedDate})))),String(totals.total),String(totals.received)]:[])
          ]
        })
      ]
}
