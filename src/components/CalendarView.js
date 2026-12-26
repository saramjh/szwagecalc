import ContextFairy from "../features/onboarding/ContextFairy"
import {useNovicePreview} from "../features/onboarding/NoviceFixture"
import {useCommunityUnread} from "../features/community/useCommunityServer"
import {BADGES_ENABLED} from "../app/runtime"
import BadgeCollection,{useBadgeCollection,AchievementEntry} from "../features/badges/BadgeCollection"
import LedgerGuide from "../features/guide/LedgerGuide"
import RightsCommunity from "../features/community/RightsCommunity"
import CalculatorTools from "../features/calculator/CalculatorTools"
import CalculatorImport from "../features/calculator/CalculatorImport"
import {readCalculatorDraft,clearCalculatorDraft,validateCalculatorDraft} from "../features/calculator/calculatorDraft"
import WeeklyIncome from "../features/reports/WeeklyIncome"
import {useWorkspaceRoute,isLegacyAddShortcut} from "../app/useWorkspaceRoute"
import RightsArticlePage from "../features/rights/RightsArticlePage"
import {formatDurationMinutes} from "../utils/formatDuration"
import FittedDayBadge from "../features/calendar/FittedDayBadge"
import {getKrPublicHoliday} from "../features/calendar/krPublicHolidays"
import CalendarJobLabels,{getCalendarJobs} from "../features/calendar/CalendarJobLabels"
import CalendarWorkspace from "../features/calendar/CalendarWorkspace"
import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from "react"
import dayjs from "../utils/dayjsUtils"
import { parseHHmm } from "../utils/time"
import {useCalendarRecords} from "../features/calendar/useCalendarRecords"
import { computeMonthlySummary, findNextPayday } from "../utils/insights"
const DailyRecordListModal = lazy(() => import("./DailyRecordListModal"))
const MonthlyReportModal = lazy(() => import("./MonthlyReportModal"))
const InteractiveTour = lazy(() => import("./InteractiveTour"))
const DailyRecordModal = lazy(() => import("./DailyRecordModal"))
const WeeklySummaryBar = lazy(() => import("./WeeklySummaryBar"))
const AnalyticsModal = lazy(() => import("./AnalyticsModal"))

