import {calculateHourlyWage,makeCalculationSnapshot,storedWage} from "../../utils/payroll"
import {normalizeAdditionalPayments,paymentTotals,extraBeyondMeal} from "../payroll/additionalPayments"
import {buildPremiumSnapshot} from "../payroll/premiumSnapshot"
import {parseHHmm,getShiftDurationMinutes} from "../../utils/time"
import {calculateWorkAndBreakTime,calculateBreakTimeWageDifference,getShiftBreakForCalculation} from "../../utils/breakTime"

const emptyBreak={breakMinutes:0,breakHours:0,isPaid:false}
const emptyDifference={breakTimePaid:0,breakTimeUnpaid:0,wageDifference:0}

export function previewRecord({wageType,startTime,endTime,effectiveStart,effectiveEnd,calculationJob,appliedRate,mealAllowance,fixedDailyWage,preserveWage,preservedWage,recordId,recordToEdit}){
  const empty={dailyWage:0,timeError:false,breakTimeInfo:emptyBreak,breakTimeWageDiff:emptyDifference,showRecalculationNotice:false}
  if(wageType==="daily")return {...empty,dailyWage:preserveWage?preservedWage:Number(fixedDailyWage)+Number(mealAllowance),
    breakTimeInfo:startTime&&endTime?calculateWorkAndBreakTime(effectiveStart,effectiveEnd,calculationJob).breakTime:emptyBreak}
  if(!startTime||!endTime||!(Number(appliedRate)>0||preserveWage)||!parseHHmm(startTime)||!parseHHmm(endTime))return empty
  if(getShiftDurationMinutes(startTime,endTime)===0)return {...empty,timeError:true}
  const dailyWage=preserveWage?preservedWage:calculateHourlyWage(effectiveStart,effectiveEnd,calculationJob,appliedRate,mealAllowance)
  return {...empty,dailyWage:dailyWage??0,breakTimeInfo:calculateWorkAndBreakTime(effectiveStart,effectiveEnd,calculationJob).breakTime,
    breakTimeWageDiff:calculateBreakTimeWageDifference(effectiveStart,effectiveEnd,calculationJob,appliedRate),
    showRecalculationNotice:!!(recordId&&recordToEdit&&!preserveWage&&Math.abs(dailyWage-storedWage(recordToEdit))>0)}
}

function buildWorkRecord({userId,selectedJobId,recordDate,mealAllowance,notes,wageType,startTime,endTime,effectiveStart,effectiveEnd,calculationJob,appliedRate,appliedRateId,preserveWage,preservedWage,fixedDailyWage,recordToEdit,premiumInputs,weeklyPolicy,conditionRef}){
  if(!userId||!selectedJobId||!["hourly","daily"].includes(wageType))return {error:"필수 정보를 입력해주세요."}
  if(!preserveWage&&!getShiftBreakForCalculation(getShiftDurationMinutes(effectiveStart,effectiveEnd),calculationJob)){
    return {error:"근무시간과 휴게시간 규칙을 확인해 주세요."}
  }
		// 급여 방식별 저장 데이터 준비
		let newRecord = {
			user_id: userId,
			job_id: selectedJobId,
            date: recordDate,
			meal_allowance: mealAllowance,
			notes: notes,
			wage_type: wageType,
			work_description: notes,

		}

		if (wageType === "hourly") {
			const calculatedDailyWage = preserveWage ? preservedWage : calculateHourlyWage(effectiveStart, effectiveEnd, calculationJob, appliedRate, mealAllowance)
			if (calculatedDailyWage === null) {
				return {error:"급여 입력값을 확인해주세요."}
			}
			
			newRecord = {
				...newRecord,
				start_time: startTime,
				end_time: endTime,
				daily_wage: calculatedDailyWage,
			}
		} else if (wageType === "daily") {
			// 일급제: 고정 일급 + 식대 (시간도 기록)
			newRecord = {
				...newRecord,
				start_time: startTime,
				end_time: endTime,
				daily_wage: preserveWage ? preservedWage : Number(fixedDailyWage) + Number(mealAllowance),
			}
		}

		// Preserve original second-level clocks on an unchanged historical edit.
		if (recordToEdit && (recordToEdit.start_time || "").slice(0,5) === startTime) newRecord.start_time = recordToEdit.start_time
		if (recordToEdit && (recordToEdit.end_time || "").slice(0,5) === endTime) newRecord.end_time = recordToEdit.end_time
		if (!Number.isFinite(newRecord.daily_wage) || newRecord.daily_wage < 0 || !Number.isFinite(Number(mealAllowance)) || Number(mealAllowance) < 0) {
			return {error:"급여 입력값을 확인해주세요."}
		}

		if (recordToEdit?.calculation_snapshot?.version===2&&!preserveWage&&!premiumInputs) return {error:"가산수당 계산 근거를 다시 확인하고 적용해 주세요."}
        if (!preserveWage || premiumInputs) {
			const snapshot=makeCalculationSnapshot({
				date:recordDate,start:newRecord.start_time,end:newRecord.end_time,
				job:calculationJob,rate:appliedRate,rateId:appliedRateId,
				wageType,baseWage:premiumInputs?calculateHourlyWage(effectiveStart,effectiveEnd,calculationJob,appliedRate,0):newRecord.daily_wage-Number(mealAllowance)
			})
			if (!snapshot) {return {error:"계산 근거를 확인해주세요."}}
            if(conditionRef){snapshot.condition_history=conditionRef;snapshot.basis_job_id=selectedJobId;snapshot.policy.break_time_policy_explicit=true}
            if(weeklyPolicy&&wageType==="hourly"){snapshot.basis_job_id=selectedJobId;snapshot.weekly_policy=weeklyPolicy}
			if(premiumInputs){
                if(premiumInputs.start!==startTime||premiumInputs.end!==endTime)return {error:"가산수당 계산 시간이 변경되었습니다."}
                const upgraded=buildPremiumSnapshot({...snapshot,basis_job_id:selectedJobId},premiumInputs)
                if(!upgraded)return {error:"가산수당 계산 조건을 확인해 주세요."}
                newRecord.calculation_snapshot=upgraded
                newRecord.daily_wage=upgraded.premium.total+Number(mealAllowance)
            }else newRecord.calculation_snapshot=snapshot
		}

  return {record:newRecord}
}

// Additive candidate payload; old callers and rows remain unchanged.
export function buildRecord(input){
 if(input.additionalPayments===undefined)return buildWorkRecord(input)
 const rows=normalizeAdditionalPayments(input.additionalPayments)
 if(!rows)return {error:"추가 지급 항목의 금액, 명목, 수령일을 확인하세요."}
 const totals=paymentTotals(rows)
 if(input.incomeOnly){
  if(!input.userId||!input.selectedJobId||!input.recordDate||!totals.total)return {error:"직업과 추가 지급 금액을 입력하세요."}
  return {record:{user_id:input.userId,job_id:input.selectedJobId,date:input.recordDate,start_time:null,end_time:null,wage_type:"daily",daily_wage:totals.total,meal_allowance:totals.meal,notes:input.notes,work_description:input.notes,income_only:true,additional_payments:rows,calculation_snapshot:null,premium_review:null}}
 }
 const result=buildWorkRecord({...input,mealAllowance:totals.meal,preservedWage:input.preserveWage?input.preservedWage-extraBeyondMeal(input.recordToEdit):input.preservedWage})
 if(!result.record)return result
 result.record.daily_wage+=totals.total-totals.meal
 result.record.additional_payments=rows
 result.record.income_only=false
 if(input.premiumReview!==undefined)result.record.premium_review=input.premiumReview
 return result
}
