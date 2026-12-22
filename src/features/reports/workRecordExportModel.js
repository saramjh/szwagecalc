import {readWeeklyPolicy} from "../../utils/weeklyPolicyEvidence"
import {paymentsForRecord,paymentTotals,paymentName} from "../payroll/additionalPayments"
import {premiumBreakdown} from "../payroll/premiumSnapshot"
import {safeCsvText} from "../../utils/csv"
import {storedWage} from "../../utils/payroll"
import {recordBreakSummary} from "./monthlyReportModel"

export function buildWorkRecordExportRows(records,hourlyRatesMap){
      const extended=records.some(r=>r.calculation_snapshot?.version===2)
      const payments=records.some(r=>Array.isArray(r.additional_payments))
      return [
        ["date","job_name","start_time","end_time","calculated_wage","stored_wage","meal_allowance","break_minutes","notes","weekly_policy_basis","weekly_minimum_hours",...(extended?["base_wage","night_premium","overtime_premium","holiday_premium","calculation_basis"]:[]),...(payments?["record_kind","additional_payments","additional_total","confirmed_additional_receipts"]:[])],
        ...records.map(r => {
          const calculatedWage=storedWage(r)
          const breakMinutes=recordBreakSummary(r)?.breakMinutes??""
          const premium=premiumBreakdown(r)
          const weekly=readWeeklyPolicy(r)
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
            safeCsvText((r.notes || "").replaceAll("\n"," ")),r.wage_type!=="hourly"||r.is_unexcused_absence?"not_applicable":weekly?(weekly.enabled?"saved_enabled":"saved_disabled"):"unknown",weekly?.minimum_hours?.toString()??"",...(extended?(premium?[premium.base,premium.nightPay,premium.overtimePay,premium.holidayPay,"saved_v2"].map(String):["","","","",r.calculation_snapshot?.version===2?"needs_review":"legacy"]):[]),...(payments?[r.income_only?"income_only":"work",safeCsvText(JSON.stringify(items.map(p=>({name:paymentName(p),amount:p.amount,receivedDate:p.receivedDate})))),String(totals.total),String(totals.received)]:[])
          ]
        })
      ]
}
