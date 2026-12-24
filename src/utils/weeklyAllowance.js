import dayjs from "./dayjsUtils"
import {pendingWeeklyProgress} from "../features/reports/pendingWeekImpact"
import {extraBeyondMeal} from "../features/payroll/additionalPayments"
import {premiumBreakdown} from "../features/payroll/premiumSnapshot"
import {weeklyEvidence,weeklyEstimateRequested} from "./weeklyPolicyEvidence"
import {recordedBreakBasis} from "./payroll"
import {getShiftBreakForCalculation} from "./breakTime"
import {CONDITION_HISTORY_ENABLED} from "../features/jobs/jobConditionHistory"

// This is only the old estimate under today's settings, never historic evidence.
function legacyReference(records,job,absenceDates){
  if(CONDITION_HISTORY_ENABLED||job.weekly_allowance_enabled!==true||absenceDates.size)return null
  const rows=records.filter(r=>r.job_id===job.id&&r.wage_type==="hourly"&&!r.income_only&&!r.is_unexcused_absence)
  const minimum=Number(job.weekly_allowance_min_hours??15)
  if(!rows.length||!(minimum>0&&minimum<=168))return null
  const dates=new Set(),ranges=[]
  let hours=0,wage=0
  const minutes=value=>{
    const m=/^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value??"")
    return m&&Number(m[1])<24&&Number(m[2])<60?Number(m[1])*60+Number(m[2]):NaN
  }
  for(const row of rows){
    if(row.calculation_snapshot!=null)return null
    const start=minutes(row.start_time),end=minutes(row.end_time),amount=Number(row.daily_wage)-Number(row.meal_allowance??0)-extraBeyondMeal(row)
    const date=dayjs(row.date),span=(end-start+1440)%1440
    const breakResult=getShiftBreakForCalculation(span,{...job,...row.jobs})
    if(!date.isValid()||date.format("YYYY-MM-DD")!==row.date||!span||!Number.isFinite(amount)||amount<=0||!breakResult)return null
    const point=date.startOf("day").valueOf()+start*60000,finish=point+span*60000
    if(ranges.some(([a,b])=>point<b&&finish>a))return null
    ranges.push([point,finish]);dates.add(row.date);hours+=(span-breakResult.breakMinutes)/60;wage+=amount
  }
  if(hours<minimum)return null
  return Math.round(hours/dates.size*Math.round(wage/hours))
}

/**
 * 주휴수당 계산 로직
 * @param {Array} weeklyRecords - 한 주간의 근무 기록들
 * @param {Object} job - 직업 정보
 * @returns {Object} { eligible, totalWorkHours, averageHourlyRate, allowanceAmount, workDays }
 */
// An absence is attendance evidence, not a wage type. Do not let conflicting
// legacy rows turn into a definite exclusion or a definite allowance.
export function absenceHasWorkEvidence(row) {
  return !!(row.is_unexcused_absence && (row.start_time || row.end_time || row.income_only ||
    Number(row.daily_wage ?? 0) !== 0 || Number(row.meal_allowance ?? 0) !== 0 ||
    row.calculation_snapshot))
}

export function attendanceForJob(records, jobId) {
  const workedDates = new Set()
  const absenceDates = new Set()
  const conflictDates = new Set()
  for (const row of records) {
    if (row.job_id !== jobId) continue
    if (row.is_unexcused_absence) {
      absenceDates.add(row.date)
      if (absenceHasWorkEvidence(row)) conflictDates.add(row.date)
    } else if (!row.income_only && (row.start_time || row.end_time)) {
      workedDates.add(row.date)
    }
  }
  for (const date of absenceDates) if (workedDates.has(date)) conflictDates.add(date)
  return {absenceDates, conflictDates}
}