const CalendarView = ({ onOpenHourlyRateModal, onOpenJobManagement, session, jobs, historyJobs=jobs, historyJobsReady=true, rateRevision=0, onSaveHourlyRate, onWorkspaceStatus }) => {
	const [date, setDate] = useState(new Date())
 const {route,navigate}=useWorkspaceRoute()
 const communityUnread=useCommunityUnread(session?.user?.id,route)
 const [shortcutPending,setShortcutPending]=useState(()=>isLegacyAddShortcut(window.location.hash))
 const [shortcutBlocked,setShortcutBlocked]=useState(()=>document.body.classList.contains("modal-open"))
 const badgeCollection=useBadgeCollection({enabled:BADGES_ENABLED,userId:session?.user?.id,route})
 const badgeUnread=badgeCollection.active?badgeCollection.receipt?.unseen?.length||0:0
 useEffect(()=>{onWorkspaceStatus?.({userId:session?.user?.id,route,badgeUnread})},[onWorkspaceStatus,session?.user?.id,route,badgeUnread])
 const [rightsStore,setRightsStore]=useState({questions:[],comments:{}})
 const {workRecords,loadedMonth,loadedAt,refreshFailedAt,fetchWorkRecords}=useCalendarRecords(session,date)
	const [isDailyRecordListModalOpen, setIsDailyRecordListModalOpen] = useState(false)
	const [selectedDateForDailyModal, setSelectedDateForDailyModal] = useState(null)
	const [selectedMonthForMonthlyModal, setSelectedMonthForMonthlyModal] = useState(new Date())
 const [conditionReviewRequest,setConditionReviewRequest]=useState(null)
	

	const [isTourActive, setIsTourActive] = useState(false)
	const [currentTourStep, setCurrentTourStep] = useState(0)
	const [hasCheckedReport, setHasCheckedReport] = useState(() => {
		return localStorage.getItem('guide-progress-checkedReport') === 'true'
	})
	const [hasSetHourlyRate, setHasSetHourlyRate] = useState(() => {
		return localStorage.getItem('guide-progress-setHourlyRate') === 'true'
	})

	// 진행 상태를 localStorage에 저장
	useEffect(() => {
		if(document.documentElement.dataset.demo!=="true")localStorage.setItem('guide-progress-checkedReport', hasCheckedReport.toString())
	}, [hasCheckedReport])

	useEffect(() => {
		if(document.documentElement.dataset.demo!=="true")localStorage.setItem('guide-progress-setHourlyRate', hasSetHourlyRate.toString())
	}, [hasSetHourlyRate])
   const [isQuickModalOpen, setIsQuickModalOpen] = useState(false)
  const [quickPrefill, setQuickPrefill] = useState(null)
 const [savedImport,setSavedImport]=useState(null)
 const [calculatorDraft,setCalculatorDraft]=useState(()=>readCalculatorDraft())
 const receiveCalculatorDraft=draft=>{if(calculatorDraft)return false;const valid=validateCalculatorDraft(draft);if(!valid)return false;setCalculatorDraft(valid);navigate("calendar");return true}
 const discardCalculatorDraft=()=>{clearCalculatorDraft();setCalculatorDraft(null)}
 const importSaved=()=>{setDate(selectedDateForDailyModal);setSavedImport({month:dayjs(selectedDateForDailyModal).format("YYYY-MM"),at:Date.now()});discardCalculatorDraft();window.scrollTo({top:0,behavior:"auto"})}
 const importFeedback=savedImport?.month===dayjs(date).format("YYYY-MM")?(loadedMonth===savedImport.month&&loadedAt>=savedImport.at?"ready":refreshFailedAt>=savedImport.at?"failed":"pending"):null
 const openCalculatorDraft=(day,jobId)=>{setSelectedDateForDailyModal(day);setQuickPrefill({jobId,start:calculatorDraft.start,end:calculatorDraft.end,wageType:"hourly",calculatorDraft});setIsQuickModalOpen(true)}


  // 🚀 성능 최적화: 월별 요약 결과 메모이제이션
  const computedSummary = useMemo(() => {
    const sum = computeMonthlySummary(workRecords, date)
    const next = findNextPayday(jobs, date)
    return {
      totalIncome: sum.totalIncome,
      totalHours: sum.totalHours,
      averageHourly: sum.averageHourly,
      nextPaydayText: next ? `${next.date.format("M월 D일")}` : "—",
    }
  }, [workRecords, jobs, date])
  

    const novice=useNovicePreview(jobs,session?.user?.id,navigate,route,workRecords,loadedMonth===dayjs(date).format("YYYY-MM")&&!!loadedAt,rateRevision,onOpenJobManagement)
    const openConditionReview=(pendingDate,jobId)=>{const target=pendingDate?dayjs(pendingDate).toDate():date;setSelectedMonthForMonthlyModal(target);setConditionReviewRequest({month:dayjs(target).format("YYYY-MM"),jobId});novice.onFollowupOpened(dayjs(target).format("YYYY-MM-DD"),jobId);navigate("payroll")}
    // A restored short guide must reopen the original record's month, not silently switch to today.
    useEffect(()=>{if(route==="payroll"&&novice.followupReviewDate){const d=dayjs(novice.followupReviewDate);setSelectedMonthForMonthlyModal(d.toDate());setConditionReviewRequest(previous=>previous?.month===d.format("YYYY-MM")?previous:{month:d.format("YYYY-MM")})}},[route,novice.followupReviewDate])
    const weeklyPending=novice.pending({range:{start:dayjs(date).startOf("month").subtract(8,"day").format("YYYY-MM-DD"),end:dayjs(date).endOf("month").add(8,"day").format("YYYY-MM-DD")}})
    const openWeeklyReview=({jobId,kind,date:reviewDate})=>{
      if(kind==="weekly"&&jobs.some(j=>j.id===jobId&&!j.is_deleted)){onOpenJobManagement({jobId,section:"weekly",reviewDate});return}
      if(kind==="payroll"){openConditionReview(reviewDate,jobId);return}
      setSelectedDateForDailyModal(dayjs(reviewDate).toDate());setIsDailyRecordListModalOpen(true)
    }
    const handleDateClick = useCallback((newDate) => {
        setSelectedDateForDailyModal(newDate)
        const formattedDate = dayjs(newDate).format("YYYY-MM-DD")
        const daily = workRecords.filter((r) => r.date === formattedDate)
        if (daily.length === 0 && !novice.pending({range:{start:formattedDate,end:formattedDate}}).length) {
            const jobId = jobs && jobs.length > 0 ? jobs[0].id : null
            setQuickPrefill({ jobId, start: novice.beginner?"":"13:00", end: novice.beginner?"":"17:00", wageType: "hourly" })
            setIsQuickModalOpen(true)
        } else {
            setIsDailyRecordListModalOpen(true)
        }
    },[workRecords,jobs,novice])

    // Existing installed PWA launch shortcuts: same date-entry flow, never autosave.
    useEffect(()=>{
      const request=()=>{
        const pending=isLegacyAddShortcut(window.location.hash)
        setShortcutPending(pending)
      }
      window.addEventListener("hashchange",request)
      window.addEventListener("popstate",request)
      return()=>{window.removeEventListener("hashchange",request);window.removeEventListener("popstate",request)}
    },[])
    useEffect(()=>{
      if(!shortcutPending)return
      const sync=()=>setShortcutBlocked(document.body.classList.contains("modal-open"))
      const observer=new MutationObserver(sync)
      observer.observe(document.body,{attributes:true,attributeFilter:["class"]})
      sync()
      return()=>observer.disconnect()
    },[shortcutPending])
    useEffect(()=>{
      if(!shortcutPending||!isLegacyAddShortcut(window.location.hash)||route!=="calendar")return
      if(shortcutBlocked||document.body.classList.contains("modal-open")||isQuickModalOpen||isDailyRecordListModalOpen)return
      const today=new Date()
      const month=dayjs(today).format("YYYY-MM")
      if(dayjs(date).format("YYYY-MM")!==month){setDate(today);return}
      if(loadedMonth!==month||!jobs.length)return
      window.history.replaceState(null,"",window.location.pathname+window.location.search+"#/calendar")
      setShortcutPending(false)
      handleDateClick(today)
    },[shortcutPending,shortcutBlocked,route,date,loadedMonth,jobs,handleDateClick,isQuickModalOpen,isDailyRecordListModalOpen])

	const handleDailyRecordListModalClose = () => {
		setIsDailyRecordListModalOpen(false)
	}

    useEffect(()=>{
        const guide=()=>navigate("guide")
        const rates=()=>{setHasSetHourlyRate(true);onOpenHourlyRateModal?.()}
        window.addEventListener("sigub-open-guide",guide)
        window.addEventListener("sigub-open-rate",rates)
        return()=>{window.removeEventListener("sigub-open-guide",guide);window.removeEventListener("sigub-open-rate",rates)}
    },[onOpenHourlyRateModal,navigate])

    const handleMonthlyModalOpen=()=>{
        if(route!=="payroll")setSelectedMonthForMonthlyModal(new Date())
        navigate("payroll")
        setHasCheckedReport(true)
    }
    const handleOpenHourlyRateModal=()=>{
        setHasSetHourlyRate(true)
        onOpenHourlyRateModal?.()
    }
    const startTour=()=>{
        navigate("calendar")
        setDate(new Date())
        setCurrentTourStep(0)
        setIsTourActive(true)
    }
    const finishTour=()=>{
        setIsTourActive(false)
        setCurrentTourStep(0)
        navigate("guide")
    }
    const guideProgress={hasJobs:jobs.length>0,hasSetHourlyRate,hasCheckedReport}
    // Rate guidance belongs to the guide and editor, not the calendar footer.
    const contextualAction=jobs.length===0?{label:"직업을 먼저 설정해 주세요.",action:"직업 관리",onClick:onOpenJobManagement}:null

	const getPaydayJobsForDate = (date) => {
		return jobs.filter((job) => {
			if (!job.payday) return false
			const currentYear = date.getFullYear()
			const currentMonth = date.getMonth()
			const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0).getDate()
			const actualPayday = Math.min(job.payday, lastDayOfMonth)
			return date.getDate() === actualPayday
		})
	}

    const generateCalendarCells = () => {
        const current = dayjs(date)
        const startOfMonth = current.startOf("month")
        const daysInMonth = current.daysInMonth()
        const startWeekday = startOfMonth.day() // 0=Sun
        const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7
        const cells = []

        // income buckets for heatmap
        const incomeByDate = new Map()
        for (const r of workRecords) {
            const key = r.date
            incomeByDate.set(key, (incomeByDate.get(key) || 0) + (r.daily_wage || 0))
        }
        const values = Array.from(incomeByDate.values())
        const maxIncome = values.length ? Math.max(...values) : 0
        const bucketFor = (amt) => {
            if (!maxIncome || !amt) return 0
            const ratio = amt / maxIncome
            if (ratio >= 0.9) return 5
            if (ratio >= 0.7) return 4
            if (ratio >= 0.5) return 3
            if (ratio >= 0.3) return 2
            return 1
        }

        for (let i = 0; i < totalCells; i++) {
            const dayNum = i - startWeekday + 1
            const inMonth = dayNum >= 1 && dayNum <= daysInMonth
            const cellDate = inMonth ? startOfMonth.add(dayNum - 1, "day").toDate() : null

            if (!inMonth) {
                cells.push(
                    <div key={`empty-${i}`} className="calendar-cell">
                        <div className="calendar-cell-inner cell-stroke bg-transparent" />
                    </div>
                )
                continue
            }

            const paydayJobs = getPaydayJobsForDate(cellDate)
            const formattedDate = dayjs(cellDate).format("YYYY-MM-DD")
            const publicHoliday = getKrPublicHoliday(formattedDate)
            const pendingForDay=novice.pending({range:{start:formattedDate,end:formattedDate}})
            const dailyRecords = workRecords.filter((rec) => rec.date === formattedDate)
            const dailyJobs = getCalendarJobs([...dailyRecords,...pendingForDay],jobs)
            const isToday = dayjs().isSame(dayjs(cellDate), "day")
            const dow = dayjs(cellDate).day()
            const income = incomeByDate.get(formattedDate) || 0
            const heat = bucketFor(income)
            // compute total records and total hours for chips
            const recordCount = dailyRecords.length+pendingForDay.length
            const totalMinutes = dailyRecords.reduce((acc, rec) => {
                if (!rec.start_time || !rec.end_time) return acc
                const start = parseHHmm(rec.start_time)
                let end = parseHHmm(rec.end_time)
                if (!start || !end) return acc
                if (end.isBefore(start)) end = end.add(1, "day")
                return acc + end.diff(start, "minute")
            }, 0)+pendingForDay.reduce((sum,r)=>sum+r.minutes,0)
            const hoursFloat = totalMinutes / 60
            const chipHours = hoursFloat.toFixed(1)
            cells.push(
                <div key={formattedDate} className="calendar-cell">
                    <button
                        onClick={() => handleDateClick(cellDate)}
                        aria-label={formattedDate+(publicHoliday?" · "+publicHoliday.name:"")+" · "+recordCount+"건 · "+formatDurationMinutes(totalMinutes)+(pendingForDay.length?", 급여 미계산 "+pendingForDay.length+"건":"")+(paydayJobs.length?" · 급여일":"")+(dailyJobs.length?" · "+dailyJobs.map(j=>j.name).join(", "):"")}
                        aria-current={isToday ? "date" : undefined}
                        title={publicHoliday?.name}
                        data-public-holiday={publicHoliday?"true":undefined}
                        data-holiday-annotation={publicHoliday&&recordCount===0?"true":undefined}
                        data-tour={isToday ? "calendar-date" : undefined}
                        className={`calendar-cell-inner cell-stroke hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors heat-${heat} ${
                            paydayJobs.length > 0 ? "payday-ring" : ""
                        } ${isToday ? "today-ring today-pulse" : ""}`}
                    >
                        <div className={`calendar-day text-xs sm:text-sm font-semibold ${dow === 0 ? 'text-coral-pink' : dow === 6 ? 'text-mint-green-light' : 'text-dark-navy dark:text-white'}`}>
                            {pendingForDay.length>0?<><span className="novice-date-number">{dayNum}</span><span className="novice-pending-day" aria-hidden="true">미계산</span></>:publicHoliday?<span className="calendar-holiday-date"><span className="calendar-holiday-number">{dayNum}</span>{recordCount===0&&<span className="calendar-holiday-name" aria-hidden="true">{publicHoliday.labelParts.map(part=><span key={part} className="calendar-holiday-word">{part}</span>)}</span>}</span>:dayNum}
                        </div>
                        <div className="calendar-badge">
                            {recordCount > 0 && (
                                <FittedDayBadge count={recordCount} hours={chipHours} minutes={totalMinutes} />
                            )}
                            

                        </div>
                        {recordCount > 0 && <div className="v02-day-details calendar-job-details">
                          {dailyRecords.length>0&&<strong>{income.toLocaleString("ko-KR")}원</strong>}
                          <CalendarJobLabels jobs={dailyJobs}/>
                        </div>}
                    </button>
                </div>
            )
        }

        return cells
    }

    const handlePrevMonth=()=>setDate(dayjs(date).subtract(1,"month").toDate())
    const handleNextMonth=()=>setDate(dayjs(date).add(1,"month").toDate())

    if(novice.serverBlocked)return <div className="sigub-main p-4"><p role={novice.serverError?"alert":"status"}>{novice.serverError?"미계산 근무와 근로조건을 불러오지 못했어요. 확인되지 않은 합계는 표시하지 않아요.":"근무기록과 근로조건을 확인 중이에요."}</p>{novice.serverError&&<button type="button" className="sigub-primary" onClick={novice.retryServer}>다시 불러오기</button>}</div>
    return (
        <div className="sigub-main p-4 relative z-0 w-full">
      <ContextFairy route={route}/>
      <CalendarWorkspace firstEmpty={novice.firstEmpty} showFirstAction={novice.showFirstAction} onBeginFirst={novice.beginFirst} pendingTimes={novice.pending({month:dayjs(date).format("YYYY-MM")})} novicePanel={novice.card} date={date} summary={computedSummary} importFeedback={importFeedback} onImportRefresh={fetchWorkRecords} records={workRecords} calendar={generateCalendarCells()}
        onPrev={handlePrevMonth} onNext={handleNextMonth} onToday={()=>setDate(new Date())}
        onReport={handleMonthlyModalOpen} onAnalytics={()=>navigate("analytics")}
        route={route} navigate={navigate} communityUnread={communityUnread} badgeUnread={badgeUnread} contextualAction={contextualAction} achievementEntry={<AchievementEntry collection={badgeCollection} onOpen={()=>navigate("badges")}/>} importPanel={calculatorDraft&&route==="calendar"?<CalculatorImport draft={calculatorDraft} jobs={jobs} userId={session?.user?.id} historyJobsReady={historyJobsReady} rateRevision={rateRevision} onRates={onOpenHourlyRateModal} onOpen={openCalculatorDraft} onDiscard={discardCalculatorDraft} onJobs={onOpenJobManagement}/>:null} pageContent={<Suspense fallback={<p role="status">불러오는 중…</p>}><MonthlyReportModal onWeeklyReview={openWeeklyReview} conditionReviewRequest={conditionReviewRequest} onConditionReviewArrived={()=>setConditionReviewRequest(null)} noviceFirstEmpty={novice.firstEmpty} onFirstRecord={novice.beginFirst} novicePending={novice.pending} confirmedWeeklyFor={novice.weeklyFor} noviceAbandonRights={novice.abandonRights} noviceRights={novice.rights} onMonthChange={d=>{novice.abandonRights();setSelectedMonthForMonthlyModal(d)}} selectedMonth={selectedMonthForMonthlyModal} isOpen={route==="payroll"} session={session} jobs={historyJobs} historyJobsReady={historyJobsReady}/><AnalyticsModal novicePending={novice.pending} noviceInsightsSelected={novice.onInsightsSelected} noviceRestoreInsight={novice.restoreInsight} noviceRights={novice.rights} isOpen={route==="analytics"} onClose={()=>navigate("calendar")} session={session} jobs={historyJobs} historyJobsReady={historyJobsReady}/>{(route==="tools"||route.startsWith("tools/"))&&<CalculatorTools route={route} navigate={navigate} jobs={jobs} userId={session?.user?.id} onCarry={receiveCalculatorDraft}/>} {route==="badges"&&<BadgeCollection collection={badgeCollection} navigate={navigate}/>} {route==="guide"&&<LedgerGuide onFairyGuide={novice.enabled?novice.reopen:null} onTour={startTour} progress={guideProgress} navigate={navigate} onJobs={onOpenJobManagement} onRates={handleOpenHourlyRateModal} onReport={handleMonthlyModalOpen}/>}{route.startsWith("community")&&<RightsCommunity unread={communityUnread} userId={session?.user?.id} route={route} navigate={navigate} store={rightsStore} setStore={setRightsStore}/>}{route.startsWith("rights")&&<RightsArticlePage userId={session?.user?.id} route={route} navigate={navigate} store={rightsStore} setStore={setRightsStore}/>}</Suspense>}
        weekly={<><WeeklyIncome month={date} records={workRecords} jobs={jobs} pendingTimes={weeklyPending} pendingFollowup={novice.pendingFollowup} pendingReviewCount={novice.reviewCount({month:dayjs(date).format("YYYY-MM")})} pendingReviewLabel={novice.reviewLabel({month:dayjs(date).format("YYYY-MM")})} onPendingReview={openConditionReview}/>{historyJobsReady&&<Suspense fallback={null}><WeeklySummaryBar selectedDate={date} workRecords={workRecords} jobs={historyJobs} pendingTimes={weeklyPending} confirmedWeeklyFor={novice.weeklyFor} onReview={openWeeklyReview}/></Suspense>}</>}
      />
            <Suspense fallback={null}>
                <DailyRecordListModal selectedDate={selectedDateForDailyModal} isOpen={isDailyRecordListModalOpen} onClose={handleDailyRecordListModalClose} session={session} jobs={jobs} historyJobs={historyJobs} pendingTimes={novice.pending({range:{start:dayjs(selectedDateForDailyModal).format("YYYY-MM-DD"),end:dayjs(selectedDateForDailyModal).format("YYYY-MM-DD")}})} onPendingReview={(r)=>{handleDailyRecordListModalClose();openConditionReview(r.date,r.job_id)}} onRevisePending={novice.revisePending} noviceProps={{noviceBeginner:novice.beginner,noviceRestFor:novice.restFor,noviceWeeklyFor:novice.weeklyFor,novicePendingOverlap:novice.overlapPending,noviceTimeSave:novice.enabled?novice.saveTimeFromNative:undefined,onSaveHourlyRate,rateRevision,onSaved:novice.saveNativeWage}} />
            </Suspense>
            <Suspense fallback={null}>
              {isQuickModalOpen && (
                <DailyRecordModal
                  selectedDate={selectedDateForDailyModal}
                  isOpen={isQuickModalOpen}
                  onClose={() => setIsQuickModalOpen(false)}
                  session={session}
                  jobs={jobs}
                  onRecordTimeOnly={novice.beginner?()=>{setIsQuickModalOpen(false);novice.openTimeFromCalendar(dayjs(selectedDateForDailyModal).format("YYYY-MM-DD"))}:undefined}
                  guideInRecord={novice.enabled&&novice.guideInRecord} noviceBeginner={novice.beginner&&!quickPrefill?.calculatorDraft} noviceRestFor={novice.restFor} noviceWeeklyFor={novice.weeklyFor} novicePendingOverlap={novice.overlapPending} noviceTimeSave={novice.enabled?novice.saveTimeFromNative:undefined} onSaveHourlyRate={onSaveHourlyRate} rateRevision={rateRevision} prefill={quickPrefill}
                  onSaved={record=>{if(novice.enabled)novice.saveNativeWage(record);if(quickPrefill?.calculatorDraft)importSaved()}}
                />
              )}
            </Suspense>

            {isTourActive&&<Suspense fallback={null}><InteractiveTour isActive={isTourActive} currentStep={currentTourStep} onStepChange={setCurrentTourStep} onComplete={finishTour} onSkip={finishTour}/></Suspense>}

		</div>
	)
}

export default CalendarView
