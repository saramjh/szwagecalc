import {useEffect,useLayoutEffect,useRef,useState} from "react"
import {useToast} from "../contexts/ToastContext"
import {recordPayFlow,validFixedAmount} from "../features/records/recordPayFlow"
import {recordEditorJobs} from "../features/records/recordEditorJobs"
import {useRecordEditor} from "../features/records/useRecordEditor"
import {useDialogPresence} from "./hooks/useDialogPresence"
import {JobChoice,JobIdentity} from "./JobIdentity"
import {formatDurationMinutes} from "../utils/formatDuration"
import ClockInput from "./ClockInput"
import InlineKnownRate from "../features/onboarding/InlineKnownRate"
import AutomaticPremiumFields from "../features/payroll/AutomaticPremiumFields"
import AdditionalPaymentFields from "../features/payroll/AdditionalPaymentFields"
import {paymentTotals,normalizeAdditionalPayments} from "../features/payroll/additionalPayments"
import {premiumPersistenceEnabled} from "../features/payroll/premiumSnapshot"
import React from "react"
import {createPortal} from "react-dom"
import dayjs from "dayjs"
import { DollarSign } from "lucide-react"
import { parseHHmm, getShiftDurationMinutes } from "../utils/time"
import DatePicker from "react-datepicker"
import "react-datepicker/dist/react-datepicker.css"
import { getJobChipStyle } from "../constants/JobColors"
import { formatBreakTime } from "../utils/breakTime"

