import {CONDITION_HISTORY_ENABLED} from "../features/jobs/jobConditionHistory"
import {weeklyFactForPreference} from "../utils/weeklyPolicyEvidence"
import WeeklyConditionFocus from "../features/jobs/WeeklyConditionFocus"
import JobConditionHistoryEditor from "../features/jobs/JobConditionHistoryEditor"
import {useJobEditor,colorPresets} from "../features/jobs/useJobEditor"
import {useDialogPresence} from "./hooks/useDialogPresence"
import {JobIdentity} from "./JobIdentity"
import React,{useEffect,useLayoutEffect,useRef,useState} from "react"
import {supabase} from "../supabaseClient"
import {SERVER_NOVICE_ENABLED,useNoviceServer,readFactHeads,saveServerFacts} from "../features/onboarding/noviceServer"
import {validConditionDate} from "../features/jobs/jobConditionHistory"
import {FIXTURE_BUILD} from "../app/runtime"
import {createPortal} from "react-dom"
import FairyCoach from "../features/onboarding/FairyCoach"
import dayjs from "dayjs"
import JobDeductionSettings from "../features/payroll/JobDeductionSettings"
import JobPremiumSettings from "../features/payroll/JobPremiumSettings"
import {premiumPersistenceEnabled} from "../features/payroll/premiumSnapshot"
// 🚀 트리셰이킹 최적화: 개별 import
// 🚀 트리셰이킹 최적화: 필요한 아이콘만 import
import { PencilIcon, Trash2Icon, PlusIcon, Target, Calendar, CheckCircle, XCircle, ChevronRight } from "lucide-react"
import { jobColorKey, jobColorOwners, isValidJobColor } from "../constants/JobColors";
import BreakTimePolicyManager from "./BreakTimePolicyManager"


