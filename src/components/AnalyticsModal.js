import React, { useState, useEffect, useMemo } from "react"
import dayjs from "dayjs"
// 🚀 트리셰이킹 최적화: 필요한 아이콘만 import
import { X, TrendingUp, Clock, DollarSign, Calendar, BarChart3, PieChart, Target, Activity, ArrowUp, ArrowDown, Minus, Zap, Timer, Award, Lightbulb, AlertTriangle } from "lucide-react"
import { analyzeRecords, fetchAnalyticsRecords, periodBounds, koreaToday, formatWon } from "../utils/statistics"
import { supabase } from "../supabaseClient"
import { useToast } from "../contexts/ToastContext"
import { useModalManager } from "../utils/modalManager"

const AnalyticsModal = ({ isOpen, onClose, session }) => {
	const showToast = useToast()
	const { openModal, closeModal } = useModalManager()
	const [selectedPeriod, setSelectedPeriod] = useState("3months") // 3months, 6months, 1year
	const [selectedTab, setSelectedTab] = useState("overview") // overview, income, productivity, insights
	const [showModal, setShowModal] = useState(false)
	const [animateModal, setAnimateModal] = useState(false)

	useEffect(() => {
		let animationTimer
		if (isOpen) {
			setShowModal(true)
			animationTimer = setTimeout(() => setAnimateModal(true), 10)
			openModal() // 🎯 모달 매니저로 헤더 숨김 관리
		} else {
			setAnimateModal(false)
			animationTimer = setTimeout(() => setShowModal(false), 300)
			closeModal() // 🎯 모달 매니저로 헤더 복원 관리
		}
		return () => clearTimeout(animationTimer)
	}, [isOpen, openModal, closeModal])

	// 🧹 컴포넌트 언마운트 시 클린업
	useEffect(() => {
		return () => {
			closeModal() // 🎯 모달 매니저로 정리
		}
	}, [closeModal])

	// Analytics has a dedicated range, independent of the calendar cache.
	const [loaded, setLoaded] = useState({key:null,status:"idle",records:[]})
	const [refresh,setRefresh] = useState(0)
	const today=koreaToday()
	const userId=session?.user?.id
	const requestKey=[userId,selectedPeriod,today,refresh].join("|")
	useEffect(()=>{
		if(!isOpen)return
		const reload=()=>setRefresh(n=>n+1)
		window.addEventListener("work-records-changed",reload)
		return ()=>window.removeEventListener("work-records-changed",reload)
	},[isOpen])
	useEffect(()=>{
		if(!isOpen||!userId)return
		let cancelled=false
		setLoaded({key:requestKey,status:"loading",records:[]})
		fetchAnalyticsRecords(supabase,userId,periodBounds(selectedPeriod,today))
			.then(records=>{if(!cancelled)setLoaded({key:requestKey,status:"ready",records})})
			.catch(error=>{if(!cancelled){console.error("Analytics query failed",error);setLoaded({key:requestKey,status:"error",records:[]})}})
		return ()=>{cancelled=true}
	},[isOpen,userId,selectedPeriod,today,requestKey])
	const ready=loaded.key===requestKey&&loaded.status==="ready"
	const failed=loaded.key===requestKey&&loaded.status==="error"
	const {bounds,overallStats,monthlyTrends,jobAnalytics,weekdayAnalysis,incomeAnalysis,productivityAnalysis}=useMemo(
		()=>analyzeRecords(ready?loaded.records:[],selectedPeriod,today),[ready,loaded.records,selectedPeriod,today])

	// 🧠 스마트 인사이트 생성
	const smartInsights = useMemo(() => {
		const insights = []
		
		// 수입 트렌드 인사이트
		if (incomeAnalysis.trend === 'up' && incomeAnalysis.changePercent > 10) {
			insights.push({
				type: 'positive',
				icon: TrendingUp,
				title: '수입이 크게 증가했어요!',
				message: `전월 같은 일수 대비 ${incomeAnalysis.changePercent.toFixed(1)}% 증가했습니다. 이 추세를 유지해보세요.`,
				action: '월별 비교 보기'
			})
		} else if (incomeAnalysis.trend === 'down' && incomeAnalysis.changePercent < -10) {
			insights.push({
				type: 'warning',
				icon: AlertTriangle,
				title: '수입이 감소했네요',
				message: `전월 같은 일수 대비 ${Math.abs(incomeAnalysis.changePercent).toFixed(1)}% 감소했습니다. 기록 누락이나 근무 조건 변화를 확인해보세요.`,
				action: '생산성 분석 보기'
			})
		}

		// 생산성 인사이트
		if (productivityAnalysis.totalSessions > 0 && productivityAnalysis.consistency > 80) {
			insights.push({
				type: 'positive',
				icon: Award,
				title: '연속근무일 비율이 뛰어나요!',
				message: `${productivityAnalysis.consistency.toFixed(0)}%의 높은 일관성을 보여주고 있습니다. 기록된 연속 근무일을 기준으로 계산했습니다.`,
				action: '패턴 분석 보기'
			})
		} else if (productivityAnalysis.totalSessions > 0 && productivityAnalysis.consistency < 50) {
			insights.push({
				type: 'tip',
				icon: Target,
				title: '근무 패턴을 규칙적으로 만들어보세요',
				message: '최장 연속 기록일과 전체 기록일을 비교한 지표입니다.',
				action: '생산성 팁 보기'
			})
		}

		// 최고 생산성 시간 인사이트
		if (productivityAnalysis.bestHour?.sessions >= 3) {
			const hourText = productivityAnalysis.bestHour.hour < 12 
				? `오전 ${productivityAnalysis.bestHour.hour}시` 
				: `오후 ${productivityAnalysis.bestHour.hour - 12}시`
			insights.push({
				type: 'tip',
				icon: Zap,
				title: `${hourText}에 시작한 근무의 기록 임금이 높아요`,
				message: `이 시간에 시작한 기록의 체류시간당 식대 제외 임금은 ${Math.round(productivityAnalysis.bestHour.totalHours > 0
					? productivityAnalysis.bestHour.income / productivityAnalysis.bestHour.totalHours 
					: 0
				).toLocaleString()}원을 벌고 있습니다.`,
				action: '시간대 분석 보기'
			})
		}

		// 요일별 패턴 인사이트
		const bestWeekday = weekdayAnalysis.reduce((best, current) => 
			(current.avgIncome ?? -Infinity) > (best.avgIncome ?? -Infinity) ? current : best
		, weekdayAnalysis[0])
		
		if (bestWeekday.count > 0 && bestWeekday.avgIncome != null) {
			insights.push({
				type: 'tip',
				icon: Calendar,
				title: `${bestWeekday.dayName}요일이 가장 수익성이 좋아요`,
				message: `평균 ${Math.round(bestWeekday.avgIncome).toLocaleString()}원을 벌고 있습니다.`,
				action: '요일별 분석 보기'
			})
		}

		// 데이터 부족 시 기본 인사이트
		if (insights.length === 0) {
			insights.push({
				type: 'tip',
				icon: Lightbulb,
				title: '더 많은 데이터가 쌓이면 개인화된 인사이트를 제공해드려요',
				message: '꾸준히 근무 기록을 입력하시면 맞춤형 분석과 조언을 받을 수 있습니다.',
				action: '근무 기록하기'
			})
		}

		return insights
	}, [incomeAnalysis, productivityAnalysis, weekdayAnalysis])

	if (!showModal) return null

	return (
		<div role="dialog" aria-modal="true" aria-label="데이터 인사이트" className={`fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center transition-opacity duration-300 ease-out ${animateModal ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"} z-layer-modal p-2 sm:p-4`}>
			<div className={`bg-cream-white dark:bg-gray-900 rounded-2xl shadow-xl dark:shadow-2xl dark:shadow-black/50 w-full min-w-0 max-w-[390px] sm:max-w-2xl lg:max-w-4xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden transform transition-transform duration-300 ease-out ${animateModal ? "translate-y-0 scale-100" : "translate-y-10 scale-95"}`}>
				
				{/* 🎨 Etos 스타일 헤더 - 모바일 최적화 */}
				<div className="analytics-header relative bg-gradient-to-r from-mint-green to-emerald-500 text-white p-4 sm:p-6 flex-shrink-0">
					<div className="absolute top-0 right-0 w-20 sm:w-32 h-20 sm:h-32 bg-white opacity-10 rounded-full -mr-10 sm:-mr-16 -mt-10 sm:-mt-16"></div>
					<div className="relative z-10 flex justify-between items-center">
						<div>
							<h2 className="text-lg sm:text-2xl font-bold break-keep flex items-center">
								<Activity className="w-5 h-5 sm:w-6 sm:h-6 mr-2 flex-shrink-0" />
								데이터 인사이트
							</h2>
							<p className="text-mint-100 text-xs sm:text-sm mt-1 break-keep">당신의 근무 패턴을 한눈에</p>
						</div>
						<button
							onClick={onClose}
							aria-label="통계 닫기" className="p-1.5 sm:p-2 hover:bg-white hover:bg-opacity-20 rounded-full transition-colors flex-shrink-0"
						>
							<X size={20} className="sm:w-6 sm:h-6" />
						</button>
					</div>
				</div>

				{/* 🎯 기간 선택 - 모바일 최적화 */}
				<div className="analytics-period bg-gray-50 dark:bg-gray-800 px-3 sm:px-6 py-3 sm:py-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
					<div className="flex space-x-1 sm:space-x-2 overflow-x-auto">
						{[
							{ key: "3months", label: "3개월", fullLabel: "최근 3개월" },
							{ key: "6months", label: "6개월", fullLabel: "최근 6개월" },
							{ key: "1year", label: "1년", fullLabel: "최근 1년" }
						].map(period => (
							<button
								key={period.key}
								onClick={() => setSelectedPeriod(period.key)} aria-pressed={selectedPeriod===period.key}
								className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${
									selectedPeriod === period.key
										? 'bg-mint-green text-white shadow'
										: 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
								}`}
							>
								<span className="sm:hidden">{period.label}</span>
								<span className="hidden sm:inline">{period.fullLabel}</span>
							</button>
						))}
					</div>
				</div>

				{/* 📊 탭 네비게이션 - 모바일 최적화 */}
				<div className="analytics-tabs bg-white dark:bg-gray-800 px-3 sm:px-6 py-2 sm:py-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
					<div className="flex space-x-1 overflow-x-auto">
						{[
							{ key: "overview", label: "개요", mobileLabel: "개요", icon: BarChart3 },
							{ key: "income", label: "수입 분석", mobileLabel: "수입", icon: DollarSign },
							{ key: "productivity", label: "생산성", mobileLabel: "생산성", icon: TrendingUp },
							{ key: "insights", label: "인사이트", mobileLabel: "팁", icon: Target }
						].map(tab => {
							const Icon = tab.icon
							return (
								<button
									key={tab.key}
									onClick={() => setSelectedTab(tab.key)} aria-pressed={selectedTab===tab.key}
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

				{/* 📈 컨텐츠 영역 - 모바일 최적화 */}
				<div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-6">
					<p className="text-xs text-gray-600 dark:text-gray-300 mb-3">{bounds.start} ~ {bounds.end} · 근무 시작일 기준</p>
					{!ready && <div role={failed?"alert":"status"} className="p-4 text-sm">
						{failed ? "통계를 불러오지 못했습니다." : "통계를 불러오는 중입니다."}
						{failed && <button className="ml-2 underline" onClick={()=>setRefresh(n=>n+1)}>다시 시도</button>}
					</div>}
					{ready && <>
					{overallStats.totalRecords===0 && <p className="mb-4 text-sm">선택한 기간에 근무기록이 없습니다.</p>}
					<p className="mb-3 text-xs text-gray-600 dark:text-gray-300">저장 임금 기준 · 체류시간당 임금은 식대 제외 기록 임금 ÷ 출퇴근 간격이며 계약 시급이나 실근로시간당 임금이 아닙니다.</p>
					{(overallStats.missingWages>0 || overallStats.missingDurations>0) && <p role="alert" className="mb-3 text-xs">일부 임금 또는 시간이 없어 확인 가능한 기록만 집계했습니다.</p>}
					{selectedTab === "overview" && (
						<div className="space-y-4 sm:space-y-6">
							{/* 전체 요약 카드 - 모바일에서 2x2 그리드 */}
							<div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 sm:gap-4">
								<div className="bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 shadow">
									<div className="flex flex-col sm:flex-row items-center sm:space-x-3 space-y-2 sm:space-y-0">
										<div className="p-1.5 sm:p-2 bg-green-100 dark:bg-green-900 rounded-lg flex-shrink-0">
											<DollarSign className="w-4 h-4 sm:w-5 sm:h-5 text-green-600 dark:text-green-400" />
										</div>
										<div className="text-center sm:text-left">
											<p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">총 수입</p>
											<p className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white break-all tabular-nums">
												{overallStats.totalIncome.toLocaleString()}원
											</p>
										</div>
									</div>
								</div>

								<div className="bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 shadow">
									<div className="flex flex-col sm:flex-row items-center sm:space-x-3 space-y-2 sm:space-y-0">
										<div className="p-1.5 sm:p-2 bg-blue-100 dark:bg-blue-900 rounded-lg flex-shrink-0">
											<Clock className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 dark:text-blue-400" />
										</div>
										<div className="text-center sm:text-left">
											<p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">총 출퇴근 간격</p>
											<p className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white break-all tabular-nums">
												{overallStats.totalHours.toFixed(1)}h
											</p>
										</div>
									</div>
								</div>

								<div className="bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 shadow">
									<div className="flex flex-col sm:flex-row items-center sm:space-x-3 space-y-2 sm:space-y-0">
										<div className="p-1.5 sm:p-2 bg-purple-100 dark:bg-purple-900 rounded-lg flex-shrink-0">
											<Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600 dark:text-purple-400" />
										</div>
										<div className="text-center sm:text-left">
											<p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">근무일수</p>
											<p className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white break-all tabular-nums">
												{overallStats.uniqueWorkDays}일
											</p>
										</div>
									</div>
								</div>

								<div className="bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 shadow">
									<div className="flex flex-col sm:flex-row items-center sm:space-x-3 space-y-2 sm:space-y-0">
										<div className="p-1.5 sm:p-2 bg-orange-100 dark:bg-orange-900 rounded-lg flex-shrink-0">
											<TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 dark:text-orange-400" />
										</div>
										<div className="text-center sm:text-left">
											<p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">체류시간당 임금</p>
											<p className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white break-all tabular-nums">
												{formatWon(overallStats.avgHourlyRate)}
											</p>
										</div>
									</div>
								</div>
							</div>

							<div className="bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 text-sm grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
								<div><p className="text-gray-600 dark:text-gray-300">근무일 평균 기록 수입</p><strong className="break-all tabular-nums">{formatWon(overallStats.avgDailyIncome)}</strong></div>
								<div><p className="text-gray-600 dark:text-gray-300">근무일 중앙값 수입</p><strong className="break-all tabular-nums">{formatWon(overallStats.medianDailyIncome)}</strong></div>
								<p className="text-xs text-gray-500 dark:text-gray-400 min-[360px]:col-span-2">같은 날의 기록을 합산한 후 계산 · 완전한 임금 기록 {overallStats.completeDays}일</p>
							</div>
							{/* 월별 트렌드 차트 - 모바일 최적화 */}
							<div className="bg-white dark:bg-gray-800 rounded-xl p-4 sm:p-6 shadow">
								<h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center break-keep">
									<BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-mint-green flex-shrink-0" />
									월별 수입 트렌드
								</h3>
								<div className="space-y-2 sm:space-y-3">
									{monthlyTrends.map((month, index) => {
										const maxIncome = Math.max(...monthlyTrends.map(m => m.income), 1)
										const widthPercent = Math.max(0,Math.min(100,month.income / maxIncome * 100))
										
										return (
											<div key={month.month} aria-label={month.month+" "+formatWon(month.income)} className="grid grid-cols-[3rem_minmax(0,1fr)] sm:grid-cols-[4rem_minmax(0,1fr)_auto] gap-x-2 gap-y-1 items-center">
												<div className="w-10 sm:w-16 text-xs sm:text-sm text-gray-600 dark:text-gray-400 flex-shrink-0">
													{dayjs(month.month).format('YY.MM')}
												</div>
												<div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-5 sm:h-6 relative min-w-0">
													<div 
														className="bg-gradient-to-r from-mint-green to-emerald-500 h-5 sm:h-6 rounded-full transition-all duration-500 ease-out"
														style={{ width: `${widthPercent}%` }}
													></div>

												</div>
												<div className="col-span-2 sm:col-span-1 text-xs sm:text-sm text-gray-600 dark:text-gray-400 text-right break-all tabular-nums">{formatWon(month.income)} · {month.hours.toFixed(1)}h
												</div>
											</div>
										)
									})}
								</div>
							</div>

							{/* 직업별 성과 비교 - 모바일 최적화 */}
							<div className="bg-white dark:bg-gray-800 rounded-xl p-4 sm:p-6 shadow">
								<h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center break-keep">
									<PieChart className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-mint-green flex-shrink-0" />
									직업별 성과 비교
								</h3>
								<div className="space-y-3 sm:space-y-4">
									{jobAnalytics.map((job, index) => {
										const colors = ['bg-mint-green', 'bg-blue-500', 'bg-purple-500', 'bg-orange-500', 'bg-pink-500']
										const color = colors[index % colors.length]
										
										return (
											<div key={job.jobId} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 sm:p-4">
												<div className="flex items-center justify-between mb-2 sm:mb-3">
													<div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
														<div className={`w-3 h-3 sm:w-4 sm:h-4 ${color} rounded-full flex-shrink-0`}></div>
														<h4 className="font-medium text-gray-900 dark:text-white text-sm sm:text-base truncate break-keep">{job.jobName}</h4>
													</div>
													<div className="text-right min-w-0 max-w-[58%] break-all">
														<p className="text-sm sm:text-lg font-bold text-gray-900 dark:text-white">
															{job.totalIncome.toLocaleString()}원
														</p>
														<p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
															{formatWon(job.avgHourlyRate)}/h
														</p>
													</div>
												</div>
												<div className="grid grid-cols-3 gap-2 sm:gap-4 text-center">
													<div>
														<p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 break-keep">근무시간</p>
														<p className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white">{job.totalHours.toFixed(1)}h</p>
													</div>
													<div>
														<p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 break-keep">근무일수</p>
														<p className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white">{job.workDays}일</p>
													</div>
													<div>
														<p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 break-keep">기록수</p>
														<p className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white">{job.records}회</p>
													</div>
												</div>
											</div>
										)
									})}
								</div>
							</div>
						</div>
					)}

					{selectedTab === "income" && (
						<div className="space-y-4 sm:space-y-6">
							{/* 📈 수입 트렌드 요약 카드 */}
							<div className="bg-white dark:bg-gray-800 rounded-xl p-4 sm:p-6 shadow">
								<h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center break-keep">
									<TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-mint-green flex-shrink-0" />
									수입 트렌드
								</h3>
								
								<div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
									{/* 전월 같은 일수 대비 변화 */}
									<div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
										<div className="flex items-center justify-between mb-2">
											<span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">전월 같은 일수 대비</span>
											{incomeAnalysis.trend === 'up' ? (
												<ArrowUp className="w-4 h-4 text-green-500" />
											) : incomeAnalysis.trend === 'down' ? (
												<ArrowDown className="w-4 h-4 text-red-500" />
											) : (
												<Minus className="w-4 h-4 text-gray-400" />
											)}
										</div>
										<div className={`text-sm sm:text-base font-bold ${
											incomeAnalysis.trend === 'up' ? 'text-green-600 dark:text-green-400' :
											incomeAnalysis.trend === 'down' ? 'text-red-600 dark:text-red-400' :
											'text-gray-600 dark:text-gray-400'
										}`}>
											{incomeAnalysis.changePercent == null ? '비교 기준 없음' : (incomeAnalysis.changePercent>0?'+':'')+incomeAnalysis.changePercent.toFixed(1)+'%'}
										</div>
										<div className="text-xs text-gray-500 dark:text-gray-400">
											{incomeAnalysis.change == null ? '이전 기간 기록 수입 0원 또는 불완전' : (incomeAnalysis.change>0?'+':'')+formatWon(incomeAnalysis.change)}
										</div>
									</div>
									
									{/* 일평균 수입 */}
									<div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
										<div className="flex items-center justify-between mb-2">
											<span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">일평균 수입</span>
											<Calendar className="w-4 h-4 text-blue-500" />
										</div>
										<div className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
											{formatWon(overallStats.avgDailyIncome)}
										</div>
										<div className="text-xs text-gray-500 dark:text-gray-400">
											{overallStats.uniqueWorkDays}일 근무
										</div>
									</div>
									
									{/* 체류시간당 임금 */}
									<div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
										<div className="flex items-center justify-between mb-2">
											<span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">체류시간당 임금</span>
											<Clock className="w-4 h-4 text-purple-500" />
										</div>
										<div className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
											{formatWon(overallStats.avgHourlyRate)}
										</div>
										<div className="text-xs text-gray-500 dark:text-gray-400">
											{overallStats.totalHours.toFixed(1)}시간
										</div>
									</div>
								</div>
							</div>

							{/* 📊 요일별 수입 패턴 */}
							<div className="bg-white dark:bg-gray-800 rounded-xl p-4 sm:p-6 shadow">
								<h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center break-keep">
									<Calendar className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-mint-green flex-shrink-0" />
									요일별 수입 패턴
								</h3>
								
								<div className="space-y-2 sm:space-y-3">
									{weekdayAnalysis.map((day) => {
										const maxIncome = Math.max(...weekdayAnalysis.map(d => d.income), 1)
										const widthPercent = Math.max(0,Math.min(100,day.income / maxIncome * 100))
										
										return (
											<div key={day.day} aria-label={day.dayName+"요일 "+formatWon(day.income)} className="grid grid-cols-[1.5rem_minmax(0,1fr)] sm:grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-2 gap-y-1 items-center">
												<div className="w-6 sm:w-8 text-xs sm:text-sm text-gray-600 dark:text-gray-400 flex-shrink-0">
													{day.dayName}
												</div>
												<div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-4 sm:h-5 relative min-w-0">
													<div 
														className={`h-4 sm:h-5 rounded-full transition-all duration-500 ease-out ${
															day.day === 0 || day.day === 6 
																? 'bg-gradient-to-r from-coral-pink to-pink-500' 
																: 'bg-gradient-to-r from-mint-green to-emerald-500'
														}`}
														style={{ width: `${widthPercent}%` }}
													></div>

												</div>
												<div className="col-span-2 sm:col-span-1 text-xs sm:text-sm text-gray-600 dark:text-gray-400 text-right break-all tabular-nums">{formatWon(day.income)} · {day.count}일
												</div>
											</div>
										)
									})}
								</div>
							</div>

							{/* 📊 월별 상세 비교 */}
							<div className="bg-white dark:bg-gray-800 rounded-xl p-4 sm:p-6 shadow">
								<h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center break-keep">
									<BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-mint-green flex-shrink-0" />
									월별 상세 비교
								</h3>
								
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
									{monthlyTrends.slice(-4).map((month, index) => (
										<div key={month.month} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3">
											<div className="flex items-center justify-between mb-2">
												<h4 className="font-medium text-gray-900 dark:text-white text-sm sm:text-base">
													{dayjs(month.month).format('YY.MM')}
												</h4>
												<div className="text-right">
													<div className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
														{month.income.toLocaleString()}원
													</div>
												</div>
											</div>
											<div className="grid grid-cols-2 gap-2 text-center">
												<div>
													<p className="text-xs text-gray-500 dark:text-gray-400 break-keep">근무시간</p>
													<p className="text-sm font-semibold text-gray-900 dark:text-white">{month.hours.toFixed(1)}h</p>
												</div>
												<div>
													<p className="text-xs text-gray-500 dark:text-gray-400 break-keep">근무일</p>
													<p className="text-sm font-semibold text-gray-900 dark:text-white">{month.workDays}일</p>
												</div>
											</div>
										</div>
									))}
								</div>
							</div>
						</div>
					)}

					{selectedTab === "productivity" && (
						<div className="space-y-4 sm:space-y-6">
							{/* ⚡ 생산성 요약 카드 */}
							<div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
								{/* 평균 세션 길이 */}
								<div className="bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 shadow">
									<div className="flex flex-col sm:flex-row items-center sm:space-x-3 space-y-2 sm:space-y-0">
										<div className="p-1.5 sm:p-2 bg-blue-100 dark:bg-blue-900 rounded-lg flex-shrink-0">
											<Timer className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 dark:text-blue-400" />
										</div>
										<div className="text-center sm:text-left">
											<p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">평균 세션</p>
											<p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
												{productivityAnalysis.avgSessionLength.toFixed(1)}h
											</p>
										</div>
									</div>
								</div>

								{/* 최고 연속 근무일 */}
								<div className="bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 shadow">
									<div className="flex flex-col sm:flex-row items-center sm:space-x-3 space-y-2 sm:space-y-0">
										<div className="p-1.5 sm:p-2 bg-orange-100 dark:bg-orange-900 rounded-lg flex-shrink-0">
											<Award className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 dark:text-orange-400" />
										</div>
										<div className="text-center sm:text-left">
											<p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">최고 연속</p>
											<p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
												{productivityAnalysis.maxStreak}일
											</p>
										</div>
									</div>
								</div>

								{/* 연속근무일 비율 */}
								<div className="bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 shadow col-span-2 sm:col-span-1">
									<div className="flex flex-col sm:flex-row items-center sm:space-x-3 space-y-2 sm:space-y-0">
										<div className="p-1.5 sm:p-2 bg-purple-100 dark:bg-purple-900 rounded-lg flex-shrink-0">
											<Zap className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600 dark:text-purple-400" />
										</div>
										<div className="text-center sm:text-left">
											<p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-keep">연속근무 비율</p>
											<p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
												{productivityAnalysis.consistency.toFixed(0)}%
											</p>
										</div>
									</div>
								</div>
							</div>

							{/* 🕐 출근 시각별 기록 임금 비교 */}
							<div className="bg-white dark:bg-gray-800 rounded-xl p-4 sm:p-6 shadow">
								<h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center break-keep">
									<Zap className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-mint-green flex-shrink-0" />
									출근 시각별 기록 임금 비교
								</h3>
								
								<div className="bg-gradient-to-r from-mint-green/10 to-emerald-500/10 dark:from-mint-green/20 dark:to-emerald-500/20 rounded-lg p-4 border border-mint-green/20">
									<div className="text-center">
									{productivityAnalysis.bestHour ? <>
										<div className="text-2xl font-bold">{String(productivityAnalysis.bestHour.hour).padStart(2,"0")}:00</div>
										<div className="text-sm">{formatWon(productivityAnalysis.bestHour.income/productivityAnalysis.bestHour.totalHours)}/h</div>
										<div className="text-xs">{productivityAnalysis.bestHour.sessions}회 시작 기록</div>
									</> : <p className="text-sm">비교 가능한 시작 시간대의 기록이 부족합니다.</p>}
									<p className="mt-2 text-xs text-gray-600 dark:text-gray-300">출근 시각별 전체 세션을 비교합니다. 특정 시간대 자체의 생산성을 의미하지 않습니다.</p>
									</div>
								</div>
							</div>

							{/* 📊 근무 패턴 분석 */}
							<div className="bg-white dark:bg-gray-800 rounded-xl p-4 sm:p-6 shadow">
								<h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center break-keep">
									<BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-mint-green flex-shrink-0" />
									근무 패턴 분석
								</h3>
								
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
									{/* 근무 세션 통계 */}
									<div className="space-y-3">
										<h4 className="font-medium text-gray-900 dark:text-white text-sm">근무 세션 정보</h4>
										<div className="space-y-2">
											<div className="flex justify-between items-center">
												<span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">총 세션 수</span>
												<span className="text-sm font-semibold text-gray-900 dark:text-white">
													{productivityAnalysis.totalSessions}회
												</span>
											</div>
											<div className="flex justify-between items-center">
												<span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">평균 길이</span>
												<span className="text-sm font-semibold text-gray-900 dark:text-white">
													{productivityAnalysis.avgSessionLength.toFixed(1)}시간
												</span>
											</div>
											<div className="flex justify-between items-center">
												<span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">최고 연속</span>
												<span className="text-sm font-semibold text-gray-900 dark:text-white">
													{productivityAnalysis.maxStreak}일
												</span>
											</div>
										</div>
									</div>
									
									{/* 효율성 지표 */}
									<div className="space-y-3">
										<h4 className="font-medium text-gray-900 dark:text-white text-sm">효율성 지표</h4>
										<div className="space-y-2">
											<div className="flex justify-between items-center">
												<span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">연속근무일 비율</span>
												<span className="text-sm font-semibold text-gray-900 dark:text-white">
													{productivityAnalysis.consistency.toFixed(0)}%
												</span>
											</div>
											<div className="flex justify-between items-center">
												<span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">체류시간당 임금</span>
												<span className="text-sm font-semibold text-gray-900 dark:text-white">
													{formatWon(overallStats.avgHourlyRate)}
												</span>
											</div>
											<div className="flex justify-between items-center">
												<span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">일평균 수입</span>
												<span className="text-sm font-semibold text-gray-900 dark:text-white">
													{formatWon(overallStats.avgDailyIncome)}
												</span>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>
					)}

					{selectedTab === "insights" && (
						<div className="space-y-4 sm:space-y-6">
							{/* 🧠 인사이트 카드들 */}
							<div className="space-y-3 sm:space-y-4">
								{smartInsights.map((insight, index) => {
									const Icon = insight.icon
									const bgColor = insight.type === 'positive' ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800' :
													insight.type === 'warning' ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800' :
													'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
									
									const iconColor = insight.type === 'positive' ? 'text-green-600 dark:text-green-400' :
													insight.type === 'warning' ? 'text-orange-600 dark:text-orange-400' :
													'text-blue-600 dark:text-blue-400'

									return (
										<div key={index} className={`${bgColor} border rounded-xl p-4 sm:p-5`}>
											<div className="flex items-start space-x-3 sm:space-x-4">
												<div className="flex-shrink-0">
													<div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm">
														<Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${iconColor}`} />
													</div>
												</div>
												<div className="flex-1 min-w-0">
													<h3 className="font-semibold text-gray-900 dark:text-white text-sm sm:text-base break-keep mb-1">
														{insight.title}
													</h3>
													<p className="text-gray-600 dark:text-gray-300 text-xs sm:text-sm break-keep leading-relaxed mb-3">
														{insight.message}
													</p>
													<button 
														onClick={() => {
															// 🎯 실제 기능 구현: 관련 탭으로 이동하고 피드백 제공
															if (insight.action.includes('월별') || insight.action.includes('수입')) {
																setSelectedTab('income')
																showToast('수입 분석 탭으로 이동했습니다', 'success')
															} else if (insight.action.includes('생산성') || insight.action.includes('패턴')) {
																setSelectedTab('productivity')
																showToast('생산성 분석 탭으로 이동했습니다', 'success')
															} else if (insight.action.includes('시간대')) {
																setSelectedTab('productivity')
																showToast('출근 시각별 기록 임금 비교를 확인해보세요!', 'info')
															} else if (insight.action.includes('요일별')) {
																setSelectedTab('income')
																showToast('요일별 수입 패턴을 확인해보세요!', 'info')
															} else {
																// 기본 액션들
																if (insight.action.includes('근무 기록')) {
																	onClose() // 모달 닫고 메인 화면으로
																	showToast('캘린더에서 날짜를 선택해 근무를 기록하세요', 'info')
																}
															}
														}}
														className={`text-xs sm:text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${
															insight.type === 'positive' ? 'bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300 hover:bg-green-200 dark:hover:bg-green-700' :
															insight.type === 'warning' ? 'bg-orange-100 dark:bg-orange-800 text-orange-700 dark:text-orange-300 hover:bg-orange-200 dark:hover:bg-orange-700' :
															'bg-blue-100 dark:bg-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-700'
														}`}
													>
														{insight.action}
													</button>
												</div>
											</div>
										</div>
									)
								})}
							</div>

							{/* 🎯 개선 제안 */}
							<div className="bg-white dark:bg-gray-800 rounded-xl p-4 sm:p-6 shadow">
								<h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center break-keep">
									<Target className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-mint-green flex-shrink-0" />
									개선 제안
								</h3>
								
								<div className="space-y-3">
									{/* 수입 목표 */}
									<div className="flex items-start space-x-3">
										<div className="w-6 h-6 bg-mint-green/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
											<DollarSign className="w-3 h-3 text-mint-green" />
										</div>
										<div className="flex-1 min-w-0">
											<h4 className="font-medium text-gray-900 dark:text-white text-sm break-keep">
												25일 근무 가정: {formatWon(overallStats.avgDailyIncome == null ? null : overallStats.avgDailyIncome * 25)}
											</h4>
											<p className="text-xs text-gray-600 dark:text-gray-400 break-keep leading-relaxed">
												기록 평균을 단순 적용한 가정값이며 실제 지급액 예측이 아닙니다.
											</p>
										</div>
									</div>

									{/* 시간 최적화 */}
									<div className="flex items-start space-x-3">
										<div className="w-6 h-6 bg-blue-500/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
											<Clock className="w-3 h-3 text-blue-500" />
										</div>
										<div className="flex-1 min-w-0">
											<h4 className="font-medium text-gray-900 dark:text-white text-sm break-keep">
												평균 근무 세션: {productivityAnalysis.avgSessionLength.toFixed(1)}시간 세션
											</h4>
											<p className="text-xs text-gray-600 dark:text-gray-400 break-keep leading-relaxed">
												중앙값 {productivityAnalysis.medianSessionLength == null ? "—" : productivityAnalysis.medianSessionLength.toFixed(1)+"시간"} · 최적 근무시간을 의미하지 않습니다.
											</p>
										</div>
									</div>

									{/* 일관성 개선 */}
									{productivityAnalysis.consistency < 70 && (
										<div className="flex items-start space-x-3">
											<div className="w-6 h-6 bg-purple-500/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
												<Zap className="w-3 h-3 text-purple-500" />
											</div>
											<div className="flex-1 min-w-0">
												<h4 className="font-medium text-gray-900 dark:text-white text-sm break-keep">
													규칙적인 근무 패턴 만들기
												</h4>
												<p className="text-xs text-gray-600 dark:text-gray-400 break-keep leading-relaxed">
													연속근무일 비율은 관찰값이며 적절한 근무 일정은 계약과 휴식 조건에 따라 달라집니다.
												</p>
											</div>
										</div>
									)}
								</div>
							</div>
						</div>
					)}
					</>}
				</div>

				{/* 액션 버튼 - 모바일 최적화 */}
				<div className="analytics-footer bg-gray-50 dark:bg-gray-800 px-3 sm:px-6 py-3 sm:py-4 flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3 flex-shrink-0">
					<button
						onClick={onClose}
						className="w-full sm:w-auto px-4 sm:px-6 py-2 bg-gray-400 dark:bg-gray-600 text-gray-700 dark:text-white rounded-full hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors text-sm sm:text-base"
					>
						닫기
					</button>
					<button disabled={!ready}
						onClick={() => {
							if (!ready) return
							// 🎯 통계 리포트 CSV 내보내기 기능
							try {
								// 통계 데이터를 CSV 형식으로 변환
								const csvData = []
								
								// 헤더
								csvData.push(['시급이요 통계 리포트', `${selectedPeriod === '3months' ? '최근 3개월' : selectedPeriod === '6months' ? '최근 6개월' : '최근 1년'}`])
								csvData.push(['조회 기간',bounds.start,bounds.end])
								csvData.push(['생성일', dayjs().format('YYYY-MM-DD HH:mm')])
								csvData.push([]) // 빈 줄
								
								// 전체 요약
								csvData.push(['=== 전체 요약 ==='])
								csvData.push(['총 수입', `${overallStats.totalIncome.toLocaleString()}원`])
								csvData.push(['총 출퇴근 간격', `${overallStats.totalHours.toFixed(1)}시간`])
								csvData.push(['근무일 평균 수입',formatWon(overallStats.avgDailyIncome)])
								csvData.push(['근무일 중앙값 수입',formatWon(overallStats.medianDailyIncome)])
								csvData.push(['근무일수', `${overallStats.uniqueWorkDays}일`])
								csvData.push(['체류시간당 임금', `${formatWon(overallStats.avgHourlyRate)}`])
								csvData.push([]) // 빈 줄
								
								// 월별 트렌드
								csvData.push(['=== 월별 트렌드 ==='])
								csvData.push(['월', '수입(원)', '출퇴근 간격(h)', '근무일수'])
								monthlyTrends.forEach(month => {
									csvData.push([
										dayjs(month.month).format('YYYY년 M월'),
										month.income.toLocaleString(),
										month.hours.toFixed(1),
										month.workDays
									])
								})
								csvData.push([]) // 빈 줄
								
								// 직업별 성과
								csvData.push(['=== 직업별 성과 ==='])
								csvData.push(['직업명', '총수입(원)', '출퇴근 간격(h)', '근무일수', '체류시간당 임금(식대 제외, 원)'])
								jobAnalytics.forEach(job => {
									csvData.push([
										job.jobName,
										job.totalIncome.toLocaleString(),
										job.totalHours.toFixed(1),
										job.workDays,
										job.avgHourlyRate==null?"":Math.round(job.avgHourlyRate).toString()
									])
								})
								csvData.push([]) // 빈 줄
								
								// 요일별 패턴
								csvData.push(['=== 요일별 패턴 ==='])
								csvData.push(['요일', '총수입(원)', '근무일수', '평균수입(원)'])
								weekdayAnalysis.forEach(day => {
									if (day.count > 0) {
										csvData.push([
											day.dayName + '요일',
											day.income.toLocaleString(),
											day.count,
											day.avgIncome==null?"":Math.round(day.avgIncome).toString()
										])
									}
								})
								
								// CSV 문자열 생성
								const csvContent = csvData.map(row => 
									row.map(cell => { const v=String(cell??""); return '"'+(/^[=+@-]/.test(v) ? "'"+v : v).replaceAll('"','""')+'"' }).join(',')
								).join('\n')
								
								// 파일 다운로드
								const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' })
								const link = document.createElement('a')
								const url = URL.createObjectURL(blob)
								link.setAttribute('href', url)
								link.setAttribute('download', `시급이요_통계리포트_${dayjs().format('YYYY-MM-DD')}.csv`)
								link.style.visibility = 'hidden'
								document.body.appendChild(link)
								link.click()
								document.body.removeChild(link)
								URL.revokeObjectURL(url)
								
								showToast('통계 리포트가 다운로드되었습니다!', 'success')
							} catch (error) {
								console.error('CSV 내보내기 오류:', error)
								showToast('리포트 내보내기에 실패했습니다', 'error')
							}
						}}
						className="w-full sm:w-auto px-4 sm:px-6 py-2 bg-mint-green text-white rounded-full hover:bg-mint-green-dark transition-colors text-sm sm:text-base break-keep"
					>
						리포트 내보내기
					</button>
				</div>
			</div>
		</div>
	)
}

export default AnalyticsModal