const DailyRecordModal = ({ selectedDate, isOpen, onClose, session, jobs:activeJobs, historyJobs=activeJobs, recordToEdit, size = "medium", prefill, onSaved, onRecordTimeOnly, guideInRecord, noviceBeginner=false, noviceRestFor, noviceWeeklyFor, novicePendingOverlap, noviceTimeSave, onSaveHourlyRate, rateRevision=0 }) => {
 const jobs=React.useMemo(()=>recordEditorJobs(activeJobs,historyJobs,recordToEdit),[activeJobs,historyJobs,recordToEdit])
 const {showModal,animateModal}=useDialogPresence(isOpen)
 useLayoutEffect(()=>{if(!isOpen||!session?.user?.id)return;const owner="sigub-fairy-fsm-v1:"+session.user.id+":account";window.dispatchEvent(new CustomEvent("sigub-guide-toast-block",{detail:{owner,source:"record-modal",blocked:true}}));return()=>window.dispatchEvent(new CustomEvent("sigub-guide-toast-block",{detail:{owner,source:"record-modal",blocked:false}}))},[isOpen,session?.user?.id])
 const [noviceRestChoice,setNoviceRestChoice]=useState("")
 const [restMinutes,setRestMinutes]=useState(""),[restMinutesConfirmed,setRestMinutesConfirmed]=useState(null)
 const [rateFormOpen,setRateFormOpen]=useState(false),[inlineRateBusy,setInlineRateBusy]=useState(false)
 const showToast=useToast()
 const [timeOnlyBusy,setTimeOnlyBusy]=useState(false)
 const timeOnlyLock=useRef(false)
 const [timeOnlyError,setTimeOnlyError]=useState("")
 const [guideConfirmed,setGuideConfirmed]=useState({start:null,end:null})
 const [payChoice,setPayChoice]=useState(null),[fixedConfirmed,setFixedConfirmed]=useState(null)
 const isNoviceRecord=noviceBeginner&&!recordToEdit
 const {rateStatus,refreshRate,contractRest,confirmedNoviceRest,contextReview,overlappingShift,checkingPrior,additionalPayments,setAdditionalPayments,presetReview,reloadPaymentPresets,incomeOnly,setIncomeOnly,restOverride,setRestOverride,breakRows,setBreakRows,holidayFact,setHolidayFact,agreedMinutes,setAgreedMinutes,policy,auto,restInvalid,recheckPremium,setRecheckPremium,startTime,setStartTime,endTime,setEndTime,mealAllowance,setMealAllowance,notes,setNotes,recordId,selectedJobId,setSelectedJobId,wageType,setWageType,fixedDailyWage,setFixedDailyWage,resetForm,recordDate,existingCalculation,lockedHourly,appliedRate,preserveWage,legalMinimum,imported,importConfirmed,setImportConfirmed,dailyWage,wagePreviewBlocked,timeError,breakTimeInfo,breakTimeWageDiff,showRecalculationNotice,appliedPremium,savedPremium,needsPremiumReview,isSaving,handleSave,handleDelete}=useRecordEditor({selectedDate,isOpen,onClose,session,jobs,recordToEdit,prefill,onSaved,noviceBeginner:isNoviceRecord,noviceRestFor,noviceWeeklyFor,noviceRestChoice,noviceRestActualMinutes:restMinutesConfirmed,novicePendingOverlap,rateRevision,strictClock:document.documentElement.dataset.refinement==="v03"})

    useEffect(()=>{setNoviceRestChoice("");setTimeOnlyError("");setGuideConfirmed({start:null,end:null});setRestMinutes("");setRestMinutesConfirmed(null);setRateFormOpen(false);setInlineRateBusy(false);setPayChoice(null);setFixedConfirmed(null)},[recordDate,selectedJobId,isOpen])
    useEffect(()=>{if(appliedRate>0)setRateFormOpen(false)},[appliedRate])
    if (!showModal) return null
    const hasImportedBreak=!!imported&&!premiumPersistenceEnabled&&imported.version===1&&wageType==="hourly"
    const importBlocked=!!imported&&(!importConfirmed||(hasImportedBreak&&restInvalid))
    const importReview=imported&&<div className="calculator-import-review">
      <strong>계산기 입력값 확인</strong>
      <p>시급 {imported.rate.toLocaleString()}원 · 무급 휴게 {imported.breakMinutes}분 · {imported.amount.toLocaleString()}원</p>
      {hasImportedBreak&&<label><input type="checkbox" checked={restOverride!==""} onChange={e=>setRestOverride(e.target.checked?String(imported.breakMinutes):"")}/><span>이번 기록에 계산기의 무급 휴게 {imported.breakMinutes}분 적용</span></label>}
      <p>장부 계산값: {wagePreviewBlocked ? "계산 보류" : dailyWage.toLocaleString()+"원"}. {hasImportedBreak&&restOverride!==""?"이 기록에만 휴게 설정을 적용합니다.":"선택한 직업의 시급·휴게 정책을 적용합니다."}</p>
      <label><input type="checkbox" checked={importConfirmed} onChange={e=>setImportConfirmed(e.target.checked)}/><span>계산 조건과 저장 금액을 확인했습니다.</span></label>
    </div>

    const modalSizeClass = {
        small: "max-w-md",
        medium: "max-w-xl",
        large: "max-w-3xl",
        full: "max-w-full",
    }[size]

    async function savePending(){
      if(timeOnlyLock.current||inlineRateBusy||!startTime||!endTime)return
      if(typeof noviceTimeSave!=="function"){setTimeOnlyError("저장 기능을 불러오지 못했어요. 다시 열어 주세요.");return}
      timeOnlyLock.current=true;setTimeOnlyBusy(true);setTimeOnlyError("")
      try{
        const error=await noviceTimeSave({date:recordDate,start:startTime,end:endTime,jobId:selectedJobId})
        if(error)setTimeOnlyError(error);else {onClose();if(!guideInRecord)showToast("근무시간을 저장했어요.","success")}
      }catch{setTimeOnlyError("근무시간을 저장하지 못했어요. 다시 시도해 주세요.")}
      finally{timeOnlyLock.current=false;setTimeOnlyBusy(false)}
    }
    if(document.documentElement.dataset.refinement==="v03"){
      const {duration,validDuration,modeChosen,guidedEditor,guideReady,timeStage,hasRate,canEnterRate,rateEntryOpen,validFixed,needOnlyTime,guidePhase}=recordPayFlow({
       startTime,endTime,guideConfirmed,payChoice,wageType,appliedRate,novice:isNoviceRecord,guideInRecord,incomeOnly,recordToEdit,imported,rateStatus:rateStatus.status,rateFormOpen,hasRateSaver:typeof onSaveHourlyRate==="function",hasPendingSaver:typeof noviceTimeSave==="function",confirmedNoviceRest,wagePreviewBlocked,fixedDailyWage,fixedConfirmed,noviceRestChoice
      })
      const currentJob=jobs.find(j=>j.id===selectedJobId)
      const changeGuideClock=(field,setter,value)=>{if(guidedEditor)setGuideConfirmed(prev=>({...prev,[field]:null}));setter(value)}
      const confirmGuideClock=(field,value)=>setGuideConfirmed(prev=>prev[field]===value?prev:{...prev,[field]:value})
      const choosePayMode=mode=>{
       if(modeChosen===mode)return
       if(isNoviceRecord){setPayChoice(mode);setFixedConfirmed(null);setRateFormOpen(mode==="hourly"&&!hasRate&&rateStatus.status==="missing");setNoviceRestChoice("");setRestMinutes("");setRestMinutesConfirmed(null)}
       setWageType(mode)
      }
      const actualRestValid=restMinutes!==""&&Number.isSafeInteger(Number(restMinutes))&&Number(restMinutes)>0&&Number(restMinutes)<duration
      const guideCopy={
       "time-start":"출근 시간을 먼저 적어요.","time-end":"이제 퇴근 시간을 적어요.",
       "pay-choice":"받는 방식을 골라요. 모르면 시간만 저장해도 돼요.",
       "fixed-amount":"이번 근무에 받기로 한 금액만 입력해요.",
       "rate-choice":"시급을 알고 있으면 입력해요. 모르면 시간만 저장해도 돼요.",
       "rate-entry":"알고 있는 시간당 시급을 적어요.",
       "rate-date":"이 시급으로 일하기 시작한 날을 확인해요.",
       "rate-save":"적용 시작일이 맞으면 시급 저장을 눌러요.",
       "rest-choice":"이번 근무의 휴게 차감 여부를 아는 만큼 확인해요. 모르면 시간만 저장해요.",
       "rest-minutes":"이번 근무에서 실제로 급여에서 빠진 시간을 입력하고 확인해요.",
       save:needOnlyTime?"조건을 모르면 시간만 저장을 눌러요." :wageType==="daily"?"확인한 금액을 저장해요.":"확인한 근로조건과 함께 저장을 눌러요."
      }
      const guideNote=phase=> <div className="fairy-native-record-note" data-record-guide-stage={phase} role="status" id="fairy-native-record-copy"><span data-fairy-record-perch aria-hidden="true"/><p>{guideCopy[phase]}{phase.startsWith("time-")&&<small className="fairy-confirm-hint">입력 후 다른 칸을 누르거나 Enter로 확인해요. 시간 선택기는 완료를 눌러요.</small>}</p></div>
      return createPortal(<div className={`fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex justify-center items-center z-layer-modal ledger-dialog-overlay ${animateModal?"opacity-100 pointer-events-auto":"opacity-0 pointer-events-none"}`}>
        <div role="dialog" aria-modal="true" aria-labelledby="shift-editor-title" data-fairy-record-guide={guidedEditor?"true":undefined} className={"ledger-dialog-panel ledger-record-editor shift-editor"+(isNoviceRecord?" novice-native-editor":"")}>
          <header className="shift-header">
            <div><h2 id="shift-editor-title">{recordToEdit?"근무기록 편집":"새 근무기록"}</h2><p>{dayjs(selectedDate).format("YYYY년 M월 D일")}</p></div>
            <button type="button" className="shift-close" aria-label="닫기" onClick={onClose}><span aria-hidden="true">×</span></button>
          </header>
          <div className="shift-body">
            <section className={isNoviceRecord&&jobs.length===1?"shift-section novice-single-job":"shift-section"}>
              <h3>어디에서 일했나요?</h3>
              {jobs[0]?.is_deleted?<div className="archived-record-job"><JobIdentity job={{...jobs[0],job_name:jobs[0].job_name+" (종료된 직업)"}} variant="plain"/><p className="shift-hint">기존 기록을 수정합니다. 직업은 변경할 수 없어요.</p></div>:<div className="shift-job-options" role="group" aria-label="직업 선택">
                {jobs.length?jobs.map(job=><JobChoice key={job.id} job={job} selected={selectedJobId===job.id} onClick={()=>setSelectedJobId(job.id)}/>):<p>{recordToEdit?"기존 직업 정보를 확인할 수 없어요.":"직업을 먼저 추가해 주세요."}</p>}
              </div>}
            </section>
            {premiumPersistenceEnabled&&!recordToEdit&&<div className="shift-segment record-kind" role="group" aria-label="기록 종류"><button type="button" aria-pressed={!incomeOnly} onClick={()=>setIncomeOnly(false)}>근무기록</button><button type="button" aria-pressed={incomeOnly} onClick={()=>setIncomeOnly(true)}>추가 수입만 기록</button></div>}
            {!incomeOnly&&<><section className="shift-section">
              <h3>언제 일했나요?</h3>
              {guidePhase?.startsWith("time-")&&guideNote(guidePhase)}
              <div className="shift-time-pair">
                <div className="shift-field" data-fairy-record-target={guidedEditor&&!guideReady&&timeStage==="start"?"time-start":undefined}><label htmlFor="startTime">출근</label><ClockInput id="startTime" value={startTime} onChange={value=>changeGuideClock("start",setStartTime,value)} onConfirm={guidedEditor?value=>confirmGuideClock("start",value):undefined}/></div>
                <div className="shift-field" data-fairy-record-target={guidedEditor&&!guideReady&&timeStage==="end"?"time-end":undefined}><label htmlFor="endTime">퇴근</label><ClockInput id="endTime" value={endTime} onChange={value=>changeGuideClock("end",setEndTime,value)} onConfirm={guidedEditor?value=>confirmGuideClock("end",value):undefined}/></div>
              </div>
              {isNoviceRecord&&!validDuration&&!timeError&&<p className="shift-hint" role="status">{startTime&&!endTime?"퇴근 시간도 입력하면 저장할 수 있어요.":!startTime&&endTime?"출근 시간도 입력하면 저장할 수 있어요.":"출근과 퇴근 시간만 입력하면 저장할 수 있어요."}</p>}
              {timeError?<p className="shift-warning" role="alert">출근·퇴근 시간이 같아요. 다른 시간을 선택해 주세요.</p>:validDuration&&<p className="shift-time-detail" aria-live="polite">출퇴근 간격 <b>{formatDurationMinutes(duration)}</b>{endTime<startTime?" · 퇴근 시간은 다음 날입니다":""}</p>}
            </section>
            <section className="shift-section" hidden={isNoviceRecord&&(!validDuration||(guidedEditor&&!guideReady))}>
              <h3>급여 방식</h3>
              {guidePhase==="pay-choice"&&guideNote("pay-choice")}
              <div className="shift-pay-choice" role="group" aria-label="급여 방식" data-fairy-record-target={guidePhase==="pay-choice"?"pay-choice":undefined}>
                <button type="button" className="ledger-control" aria-pressed={modeChosen==="hourly"} onClick={()=>choosePayMode("hourly")}>시간당 시급</button>
                <button type="button" className="ledger-control" aria-pressed={modeChosen==="daily"} onClick={()=>choosePayMode("daily")}>이번 근무 정액</button>
              </div>
              {guidePhase==="fixed-amount"&&guideNote("fixed-amount")}
              {guidePhase==="rate-choice"&&guideNote(guidePhase)}
              <div className="shift-money-pair" hidden={rateEntryOpen||(isNoviceRecord&&!modeChosen)}>
                <div className="shift-field"><label htmlFor={wageType==="hourly"?"hourlyRateDisplay":"fixedDailyWage"}>{wageType==="hourly"?(lockedHourly?"저장 당시 시급":recordToEdit&&preserveWage?"등록 시급":"등록 시급"):"이번 근무에 받는 금액"}</label>
                  {wageType==="hourly"?<>{isNoviceRecord&&!hasRate?<p id="hourlyRateDisplay" className="novice-rate-status" role="status">{rateStatus.status==="loading"?"확인 중":"미확인"}</p>:<input id="hourlyRateDisplay" readOnly value={hasRate?appliedRate.toLocaleString()+"원":"미확인"}/>}
                    {canEnterRate&&!rateEntryOpen&&<button type="button" className="sigub-secondary novice-known-rate-action" data-fairy-record-target={guidePhase==="rate-choice"?"rate-choice":undefined} onClick={()=>setRateFormOpen(true)}>시급을 알고 있어요</button>}
                    {!hasRate&&!rateEntryOpen&&["error","ambiguous"].includes(rateStatus.status)&&<button type="button" className="sigub-secondary" onClick={refreshRate}>시급 다시 확인</button>}
                  </>:<div className="shift-money-input"><input id="fixedDailyWage" data-fairy-record-target={guidePhase==="fixed-amount"?"fixed-amount":undefined} type="number" inputMode="numeric" min="1" max="100000000" step="1" value={fixedDailyWage||""} onChange={e=>{setFixedConfirmed(null);const value=Number(e.target.value);setFixedDailyWage(validFixedAmount(value)?value:0)}} onBlur={()=>setFixedConfirmed(validFixed?fixedDailyWage:null)} onKeyDown={e=>{if(e.key==="Enter"&&validFixed){e.preventDefault();e.currentTarget.blur()}}} placeholder="0"/><span>원</span></div>}
                </div>
                {!isNoviceRecord&&!premiumPersistenceEnabled&&<div className="shift-field"><label htmlFor="mealAllowance">식대 (선택)</label><div className="shift-money-input"><input id="mealAllowance" type="number" min="0" inputMode="numeric" value={mealAllowance||""} onChange={e=>setMealAllowance(Math.max(0,parseInt(e.target.value)||0))} placeholder="0"/><span>원</span></div></div>}
              </div>
              {rateEntryOpen&&<InlineKnownRate key={selectedJobId+":"+recordDate} userId={session?.user?.id} jobId={selectedJobId} recordDate={recordDate} onSaveRate={onSaveHourlyRate} onCancel={()=>setRateFormOpen(false)} onBusy={setInlineRateBusy} refreshRate={refreshRate} guideTarget={guidePhase==="rate-entry"} guideNote={guideNote}/>}
              {(guidePhase==="rest-choice"||guidePhase==="rest-minutes")&&guideNote(guidePhase)}
              {isNoviceRecord&&modeChosen==="hourly"&&hasRate&&<div className="novice-shift-contract">
                {contractRest?<p>저장한 계약 조건: {contractRest.minutes}분 차감, {contractRest.effective}부터. 실제 휴게시간을 기록한 것은 아니에요.</p>:<p>이 날짜에 적용되는 계약 휴게를 아직 모릅니다.</p>}
                <label htmlFor="noviceRestChoice">이 근무에서 급여가 어떻게 계산되나요?</label><select id="noviceRestChoice" data-fairy-record-target={guidePhase==="rest-choice"?"rest-choice":undefined} value={noviceRestChoice} onChange={e=>{setNoviceRestChoice(e.target.value);setRestMinutesConfirmed(null);setRestMinutes("")}}>
                  <option value="">아직 몰라요</option>{contractRest&&<option value="contract">계약 조건 적용</option>}<option value="no-deduction">급여 차감 없음</option><option value="actual">차감 시간 직접 입력</option>
                </select>
                {noviceRestChoice==="actual"&&<div className="novice-actual-rest"><label htmlFor="novice-actual-rest">이번 근무에서 급여에서 빠진 시간 (분)</label><div className="novice-actual-rest-line"><input id="novice-actual-rest" type="number" inputMode="numeric" min="1" max={Math.max(1,duration-1)} value={restMinutes} data-fairy-record-target={guidePhase==="rest-minutes"?"rest-minutes":undefined} onChange={e=>{setRestMinutes(e.target.value);setRestMinutesConfirmed(null)}}/><button type="button" className="sigub-secondary" disabled={!actualRestValid} onClick={()=>setRestMinutesConfirmed(Number(restMinutes))}>{restMinutesConfirmed!==null?"확인됨":"확인"}</button></div><p className="shift-hint">이번 기록에만 적용해요. 직업의 계약 조건은 바꾸지 않아요.</p></div>}
              </div>}
              {!isNoviceRecord&&wageType==="hourly"&&legalMinimum!==null&&<p className={Number(appliedRate)>0&&Number(appliedRate)<legalMinimum?"shift-warning":"shift-hint"}>{recordDate.slice(0,4)}년 최저임금 {legalMinimum.toLocaleString()}원/시간{Number(appliedRate)>0&&Number(appliedRate)<legalMinimum?" · 설정 시급이 기준보다 낮습니다. 적용 대상 및 임금 구성을 확인하세요.":""}</p>}
              {recordToEdit&&preserveWage&&!existingCalculation&&<p className="shift-hint">과거 계산 근거가 저장되지 않아 기존 임금액을 유지합니다.</p>}
              {wagePreviewBlocked&&(!isNoviceRecord||modeChosen)&&!(isNoviceRecord&&wageType==="hourly"&&!hasRate)&&<p className="shift-warning" role="status">{wagePreviewBlocked}</p>}
              {isNoviceRecord&&modeChosen==="daily"&&validFixed&&<p className="shift-hint">시간으로 다시 계산하지 않고 이 근무의 금액을 저장해요.</p>}
              {!wagePreviewBlocked&&!premiumPersistenceEnabled&&validDuration&&wageType!=="daily"&&<dl className="shift-break"><div><dt>쉬는 시간 {isNoviceRecord?"(이 근무의 급여 차감)":hasImportedBreak&&restOverride!==""?"(이번 기록 설정)":"(직업 설정)"}</dt><dd>{isNoviceRecord&&breakTimeInfo.breakMinutes===0?"급여 차감 없음":formatBreakTime(breakTimeInfo.breakMinutes)}{breakTimeInfo.breakMinutes>0?(breakTimeInfo.isPaid?" · 급여 포함":" · 급여 제외"):""}</dd></div><div><dt>급여 계산</dt><dd>{wageType==="daily"?"일급에 영향 없음":breakTimeInfo.breakMinutes===0?"차감 없음":breakTimeInfo.isPaid?"포함 "+breakTimeWageDiff.breakTimePaid.toLocaleString()+"원":"−"+breakTimeWageDiff.wageDifference.toLocaleString()+"원"}</dd></div></dl>}
            </section>
            {!wagePreviewBlocked&&premiumPersistenceEnabled&&validDuration&&<AutomaticPremiumFields wageType={wageType} policy={policy} auto={auto} saved={savedPremium} applied={appliedPremium} restOverride={restOverride} setRestOverride={setRestOverride} breakMinutes={breakTimeInfo.breakMinutes} breakRows={breakRows} setBreakRows={setBreakRows} holidayFact={holidayFact} setHolidayFact={setHolidayFact} agreedMinutes={agreedMinutes} setAgreedMinutes={setAgreedMinutes} restInvalid={restInvalid} base={dailyWage-paymentTotals(normalizeAdditionalPayments(additionalPayments)||[]).total} additionalPayments={additionalPayments}/>}
            {contextReview&&<p className="shift-warning" role="status">{contextReview==="changed"?"이전 근무기록이 달라져 저장된 수당을 다시 확인해야 해요.":"저장 당시 수당 계산 조건을 현재 기록으로 확인할 수 없어요."} 기존 급여는 유지됩니다.</p>}{(recordToEdit?.premium_review||contextReview==="changed")&&preserveWage&&!recheckPremium&&<button type="button" className="sigub-secondary" onClick={()=>setRecheckPremium(true)}>{contextReview==="changed"?"저장된 수당 다시 계산":"미확인 수당 다시 계산"}</button>}{recheckPremium&&appliedPremium&&<p className="shift-warning" role="status">다시 계산한 총액: {(recordToEdit?.daily_wage||0).toLocaleString()}원 → {dailyWage.toLocaleString()}원. 저장해야 반영됩니다.</p>}{needsPremiumReview&&<p className="shift-warning" role="status">기존 수당을 잃지 않도록 바뀐 근무 상황의 계산 조건을 확인해 주세요.</p>}</>}
            {premiumPersistenceEnabled&&<AdditionalPaymentFields rows={additionalPayments} onChange={setAdditionalPayments} date={recordDate} presetReview={!recordToEdit&&presetReview} onReloadPresets={!recordToEdit?reloadPaymentPresets:null}/>}
            <section hidden={isNoviceRecord} className="shift-section shift-note"><label htmlFor="notes">메모 (선택)</label><textarea id="notes" rows="2" placeholder="근무 관련 메모" value={notes||""} onChange={e=>setNotes(e.target.value)}/></section>
            {!wagePreviewBlocked&&showRecalculationNotice&&!recheckPremium&&<p className="shift-warning" role="status">근무 조건 변경으로 임금이 다시 계산됩니다. 기존 {(recordToEdit?.daily_wage||0).toLocaleString()}원 → {dailyWage.toLocaleString()}원</p>}
            {importReview}
          </div>
          <footer className="shift-footer">
            {timeOnlyError&&<p role="alert">{timeOnlyError}</p>}
            {!needOnlyTime&&!isNoviceRecord&&!recordToEdit&&onRecordTimeOnly&&<button type="button" className="sigub-secondary" onClick={onRecordTimeOnly}>시급 없이 시간만 기록</button>}
            <div className="shift-total" aria-live="polite"><div><span>{incomeOnly?"추가 수입":recordToEdit&&preserveWage&&!appliedPremium?"저장된 급여":"총 예상 지급액"}</span>{currentJob&&<JobIdentity job={currentJob} variant="plain"/>}{auto?.status==="pending"&&!savedPremium&&!incomeOnly&&<small className="shift-hint">미확인 수당 제외</small>}</div><strong>{(wagePreviewBlocked||(isNoviceRecord&&!validDuration)) ? (isNoviceRecord?(!validDuration?"시간 입력 전":"급여 미계산"):"계산 보류") : <>{dailyWage.toLocaleString()}<small>원</small></>}</strong></div>
            {guidePhase==="save"&&guideNote("save")}
            <div className="shift-actions">{recordId?<button type="button" className="shift-danger" onClick={handleDelete} disabled={isSaving}>삭제</button>:<button type="button" className="shift-reset" onClick={()=>{setGuideConfirmed({start:null,end:null});setPayChoice(null);setFixedConfirmed(null);setRateFormOpen(false);setNoviceRestChoice("");setRestMinutes("");setRestMinutesConfirmed(null);resetForm()}} disabled={isSaving}>초기화</button>}<div><button type="button" className="sigub-secondary" onClick={onClose} disabled={isSaving}>취소</button>{needOnlyTime?<button type="button" className="sigub-primary" data-fairy-record-target={guidePhase==="save"?"save":undefined} onClick={savePending} disabled={!validDuration||timeOnlyBusy||inlineRateBusy||isSaving||typeof noviceTimeSave!=="function"}>{timeOnlyBusy?"저장 중":"시간만 저장"}</button>:<button type="button" className="sigub-primary" data-fairy-record-target={guidePhase==="save"?"save":undefined} onClick={handleSave} disabled={isSaving||timeOnlyBusy||inlineRateBusy||needsPremiumReview||overlappingShift||checkingPrior||!currentJob||!!wagePreviewBlocked||importBlocked||(isNoviceRecord&&!validDuration)} aria-busy={isSaving}>{isSaving?"저장 중":"저장"}</button>}</div></div>
          </footer>
        </div>
      </div>,document.body)
    }

	return (
		<div className={`fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex justify-center items-center transition-opacity duration-300 ease-out ${animateModal ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"} overflow-y-auto p-4 z-layer-modal ledger-dialog-overlay`}>
			<div className={`ledger-dialog-panel ledger-record-editor bg-cream-white dark:bg-gray-900 rounded-2xl shadow-lg dark:shadow-2xl dark:shadow-black/50 p-4 sm:p-6 w-full min-w-0 max-h-[calc(100dvh-2rem)] overflow-y-auto ${modalSizeClass} transform transition-all duration-300 ease-out ${animateModal ? "translate-y-0 scale-100" : "translate-y-10 scale-95"} my-auto`}>
				<div className="ledger-dialog-heading flex justify-between items-start mb-4">
					<h2 className="text-xl font-bold text-dark-navy dark:text-white">{recordToEdit ? "근무 기록 편집" : "새 근무 기록"}</h2>
					<button aria-label="닫기" onClick={onClose} className="text-medium-gray dark:text-light-gray hover:text-dark-navy dark:hover:text-white text-2xl transition-all duration-200 ease-in-out transform hover:scale-105">
						<span aria-hidden="true" className="ledger-close-mark">×</span>
					</button>
				</div>
				<div className="space-y-4">
					<div>
						<label className="block text-sm font-medium text-medium-gray dark:text-light-gray">직업 선택</label>
						<div className="mt-1 flex flex-wrap gap-2">
							{jobs.length === 0 ? (
								<p className="text-sm text-medium-gray dark:text-light-gray">직업을 추가해주세요</p>
							) : (
								jobs.map((job) => (
									<button
										key={job.id}
										onClick={() => setSelectedJobId(job.id)}
										className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 hover:scale-105 transform`}
										style={getJobChipStyle(job, selectedJobId === job.id)}>
										{job.job_name}
									</button>
								))
							)}
						</div>
					</div>

					{/* 급여 방식 선택 */}
					<div>
						<label className="block text-sm font-medium text-medium-gray dark:text-light-gray mb-2">급여 방식</label>
						<div className="flex gap-2">
							<button
								onClick={() => setWageType("hourly")}
								className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 ${
									wageType === "hourly" 
										? "bg-mint-green text-white" 
										: "bg-gray-200 text-dark-navy dark:bg-gray-700 dark:text-white"
								}`}
							>
								시급제
							</button>
							<button
								onClick={() => setWageType("daily")}
								className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 ${
									wageType === "daily" 
										? "bg-mint-green text-white" 
										: "bg-gray-200 text-dark-navy dark:bg-gray-700 dark:text-white"
								}`}
							>
								일급제
							</button>
						</div>
					</div>

					{/* 급여 정보 (방식별) */}
					{wageType === "hourly" && (
					<div>
						<label htmlFor="hourlyRateDisplay" className="block text-sm font-medium text-medium-gray dark:text-light-gray">
							{lockedHourly ? "저장 당시 적용 시급" : recordToEdit && preserveWage ? "시급 이력 조회값" : "적용 시급"}
						</label>
						<input
							type="text"
							id="hourlyRateDisplay"
							value={`${appliedRate > 0 ? appliedRate.toLocaleString()+"원" : "미확인"}`}
							readOnly
							className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-md 
     bg-gray-100 dark:bg-gray-700 text-dark-navy dark:text-white sm:text-sm"
						/>
						{recordToEdit && preserveWage && !existingCalculation && <p className="mt-1 text-xs">과거 계산 근거가 저장되지 않아 기존 임금액을 유지합니다.</p>}
						{legalMinimum !== null && (
							<p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
								{recordDate.slice(0,4)}년 최저임금 기준 {legalMinimum.toLocaleString()}원/시간
								{Number(appliedRate) > 0 && Number(appliedRate) < legalMinimum && " · 설정 시급이 기준보다 낮습니다. 적용 대상 및 임금 구성을 확인하세요."}
							</p>
						)}

					</div>
					)}

					{wageType === "daily" && (
						<div>
							<label htmlFor="fixedDailyWage" className="block text-sm font-medium text-medium-gray dark:text-light-gray">
								일급 (원)
							</label>
							<input
								type="number"
								id="fixedDailyWage"
								value={fixedDailyWage || ""}
								onChange={(e) => setFixedDailyWage(Math.max(0, parseInt(e.target.value) || 0))}
								placeholder="예: 150000"
								className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-md focus:outline-none focus:ring-mint-green focus:border-mint-green sm:text-sm bg-white dark:bg-charcoal-gray text-dark-navy dark:text-white"
							/>
						</div>
					)}

					{/* 근무 시간 (공통) */}
					<div className="flex gap-4">
						<div className="flex-1">
							<label htmlFor="startTime" className="block text-sm font-medium text-medium-gray dark:text-light-gray">
								출근 시간
							</label>
                            {document.documentElement.dataset.refinement === "v03" ? <ClockInput id="startTime" value={startTime} onChange={setStartTime}/> : <DatePicker
								id="startTime"
                                selected={/^\d{2}:\d{2}$/.test(startTime) ? (parseHHmm(startTime)?.toDate() || null) : null}
                                onChange={(date) => {
                                    if (!date) { setStartTime(""); return }
                                    const d = dayjs(date)
                                    if (!d.isValid()) { setStartTime(""); return }
                                    setStartTime(d.format("HH:mm"))
                                }}
								showTimeSelect
								showTimeSelectOnly
								timeIntervals={15}
								dateFormat="HH:mm"
								timeFormat="HH:mm"
								className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-md focus:outline-none focus:ring-mint-green focus:border-mint-green sm:text-sm bg-white dark:bg-charcoal-gray text-dark-navy dark:text-white"
								inputProps={{ autoComplete: "off" }}
							/>}
						</div>
						<div className="flex-1">
							<label htmlFor="endTime" className="block text-sm font-medium text-medium-gray dark:text-light-gray">
								퇴근 시간
							</label>
                            {document.documentElement.dataset.refinement === "v03" ? <ClockInput id="endTime" value={endTime} onChange={setEndTime}/> : <DatePicker
								id="endTime"
                                selected={/^\d{2}:\d{2}$/.test(endTime) ? (parseHHmm(endTime)?.toDate() || null) : null}
                                onChange={(date) => {
                                    if (!date) { setEndTime(""); return }
                                    const d = dayjs(date)
                                    if (!d.isValid()) { setEndTime(""); return }
                                    setEndTime(d.format("HH:mm"))
                                }}
								showTimeSelect
								showTimeSelectOnly
								timeIntervals={15}
								dateFormat="HH:mm"
								timeFormat="HH:mm"
								className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-md focus:outline-none focus:ring-mint-green focus:border-mint-green sm:text-sm bg-white dark:bg-charcoal-gray text-dark-navy dark:text-white"
								inputProps={{ autoComplete: "off" }}
							/>}
						</div>
					</div>
					{timeError && <p className="text-red-500 text-xs mt-1" role="alert">출근·퇴근 시간이 같아요. 다른 시간을 선택해 주세요.</p>}
                    {!timeError && getShiftDurationMinutes(startTime, endTime) > 0 && endTime < startTime && (
                      <p className="text-xs text-medium-gray dark:text-light-gray mt-1" aria-live="polite">퇴근 시간은 다음 날입니다.</p>
                    )}

					{/* 공통 입력 필드: 식대 */}
					<div>
						<label htmlFor="mealAllowance" className="block text-sm font-medium text-medium-gray dark:text-light-gray">
							식대 (원)
						</label>
						<input
							type="number"
							id="mealAllowance"
							value={mealAllowance || ""}
							onChange={(e) => setMealAllowance(Math.max(0, parseInt(e.target.value) || 0))}
							className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-md focus:outline-none focus:ring-mint-green focus:border-mint-green sm:text-sm bg-white dark:bg-charcoal-gray text-dark-navy dark:text-white"
						/>
					</div>

					<div>
						<label htmlFor="notes" className="block text-sm font-medium text-medium-gray dark:text-light-gray">
							비고
						</label>
						<textarea
							id="notes"
							rows="2"
							value={notes || ""}
							onChange={(e) => setNotes(e.target.value)}
							className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-md focus:outline-none focus:ring-mint-green focus:border-mint-green sm:text-sm bg-white dark:bg-charcoal-gray text-dark-navy dark:text-white"></textarea>
					</div>
				</div>

				<div className="mt-6 text-right text-lg font-semibold text-mint-green">예상 일급: {wagePreviewBlocked ? "계산 보류" : dailyWage.toLocaleString()+"원"}</div>
				
				{/* 🎯 이토스 디자인: 휴게시간 정보 실시간 표시 */}
				{!wagePreviewBlocked&&breakTimeInfo.breakMinutes > 0 && (
					<div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
						<div className="flex justify-between items-center text-sm">
							<span className="text-blue-700 dark:text-blue-300 font-medium">
								📋 예상 휴게시간
							</span>
							<span className="text-blue-800 dark:text-blue-200 font-semibold">
								{formatBreakTime(breakTimeInfo.breakMinutes)}
							</span>
						</div>
						
						{/* 💰 급여 영향 정보 */}
						{wageType === "hourly" && breakTimeInfo.breakMinutes > 0 && (
							<div className="mt-2 pt-2 border-t border-blue-200 dark:border-blue-700">
								{breakTimeInfo.isPaid ? (
									<div className="flex justify-between items-center text-xs">
										<span className="text-green-600 dark:text-green-400 flex items-center">
											<DollarSign className="w-3 h-3 mr-1" />
											휴게시간 급여 포함
										</span>
										<span className="text-green-600 dark:text-green-400 font-medium">
											+{breakTimeWageDiff.breakTimePaid.toLocaleString()}원
										</span>
									</div>
								) : (
									<div className="flex justify-between items-center text-xs">
										<span className="text-orange-600 dark:text-orange-400">💸 휴게시간 무급 차감</span>
										<span className="text-orange-600 dark:text-orange-400 font-medium">
											-{breakTimeWageDiff.wageDifference.toLocaleString()}원
										</span>
									</div>
								)}
							</div>
						)}
						
						{wageType === "daily" && (
							<div className="mt-1 text-xs text-blue-600 dark:text-blue-400">
								ℹ️ 일급제는 휴게시간이 급여에 영향 없음
							</div>
						)}
					</div>
				)}
				
				{/* 🎯 이토스 디자인: 재계산 안내 메시지 */}
				{showRecalculationNotice && (
					<div className="mt-3 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
						<div className="flex items-start space-x-2">
							<span className="text-amber-600 dark:text-amber-400 text-lg">⚡</span>
							<div className="flex-1">
								<p className="text-sm font-medium text-amber-800 dark:text-amber-200">
									변경한 근무 조건으로 급여를 다시 계산했습니다
								</p>
								<p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
									기존: {(recordToEdit?.daily_wage || 0).toLocaleString()}원 → 새 계산: {dailyWage.toLocaleString()}원
								</p>
							</div>
						</div>
					</div>
				)}

                {importReview}
                <div className="mt-6 flex flex-col-reverse gap-3 v02-record-actions ledger-dialog-actions">
					{recordId && (
                        <button onClick={handleDelete} className="w-full px-6 py-3 text-white bg-coral-pink rounded-full font-medium hover:bg-coral-pink-dark focus:outline-none focus:ring-2 focus:ring-coral-pink focus:ring-opacity-50 transition-all duration-200 ease-in-out transform hover:scale-105">
							삭제
						</button>
					)}
                    <div className="flex flex-col gap-3 v02-record-action-group">
                        <button onClick={onClose} className="w-full px-3 py-2 bg-medium-gray text-white rounded-full font-medium hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-medium-gray focus:ring-opacity-50 transition-all duration-200 ease-in-out transform hover:scale-105">
							취소
						</button>
						<button
							onClick={resetForm}
                            className="w-full px-3 py-2 bg-gray-200 text-dark-navy rounded-full font-medium hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-200 focus:ring-opacity-50 transition-all duration-200 
     ease-in-out transform hover:scale-105 dark:bg-gray-700 dark:text-white dark:hover:bg-gray-600">
							초기화
						</button>
						<button
							onClick={handleSave} disabled={isSaving||importBlocked} aria-busy={isSaving}
                            className="w-full px-3 py-2 bg-mint-green text-white rounded-full font-medium hover:bg-mint-green-dark focus:outline-none focus:ring-2 focus:ring-mint-green focus:ring-opacity-50 transition-all duration-200 
     ease-in-out transform hover:scale-105">
							{isSaving?"저장 중":"저장"}
						</button>
					</div>
				</div>
			</div>
		</div>
	)
}

export default DailyRecordModal
