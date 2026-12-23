import {formatDurationMinutes} from "../utils/formatDuration"
import {analyzeRecords,isAnalyticsAbsence} from "../utils/statistics"
import {buildAnalyticsExportRows} from "../features/reports/analyticsExportModel"
import {useAnalyticsReport} from "../features/reports/useAnalyticsReport"
import {downloadCsv} from "../utils/csv"
import WorkShareCard from "../features/reports/WorkShareCard"
import AdditionalReceiptSummary from "../features/payroll/AdditionalReceiptSummary"
import PaymentAnalytics from "../features/payroll/PaymentAnalytics"
import {paymentRows} from "../features/payroll/paymentModel"
import {wageReceiptsEnabled,wageReceiptRows,wageBalanceRows} from "../features/payroll/wageReceiptModel"
import AnalyticsVisuals from "../features/reports/AnalyticsVisuals"
import React, { useEffect,useState } from "react"
import { Download, TrendingUp, DollarSign, Calendar, BarChart3, Target, Share2 } from "lucide-react"
import { useToast } from "../contexts/ToastContext"

const AnalyticsModal = ({ novicePending,noviceInsightsSelected,noviceRestoreInsight,noviceRights,isOpen, onClose, session, jobs=[],historyJobsReady=true }) => {
	const showToast = useToast()
 const [selectedTab,setSelectedTab]=useState("overview")
 useEffect(()=>{if(isOpen&&noviceRestoreInsight)setSelectedTab("insights")},[isOpen,noviceRestoreInsight])

 const [shareOpen,setShareOpen]=useState(false)
 const {selectedPeriod,setSelectedPeriod,customOpen,setCustomOpen,draft,setDraft,custom,draftError,today,periodLabel,activeBounds,openCustom,applyCustom,ready,failed,loaded,setRefresh,bounds,overallStats,monthlyTrends,jobAnalytics,weekdayAnalysis,incomeAnalysis,productivityAnalysis}=useAnalyticsReport(isOpen,session)


 const pendingTimes=novicePending?.({month:activeBounds.end.slice(0,7),jobId:"all",range:activeBounds})||[]
 const exportReport = () => {
   if (!ready||(wageReceiptsEnabled&&!historyJobsReady)) return
   try {
     downloadCsv(buildAnalyticsExportRows({periodLabel,bounds,overallStats,monthlyTrends,jobAnalytics,weekdayAnalysis,payments:paymentRows(jobs,bounds),wageReceipts:wageReceiptsEnabled?wageReceiptRows(jobs,bounds):[],wageBalances:wageReceiptsEnabled?wageBalanceRows(jobs,bounds):[]}), `시급이요_통계리포트_${bounds.start}_${bounds.end}.csv`)

     showToast('통계 다운로드를 요청했습니다', 'success')
   } catch (error) {
     console.error('CSV 내보내기 오류:', error)
     showToast('리포트 내보내기에 실패했습니다', 'error')
   }
 }

	if (!isOpen) return null

	return (
		<div aria-label="데이터 인사이트" className="v03-route-page analytics-page">
			<div className="analytics-page-panel">

                <header className="analytics-header ledger-page-header ledger-analytics-heading">
                  <h2>통계 분석</h2>
                  <div className="analytics-header-actions"><button type="button" className="ledger-export-action analytics-export" aria-label="근무 기록 공유" disabled={!ready||!overallStats.totalRecords} onClick={()=>setShareOpen(true)}><Share2 size={15} aria-hidden="true"/><span>공유</span></button><button type="button" className="ledger-export-action analytics-export" aria-label="통계 다운로드" title="통계 CSV 다운로드" disabled={!ready||(wageReceiptsEnabled&&!historyJobsReady)} onClick={exportReport}><Download size={15} aria-hidden="true"/><span>CSV</span></button></div>
                </header>

				<div className="analytics-period ledger-export-period bg-gray-50 dark:bg-gray-800 px-3 sm:px-6 py-3 sm:py-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
					<div className="analytics-period-options" role="group" aria-label="통계 조회 기간">
						{[
							{ key: "3months", label: "3개월", fullLabel: "최근 3개월" },
							{ key: "6months", label: "6개월", fullLabel: "최근 6개월" },
							{ key: "1year", label: "1년", fullLabel: "최근 1년" }
						].map(period => (
							<button
								key={period.key}
								onClick={() => {setSelectedPeriod(period.key);setCustomOpen(false)}} aria-pressed={selectedPeriod===period.key}
								type="button"
                                className="analytics-period-choice"
							>
								<span>{period.label}</span>
							</button>
                        ))}
                        <button type="button" className="analytics-custom-toggle" aria-expanded={customOpen} aria-pressed={custom} onClick={openCustom}><Calendar size={15}/>직접 선택</button>
                    </div>

                    <div className="analytics-active-range" aria-live="polite">{activeBounds.start.replaceAll("-",".")} – {activeBounds.end.replaceAll("-",".")} · 근무 시작일 기준</div>
                    {customOpen&&<form className="analytics-custom-range" onSubmit={applyCustom}>
                      <label htmlFor="analytics-start">시작일<input id="analytics-start" type="date" max={draft.end||today} value={draft.start} onChange={e=>setDraft(d=>({...d,start:e.target.value}))}/></label>
                      <label htmlFor="analytics-end">종료일<input id="analytics-end" type="date" min={draft.start} max={today} value={draft.end} onChange={e=>setDraft(d=>({...d,end:e.target.value}))}/></label>
                      <div className="analytics-range-actions"><button type="button" className="sigub-secondary" onClick={()=>setCustomOpen(false)}>취소</button><button type="submit" className="sigub-primary" disabled={!!draftError}>적용</button></div>
                      {draftError&&<p role="status">{draftError}</p>}
                    </form>}
				</div>

				<div className="analytics-tabs bg-white dark:bg-gray-800 px-3 sm:px-6 py-2 sm:py-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
					<div className="flex space-x-1 overflow-x-auto">
						{[
							{ key: "overview", label: "개요", mobileLabel: "개요", icon: BarChart3 },
							{ key: "income", label: "수입 분석", mobileLabel: "수입", icon: DollarSign },
							{ key: "productivity", label: "근무 패턴", mobileLabel: "근무", icon: TrendingUp },
							{ key: "insights", label: "인사이트", mobileLabel: "인사이트", icon: Target }
						].map(tab => {
							const Icon = tab.icon
							return (
								<button
									key={tab.key}
                                    aria-label={tab.key==="productivity"?"근무 패턴":tab.key==="insights"?"인사이트":undefined}
									onClick={() => {setSelectedTab(tab.key);if(tab.key==="insights")noviceInsightsSelected?.()}} aria-pressed={selectedTab===tab.key}
									className={`flex items-center space-x-1 sm:space-x-2 px-2 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${
										selectedTab === tab.key
											? 'bg-mint-green text-white'
											: 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
									}`}
								>
									<Icon size={14} className="sm:w-4 sm:h-4" />
									<span className="sm:hidden">{tab.mobileLabel}</span>
									<span className="hidden sm:inline">{tab.label}</span>
								</button>
							)
						})}
					</div>
				</div>

				<div className="analytics-page-content p-3 sm:p-6">

					{!ready && <div role={failed?"alert":"status"} className="p-4 text-sm">
						{failed ? "통계를 불러오지 못했습니다." : "통계를 불러오는 중입니다."}
						{failed && <button className="ml-2 underline" onClick={()=>setRefresh(n=>n+1)}>다시 시도</button>}
					</div>}
                    {ready && <>
                      {(overallStats.missingWages>0||overallStats.missingDurations>0)&&<p role="alert" className="visual-note">일부 기록의 임금 또는 시간이 누락되어 확인 가능한 값만 집계했습니다.</p>}
                      {overallStats.absences>0&&<p className="visual-note">근무 통계에서 결근 {overallStats.absences}건을 제외했습니다.</p>}
                      {overallStats.conflictingAbsences>0&&<p role="alert" className="visual-note">결근 표시와 근무시간 또는 임금이 함께 저장된 기록 {overallStats.conflictingAbsences}건은 통계에서 제외했습니다. 원본 기록에서 확인해 주세요.</p>}
                      {selectedTab==="insights"&&noviceRights?.({month:activeBounds.end.slice(0,7),jobId:"all",range:activeBounds})}
                      {pendingTimes.length>0&&<p className="novice-pending-ledger" role="status">급여 미계산 {pendingTimes.length}건, {formatDurationMinutes(pendingTimes.reduce((a,r)=>a+r.minutes,0))}. 출퇴근 기록은 남아 있고 급여 통계에는 포함하지 않았어요.</p>}
                      <AnalyticsVisuals pendingCount={pendingTimes.length} tab={selectedTab} stats={{bounds,overallStats,monthlyTrends,jobAnalytics,weekdayAnalysis,incomeAnalysis,productivityAnalysis}} records={loaded.records} onSelect={setSelectedTab} onCalendar={onClose}/>
                      {selectedTab==="income"&&wageReceiptsEnabled&&!historyJobsReady&&<p role="status">직업 이력을 불러오는 중이거나 확인할 수 없어요.</p>}
                      {selectedTab==="income"&&(!wageReceiptsEnabled||historyJobsReady)&&<><PaymentAnalytics jobs={jobs} records={loaded.records.filter(r=>!isAnalyticsAbsence(r)&&r.date>=bounds.start&&r.date<=bounds.end)} bounds={bounds} gross={overallStats.totalIncome}/><AdditionalReceiptSummary userId={session?.user?.id} bounds={bounds} records={loaded.records} jobs={jobs}/></>}
                      {shareOpen&&overallStats.totalRecords>0&&<WorkShareCard stats={analyzeRecords(loaded.records.filter(r=>!r.income_only),bounds,today)} onClose={()=>setShareOpen(false)}/>}
                      <details className="visual-definition"><summary>집계 기준</summary><p>전월 동기간 대비는 조회 기간의 종료월과 그 전월을 같은 일수 기준으로 비교합니다.</p><p>저장된 기록 임금을 합산합니다. 체류시간당 임금은 추가 지급액 제외 기록 임금 ÷ 출퇴근 간격이며 계약 시급이나 실근로시간당 임금이 아닙니다.</p></details>
                    </>}
				</div>

			</div>
		</div>
	)
}

export default AnalyticsModal
