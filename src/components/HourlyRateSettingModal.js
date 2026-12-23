import {useRateEditor} from "../features/jobs/useRateEditor"
import {useDialogPresence} from "./hooks/useDialogPresence"
import React from "react"
import {JobChoice,JobMark} from "./JobIdentity"
import {minimumWage2027Notice} from "../utils/payroll"

const HourlyRateSettingModal = ({ isOpen, onClose, onSaveHourlyRate, session, jobs, prefill }) => {
 const {showModal,animateModal}=useDialogPresence(isOpen)
 const {hourlyRate,setHourlyRate,saving,rateLoading,setRateLoading,rateError,rateFocused,setRateFocused,selectedJobId,setSelectedJobId,effectiveDate,setEffectiveDate,handleSave,minimum,suggested}=useRateEditor({isOpen,onClose,onSaveHourlyRate,session,jobs,prefill})

	const refined=document.documentElement.dataset.refinement==="v03"
    const selectedJob=jobs.find(j=>j.id===selectedJobId)
    const transitionNotice=minimumWage2027Notice(effectiveDate)
    if (!showModal) return null

	return (
		<div className={`fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center transition-opacity duration-300 ease-out ${animateModal ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"} z-layer-modal ledger-dialog-overlay`}>
			<div role="dialog" aria-modal="true" aria-labelledby="rate-dialog-title" className={`ledger-dialog-panel ledger-rate-editor bg-cream-white dark:bg-gray-900 rounded-2xl shadow-lg dark:shadow-2xl dark:shadow-black/50 p-6 w-full min-w-0 max-w-md mx-4 max-h-[calc(100dvh-2rem)] overflow-y-auto transform transition-all duration-300 ease-out ${animateModal ? "translate-y-0" : "translate-y-10"}`}>
				<div className="ledger-dialog-heading flex justify-between items-center mb-4">
					<h2 id="rate-dialog-title" className="text-xl font-bold text-dark-navy dark:text-white">시급 설정</h2>
					<button aria-label="닫기" onClick={onClose} className="text-medium-gray dark:text-light-gray hover:text-dark-navy dark:hover:text-white text-2xl transition-all duration-200 ease-in-out transform hover:scale-105">
						<span aria-hidden="true" className="ledger-close-mark">×</span>
					</button>
				</div>

				{refined?<div className="ledger-dialog-body rate-sheet-body">
                    <div className="rate-job-context"><label htmlFor="rate-job">적용 직업</label><div className="rate-job-select">{selectedJob&&<JobMark job={selectedJob}/>}<select id="rate-job" value={selectedJobId||""} disabled={saving||!jobs.length} onChange={e=>{setRateLoading(true);setSelectedJobId(jobs.find(j=>String(j.id)===e.target.value)?.id||null)}}>{!jobs.length&&<option value="">직업을 먼저 추가하세요</option>}{jobs.map(job=><option key={job.id} value={job.id}>{job.job_name}</option>)}</select></div></div>
                    <div className="rate-amount-editor">
                      <label htmlFor="hourlyRate">설정 시급</label>
                      <div className="rate-amount-line"><input id="hourlyRate" className="rate-amount-input" style={{"--rate-amount-length":Math.max(2,Math.min(18,String(rateFocused?hourlyRate||"":hourlyRate?Number(hourlyRate).toLocaleString("ko-KR",{maximumFractionDigits:20}):"").length))}} type="text" inputMode="decimal" autoComplete="off" disabled={rateLoading||saving||rateError||!selectedJob} value={rateFocused?String(hourlyRate||""):hourlyRate?Number(hourlyRate).toLocaleString("ko-KR",{maximumFractionDigits:20}):""} placeholder="0" onFocus={()=>setRateFocused(true)} onBlur={()=>setRateFocused(false)} onChange={e=>{const v=e.target.value.replace(/,/g,"");if(/^\d*(?:\.\d*)?$/.test(v)&&Number.isFinite(Number(v)))setHourlyRate(v)}}/><span>원</span></div>
                      <span className="rate-unit">시간당</span>{suggested&&<p className="shift-hint">계산기에서 가져온 시급입니다. 적용 시작일과 금액을 확인한 후 저장하세요.</p>}
                      {rateLoading&&<p role="status">시급 이력 확인 중</p>}{rateError&&<p role="alert">시급 이력을 불러오지 못했습니다. 창을 다시 열어 주세요.</p>}
                    </div>
                    <div className="rate-date-row"><label htmlFor="effectiveDate">적용 시작일</label><input id="effectiveDate" type="date" disabled={saving||rateLoading} value={effectiveDate} onChange={e=>setEffectiveDate(e.target.value)}/></div>
                    {minimum!==null&&<p className={Number(hourlyRate)>0&&Number(hourlyRate)<minimum?"rate-minimum rate-minimum-warning":"rate-minimum"}>{effectiveDate.slice(0,4)}년 최저임금 {minimum.toLocaleString()}원/시간{Number(hourlyRate)>0&&Number(hourlyRate)<minimum&&" · 설정 시급이 기준보다 낮습니다. 적용 대상 및 임금 구성을 확인하세요."}</p>}
                    {transitionNotice&&<p className="shift-hint" data-minimum-wage-2027>{transitionNotice}</p>}
                </div>:<div className="ledger-dialog-body rate-dialog-body space-y-4">
					<div>
						<label className="block text-sm font-medium text-medium-gray dark:text-light-gray">직업 선택</label>
						<div className="rate-job-choices mt-1 flex flex-wrap gap-2">
							{jobs.length === 0 ? (
								<p className="text-sm text-medium-gray dark:text-light-gray">직업을 추가해주세요</p>
							) : (
								jobs.map((job) => (
									<JobChoice key={job.id} job={job} selected={selectedJobId===job.id} onClick={()=>setSelectedJobId(job.id)}/>
								))
							)}
						</div>
					</div>
					<div>
						<label htmlFor="effectiveDate" className="block text-sm font-medium text-light-gray-500 dark:text-light-gray">
							적용 시작일
						</label>
						<input
							type="date"
							id="effectiveDate"
							value={effectiveDate}
							onChange={(e) => setEffectiveDate(e.target.value)}
                            className="mt-1 block w-full px-3 py-2 border border-light-gray-300 rounded-md shadow-md focus:outline-none focus:ring-primary focus:border-primary text-sm bg-light-bg dark:bg-dark-gray-200 text-light-text dark:text-dark-text"
						/>
					</div>
					<div>
						<label htmlFor="hourlyRate" className="block text-sm font-medium text-light-gray-500 dark:text-light-gray">
							시급 (원)
						</label>
						<input
							type="number"
							id="hourlyRate"
							value={hourlyRate}
							onChange={(e) => setHourlyRate(e.target.value)}
                            className="mt-1 block w-full px-3 py-2 border border-light-gray-300 rounded-md shadow-md focus:outline-none focus:ring-primary focus:border-primary text-sm bg-light-bg dark:bg-dark-gray-200 text-light-text dark:text-dark-text"
							placeholder="예: 10000"
						/>
						{minimum !== null && <p className="mt-1 text-xs text-medium-gray dark:text-light-gray">
							{effectiveDate.slice(0,4)}년 최저임금 {minimum.toLocaleString()}원/시간
							{Number(hourlyRate)>0 && Number(hourlyRate)<minimum && " · 설정 시급이 기준보다 낮습니다. 적용 대상 및 임금 구성을 확인하세요."}
						</p>}

                    {transitionNotice&&<p className="shift-hint" data-minimum-wage-2027>{transitionNotice}</p>}
					</div>
				</div>}

                <div className="ledger-dialog-footer rate-dialog-footer"><div className="ledger-dialog-actions mt-6 flex justify-end space-x-3">
					<button onClick={onClose} className="px-6 py-3 bg-medium-gray text-white rounded-full font-medium hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-medium-gray focus:ring-opacity-50 transition-all duration-200 ease-in-out transform hover:scale-105">
						취소
					</button>
					<button onClick={handleSave} disabled={saving || rateLoading || rateError || !selectedJobId || !effectiveDate || !Number.isFinite(Number(hourlyRate)) || Number(hourlyRate)<=0} className="px-6 py-3 bg-mint-green text-white rounded-full font-medium hover:bg-mint-green-dark focus:outline-none focus:ring-2 focus:ring-mint-green focus:ring-opacity-50 transition-all duration-200 ease-in-out transform hover:scale-105">
						{saving ? "저장 중..." : "저장"}
					</button>
				</div>
                </div>
			</div>
		</div>
	)
}

export default HourlyRateSettingModal