export function calculateWeeklyAllowance(weeklyRecords, job, confirmedWeeklyFor) {
  const base = {estimateOnly:true,eligibilityConfirmed:false}
  const empty = {...base,eligible:false,totalWorkHours:0,averageHourlyRate:0,allowanceAmount:0,workDays:0}
  if(!job?.id)return {...empty,status:"empty"}
  const {absenceDates,conflictDates}=attendanceForJob(weeklyRecords,job.id)
  if(conflictDates.size){
    const observed=weeklyRecords.filter(r=>r.job_id===job.id&&!r.is_unexcused_absence&&r.wage_type==="hourly").map(recordedBreakBasis).filter(Boolean)
    const hours=observed.reduce((n,b)=>n+(b.span-b.breakMinutes)/60,0)
    return {...empty,status:"unknown",eligible:null,allowanceAmount:null,totalWorkHours:Math.round(hours*100)/100,hasUnexcusedAbsence:false,
      needsAttendanceReview:true,attendanceConflictDates:[...conflictDates].sort(),reviewKind:"attendance",reviewDates:[...conflictDates].sort(),reason:"근무와 결근 기록이 충돌해 추정 보류"}
  }
  const condition=weeklyEvidence(weeklyRecords,job.id,confirmedWeeklyFor)
  // Missing calculation evidence is not a reason to re-enable a deliberately
  // excluded estimate. Preserve historical snapshots and real attendance conflicts.
  const hold=(kind,dates,reason,extra={})=>kind!=="attendance"&&dates?.length&&dates.every(date=>!weeklyEstimateRequested(job,date,confirmedWeeklyFor))
    ?{...empty,status:"excluded",eligible:null,allowanceAmount:null,historicalEvidenceMissing:true,reason:"장부 주휴 추정을 제외했어요. 당시 근거는 그대로 유지해요."}
    :{...empty,status:"unknown",eligible:null,allowanceAmount:null,reviewKind:kind,reviewDates:dates,reason,...extra}
  if(condition.status==="unknown")return hold(condition.reviewKind,condition.reviewDates,condition.reason,{legacyReferenceAmount:legacyReference(weeklyRecords,job,absenceDates)})
  if(condition.status==="empty")return {...empty,status:"empty",reason:"해당 직업 근무일 없음"}
  if(condition.status==="disabled")return {...empty,status:"disabled",reason:"당시 저장된 주휴 추정 설정이 꺼져 있었어요."}
  const minHours=condition.minimumHours
  const evidence={...base,status:"estimated",minimumHours:minHours}
  let totalWorkHours = 0
  let totalWage = 0
  let workDays = 0
  const hasUnexcusedAbsence = absenceDates.size > 0
  const workDaysSet = new Set()

  // 주간 근무시간 및 급여 합계 계산 (시급제만)
  for (const record of weeklyRecords) {
    // 해당 직업의 시급제 기록만 처리
    if (record.job_id !== job.id || record.is_unexcused_absence || record.income_only ||
        record.wage_type !== "hourly") continue
    
    if (!record.start_time || !record.end_time) continue
    
    const premium=premiumBreakdown(record)
    // Never substitute today's job policy for verified historical evidence.
    if(record.calculation_snapshot?.version===2&&!premium)return hold("record",[record.date],"저장된 가산 계산 근거 확인 필요")
    const basis=recordedBreakBasis(record)
    if(!basis)return hold("record",[record.date],"당시 휴게와 시급 근거를 확인할 수 없어요.")
    totalWorkHours += premium?premium.workMinutes/60:(basis.span-basis.breakMinutes)/60
    totalWage += premium?premium.inputs.rate*premium.workMinutes/60:Number(record.daily_wage||0)-Number(record.meal_allowance||0)-extraBeyondMeal(record) // 식대 및 가산분 제외
    workDaysSet.add(record.date) // 중복 날짜 제거
  }

  workDays = workDaysSet.size

  // A known absence marker is excluded from the app's estimate, not a legal adjudication.
  if (hasUnexcusedAbsence) {
    return {
      ...evidence,
      eligible: false,
      totalWorkHours: Math.round(totalWorkHours * 100) / 100,
      averageHourlyRate: 0,
      allowanceAmount: 0,
      workDays,
      hasUnexcusedAbsence: true,
      reason: "결근 기록으로 추정액 제외"
    }
  }

  // 15시간 미만인 경우 주휴수당 없음
  if (totalWorkHours < minHours) {
    return {
      ...evidence,
      eligible: false,
      totalWorkHours: Math.round(totalWorkHours * 100) / 100,
      averageHourlyRate: 0,
      allowanceAmount: 0,
      workDays,
      hasUnexcusedAbsence: false,
      reason: `주간 근무시간 부족 (${totalWorkHours.toFixed(1)}시간 < ${minHours}시간)`
    }
  }

  // 근무일이 0인 경우
  if (workDays === 0) {
    return {
      ...evidence,
      eligible: false,
      totalWorkHours: Math.round(totalWorkHours * 100) / 100,
      averageHourlyRate: 0,
      allowanceAmount: 0,
      workDays: 0,
      hasUnexcusedAbsence: false,
      reason: "해당 직업 근무일 없음"
    }
  }

  // 평균 시급 계산: 총 급여 / 총 근무시간
  const averageHourlyRate = totalWage > 0 ? Math.round(totalWage / totalWorkHours) : 0
  
  // 평균 일 근무시간 계산
  const avgDailyHours = totalWorkHours / workDays
  
  // 주휴수당 = 평균 일 근무시간 × 평균 시급
  const allowanceAmount = Math.round(avgDailyHours * averageHourlyRate)

  return {
      ...evidence,
    eligible: true,
    totalWorkHours: Math.round(totalWorkHours * 100) / 100,
    averageHourlyRate,
    allowanceAmount,
    workDays,
    avgDailyHours: Math.round(avgDailyHours * 100) / 100,
    hasUnexcusedAbsence: false,
    reason: "기록 기준 추정 조건 충족"
  }
}

