import {pendingMonthAllowance} from "../features/reports/pendingWeekImpact"
import {useEffect,useRef} from "react"
import {formatDurationMinutes} from "../utils/formatDuration"
import {useMonthlyReport} from "../features/reports/useMonthlyReport"
import {formatDuration,formatTotalHours,recordBreakSummary,weeklyReportReviewActions} from "../features/reports/monthlyReportModel"
import PeriodControl from "./PeriodControl"
import {paymentsForRecord,paymentName,receiptLabel} from "../features/payroll/additionalPayments"
import AdditionalReceiptSummary from "../features/payroll/AdditionalReceiptSummary"
import {wageReceiptsEnabled,reportJobName} from "../features/payroll/wageReceiptModel"
import PaymentStatement,{WageComposition} from "../features/payroll/PaymentStatement"
import {summarizePremiums} from "../features/payroll/premiumSnapshot"
import { storedWage } from "../utils/payroll"
import React from "react"
import dayjs from "dayjs"
import "dayjs/locale/ko"
import { Download, Target, FileText, TrendingDown, Clock } from "lucide-react"
import {JobIdentity,JobChoice} from "./JobIdentity"
import { formatBreakTime } from "../utils/breakTime"
import { formatWeekRange } from "../utils/weeklyAllowance"

dayjs.locale('ko')

