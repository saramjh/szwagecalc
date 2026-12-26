import {weeklyEvidence} from "../utils/weeklyPolicyEvidence"
import {paymentsForRecord,paymentTotals,paymentName,receiptLabel} from "../features/payroll/additionalPayments"
import AdditionalReceiptSummary from "../features/payroll/AdditionalReceiptSummary"
import {useDialogPresence} from "./hooks/useDialogPresence"
import {useDailyRecords} from "../features/records/useDailyRecords"
import {deleteRecord,setJobAbsence} from "../features/records/recordRepository"
import { storedWage } from "../utils/payroll"
import { absenceHasWorkEvidence, attendanceForJob } from "../utils/weeklyAllowance"
import React, { useEffect,useLayoutEffect,useState } from "react"
import dayjs from "dayjs"
import {formatShiftDuration as formatDuration} from "../utils/formatDuration"
import {formatBreakTime} from "../utils/breakTime"
import {recordBreakSummary,summarizeDailyEvidence} from "../features/reports/monthlyReportModel"
import { supabase } from "../supabaseClient"
import DailyRecordModal from "./DailyRecordModal"
import { useConfirm } from "../contexts/ConfirmContext"
import { useToast } from "../contexts/ToastContext"
// 🚀 트리셰이킹 최적화: 개별 import
import { PencilIcon, Trash2Icon, PlusIcon } from "lucide-react"
import {JobIdentity} from "./JobIdentity"

import {getKrPublicHoliday} from "../features/calendar/krPublicHolidays"

const DailyRecordListModal = ({ selectedDate, isOpen, onClose, session, jobs, historyJobs=jobs,pendingTimes=[],onPendingReview,onRevisePending,noviceProps={} }) => {
	const showConfirm = useConfirm()
	const showToast = useToast()
	const {dailyRecords}=useDailyRecords(session?.user?.id,selectedDate?dayjs(selectedDate).format("YYYY-MM-DD"):null,isOpen)

	const [isDailyRecordModalOpen, setIsDailyRecordModalOpen] = useState(false)
	const [pendingEdit,setPendingEdit]=useState(null),[pendingError,setPendingError]=useState("")
 const [selectedRecordForEdit, setSelectedRecordForEdit] = useState(null) // 편집할 기록

 const {showModal,animateModal}=useDialogPresence(isOpen)
 useEffect(()=>{setPendingEdit(null);setPendingError("")},[isOpen,selectedDate])
 useLayoutEffect(()=>{if(!isOpen||!session?.user?.id)return;const owner="sigub-fairy-fsm-v1:"+session.user.id+":account";window.dispatchEvent(new CustomEvent("sigub-guide-toast-block",{detail:{owner,source:"day-list",blocked:true}}));return()=>window.dispatchEvent(new CustomEvent("sigub-guide-toast-block",{detail:{owner,source:"day-list",blocked:false}}))},[isOpen,session?.user?.id])

	const handleAddRecord = () => {
		setSelectedRecordForEdit(null) // 새 기록 추가 모드
		setIsDailyRecordModalOpen(true)
	}

	const handleEditRecord = (record) => {
		if (record.is_unexcused_absence) return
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
		if (!isChecked && dailyRecords.some(row => row.job_id === jobId && absenceHasWorkEvidence(row))) {
			showToast("근무 시간 또는 임금이 있는 결근 기록은 검토가 필요해요.", "error")
			return
		}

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
 const publicHoliday=selectedDate?getKrPublicHoliday(dayjs(selectedDate).format("YYYY-MM-DD")):null

	return (
		<>
			<div className={`fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center p-4 transition-opacity duration-300 ease-out ${animateModal ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"} z-layer-modal ledger-dialog-overlay`} style={isDailyRecordModalOpen?{display:"none"}:undefined} aria-hidden={isDailyRecordModalOpen||undefined}>
				<div role="dialog" aria-modal="true" aria-labelledby="day-dialog-title" className={`ledger-dialog-panel ledger-record-list bg-cream-white dark:bg-gray-900 rounded-2xl shadow-lg dark:shadow-2xl dark:shadow-black/50 w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6 transform transition-all duration-300 ease-out ${animateModal ? "translate-y-0 scale-100" : "translate-y-10 scale-95"}`}>
					{/* 헤더 */}
					<div className="ledger-dialog-heading flex justify-between items-center mb-6">
						<h2 id="day-dialog-title" className="text-xl font-bold text-dark-navy dark:text-white">
							{selectedDate && dayjs(selectedDate).isValid()
								? dayjs(selectedDate).format("YYYY년 M월 D일 (ddd)")+(publicHoliday?" - "+publicHoliday.name:"")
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
								const evidence=summarizeDailyEvidence(dailyRecords)
                                return <div className="space-y-2">
                                 <div className="flex justify-between"><span>기록 임금:</span><strong>{evidence.recordedWage.toLocaleString()}원</strong></div>
                                 {evidence.breakDeduction>0&&<div className="flex justify-between"><span>저장 근거상 휴게 차감:</span><strong>-{evidence.breakDeduction.toLocaleString()}원</strong></div>}
                                 {evidence.breakMinutes>0&&<div className="flex justify-between"><span>저장된 휴게시간:</span><strong>{formatBreakTime(evidence.breakMinutes)}</strong></div>}
                                 {evidence.unknownBreakRecords>0&&<p className="shift-hint">당시 휴게 근거가 없는 기록 {evidence.unknownBreakRecords}건은 휴게 합계에서 제외했어요.</p>}
                                </div>
                               })()}
						</div>
					)}

					{/* 근무 기록 목록 */}
					<div className="day-record-rows space-y-6">
						{pendingTimes.map(r=><div key={r.id} className="day-record-row" data-pending-record={r.id}><div className="ledger-value-row"><JobIdentity job={jobs.find(j=>j.id===r.job_id)||{job_name:"직업 미지정"}}/><strong>시간만 저장됨</strong></div><p>{r.start.slice(0,5)} - {r.end.slice(0,5)}</p>{pendingEdit?.id===r.id?<form onSubmit={async e=>{e.preventDefault();const err=await onRevisePending?.(r,{start:pendingEdit.start,end:pendingEdit.end});if(err)setPendingError(err);else{setPendingEdit(null);setPendingError("")}}}><label className="payroll-field">출근<input required type="time" value={pendingEdit.start} onChange={e=>setPendingEdit(v=>({...v,start:e.target.value}))}/></label><label className="payroll-field">퇴근<input required type="time" value={pendingEdit.end} onChange={e=>setPendingEdit(v=>({...v,end:e.target.value}))}/></label>{pendingError&&<p role="alert">{pendingError}</p>}<div className="ledger-dialog-actions"><button type="button" className="sigub-secondary" onClick={()=>setPendingEdit(null)}>취소</button><button className="sigub-primary" type="submit">시간 수정 저장</button></div></form>:<div className="ledger-dialog-actions"><button type="button" className="ledger-control" onClick={()=>onPendingReview?.(r)}>급여 확인</button><button type="button" className="ledger-icon-action" aria-label="저장된 근무시간 수정" onClick={()=>{setPendingEdit({...r});setPendingError("")}}><PencilIcon size={16}/></button><button type="button" className="ledger-icon-action ledger-danger" aria-label="저장된 근무시간 삭제" onClick={()=>showConfirm("이 근무시간 기록을 삭제할까요?",async()=>{const error=await onRevisePending?.(r,null);if(error)showToast(error,"error")})}><Trash2Icon size={16}/></button></div>}</div>)}
                        {dailyRecords.length === 0 ? (!pendingTimes.length&&(
							<div className="text-center py-12">
								<p className="text-medium-gray dark:text-light-gray text-lg">기록된 근무가 없습니다.</p>
								<p className="text-sm text-medium-gray dark:text-light-gray mt-2">근무 추가로 기록을 남길 수 있습니다.</p>
							</div>
						)) : (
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
													if (!record.start_time || !record.end_time || record.is_unexcused_absence || record.income_only) return null
                                                    const saved=recordBreakSummary(record)
                                                    if(!saved)return <p className="shift-hint">당시 휴게 근거 미확인</p>
                                                    if(!saved.breakMinutes)return null
                                                    return <p className="text-sm">저장된 휴게시간 {formatBreakTime(saved.breakMinutes)} ({saved.isPaid?"유급":"무급"})</p>
                                                   })()}
											</div>
										</div>