/**
 * 특정 주의 근무 기록들을 필터링
 * @param {Array} records - 전체 근무 기록들
 * @param {string|Date} referenceDate - 기준 날짜
 * @returns {Array} 해당 주의 근무 기록들
 */
export function getWeeklyRecords(records, referenceDate) {
  const ref = dayjs(referenceDate)
  const startOfWeek = ref.startOf('isoWeek') // 월요일 시작
  const endOfWeek = ref.endOf('isoWeek')     // 일요일 끝
  
  return records.filter(record => {
    const recordDate = dayjs(record.date)
    return recordDate.isSameOrAfter(startOfWeek, 'day') && 
           recordDate.isSameOrBefore(endOfWeek, 'day')
  })
}

/**
 * 월간 주휴수당 요약 계산
 * @param {Array} records - 전체 근무 기록들
 * @param {Array} jobs - 직업 목록
 * @param {string|Date} monthDate - 기준 월
 * @returns {Object} 월간 주휴수당 요약
 */
export function calculateMonthlyWeeklyAllowance(records, jobs, monthDate, pendingTimes=[], confirmedWeeklyFor) {
  const month = dayjs(monthDate)
  const startOfMonth = month.startOf('month')
  const endOfMonth = month.endOf('month')
  
  // 해당 월의 모든 주 찾기
  const weeks = []
  let current = startOfMonth.startOf('isoWeek')
  
  while (current.isBefore(endOfMonth) || current.isSame(endOfMonth, 'week')) {
    weeks.push(current)
    current = current.add(1, 'week')
  }
  
  let totalAllowance = 0
  let eligibleWeeks = 0
  const pendingWeeks=[]
  const legacyReferenceWeeks=[]
  let totalWeeks = 0
  const attendanceReviewWeeks = []
  const jobAllowances = new Map()
  const eligibleWeekDetails = []; // New array to store details of eligible weeks
  
  // 각 주별로 계산
  for (const weekStart of weeks) {
    const weekEnd = weekStart.endOf('isoWeek'); // Get the end of the current week

    // Only include allowance if the week's end date falls within the target month
    if (weekEnd.month() !== month.month()) {
      continue; // Skip if week ends in a different month
    }

    totalWeeks++
    let weekTotalAllowance = 0;
    const pendingJobs = []
    const weekJobAllowances = new Map();

    const weeklyRecords = getWeeklyRecords(records, weekStart)
    
    // 직업별 주휴수당 계산
    for (const job of jobs) {
      const allowanceResult = pendingWeeklyProgress(calculateWeeklyAllowance(weeklyRecords, job, confirmedWeeklyFor),pendingTimes,job.id,weekStart.format("YYYY-MM-DD"),weekEnd.format("YYYY-MM-DD"),job,confirmedWeeklyFor)
      if(allowanceResult.legacyReferenceAmount>0)legacyReferenceWeeks.push({jobId:job.id,weekStart:weekStart.format("YYYY-MM-DD"),amount:allowanceResult.legacyReferenceAmount})
      if(allowanceResult.status==="unknown")pendingWeeks.push({jobId:job.id,weekStart:weekStart.format("YYYY-MM-DD"),weekEnd:weekEnd.format("YYYY-MM-DD"),reason:allowanceResult.reason,reviewKind:allowanceResult.reviewKind,reviewDates:allowanceResult.reviewDates})
      
      if (allowanceResult.needsAttendanceReview) pendingJobs.push({jobId:job.id, jobName:job.job_name, dates:allowanceResult.attendanceConflictDates})
      if (allowanceResult.eligible && allowanceResult.allowanceAmount > 0) {
        totalAllowance += allowanceResult.allowanceAmount
        weekTotalAllowance += allowanceResult.allowanceAmount; // Add to week's total

        if (!jobAllowances.has(job.id)) {
          jobAllowances.set(job.id, {
            jobId: job.id,
            jobName: job.job_name,
            jobColor: job.color,
            totalAmount: 0,
            weekCount: 0
          })
        }
        const jobSummary = jobAllowances.get(job.id)
        jobSummary.totalAmount += allowanceResult.allowanceAmount
        jobSummary.weekCount++

        // Populate weekJobAllowances for eligibleWeekDetails
        if (!weekJobAllowances.has(job.id)) {
          weekJobAllowances.set(job.id, {
            jobId: job.id,
            jobName: job.job_name,
            jobColor: job.color,
            allowanceAmount: 0,
            totalWorkHours: 0,
            reason: allowanceResult.reason
          });
        }
        const weekJobSummary = weekJobAllowances.get(job.id);
        weekJobSummary.allowanceAmount += allowanceResult.allowanceAmount;
        weekJobSummary.totalWorkHours += allowanceResult.totalWorkHours;
      }
    }

    if (pendingJobs.length) attendanceReviewWeeks.push({weekStart:weekStart.format('YYYY-MM-DD'), jobs:pendingJobs})
    if (weekTotalAllowance > 0) {
      eligibleWeeks++
      eligibleWeekDetails.push({
        weekStart: weekStart.format('YYYY-MM-DD'),
        weekEnd: weekEnd.format('YYYY-MM-DD'),
        totalAllowance: weekTotalAllowance,
        jobAllowances: Array.from(weekJobAllowances.values())
      });
    }
  }
  
  return {
    totalAllowance,
    pendingWeeks,legacyReferenceWeeks,legacyReferenceTotal:legacyReferenceWeeks.reduce((sum,row)=>sum+row.amount,0),
    eligibleWeeks,
    totalWeeks,
    attendanceReviewWeeks,
    jobAllowances: Array.from(jobAllowances.values()),
    eligibleWeekDetails // Remove placeholder
  }
}

