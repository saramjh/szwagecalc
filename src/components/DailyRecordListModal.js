import {paymentsForRecord,paymentTotals,paymentName,receiptLabel} from "../features/payroll/additionalPayments"
import AdditionalReceiptSummary from "../features/payroll/AdditionalReceiptSummary"
import {useDialogPresence} from "./hooks/useDialogPresence"
import {useDailyRecords} from "../features/records/useDailyRecords"
import {deleteRecord,setJobAbsence} from "../features/records/recordRepository"
import { storedWage } from "../utils/payroll"
import React, { useState } from "react"
import dayjs from "dayjs"
import { parseHHmm } from "../utils/time"
import { calculateWorkAndBreakTime, formatBreakTime } from "../utils/breakTime"
import { supabase } from "../supabaseClient"
import DailyRecordModal from "./DailyRecordModal"
import { useConfirm } from "../contexts/ConfirmContext"
import { useToast } from "../contexts/ToastContext"
// 🚀 트리셰이킹 최적화: 개별 import
import { PencilIcon, Trash2Icon, PlusIcon } from "lucide-react"
import {JobIdentity} from "./JobIdentity"

const formatDuration = (start_time, end_time) => {
	if (!start_time || !end_time) return "0시간 0분"

    const start = parseHHmm(start_time)
    let end = parseHHmm(end_time)
    if (!start || !end) return "0시간 0분"

	if (end.isBefore(start)) {
        end = end.add(1, "day")
	}

    const minutesTotal = end.diff(start, "minute")
    const hours = Math.floor(minutesTotal / 60)
    const minutes = minutesTotal % 60

	let formatted = ""
	if (hours > 0) {
		formatted += `${hours}시간 `
	}
	formatted += `${minutes}분`

	return formatted.trim()
}

