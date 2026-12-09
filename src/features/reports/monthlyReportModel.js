import {storedWage,recordedCalculation} from "../../utils/payroll"
import {parseHHmm,getShiftDurationMinutes} from "../../utils/time"
import {premiumBreakdown} from "../payroll/premiumSnapshot"

export const formatDuration = (start_time, end_time) => {
    if (!start_time || !end_time) return '0시간 0분';
    const start = parseHHmm(start_time);
    let end = parseHHmm(end_time);
    if (!start || !end) return '0시간 0분';

    if (end.isBefore(start)) {
        end = end.add(1, "day");
    }

    const minutesTotal = end.diff(start, "minute");
    const hours = Math.floor(minutesTotal / 60);
    const minutes = minutesTotal % 60;

    let formatted = '';
    if (hours > 0) {
        formatted += `${hours}시간 `;
    }
    formatted += `${minutes}분`;

    return formatted.trim();
};

export const formatTotalHours = (totalHours) => {
    if (!Number.isFinite(totalHours) || totalHours === 0) return '0시간 0분';

    const hours = Math.floor(totalHours);
    const minutes = Math.round((totalHours - hours) * 60);

    let formatted = '';
    if (hours > 0) {
        formatted += `${hours}시간 `;
    }
    formatted += `${minutes}분`;

    return formatted.trim();
  };



// Historical reporting is a read of saved evidence, never a recalculation under
// today's job policy or rate history. Null means no reliable recorded basis.
export function recordBreakSummary(record){
 const s=recordedCalculation(record,record.job_id,record.date)
 const span=getShiftDurationMinutes(record.start_time,record.end_time)
 if(record.income_only||!s||!span||s.clock_minutes!==span||s.wage_type!==record.wage_type||
    (s.basis_job_id!=null&&s.basis_job_id!==record.job_id)||
    !Number.isFinite(s.estimated_break_minutes)||s.estimated_break_minutes<0||
    s.estimated_break_minutes>span||typeof s.policy?.break_time_paid!=="boolean"||
    (s.version===2&&!premiumBreakdown(record)))return null
 const breakMinutes=s.estimated_break_minutes,isPaid=s.policy.break_time_paid
 const rate=record.wage_type==="hourly"?s.hourly_rate:null
 if(record.wage_type==="hourly"&&(!Number.isFinite(rate)||rate<0||s.payable_minutes!==span-(isPaid?0:breakMinutes)))return null
 const breakWage=rate===null?null:Math.round(breakMinutes*rate/60)
 return {breakMinutes,isPaid,rate,breakTimePaid:isPaid?breakWage:0,wageDifference:isPaid?0:breakWage}
}

export function summarizeMonthlyRecords(records){
 let totalIncome=0,totalHours=0,totalMeal=0,totalBreak=0,totalDiff=0,unknownBreakRecords=0
 for(const record of records){
  totalIncome+=storedWage(record)
  totalMeal+=Number(record.meal_allowance||0)
  if(record.income_only)continue
  const span=getShiftDurationMinutes(record.start_time,record.end_time)
  if(!span)continue
  totalHours+=span/60
  const saved=recordBreakSummary(record)
  if(saved){totalBreak+=saved.breakMinutes;totalDiff+=saved.wageDifference??0}
  else unknownBreakRecords++
 }
 return {totalGrossIncome:totalIncome,totalWorkHours:totalHours,totalMealAllowance:totalMeal,totalBreakMinutes:totalBreak,totalWageDifference:totalDiff,unknownBreakRecords}
}

export function summarizeBreakDeductions(records){
 const groups=new Map()
 for(const record of records){
  if(record.wage_type!=="hourly")continue
  const saved=recordBreakSummary(record)
  if(!saved||saved.wageDifference<=0)continue
  const job=record.jobs
  if(!groups.has(record.job_id))groups.set(record.job_id,{jobName:job?.job_name||"알 수 없는 직업",jobColor:job?.color||"#6B7280",totalWageDifference:0,totalBreakMinutes:0,recordCount:0})
  const g=groups.get(record.job_id)
  g.totalWageDifference+=saved.wageDifference
  g.totalBreakMinutes+=saved.breakMinutes
  g.recordCount++
 }
 return [...groups.values()]
}