/**
 * 현재 주의 진행 상황 계산
 * @param {Array} records - 근무 기록들
 * @param {Object} job - 직업 정보
 * @param {string|Date} referenceDate - 기준 날짜 (기본: 오늘)
 * @returns {Object} 현재 주 진행 상황
 */
export function getCurrentWeekProgress(records, job, referenceDate = new Date(), confirmedWeeklyFor) {
  const today = dayjs(referenceDate)
  const weeklyRecords = getWeeklyRecords(records, today)
  const result = calculateWeeklyAllowance(weeklyRecords, job, confirmedWeeklyFor)
  
  const startOfWeek = today.startOf('isoWeek')
  const endOfWeek = today.endOf('isoWeek')
  const daysInWeek = endOfWeek.diff(startOfWeek, 'day') + 1
  const daysPassed = today.diff(startOfWeek, 'day') + 1
  
  const minHours = result.minimumHours??null
  const progress = minHours==null?null:Math.min(100, (result.totalWorkHours / minHours) * 100)
  
  const monthAttributedTo = endOfWeek.month(); // 0-indexed month of the week's end
  return {
    ...result,
    weekStart: startOfWeek.format('YYYY-MM-DD'),
    weekEnd: endOfWeek.format('YYYY-MM-DD'),
    daysInWeek,
    daysPassed,
    progressPercent: progress==null?null:Math.round(progress),
    hoursNeeded: minHours==null?null:Math.max(0, minHours - result.totalWorkHours),
    isCurrentWeek: true,
    monthAttributedTo // Add the month index this allowance is attributed to
  }
}

/**
 * 주간을 문자열로 포맷 (ISO Week 기준)
 * @param {string|Date} weekStart - 주 시작일 (ISO Week 기준)
 * @param {string|Date} targetMonthDate - 이 주가 귀속될 월 (주휴수당 계산 기준)
 * @returns {string} 예: "7/24~7/30 (7월 귀속)" 또는 "7/31~8/6 (8월 귀속)"
 */
export function formatWeekRange(weekStart, targetMonthDate) {
  const start = dayjs(weekStart);
  const end = start.endOf('isoWeek');
  const targetMonth = dayjs(targetMonthDate);

  let monthAttribution = '';
  if (end.month() === targetMonth.month()) {
    monthAttribution = ` (${targetMonth.format('M월')} 귀속)`;
  } else {
    // This case should ideally not happen if eligibleWeekDetails is correctly filtered
    // but as a fallback, attribute to the month the week ends in.
    monthAttribution = ` (${end.format('M월')} 귀속)`;
  }

  return `${start.format('M/D')}~${end.format('M/D')}${monthAttribution}`;
}