const DailyRecordListModal = ({ selectedDate, isOpen, onClose, session, jobs, historyJobs=jobs }) => {
	const showConfirm = useConfirm()
	const showToast = useToast()
	const {dailyRecords,hourlyRatesMap}=useDailyRecords(session?.user?.id,selectedDate?dayjs(selectedDate).format("YYYY-MM-DD"):null,isOpen)

	const [isDailyRecordModalOpen, setIsDailyRecordModalOpen] = useState(false)
	const [selectedRecordForEdit, setSelectedRecordForEdit] = useState(null) // 편집할 기록

 const {showModal,animateModal}=useDialogPresence(isOpen)

	const handleAddRecord = () => {
		setSelectedRecordForEdit(null) // 새 기록 추가 모드
		setIsDailyRecordModalOpen(true)
	}

	const handleEditRecord = (record) => {
		setSelectedRecordForEdit(record) // 기존 기록 편집 모드
		setIsDailyRecordModalOpen(true)
	}

	const handleDeleteRecord = async (recordId) => {
		if (!session) return

    showConfirm("정말 삭제하시겠어요?",async()=>{
      try{
        await deleteRecord(supabase,session.user.id,recordId)
        showToast("삭제했어요","success")

        window.dispatchEvent(new Event("work-records-changed"))
      }catch(error){
        console.error("Error deleting record:",error)
        showToast("삭제하지 못했어요","error")
      }
    })
  }

	const handleDailyRecordModalClose = () => {
		setIsDailyRecordModalOpen(false)
		setSelectedRecordForEdit(null)
	}

	// 직업별 무단결근 처리 함수
	const handleJobAbsenceToggle = async (jobId, isChecked) => {
		if (!session || !selectedDate || !jobId) return

		const formattedDate = dayjs(selectedDate).format("YYYY-MM-DD")
		const selectedJob = jobs.find(job => job.id === jobId)

    const name=selectedJob?.job_name||"직업"
    try{
      await setJobAbsence(supabase,session.user.id,jobId,formattedDate,name,isChecked)
      showToast(name+(isChecked?" 무단결근으로 기록했어요":" 무단결근을 해제했어요"),"success")

      window.dispatchEvent(new Event("work-records-changed"))
    }catch(error){
      console.error("Error changing absence record:",error)
      showToast(isChecked?"무단결근 기록에 실패했어요":"무단결근 해제에 실패했어요","error")
    }
  }

	if (!showModal) return null

	return (
		<>
			<div className={`fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center p-4 transition-opacity duration-300 ease-out ${animateModal ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"} z-layer-modal ledger-dialog-overlay`} style={isDailyRecordModalOpen?{display:"none"}:undefined} aria-hidden={isDailyRecordModalOpen||undefined}>
				<div role="dialog" aria-modal="true" aria-labelledby="day-dialog-title" className={`ledger-dialog-panel ledger-record-list bg-cream-white dark:bg-gray-900 rounded-2xl shadow-lg dark:shadow-2xl dark:shadow-black/50 w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6 transform transition-all duration-300 ease-out ${animateModal ? "translate-y-0 scale-100" : "translate-y-10 scale-95"}`}>
					{/* 헤더 */}
					<div className="ledger-dialog-heading flex justify-between items-center mb-6">
						<h2 id="day-dialog-title" className="text-xl font-bold text-dark-navy dark:text-white">
							{selectedDate && dayjs(selectedDate).isValid()
								? dayjs(selectedDate).format("YYYY년 M월 D일 (ddd)")
								: "날짜 선택"
							}
						</h2>
						<button aria-label="닫기" onClick={onClose} className="text-medium-gray dark:text-light-gray hover:text-dark-navy dark:hover:text-white text-2xl transition-all duration-200 ease-in-out transform hover:scale-105">
							<span aria-hidden="true" className="ledger-close-mark">×</span>
						</button>
					</div>

					<div className="ledger-dialog-body day-dialog-body">
{/* 일급 총합 정보 */}
					{dailyRecords.length > 0 && (
						<div className="ledger-day-pay-summary mt-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
							<h3 className="text-sm font-medium text-blue-800 dark:text-blue-300 mb-3">당일 기록 임금</h3>

							{(() => {
								// 기준 예상 금액 (휴게시간 포함 최대 가능)
								const maxPossibleWage = dailyRecords.reduce((total, record) => {
									if (record.wage_type === "daily") {
										return total + storedWage(record)
									}

									if (record.start_time && record.end_time && record.jobs) {
										const actualHourlyRate = hourlyRatesMap.get(record.id) || 0
										if (actualHourlyRate > 0) {
											const workAndBreakTime = calculateWorkAndBreakTime(record.start_time, record.end_time, record.jobs)
											// 휴게시간 포함 최대 시간으로 계산
											const maxHours = workAndBreakTime.totalHours
											return total + Math.round(maxHours * actualHourlyRate) + Number(record.meal_allowance || 0)
										}
									}

									return total + storedWage(record)
								}, 0)

								// 실제 받은 금액
								const actualDailyWage = dailyRecords.reduce((total, record) => total + storedWage(record), 0)

								// 휴게시간으로 차감된 금액
								const wageLoss = maxPossibleWage - actualDailyWage

								// 총 휴게시간
								const totalBreakTime = dailyRecords.reduce((total, record) => {
									if (!record.start_time || !record.end_time || !record.jobs) return total
									const workAndBreakTime = calculateWorkAndBreakTime(record.start_time, record.end_time, record.jobs)
									return total + workAndBreakTime.breakTime.breakMinutes
								}, 0)

								return (
									<div className="space-y-2">
										{maxPossibleWage > actualDailyWage ? (
											<>
												<div className="flex justify-between items-center">
													<span className="text-sm text-gray-600 dark:text-gray-400">기준 예상 급여:</span>
													<span className="font-medium text-gray-700 dark:text-gray-300">{maxPossibleWage.toLocaleString()}원</span>
												</div>
												<div className="flex justify-between items-center">
													<span className="text-sm text-green-700 dark:text-green-400">기록 임금:</span>
													<span className="font-bold text-green-700 dark:text-green-400 text-lg">{actualDailyWage.toLocaleString()}원</span>
												</div>
												<div className="flex justify-between items-center">
													<span className="text-sm text-orange-600 dark:text-orange-400">휴게시간 차감:</span>
													<span className="font-medium text-orange-600 dark:text-orange-400">-{wageLoss.toLocaleString()}원</span>
												</div>
											</>
										) : (
											<div className="flex justify-between items-center">
												<span className="text-sm text-green-700 dark:text-green-400">기록 임금:</span>
												<span className="font-bold text-green-700 dark:text-green-400 text-lg">{actualDailyWage.toLocaleString()}원</span>
											</div>
										)}

										{totalBreakTime > 0 && (
											<div className="flex justify-between items-center pt-2 border-t border-blue-200 dark:border-blue-700">
												<span className="text-sm text-blue-600 dark:text-blue-400">총 휴게시간:</span>
												<span className="font-medium text-blue-600 dark:text-blue-400">{formatBreakTime(totalBreakTime)}</span>
											</div>
										)}
									</div>
								)
							})()}
						</div>
					)}

					{/* 근무 기록 목록 */}
					<div className="day-record-rows space-y-6">
						{dailyRecords.length === 0 ? (
							<div className="text-center py-12">
								<p className="text-medium-gray dark:text-light-gray text-lg">기록된 근무가 없습니다.</p>
								<p className="text-sm text-medium-gray dark:text-light-gray mt-2">근무 추가로 기록을 남길 수 있습니다.</p>
							</div>
						) : (
							dailyRecords.map((record) => (
								<div key={record.id} className="day-record-row bg-gray-50 dark:bg-gray-800/50 rounded-xl p-5 border border-gray-200 dark:border-gray-700 hover:shadow-md transition-all duration-200">
									<div className="flex justify-between items-start mb-3">
										{/* 직업 정보 */}
										<div className="flex-1">
											{record.jobs?.job_name && (
												<JobIdentity job={record.jobs} legacyClassName="inline-block px-3 py-1 rounded-full text-sm font-medium mb-2"/>
											)}
											{/* 일급 표시 */}
											<div className="day-record-amount text-2xl font-bold text-green-600 dark:text-green-400 mb-2">
												+{storedWage(record).toLocaleString()}원
											</div>

											{/* 근무 시간 */}
											<div className="text-gray-600 dark:text-gray-400 space-y-1">
												<p className="text-base">
													{record.income_only?"추가 수입만 기록":(record.start_time?.slice(0,5)||"--:--")+" ~ "+(record.end_time?.slice(0,5)||"--:--")}
												</p>
												{!record.income_only&&<p className="text-sm">총 {formatDuration(record.start_time, record.end_time)}</p>}

												{/* 휴게시간 정보 (있을 때만 표시) */}
												{(() => {
													if (!record.start_time || !record.end_time || !record.jobs) return null
													const workAndBreakTime = calculateWorkAndBreakTime(record.start_time, record.end_time, record.jobs)
													if (workAndBreakTime.breakTime.breakMinutes === 0) return null

													return (
														<p className="text-sm text-blue-600 dark:text-blue-400">
															휴게시간 {formatBreakTime(workAndBreakTime.breakTime.breakMinutes)}
															<span className={`ml-1 text-xs ${workAndBreakTime.breakTime.isPaid ? 'text-green-600 dark:text-green-400' : 'text-orange-600 dark:text-orange-400'}`}>
																({workAndBreakTime.breakTime.isPaid ? '유급' : '무급'})
															</span>
														</p>
													)
												})()}
											</div>
										</div>

{/* 액션 버튼 */}
										<div className="flex space-x-2">
											<button
												aria-label="근무기록 편집" onClick={() => handleEditRecord(record)}
												className="ledger-icon-action p-2 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
											>
												<PencilIcon size={16} />
											</button>
											<button
												aria-label="근무기록 삭제" onClick={() => handleDeleteRecord(record.id)}
												className="ledger-icon-action ledger-danger p-2 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-lg transition-colors"
											>
												<Trash2Icon size={16} />
											</button>
										</div>
									</div>

									{/* 추가 정보 */}
									{(paymentsForRecord(record).length>0 || record.notes) && (
                                        <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-600 space-y-2">
                                            {!record.income_only&&paymentsForRecord(record).length>0&&<p className="text-sm">근무급: {(storedWage(record)-paymentTotals(paymentsForRecord(record)).total).toLocaleString()}원</p>}
                                            {paymentsForRecord(record).map((p,i)=><p key={i} className="text-sm">{paymentName(p)}: {p.amount.toLocaleString()}원 · {receiptLabel(p)}</p>)}
                                            {record.notes && (
												<p className="text-sm text-gray-600 dark:text-gray-400">
													{record.notes}
												</p>
											)}
										</div>
									)}
									</div>
							))
						)}
					</div>

					{dailyRecords&&selectedDate&&<AdditionalReceiptSummary compact userId={session?.user?.id} bounds={{start:dayjs(selectedDate).format("YYYY-MM-DD"),end:dayjs(selectedDate).format("YYYY-MM-DD")}} records={dailyRecords} jobs={historyJobs}/>}
                    {/* 직업별 주휴수당 현황 */}
					{jobs && jobs.length > 0 && (
						<div className="day-policy-section mb-6">
							<h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
								직업별 주휴수당 적용 현황
							</h3>
		<div className="day-policy-list grid grid-cols-1 gap-2">
			{jobs.map(job => {
				const isAbsent = dailyRecords.some(record =>
					record.job_id === job.id && record.is_unexcused_absence
				)
				const hasNormalRecord = dailyRecords.some(record =>
					record.job_id === job.id && !record.is_unexcused_absence
				)

				return (
					<div key={job.id} className="day-policy-row p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
						{/* 상단: 직업명과 상태 */}
						<div className="flex items-center justify-between mb-2">
							<div className="flex items-center gap-2 flex-1 min-w-0">
                                                        <JobIdentity job={job}/>
								{hasNormalRecord && (
									<span className="day-status text-xs bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 px-2 py-0.5 rounded-full whitespace-nowrap">
										근무
									</span>
								)}
							</div>
						</div>

						{/* 하단: 무단결근 체크박스와 주휴수당 상태 */}
						<div className="flex items-center justify-between">
							<div className="flex items-center gap-2">
								{!hasNormalRecord && (
									<label className="flex items-center gap-1.5 cursor-pointer">
										<input
											type="checkbox"
											checked={isAbsent}
											className="w-3.5 h-3.5 text-gray-600 bg-gray-100 border-gray-300 rounded focus:ring-gray-500 dark:focus:ring-gray-600 dark:ring-offset-gray-800 focus:ring-1 dark:bg-gray-700 dark:border-gray-600"
											onChange={(e) => handleJobAbsenceToggle(job.id, e.target.checked)}
										/>
										<span className="text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap">
											무단결근
										</span>
									</label>
								)}
							</div>

							{/* 주휴수당 상태 */}
							<div className="flex-shrink-0">
								{job.weekly_allowance_enabled ? (
									isAbsent ? (
										<span className="day-status day-status-negative text-xs text-red-500 dark:text-red-400 whitespace-nowrap">주휴수당 ✕</span>
									) : (
										<span className="day-status text-xs text-blue-500 dark:text-blue-400 whitespace-nowrap">주휴수당 ○</span>
									)
								) : (
                                <span className="ledger-allowance-unapplied text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap">주휴수당 미적용</span>
								)}
							</div>
						</div>
					</div>
				)
			})}
		</div>
		{/* 간단한 안내 메시지 */}
		{jobs.some(job => job.weekly_allowance_enabled) && (
			<p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
                                            결근 표시는 해당 직업의 기록 기반 추정액에 반영됩니다
			</p>
							)}
						</div>
					)}

</div>
{/* 액션 버튼 */}
					<div className="ledger-dialog-footer day-dialog-footer"><div className="ledger-dialog-actions ledger-list-actions mt-6 flex gap-3">
						<button
							onClick={handleAddRecord}
							className="flex-1 bg-mint-green dark:bg-mint-green-dark text-white py-3 px-4 rounded-xl font-medium hover:bg-mint-green-dark dark:hover:bg-mint-green transition-all duration-200 flex items-center justify-center gap-2"
						>
							<PlusIcon size={20} />
							근무 추가
						</button>
						<button
							onClick={onClose}
							className="flex-1 bg-gray-400 dark:bg-gray-700 text-gray-700 dark:text-gray-300 py-3 px-4 rounded-xl font-medium hover:bg-gray-300 dark:hover:bg-gray-600 transition-all duration-200"
						>
							닫기
						</button>
					</div>
                    </div>
				</div>
			</div>
			{isDailyRecordModalOpen && (
				<DailyRecordModal
					selectedDate={selectedDate}
					isOpen={isDailyRecordModalOpen}
					onClose={handleDailyRecordModalClose}
					session={session}
					jobs={jobs}
                    historyJobs={historyJobs}
					recordToEdit={selectedRecordForEdit} // 편집할 기록 전달
				/>
			)}
		</>
	)
}

export default DailyRecordListModal