{/* 액션 버튼 */}
										<div className="flex space-x-2">
											{!record.is_unexcused_absence && <button
												aria-label="근무기록 편집" onClick={() => handleEditRecord(record)}
												className="ledger-icon-action p-2 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
											>
												<PencilIcon size={16} />
											</button>}
											<button
												aria-label={record.is_unexcused_absence ? "결근 기록 삭제" : "근무기록 삭제"}
												disabled={absenceHasWorkEvidence(record)} onClick={() => record.is_unexcused_absence ? handleJobAbsenceToggle(record.job_id,false) : handleDeleteRecord(record.id)}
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
				const {conflictDates} = attendanceForJob(dailyRecords, job.id)
				const attendanceConflict = conflictDates.size > 0
				const protectedAbsence = dailyRecords.some(record => record.job_id === job.id && absenceHasWorkEvidence(record))
				const hasNormalRecord = pendingTimes.some(r=>r.job_id===job.id)||dailyRecords.some(record =>
					record.job_id === job.id && !record.is_unexcused_absence && !record.income_only &&
						(record.start_time || record.end_time)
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
								{(!hasNormalRecord || isAbsent) && !protectedAbsence && (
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
								{attendanceConflict?<span className="day-status text-xs text-orange-600" role="status">기록 충돌로 주휴 추정 보류</span>:isAbsent?<span className="day-status day-status-negative">결근 기록</span>:(()=>{
                                  const condition=weeklyEvidence(dailyRecords||[],job.id,noviceProps.noviceWeeklyFor)
                                  return condition.status==="empty"?null:<span className="day-status">{condition.status==="unknown"?"당시 주휴 설정 미확인":condition.status==="disabled"?"당시 주휴 추정 끔":"당시 주휴 추정 켬"}</span>
                                })()}
							</div>
						</div>
					</div>
				)
			})}
		</div>
		{/* 간단한 안내 메시지 */}
		{dailyRecords?.some(row=>row.is_unexcused_absence) && (
			<p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
                                            결근은 별도 기록입니다. 실제 지급 여부를 뜻하지 않아요.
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
                    {...noviceProps}
                    prefill={!selectedRecordForEdit&&noviceProps.noviceBeginner?{jobId:jobs[0]?.id,start:"",end:"",wageType:"hourly"}:undefined}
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