const JobManagementModal = ({ isOpen, prefill,onClose, session, jobs, fetchJobs }) => {
 const {showModal,animateModal}=useDialogPresence(isOpen)
 const [focusRequest,setFocusRequest]=useState(null)
 const [checked,setChecked]=useState({rest:false,weekly:false})
 const [effective,setEffective]=useState("")
 const requestSeen=useRef(null)
 const sectionRef=useRef(null),lastWeeklyFocus=useRef(false)
 useLayoutEffect(()=>{if(isOpen)lastWeeklyFocus.current=prefill?.section==="weekly"},[isOpen,prefill?.section])
 useLayoutEffect(()=>{if(!isOpen||!session?.user?.id)return;const owner="sigub-fairy-fsm-v1:"+session.user.id+":account";window.dispatchEvent(new CustomEvent("sigub-guide-toast-block",{detail:{owner,source:"job-modal",blocked:true}}));return()=>window.dispatchEvent(new CustomEvent("sigub-guide-toast-block",{detail:{owner,source:"job-modal",blocked:false}}))},[isOpen,session?.user?.id])
 const preview=FIXTURE_BUILD&&new URLSearchParams(window.location.search).get("scenario")==="novice-preview"
 const actual=useNoviceServer(session?.user?.id,SERVER_NOVICE_ENABLED&&isOpen)
 const settingsGuide=preview||(SERVER_NOVICE_ENABLED&&actual.status==="ready"&&(actual.enrolled||!actual.hasPaid))
 const [factHeads,setFactHeads]=useState(null)
 const [headRetry,setHeadRetry]=useState(0)
 const onSavedJob=async(id,policy)=>{
  if(!settingsGuide||!id||!effective||(!checked.rest&&!checked.weekly))return
  if(SERVER_NOVICE_ENABLED){
   if(factHeads?.id!==id||!validConditionDate(effective))throw Error("조건 적용일과 저장된 이력을 확인해 주세요.")
   const changes=[]
   if(checked.rest)changes.push({kind:"rest",expected:factHeads.rest,value:{enabled:policy.break_time_enabled,paid:!!policy.break_time_enabled&&!!policy.break_time_paid,policies:policy.break_time_enabled?policy.break_time_policies:[]}})
   if(checked.weekly)changes.push({kind:"weekly",expected:factHeads.weekly,value:{enabled:!!policy.weekly_allowance_enabled,minHours:policy.weekly_allowance_enabled?Number(policy.weekly_allowance_min_hours):15}})
   try{await saveServerFacts(supabase,id,effective,changes)}
   catch(error){if(error?.code==="40001"){setChecked({rest:false,weekly:false});setFactHeads(null);setHeadRetry(n=>n+1)}throw error}
   return
  }
  const storageKey="sigub-fairy-fsm-v1:"+session.user.id+":account"
  try{
   const current=JSON.parse(localStorage.getItem(storageKey)||"{}"),old=current.jobs?.[id]||{}
   const conditions={...old.conditions}
   const history=(old.jobSettingsHistory||[]).filter(r=>r.effective!==effective)
   const previous=(old.jobSettingsHistory||[]).find(r=>r.effective===effective)||{}
   history.push({...previous,effective,...(checked.rest?{rest:{enabled:policy.break_time_enabled,paid:policy.break_time_paid,policies:policy.break_time_policies}}:{}),...(checked.weekly?{weekly:{enabled:policy.weekly_allowance_enabled,minHours:policy.weekly_allowance_min_hours}}:{})})
   const next={...current,jobs:{...current.jobs,[id]:{...old,conditions,jobSettingsHistory:history}}}
   localStorage.setItem(storageKey,JSON.stringify(next))
   window.dispatchEvent(new Event("sigub-preview-job-conditions-saved"))
  }catch{}
 }

 const {premiumDraft,setPremiumDraft,deductionDraft,setDeductionDraft,newJobName,setNewJobName,newJobDescription,setNewJobDescription,newPayday,newColor,setNewColor,paydayError,editingJob,viewMode,breakTimeEnabled,setBreakTimeEnabled,breakTimePaid,setBreakTimePaid,breakTimePolicies,setBreakTimePolicies,weeklyPreference,chooseWeeklyPreference,weeklyAllowanceMinHours,setWeeklyAllowanceMinHours,reservedJobs,colorLoadError,saving,allColorJobs,colorConflict,duplicateJobs,handlePaydayChange,handleSaveJob,handleDeleteJob,handleEditClick,handleCancelEdit,handleAddJobClick}=useJobEditor({isOpen,session,jobs,fetchJobs,onSavedJob})
 useEffect(()=>{
  if(!SERVER_NOVICE_ENABLED||!isOpen||!editingJob?.id||!session?.user?.id)return
  let live=true;const id=editingJob.id;setFactHeads(null)
  readFactHeads(supabase,session.user.id,id).then(heads=>{if(live)setFactHeads({id,...heads})}).catch(()=>{if(live)setFactHeads({id,error:true})})
  return()=>{live=false}
 },[isOpen,editingJob?.id,session?.user?.id,headRetry])

	useEffect(()=>{
  if(!isOpen){requestSeen.current=null;setFocusRequest(null);return}
  if(!prefill||requestSeen.current===prefill)return
  requestSeen.current=prefill
  const target=jobs.find(j=>j.id===prefill.jobId)
  if(target){handleEditClick(target);setFocusRequest(prefill.section||"conditions")}
 },[isOpen,prefill,jobs,handleEditClick])
 useEffect(()=>{setChecked({rest:false,weekly:false});setEffective(prefill?.effective||"")},[editingJob?.id,isOpen,prefill?.effective])
 useEffect(()=>{
  if(!focusRequest||viewMode!=="edit"||!showModal||(settingsGuide&&!CONDITION_HISTORY_ENABLED))return
  const frame=requestAnimationFrame(()=>{sectionRef.current?.focus({preventScroll:true});sectionRef.current?.scrollIntoView({block:"start",behavior:"instant"})})
  return()=>cancelAnimationFrame(frame)
 },[focusRequest,viewMode,showModal,settingsGuide])
 const showJobGuide=settingsGuide&&Boolean(focusRequest)&&viewMode==="edit"&&!CONDITION_HISTORY_ENABLED
 const datedWeekly=weeklyFactForPreference(editingJob,effective,actual.jobs?.[editingJob?.id]?.jobSettingsHistory?.filter(r=>r.effective<=effective&&r.weekly).sort((a,b)=>a.effective.localeCompare(b.effective)).at(-1))
 const jobStage=!effective?"date":!checked.rest?"rest":weeklyPreference!=="off"&&datedWeekly?.weekly.enabled!==false&&!checked.weekly?"weekly":"save"
 const jt=key=>showJobGuide&&jobStage===key?{"data-fairy-job-target":key}:{}
 const jobNote=(key,copy)=>showJobGuide&&jobStage===key?<div className="fairy-native-record-note" id="fairy-job-copy"><span data-fairy-job-perch data-fairy-record-perch aria-hidden="true"/><p>{copy}</p></div>:null
 const refined=document.documentElement.dataset.refinement==="v03"
	if (!showModal||(!isOpen&&lastWeeklyFocus.current)) return null
 const targetedWeekly=prefill?.section==="weekly"&&jobs.find(j=>j.id===prefill.jobId&&!j.is_deleted)
 if(isOpen&&targetedWeekly&&(SERVER_NOVICE_ENABLED||FIXTURE_BUILD)&&validConditionDate(prefill.reviewDate))return <WeeklyConditionFocus key={session?.user?.id+":"+targetedWeekly.id+":"+prefill.reviewDate} job={targetedWeekly} userId={session?.user?.id} reviewDate={prefill.reviewDate} onClose={onClose} fetchJobs={fetchJobs}/>

	return (
    <>
		<div className={`fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center transition-opacity duration-300 ease-out ${animateModal ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"} z-layer-modal ledger-dialog-overlay p-4`}>
			<div role="dialog" aria-modal="true" aria-labelledby="job-dialog-title" data-job-view={viewMode} data-fairy-job-guide={showJobGuide?"true":undefined} className={`ledger-dialog-panel ledger-job-editor bg-cream-white dark:bg-gray-900 rounded-lg shadow-lg dark:shadow-2xl dark:shadow-black/50 w-full max-w-md transform transition-all duration-300 ease-out ${animateModal ? "translate-y-0" : "translate-y-10"} flex flex-col max-h-[90dvh]`}>
				{/* 🎯 이토스 디자인: 고정 헤더 영역 */}
				<div className="ledger-dialog-heading flex justify-between items-center p-6 pb-4 flex-shrink-0 border-b border-gray-200 dark:border-gray-700">
					<h2 id="job-dialog-title" className="text-xl font-bold text-dark-navy dark:text-white">
						{viewMode === "list" && "직업 관리"}
						{viewMode === "add" && "새 직업 추가"}
						{viewMode === "edit" && "직업 편집"}
					</h2>
					<button aria-label="닫기" onClick={onClose} className="text-medium-gray dark:text-light-gray hover:text-dark-navy dark:hover:text-white text-2xl transition-all duration-200 ease-in-out transform hover:scale-105">
						<span aria-hidden="true" className="ledger-close-mark">×</span>
					</button>
				</div>
				
				{/* 🎯 이토스 디자인: 스크롤 가능한 내용 영역 */}
				<div className="ledger-dialog-body flex-1 overflow-y-auto px-6 py-4">

				{viewMode === "list" && (
					<div className="space-y-4 mb-6">
                        {duplicateJobs.length>0&&<p className="job-color-notice" role="status">같은 색상을 사용하는 직업이 있습니다. 해당 직업의 색상을 변경해 주세요.</p>}
                        {colorLoadError&&<p className="job-color-notice" role="alert">색상 사용 현황을 불러오지 못했습니다. 창을 다시 열어 주세요.</p>}
						{jobs.length === 0 ? (
							<p className="text-medium-gray dark:text-light-gray text-center py-4">등록된 직업이 없습니다. 새 직업을 추가해보세요!</p>
						) : (
							refined ? <div className="job-ledger-list job-management-index">
                {jobs.map((job,index)=><div key={job.id} className="job-ledger-entry job-index-entry">
                  <button type="button" className="job-index-row" aria-label={job.job_name+" 수정"} onClick={()=>handleEditClick(job)}>
                    <JobIdentity job={job} variant="plain"/>
                    <span className="job-index-meta">{job.payday? "매월 "+job.payday+"일 급여":"급여일 미설정"}{duplicateJobs.some(j=>j.id===job.id)&&<small className="job-duplicate-label">색상 중복</small>}</span>
                    <ChevronRight size={20} aria-hidden="true"/>
                  </button>
                </div>)}
              </div> : <div className="job-ledger-list max-h-72 overflow-y-auto space-y-3 pr-1">
								{jobs.map((job, index) => (
									<div key={job.id} className="job-ledger-entry bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md dark:hover:shadow-lg transition-all duration-200 overflow-hidden">
										{/* 🎨 이토스 디자인: 카드 헤더 */}
										<div className="p-4 border-b border-gray-100 dark:border-gray-700">
											<div className="flex items-center justify-between">
												<div className="flex items-center space-x-3 flex-1 min-w-0">
													
													{/* 직업 정보 */}
													<div className="flex-1 min-w-0">
														<h3 className="font-bold text-base text-dark-navy dark:text-white truncate break-keep">
                                                        <JobIdentity job={job}/>
                                                            {duplicateJobs.some(j=>j.id===job.id)&&<small className="job-duplicate-label">색상 중복</small>}
														</h3>
														{job.description && (
															<p className="text-sm text-gray-600 dark:text-gray-400 truncate break-keep mt-0.5">
																{job.description}
															</p>
														)}
													</div>
												</div>
												
												{/* 액션 버튼 */}
												<div className="flex items-center space-x-1 flex-shrink-0">
													<button 
														onClick={() => handleEditClick(job)} 
														className="ledger-icon-action p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-200 transition-all duration-200"
														aria-label="수정"
													>
														<PencilIcon size={16} />
													</button>
													<button 
														onClick={() => handleDeleteJob(job.id)} 
														className={`ledger-icon-action ledger-danger p-2 rounded-lg transition-all duration-200 ${
															index === 0 
																? "opacity-50 cursor-not-allowed text-gray-300 dark:text-gray-600" 
																: "text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600"
														}`} 
														disabled={index === 0} 
														aria-label="삭제"
													>
														<Trash2Icon size={16} />
													</button>
												</div>
											</div>
										</div>
										
										{/* 🎨 이토스 디자인: 카드 본문 - 세부 정보 */}
										<div className="p-4 space-y-3">
											{/* 월급일 정보 */}
											{job.payday && (
												<div className="flex items-center space-x-2">
													<Calendar className="job-payday-icon w-4 h-4 text-blue-500 flex-shrink-0" />
													<span className="text-sm text-gray-700 dark:text-gray-300 break-keep">
														매월 {job.payday}일 급여
													</span>
												</div>
											)}
											
											{/* 정책 상태 뱃지들 */}
											<div className="flex flex-wrap gap-2">
												{/* 휴게시간 정책 */}
												<div className={`job-policy-label flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
													job.break_time_enabled 
														? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800'
														: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700'
												}`}>
													{job.break_time_enabled ? (
														<CheckCircle className="w-3 h-3" />
													) : (
														<XCircle className="w-3 h-3" />
													)}
													<span className="break-keep">휴게시간</span>
													{job.break_time_enabled && (
														<span className="break-keep">
															({job.break_time_paid ? '유급' : '무급'})
														</span>
													)}
												</div>
												
												{/* 주휴수당 정책 */}
												<div className={`job-policy-label flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
													job.weekly_estimate_preference==="on"
														? 'bg-mint-green/10 dark:bg-mint-green/20 text-mint-green-dark dark:text-mint-green border border-mint-green/30'
														: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700'
												}`}>
													{job.weekly_estimate_preference==="on" ? (
														<Target className="w-3 h-3" />
													) : (
														<XCircle className="w-3 h-3" />
													)}
													<span className="break-keep">{job.weekly_estimate_preference==="on"?"주휴 추정 사용":job.weekly_estimate_preference==="off"?"주휴 추정 제외":"주휴 미확인"}</span>
													{job.weekly_estimate_preference==="on" && (
														<span className="break-keep">
															({job.weekly_allowance_min_hours || 15}h+)
														</span>
													)}
												</div>
											</div>

										</div>
									</div>
								))}
							</div>
						)}
						{!refined&&<button
							onClick={handleAddJobClick} disabled={!reservedJobs||saving}
							className="sigub-primary job-add-action w-full px-4 py-2 bg-mint-green text-white rounded-full font-medium hover:bg-mint-green-dark focus:outline-none focus:ring-2 focus:ring-mint-green focus:ring-opacity-50 transition-all duration-200 ease-in-out transform hover:scale-105 flex items-center justify-center space-x-2">
							<PlusIcon size={20} />
							<span>새 직업 추가</span>
						</button>}
					</div>
				)}

				{(viewMode === "add" || viewMode === "edit") && (
					<div className="space-y-4">
						<div>
							<label htmlFor="jobName" className="block text-sm font-medium text-medium-gray dark:text-light-gray">
								직업 이름
							</label>
							<input
								type="text"
								id="jobName"
								value={newJobName}
								onChange={(e) => setNewJobName(e.target.value)}
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-md focus:outline-none focus:ring-mint-green focus:border-mint-green text-sm bg-cream-white dark:bg-charcoal-gray text-dark-navy dark:text-white"
								placeholder="예: 카페 알바"
							/>
						</div>
						<div>
							<label htmlFor="jobDescription" className="block text-sm font-medium text-medium-gray dark:text-light-gray">
								설명 (선택 사항)
							</label>
							<textarea
								id="jobDescription"
								rows="2"
								value={newJobDescription}
								onChange={(e) => setNewJobDescription(e.target.value)}
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-md focus:outline-none focus:ring-mint-green focus:border-mint-green text-sm bg-cream-white dark:bg-charcoal-gray text-dark-navy dark:text-white"
								placeholder="예: 주말 근무, 시급 12000원"></textarea>
						</div>
						<div>
							<label htmlFor="payday" className="block text-sm font-medium text-medium-gray dark:text-light-gray">
								월급일 (1-31일, 선택 사항)
							</label>
							<input
								type="number"
								id="payday"
								value={newPayday}
								onChange={handlePaydayChange}
                                className={`mt-1 block w-full px-3 py-2 border ${paydayError ? "border-red-500" : "border-gray-300"} rounded-md shadow-md focus:outline-none focus:ring-mint-green focus:border-mint-green text-sm bg-cream-white dark:bg-charcoal-gray text-dark-navy dark:text-white`}
								placeholder="예: 25"
								min="1"
								max="31"
							/>
							{paydayError && <p className="text-red-500 text-xs mt-1">{paydayError}</p>}
						</div>
						<div>
                            <div className="job-color-heading"><label>직업 색상</label><span>직업마다 다른 색상</span></div>
                            <div className="job-color-picker" role="group" aria-label="직업 색상">
                              {colorPresets.map(color=>{
                                const owners=jobColorOwners(allColorJobs,color.value,editingJob?.id)
                                const selected=!!newColor&&jobColorKey(newColor)===jobColorKey(color.value)
                                const label=owners.length?color.name+" · "+owners.map(j=>j.job_name+(j.is_deleted?" (삭제된 직업)":"")).join(", ")+" 사용 중":color.name
                                return <button key={color.value} type="button" className="job-color-option" data-color={jobColorKey(color.value)} aria-pressed={selected} aria-label={label} title={label} disabled={owners.length>0} onClick={()=>setNewColor(color.value)}><i style={{backgroundColor:color.value}} aria-hidden="true"/><span>{owners.length?owners[0].job_name+(owners.length>1?" +"+(owners.length-1):""):color.name}</span>{selected&&<b aria-hidden="true">✓</b>}</button>
                              })}
                            </div>
                            <div className="job-custom-color">
                              <label htmlFor="custom-job-color">직접 선택</label>
                              <input id="custom-job-color" type="color" value={newColor?jobColorKey(newColor):"#087D61"} onChange={e=>setNewColor(e.target.value)}/>
                              <span>{newColor?jobColorKey(newColor):"미선택"}</span>
                            </div>
                            {colorConflict.length>0&&<p className="job-color-notice" role="alert">{colorConflict.map(j=>j.job_name).join(", ")}에서 사용하는 색상입니다. 다른 색상을 선택해 주세요.</p>}
                            {!newColor&&<p className="job-color-notice">추천 색상을 모두 사용 중입니다. 직접 색상을 선택해 주세요.</p>}
                            <p className="job-color-help">삭제된 직업의 과거 기록과도 구분되도록 사용한 색상은 예약됩니다.</p>
						</div>
						
						<section ref={sectionRef} tabIndex={-1} data-job-section="conditions" className="ledger-policy-panel job-conditions-guide">
     {jobNote("date","확인한 조건이 시작된 날을 선택해요.")}
     <h3>근로조건 설정</h3>
     <p className="shift-hint">근로계약서에서 확인한 조건만 저장하세요. 모르는 항목은 나중에 설정해도 돼요. 기존 급여는 유지돼요.</p>
     {settingsGuide&&editingJob&&!CONDITION_HISTORY_ENABLED&&<label className="payroll-field job-confirm-conditions">확인한 조건이 시작된 날<input {...jt("date")} type="date" value={effective} onChange={e=>setEffective(e.target.value)}/></label>}
     {settingsGuide&&SERVER_NOVICE_ENABLED&&editingJob&&!factHeads&&<p role="status">저장된 조건 이력을 확인 중이에요.</p>}
     {settingsGuide&&SERVER_NOVICE_ENABLED&&factHeads?.error&&<button type="button" className="ledger-control" onClick={()=>setHeadRetry(n=>n+1)}>조건 이력 다시 읽기</button>}
    </section>
    {CONDITION_HISTORY_ENABLED?(editingJob?<JobConditionHistoryEditor key={session?.user?.id+":"+editingJob.id} userId={session?.user?.id} jobId={editingJob.id}/>:<p className="shift-hint">직업을 먼저 저장한 뒤 적용일별 근로조건을 추가하세요.</p>):<>
{/* 🎯 이토스 디자인: 휴게시간 정책 설정 */}
						<div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
							<p className="shift-hint">계약서의 근로시간 및 휴게시간 항목을 보세요. 유급은 급여에 포함, 무급은 급여에서 차감돼요.</p>
                            <BreakTimePolicyManager
								policies={breakTimePolicies}
								onPoliciesChange={setBreakTimePolicies}
								enabled={breakTimeEnabled}
								onEnabledChange={setBreakTimeEnabled}
								paid={breakTimePaid}
								onPaidChange={setBreakTimePaid}
							/>
                           {jobNote("rest","위 휴게 설정과 계약 내용이 같으면 확인해요. 모르면 체크하지 않아도 돼요.")}
                           {settingsGuide&&editingJob&&<label className="job-condition-receipt"><input {...jt("rest")} data-confirm-condition="rest" type="checkbox" checked={checked.rest} onChange={e=>setChecked(v=>({...v,rest:e.target.checked}))}/> 이 휴게 조건을 계약에서 확인했어요.</label>}
						</div>
						
						{/* 🎯 이토스 디자인: 주휴수당 정책 설정 */}
						<div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
							<div className="space-y-4">
                                <div>
                                    <h4 className="text-base font-semibold text-dark-navy dark:text-white">주휴수당 추정</h4>
                                    <p className="text-sm text-medium-gray dark:text-light-gray">장부에서 추정할지 선택하세요. 실제 지급 권리를 바꾸지 않아요.</p>
                                </div>
                                <div className="weekly-preference-choice" role="group" aria-label="주휴수당 추정 설정" {...(weeklyPreference===null?jt("weekly"):{})}>
                                  {[[null,"잘 모르겠어요"],["on","추정 사용"],["off","추정하지 않음"]].map(([value,label])=><button key={value??"unknown"} type="button" className="ledger-control" aria-pressed={weeklyPreference===value} onClick={()=>{chooseWeeklyPreference(value);setChecked(v=>({...v,weekly:false}))}}>{label}</button>)}
                                </div>
                                {weeklyPreference===null&&<p className="shift-hint">미확인 상태예요. 독립 프리랜서 등 추정이 필요 없는 일이면 추정하지 않음을 선택해요. <a className="ledger-inline-link" href="/rights/worker/" target="_blank" rel="noreferrer">적용 기준</a></p>}
                                {weeklyPreference==="off"&&<p className="shift-hint">주휴수당 추정 안내를 멈춰요. 법정 지급 여부는 별개예요.</p>}
								{weeklyPreference==="on" && (
									<div className="ledger-policy-panel bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 space-y-3">
										<div>
											<label className="block text-sm font-medium text-blue-700 dark:text-blue-300 mb-2">
												주간 최소 근무시간 (시간)
											</label>
											<input
												type="number"
												value={weeklyAllowanceMinHours}
												onChange={(e) => setWeeklyAllowanceMinHours(Math.max(0, parseFloat(e.target.value) || 0))}
												className="w-full px-3 py-2 border border-blue-200 dark:border-blue-700 rounded-lg bg-white dark:bg-gray-800 text-blue-900 dark:text-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
												placeholder="15"
												min="0"
												step="0.5"
											/>
											<p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
												기록 기준 추정용 설정입니다. 법정 지급 여부는 4주 평균 주 소정근로시간과 소정근로일 개근 등으로 판단합니다.
											</p>
										</div>
										
										<div className="ledger-policy-explanation bg-blue-100 dark:bg-blue-800/30 rounded-lg p-3">
											<h5 className="text-sm font-medium text-blue-800 dark:text-blue-200 mb-2">기록 기반 추정 방식 (법정 산식 아님)</h5>
											<ul className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
												<li>• 주간 총 근무시간 ÷ 근무일수 = 평균 일 근무시간</li>
												<li>• 평균 일 근무시간 × 평균 시급 = 기존 추정액</li>
												<li>• 휴게시간은 제외하고 계산됩니다</li>
											</ul>
										</div>
									</div>
								)}
                                {jobNote("weekly","주휴 추정 설정과 계약에서 정한 근무 조건을 확인해요.")}
                                {settingsGuide&&editingJob&&weeklyPreference!==null&&<label className="job-condition-receipt"><input {...jt("weekly")} data-confirm-condition="weekly" type="checkbox" checked={checked.weekly} onChange={e=>setChecked(v=>({...v,weekly:e.target.checked}))}/> 근무일과 주휴 추정 설정을 확인했어요.</label>}
							</div>
						</div>
						
                    </>}
{premiumPersistenceEnabled&&<JobPremiumSettings key={editingJob?.id||"new"} history={editingJob?.premium_policy_history||[]} draft={premiumDraft} onChange={setPremiumDraft} today={dayjs().format("YYYY-MM-DD")}/>}
                    {premiumPersistenceEnabled&&<JobDeductionSettings policy={deductionDraft||editingJob?.deduction_policy} onChange={setDeductionDraft}/>}
                    {refined&&viewMode==="edit"&&editingJob&&<div className="job-delete-section">
                      <button type="button" disabled={saving||jobs[0]?.id===editingJob.id} onClick={()=>handleDeleteJob(editingJob.id)} className="job-delete-action"><Trash2Icon size={16}/>직업 삭제</button>
                      {jobs[0]?.id===editingJob.id&&<p>첫 번째 직업은 삭제할 수 없습니다.</p>}
                    </div>}

					</div>
				)}
				
				</div>
				
				{refined&&viewMode==="list"&&<footer className="ledger-dialog-footer job-index-footer"><button type="button" className="sigub-primary job-add-action" disabled={!reservedJobs||saving} onClick={handleAddJobClick}><PlusIcon size={20}/>새 직업 추가</button></footer>}
                {/* 🎯 이토스 디자인: 고정 버튼 영역 */}
				{(viewMode === "add" || viewMode === "edit") && (
					<div className="ledger-dialog-footer flex-shrink-0 p-6 pt-4 border-t border-gray-200 dark:border-gray-700">
						{jobNote("save","확인한 조건만 저장해요. 과거 급여는 그대로예요.")}
                        <div className="ledger-dialog-actions flex justify-end space-x-3">
							<button onClick={handleCancelEdit} className="px-4 py-2 bg-medium-gray text-white rounded-lg hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-medium-gray focus:ring-opacity-50 transition-all duration-200 ease-in-out transform hover:scale-105">
								취소
							</button>
							<button {...jt("save")} onClick={handleSaveJob} disabled={saving||!reservedJobs||!isValidJobColor(newColor)||colorConflict.length>0||(settingsGuide&&(checked.rest||checked.weekly)&&(!validConditionDate(effective)||(SERVER_NOVICE_ENABLED&&(!factHeads||factHeads.error||factHeads.id!==editingJob?.id))))} className="px-4 py-2 bg-mint-green text-white rounded-lg hover:bg-mint-green-dark focus:outline-none focus:ring-2 focus:ring-mint-green focus:ring-opacity-50 transition-all duration-200 ease-in-out transform hover:scale-105">
								{editingJob ? "변경 사항 저장" : "직업 추가"}
							</button>
						</div>
					</div>
				)}
			</div>
		</div>
    {showJobGuide&&createPortal(<FairyCoach step="job-conditions" onPause={()=>setFocusRequest(null)} onFinish={()=>setFocusRequest(null)} />,document.body)}
    </>
	)
}

export default JobManagementModal
