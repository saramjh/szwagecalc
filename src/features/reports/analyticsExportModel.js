import dayjs from "dayjs"
import {safeCsvText} from "../../utils/csv"
import {formatDurationMinutes} from "../../utils/formatDuration"
import {formatWon} from "../../utils/statistics"

export function buildAnalyticsExportRows({periodLabel,bounds,overallStats,monthlyTrends,jobAnalytics,weekdayAnalysis,generatedAt=dayjs(),payments=[],wageReceipts=[],wageBalances=[]}){
     const csvData = []

     csvData.push(['시급이요 통계 리포트', periodLabel])
     csvData.push(['조회 기간',bounds.start,bounds.end])
     csvData.push(['생성일', dayjs(generatedAt).format('YYYY-MM-DD HH:mm')])
     csvData.push([]) // 빈 줄

     csvData.push(['=== 전체 요약 ==='])
     const {totalRecords=0,missingWages=0,missingDurations=0,absences=0,conflictingAbsences=0}=overallStats
     const includedWages=Math.max(0,totalRecords-missingWages)
     const incomplete=missingWages>0||conflictingAbsences>0
     csvData.push([incomplete?"확인 가능한 기록 임금 합계":"총 수입",incomplete&&!includedWages?"":`${overallStats.totalIncome.toLocaleString()}원`])
     csvData.push(["임금 집계 범위",`${includedWages}/${totalRecords}건`,`임금 누락 ${missingWages}건`,`시간 누락 ${missingDurations}건`])
     if(absences||conflictingAbsences)csvData.push(["집계 제외",`결근 ${absences}건`,`내용이 충돌하는 결근 ${conflictingAbsences}건`])
     csvData.push(['총 출퇴근 간격', formatDurationMinutes(Math.round(overallStats.totalHours*60))])
     csvData.push(['근무일 평균 수입',formatWon(overallStats.avgDailyIncome)])
     csvData.push(['근무일 중앙값 수입',formatWon(overallStats.medianDailyIncome)])
     csvData.push(['근무일수', `${overallStats.uniqueWorkDays}일`])
     csvData.push(['체류시간당 임금', `${formatWon(overallStats.avgHourlyRate)}`])
     csvData.push([]) // 빈 줄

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

     csvData.push(['=== 직업별 기록 임금 ==='])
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

 if(payments.length){csvData.push([],["=== 저장된 예상 지급 건 ==="],["근무월","지급월","직업","세전","공제","예상 실수령","이전 입금 기록 (날짜 미기록)"]);for(const p of payments)csvData.push([p.workMonth,p.input.month,p.jobName,p.gross,p.totalDeduction,p.net,p.actual??""])}
 if(wageReceipts.length){csvData.push([],["=== 월급 입금 내역 (수령일 기준) ==="],["수령일","근무월","직업","수령액"]);for(const r of wageReceipts)csvData.push([r.date,r.workMonth,r.jobName,r.amount])}
 if(wageBalances.length){csvData.push([],["=== 월급 잔액 (근무월 기준) ==="],["근무월","직업","확인 금액","전체 기록 수령액","남은 금액","초과 수령"]);for(const r of wageBalances)csvData.push([r.workMonth,r.jobName,r.target??"",r.received,r.remaining??"",r.excess??""])}
 return csvData.map(row=>row.map(safeCsvText))
}