const MonthlyReportModal = ({ conditionReviewRequest,onConditionReviewArrived,onWeeklyReview,noviceFirstEmpty=false,onFirstRecord,novicePending,confirmedWeeklyFor,noviceAbandonRights,noviceRights,isOpen, selectedMonth, session, jobs, historyJobsReady=true, onMonthChange }) => {
 const {visibleJobs,receiptResult,totalGrossIncome,totalWorkHours,totalMealAllowance,totalBreakMinutes,totalWageDifference,unknownBreakRecords,contextReviews,jobBreakdowns,weeklyAllowanceSummary,recordsForSelectedMonth,selectedJobFilterId,setSelectedJobFilterId,loadedKey,failedKey,reportKey,setRefresh}=useMonthlyReport({isOpen,selectedMonth,session,jobs,historyJobsReady,novicePending,confirmedWeeklyFor})

 useEffect(()=>{
  if(!isOpen)return
  const reload=()=>setRefresh(v=>v+1)
  window.addEventListener("sigub-novice-pay-promoted",reload)
  return()=>window.removeEventListener("sigub-novice-pay-promoted",reload)
 },[isOpen,setRefresh])

    const premiums=summarizePremiums(recordsForSelectedMonth)
    const selectedJob=jobs.find(j=>j.id===selectedJobFilterId)
    const workMonth=dayjs(selectedMonth).format("YYYY-MM")
    const conditionReviewRef=useRef(null)
    useEffect(()=>{
      if(!isOpen||conditionReviewRequest?.month!==workMonth)return
      if(selectedJobFilterId!=="all"){setSelectedJobFilterId("all");return}
      if(loadedKey!==reportKey)return
      const section=conditionReviewRef.current?.querySelector("[data-condition-followup]")
      const target=[...section?.querySelectorAll("[data-review-job]")||[]].find(g=>g.dataset.reviewJob===conditionReviewRequest.jobId)||section
      if(!target){onConditionReviewArrived?.();return}
      const frame=requestAnimationFrame(()=>{target.focus({preventScroll:true});if(document.documentElement.dataset.demo==="true")window.scrollBy(0,target.getBoundingClientRect().top-60);else target.scrollIntoView({block:"start",behavior:"instant"});onConditionReviewArrived?.()})
      return()=>cancelAnimationFrame(frame)
    },[isOpen,conditionReviewRequest,workMonth,selectedJobFilterId,loadedKey,reportKey,setSelectedJobFilterId,onConditionReviewArrived])
    const pendingTimes=novicePending?.({month:workMonth,jobId:selectedJobFilterId})||[]
    const pendingMinutes=pendingTimes.reduce((a,r)=>a+r.minutes,0)
    const adjacentPending=novicePending?.({jobId:selectedJobFilterId,range:{start:dayjs(selectedMonth).startOf("month").subtract(8,"day").format("YYYY-MM-DD"),end:dayjs(selectedMonth).endOf("month").add(8,"day").format("YYYY-MM-DD")}})||[]
    const holdAllowance=pendingTimes.length>0||pendingMonthAllowance(adjacentPending,workMonth,selectedJobFilterId)
    const pendingWeekly=weeklyAllowanceSummary.pendingWeeks?.length||0
    const weeklyActions=weeklyReportReviewActions(weeklyAllowanceSummary.pendingWeeks,jobs)
    const weeklyAction=weeklyActions[0]
    const weeklyActionLabel=weeklyAction&&({weekly:"주휴수당 설정 확인",record:"당시 주휴 계산 근거 확인",attendance:"근무와 결근 기록 확인"})[weeklyAction.kind]

    const recordedGross=totalGrossIncome+(weeklyAllowanceSummary.totalAllowance||0)
    const reportTotal = (
        <div className="payroll-total-row flex justify-between items-center pt-2 border-t border-gray-200 dark:border-gray-700 mt-2">
						<p className="text-dark-navy dark:text-white text-lg font-bold">{noviceFirstEmpty?"첫 근무기록 전":(holdAllowance||pendingWeekly)?"확인된 합계":"예상 총 수입"}</p>
						<p className="text-xl font-extrabold text-mint-green dark:text-mint-green-light whitespace-nowrap">
							{noviceFirstEmpty?"아직 기록이 없어요":pendingTimes.length&&!recordsForSelectedMonth.length&&!weeklyAllowanceSummary.totalAllowance?"급여 미계산":((totalGrossIncome || 0) + (weeklyAllowanceSummary.totalAllowance || 0)).toLocaleString()+"원"}
						</p>
					</div>
    )

	if (!isOpen) return null

	return (
		<div className="v03-route-page payroll-page">
			<div aria-labelledby="payroll-title" className="payroll-panel payroll-page-panel">
				<div className="payroll-header flex justify-between items-center mb-4 ledger-page-header">
                    <h2 id="payroll-title" className="text-xl font-bold text-dark-navy dark:text-white">월급 보고서</h2>

				</div>

				<PeriodControl label={dayjs(selectedMonth).format("YYYY년 M월")} onPrev={()=>onMonthChange(dayjs(selectedMonth).subtract(1,"month").startOf("month").toDate())} onNext={()=>onMonthChange(dayjs(selectedMonth).add(1,"month").startOf("month").toDate())} onToday={()=>onMonthChange(new Date())}/>
                <div className="payroll-body">
                <div className="payroll-filters mb-4">
					<label className="block text-sm font-medium text-medium-gray dark:text-light-gray mb-1">직업 필터</label>
					<div className="payroll-job-filter-grid mt-1 flex flex-wrap gap-2">
						<button onClick={() => {noviceAbandonRights?.();setSelectedJobFilterId("all")}} aria-pressed={selectedJobFilterId==="all"} className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 ${selectedJobFilterId === "all" ? "bg-mint-green dark:bg-mint-green-dark text-white" : "bg-gray-200 dark:bg-gray-700 text-dark-navy dark:text-white hover:bg-gray-300 dark:hover:bg-gray-600"}`}>
							모든 직업
						</button>
						{visibleJobs.map((job) => (
							<JobChoice key={job.id} job={{...job,job_name:reportJobName(job)}} selected={selectedJobFilterId===job.id} onClick={()=>{noviceAbandonRights?.();setSelectedJobFilterId(job.id)}}/>
						))}
					</div>
				</div>

				{!historyJobsReady?<p className="ledger-loading" role="status">직업 이력을 불러오는 중이거나 확인할 수 없어요.</p>:loadedKey!==reportKey?<p className="ledger-loading" role={failedKey===reportKey?"alert":"status"}>{failedKey===reportKey?<>보고서를 불러오지 못했습니다. <button onClick={()=>setRefresh(n=>n+1)}>다시 시도</button></>:"보고서를 불러오는 중입니다."}</p>:<>
                <div data-report-month={dayjs(selectedMonth).format("YYYY-MM")} data-recorded-total={totalGrossIncome} data-record-count={recordsForSelectedMonth.length} className="ledger-report-summary bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 mb-6">
                    <div className="statement-cover"><div className="statement-cover-top"><span>{dayjs(selectedMonth).format("YYYY.MM")} / {selectedJobFilterId==="all"?"전체 직업":reportJobName(selectedJob)}</span><span>{recordsForSelectedMonth.length}건{pendingTimes.length?" + 미계산 "+pendingTimes.length+"건":""}</span></div>{reportTotal}{pendingTimes.length>0&&<p className="novice-pending-ledger" role="status">급여 미계산 {pendingTimes.length}건, {formatDurationMinutes(pendingMinutes)}. 출퇴근 기록은 보존하고 급여 합계에는 넣지 않았어요.</p>}{noviceFirstEmpty?<div className="novice-conditions-link"><p className="shift-hint">근무시간을 먼저 남기면 이곳에서 급여를 확인할 수 있어요.</p><button type="button" className="ledger-control" onClick={onFirstRecord}>첫 근무기록 남기기</button></div>:<p className="statement-disclosure">기록 임금과 주휴수당 추정액의 합계 · 실제 입금액과 다를 수 있습니다.</p>}</div>
					<div className="statement-metrics"><div className="flex justify-between items-center mb-2">
						<p className="text-dark-navy dark:text-white text-sm font-semibold">출퇴근 시간</p>
						<p className="text-dark-navy dark:text-white text-base">{pendingTimes.length?formatDurationMinutes(Math.round(totalWorkHours*60)+pendingMinutes):formatTotalHours(totalWorkHours)}</p>
					</div>
					<div className="flex justify-between items-center mb-2">
						<p className="text-dark-navy dark:text-white text-sm font-semibold">총 식대</p>
						<p className="text-dark-navy dark:text-white text-base">{(totalMealAllowance || 0).toLocaleString()}원</p>
					</div>
					{/* 🎯 이토스 디자인: 휴게시간 통계 추가 */}
					{totalBreakMinutes > 0 && (
						<div className="space-y-2 mb-2">
							<div className="flex justify-between items-center">
								<p className="text-dark-navy dark:text-white text-sm font-semibold">기록된 휴게시간</p>
								<p className="text-dark-navy dark:text-white text-base">{formatBreakTime(totalBreakMinutes)}</p>
							</div>
							{totalWageDifference > 0 && (
								<div className="flex justify-between items-center">
									<p className="text-orange-600 dark:text-orange-400 text-sm font-semibold">휴게시간 차감</p>
									<p className="text-orange-600 dark:text-orange-400 text-base">-{totalWageDifference.toLocaleString()}원</p>
								</div>
							)}
						</div>
					)}
                    {unknownBreakRecords>0&&<p className="shift-hint">휴게시간 계산 근거가 없는 기록 {unknownBreakRecords}건은 합계에서 제외했어요.</p>}
                    </div>

					{/* 🎯 주휴수당 포함 안내 */}
					{weeklyAllowanceSummary.totalAllowance > 0 && (
						<>
							<div className="flex justify-between items-center text-xs text-gray-600 dark:text-gray-400 mt-1">
								<span>기록 급여 + 주휴수당 추정액</span>
								<span>
									{(totalGrossIncome || 0).toLocaleString()}원 + {weeklyAllowanceSummary.totalAllowance.toLocaleString()}원
								</span>
							</div>
							<div className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
								<p>참고: 월 경계를 포함하는 주의 주휴수당은</p>
								<p>해당 주가 끝나는 달의 급여에 합산됩니다.</p>
                                <p>법정 주휴수당은 소정근로시간과 소정근로일 개근을 확인해야 합니다.</p>
							</div>
						</>
					)}
				</div>

                {premiums.records>0&&<section className="payroll-preview payroll-premium-summary" aria-label="저장된 가산수당"><h3>가산수당</h3><p className="shift-hint">계산 근거를 저장한 {premiums.records}건 기준 · 나머지 {premiums.unclassified}건은 미분류</p><dl className="payroll-breakdown">{[["야간",premiums.night],["연장",premiums.overtime],["휴일",premiums.holiday],["가산 합계",premiums.night+premiums.overtime+premiums.holiday]].map(([label,amount])=><div key={label}><dt>{label}</dt><dd>{amount.toLocaleString()}원</dd></div>)}</dl><p className="shift-hint">위 기록 임금에 이미 포함되어 있습니다.</p>{contextReviews?.size>0&&<p className="shift-warning" role="status">수당 재확인 필요 {contextReviews.size}건 · 일별 상세 내역에서 날짜를 확인하세요. 저장된 급여는 변경하지 않았습니다.</p>}</section>}

                {pendingWeekly>0&&(weeklyAction&&onWeeklyReview?<button type="button" className="ledger-control ledger-weekly-amount-action ledger-report-weekly-review" data-context-fairy={"report-weekly-"+weeklyAction.jobId+"-"+weeklyAction.kind+"-"+weeklyAction.date} aria-label={reportJobName(weeklyAction.job)+" "+weeklyActionLabel} onClick={()=>onWeeklyReview({jobId:weeklyAction.jobId,kind:weeklyAction.kind,date:weeklyAction.date})}>{reportJobName(weeklyAction.job)} {weeklyActionLabel}{weeklyActions.length>1?" 외 "+(weeklyActions.length-1)+"건":""}<span aria-hidden="true"> &gt;</span></button>:<p className="shift-hint" role="status">미계산 근무 또는 당시 조건이 미확인인 직업별 주휴 추정 {pendingWeekly}건만 합계에서 제외했어요.</p>)}
                {weeklyAllowanceSummary.legacyReferenceTotal>0&&<p className="shift-hint">현재 설정으로 본 이전 기록 참고액 {weeklyAllowanceSummary.legacyReferenceTotal.toLocaleString()}원 ({weeklyAllowanceSummary.legacyReferenceWeeks.length}건). 당시 근로조건을 확인한 금액이 아니며 합계에 넣지 않았어요.</p>}
                <div ref={conditionReviewRef}><WageComposition records={recordsForSelectedMonth} gross={totalGrossIncome} weekly={weeklyAllowanceSummary.totalAllowance||0} followup={noviceRights?.({month:workMonth,jobId:selectedJobFilterId,sourceRecords:recordsForSelectedMonth,embedded:true,weeklyReviewJobIds:weeklyActions.map(a=>a.jobId)})}/></div>
                <AdditionalReceiptSummary userId={session?.user?.id} bounds={{start:dayjs(selectedMonth).startOf("month").format("YYYY-MM-DD"),end:dayjs(selectedMonth).endOf("month").format("YYYY-MM-DD")}} jobId={selectedJobFilterId} records={recordsForSelectedMonth} jobs={jobs} receiptResult={receiptResult}/>
                {selectedJob?.is_deleted&&<p className="shift-hint">종료된 직업의 과거 기록입니다. {wageReceiptsEnabled?"월급 수령 내역도 계속 관리할 수 있어요.":"기존 근무기록을 확인하고 수정할 수 있어요."}</p>}
                {(pendingWeekly>0||holdAllowance)?<p className="shift-hint">{pendingWeekly>0?"미계산 근무 또는 미확인 주휴 조건이 있어 이달 예상 실수령액을 계산하지 않았어요.":"미계산 근무가 있어 이달 예상 실수령액을 계산하지 않았어요."}</p>:selectedJob&&(wageReceiptsEnabled||recordsForSelectedMonth.length>0||weeklyAllowanceSummary.totalAllowance>0)?<PaymentStatement key={session?.user?.id+":"+selectedJob.id+":"+workMonth} job={selectedJob} workMonth={workMonth} recordedGross={recordedGross} userId={session?.user?.id}/>:<p className="shift-hint">직업별 예상 실수령액을 확인하려면 직업을 선택하세요.</p>}

				{/* 🎯 Etos 디자인: 직업별 휴게시간 차감 요약 */}
				{jobBreakdowns.length > 0 && (
						<div className="mb-6">
							<h3 className="text-lg font-semibold text-dark-navy dark:text-white mb-3 flex items-center">
								<TrendingDown className="w-5 h-5 mr-2 text-orange-500" />
								직업별 휴게시간 차감 내역
							</h3>
							<div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl p-4 space-y-3">
								{jobBreakdowns.map(breakdown => (
									<div key={breakdown.jobName} className="flex justify-between items-center">
										<div className="flex items-center gap-2">
											<JobIdentity job={{job_name:breakdown.jobName,color:breakdown.jobColor}}/>
											<span className="text-xs text-gray-500 dark:text-gray-400">
												({breakdown.recordCount}일, {formatBreakTime(breakdown.totalBreakMinutes)})
											</span>
										</div>
										<span className="text-sm font-semibold text-orange-600 dark:text-orange-400">
											-{breakdown.totalWageDifference.toLocaleString()}원
										</span>
									</div>
								))}
								<div className="pt-2 border-t border-orange-300 dark:border-orange-700">
									<div className="flex justify-between items-center">
										<span className="text-sm font-semibold text-orange-700 dark:text-orange-300">총 휴게시간 차감</span>
										<span className="text-base font-bold text-orange-600 dark:text-orange-400">
											-{totalWageDifference.toLocaleString()}원
										</span>
									</div>
								</div>
							</div>
						</div>
				)}

				{weeklyAllowanceSummary.attendanceReviewWeeks?.length > 0 && (
					<p role="status" className="mb-4 text-sm text-orange-600">
						근무와 결근 기록이 충돌하는 일부 직업의 주휴 추정액은 합계에 포함하지 않았어요.
					</p>
				)}
				{/* 🎯 Etos 디자인: 주휴수당 요약 */}
				{weeklyAllowanceSummary.totalAllowance > 0 && (
					<div className="mb-6">
						<h3 className="text-lg font-semibold text-dark-navy dark:text-white mb-3 flex items-center">
							<Target className="w-5 h-5 mr-2 text-mint-green" />
							주휴수당 추정 내역
						</h3>
						<div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4 space-y-3">
							{/* 주차별 주휴수당 상세 */}
							{weeklyAllowanceSummary.eligibleWeekDetails.map(weekDetail => (
								<div key={weekDetail.weekStart} className="rounded-lg border p-3 border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/50 mb-2 last:mb-0">
									<div className="flex items-center justify-between mb-2">
										<div className="flex items-center gap-2">
											<span className="text-sm font-medium text-gray-800 dark:text-gray-200">
												{formatWeekRange(weekDetail.weekStart, selectedMonth)}
											</span>
										</div>
										<div className="text-right">
											<span className="text-sm font-semibold text-green-600 dark:text-green-400">
												+{weekDetail.totalAllowance.toLocaleString()}원
											</span>
										</div>
									</div>
									<div className="space-y-1">
										{weekDetail.jobAllowances.map(jobAllowance => (
											<div key={jobAllowance.jobId} className="flex items-center justify-between text-xs">
												<div className="flex items-center gap-1.5">
													<JobIdentity job={{job_name:jobAllowance.jobName,color:jobAllowance.jobColor}}/>
													<span className="text-gray-500 dark:text-gray-500">{jobAllowance.totalWorkHours.toFixed(1)}h</span>
												</div>
												<div className="text-right">
													<span className="text-green-600 dark:text-green-400 font-medium">
														+{jobAllowance.allowanceAmount.toLocaleString()}원
													</span>
												</div>
											</div>
										))}
									</div>
								</div>
							))}

							{/* 총합 */}
							<div className="pt-2 border-t border-green-300 dark:border-green-700">
								<div className="flex justify-between items-center">
									<div className="flex items-center gap-2">
										<span className="text-sm font-semibold text-green-700 dark:text-green-300">주휴수당 추정액</span>
										<span className="text-xs text-gray-500 dark:text-gray-400">
											({weeklyAllowanceSummary.eligibleWeeks}주 추정)
										</span>
									</div>
									<span className="text-base font-bold text-green-600 dark:text-green-400">
										+{weeklyAllowanceSummary.totalAllowance.toLocaleString()}원
									</span>
								</div>
								{/* 무단결근으로 인한 제외 안내 */}
								{(weeklyAllowanceSummary.totalWeeks - weeklyAllowanceSummary.eligibleWeeks) > 0 && (
									<div className="mt-2 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
										<span>⚠️</span>
										<span>
											{weeklyAllowanceSummary.totalWeeks - weeklyAllowanceSummary.eligibleWeeks}주가 
											추정액이 없거나 확인이 필요합니다
										</span>
									</div>
								)}
							</div>
						</div>
					</div>
				)}

				<section className="ledger-record-export-section"><div className="ledger-record-export-heading"><h3 className="text-lg font-semibold text-dark-navy dark:text-white mb-3 flex items-center">
					<FileText className="w-5 h-5 mr-2 text-mint-green" />
					일별 상세 내역
				</h3><button type="button" className="ledger-export-action" aria-label="근무기록 다운로드" title="근무기록 CSV 다운로드" disabled={loadedKey!==reportKey} onClick={()=>window.dispatchEvent(new CustomEvent("export-csv",{detail:{month:dayjs(selectedMonth).format("YYYY-MM"),jobId:selectedJobFilterId}}))}><Download size={16} aria-hidden="true"/><span>CSV</span></button></div>
				<div className="payroll-record-list max-h-60 overflow-y-auto border border-gray-200 dark:border-gray-600 rounded-md p-2">
					{pendingTimes.length>0&&<ul className="novice-pending-rows" aria-label="급여 미계산 근무기록">{pendingTimes.map(r=><li key={r.id}>{r.date} {r.start} - {r.end}, {formatDurationMinutes(r.minutes)}, 급여 미계산</li>)}</ul>}
                    {recordsForSelectedMonth.length === 0 ? (
						<p className="text-medium-gray dark:text-light-gray text-center py-4">{pendingTimes.length?"급여가 계산된 기록은 아직 없어요.":"기록된 내역이 없습니다."}</p>
					) : (
						recordsForSelectedMonth.map((record) => (
							<div key={record.id} className="statement-entry bg-white dark:bg-gray-800 rounded-xl shadow-sm p-3 mb-3 last:mb-0">
								{/* Top Row: Date (Left) and Daily Wage (Right, Emphasized) */}
								<div className="statement-entry-top flex justify-between items-center mb-2">
									<p className="text-sm font-medium text-dark-navy dark:text-white">
										{dayjs(record.date).format('M월 D일 (ddd)')}
									</p>
									<p className="text-xl font-extrabold text-mint-green dark:text-mint-green-light whitespace-nowrap flex-shrink-0">
										+{storedWage(record).toLocaleString()}원
									</p>
								</div>

								{contextReviews?.has(record.id)&&<p className="shift-warning">수당 재확인 필요 · 캘린더의 해당 근무기록에서 확인</p>}
                                {/* 🎯 Etos 디자인: 휴게시간 상세 정보 */}
                                {record.wage_type === "hourly" && record.start_time && record.end_time && !record.income_only && (() => {
                                    const saved=recordBreakSummary(record)
                                    if(!saved)return <p className="shift-hint">저장된 휴게시간 계산 근거 없음</p>
                                    const actualHourlyRate=saved.rate
                                    if(saved.breakMinutes===0)return null

									return (
										<div className="statement-entry-break mb-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
											<div className="flex justify-between items-center text-xs">
																							<div className="flex items-center gap-2">
												<Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
												<span className="text-blue-700 dark:text-blue-300">
													휴게시간 {formatBreakTime(saved.breakMinutes)}
												</span>
													{actualHourlyRate > 0 && (
														<span className="text-gray-500 dark:text-gray-400">
															(시급 {actualHourlyRate.toLocaleString()}원)
														</span>
													)}
												</div>
												{actualHourlyRate > 0 && (
													<span className={`font-medium ${
														saved.isPaid
															? "text-green-600 dark:text-green-400" 
															: "text-orange-600 dark:text-orange-400"
													}`}>
														{saved.isPaid
															? `+${saved.breakTimePaid.toLocaleString()}원 포함`
															: `-${saved.wageDifference.toLocaleString()}원 차감`
														}
													</span>
												)}
											</div>
										</div>
									)
								})()}

								{/* Work Details (Time, Duration, Meal Allowance) or Absence */}
								<div className="statement-entry-detail text-xs text-medium-gray dark:text-light-gray mb-1">
									{record.is_unexcused_absence ? (
										/* 무단결근 표시 */
										<div className="flex items-center gap-1 text-red-600 dark:text-red-400">
											<span>⚠️ 무단결근</span>
											<span className="text-xs text-gray-500 dark:text-gray-400">(주휴수당 제외)</span>
										</div>
									) : (
										<>
											{/* Start ~ End Time and Work Duration */}
											{(record.start_time && record.end_time) && (
												<p>
													{record.start_time?.slice(0, 5) || '--:--'} ~ {record.end_time?.slice(0, 5) || '--:--'}
													<span className="ml-2">({formatDuration(record.start_time, record.end_time)})</span>
												</p>
											)}
											{/* Meal Allowance (only if > 0) */}
											{record.income_only&&<p>추가 수입만 기록</p>}{paymentsForRecord(record).map((p,i)=><p key={i}>{paymentName(p)}: {p.amount.toLocaleString()}원 · {receiptLabel(p)}</p>)}
										</>
									)}
								</div>

								{/* Bottom Row: Job Title (Colored Chip) */}
								{record.jobs?.job_name && (
									<div className="statement-entry-job">
										<JobIdentity job={record.jobs} legacyClassName="inline-block px-2 py-1 rounded-full text-xs font-semibold mt-1"/>
                  </div>
                )}
              </div>
            ))
					)}
				</div></section>

				</>}
                </div>

			</div>
		</div>
	)
}

export default MonthlyReportModal
