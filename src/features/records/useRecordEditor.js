import {SERVER_NOVICE_ENABLED} from "../onboarding/noviceServer"
import {CONDITION_HISTORY_ENABLED,combineDatedJob} from "../jobs/jobConditionHistory"
import {useJobCondition} from "../jobs/useJobCondition"
import {captureWeeklyPolicy} from "../../utils/weeklyPolicyEvidence"
import {observeNewRecordSaved,shouldObserveLedgerState} from '../public/acquisitionMeasurement'
import {validClock} from "../../utils/clockDraft"
import {useState,useEffect,useCallback,useMemo,useRef} from "react"
import dayjs from "dayjs"
import {automaticPremium} from "../payroll/automaticPremium"
import {selectPremiumPolicy,defaultsForRecord} from "../payroll/jobPremiumPolicy"
import usePriorWorkContext from "../payroll/usePriorWorkContext"
import {savedContextReview} from "../payroll/priorWorkContext"
import {defaultMeal,paymentsForRecord,paymentTotals,normalizeAdditionalPayments,extraBeyondMeal,recurringPaymentDrafts} from "../payroll/additionalPayments"
import {premiumPersistenceEnabled,premiumBreakdown} from "../payroll/premiumSnapshot"
import {previewRecord,buildRecord} from "./recordModel"
import {saveRecord,deleteRecord,observeLedgerPresence,checkWorkRecordOverlap} from "./recordRepository"
import {useRecordRate} from "./useRecordRate"
import {queryEffectiveRate} from "../jobs/jobRepository"
import {storedWage,hasUnchangedWageInputs,minimumWageForDate,recordedCalculation} from "../../utils/payroll"
import {parseHHmm,getShiftDurationMinutes} from "../../utils/time"
import {getShiftBreakForCalculation} from "../../utils/breakTime"
import {supabase} from "../../supabaseClient"
import {useToast} from "../../contexts/ToastContext"
import {useConfirm} from "../../contexts/ConfirmContext"

export function useRecordEditor({selectedDate,isOpen,onClose,session,jobs,recordToEdit,prefill,onSaved,strictClock,noviceBeginner=false,noviceRestFor,noviceWeeklyFor,noviceRestChoice,noviceRestActualMinutes=null,novicePendingOverlap,rateRevision=0}){
	const showToast = useToast()
	const showConfirm = useConfirm()

	const [startTime, setStartTime] = useState("")
	const [endTime, setEndTime] = useState("")
	const [mealAllowance, setMealAllowance] = useState(0)
	const [notes, setNotes] = useState("")

	const [recordId, setRecordId] = useState(null)
 const [additionalPayments,setAdditionalPayments]=useState([defaultMeal(0)])
 const [appliedPresetKey,setAppliedPresetKey]=useState(null)
 const [presetReview,setPresetReview]=useState(false)
 const paymentDraftTouched=useRef(false),seedJob=useRef(null)
 const changeAdditionalPayments=rows=>{paymentDraftTouched.current=true;setAdditionalPayments(rows)}
 const [incomeOnly,setIncomeOnly]=useState(false)
 const [restOverride,setRestOverride]=useState("")
 const [breakRows,setBreakRows]=useState([])
 const [holidayFact,setHolidayFact]=useState("")
 const [agreedMinutes,setAgreedMinutes]=useState("")
 const [recheckPremium,setRecheckPremium]=useState(false)

	const [selectedJobId, setSelectedJobId] = useState(null) // 선택된 직업 ID 상태
	const [wageType, setWageType] = useState("hourly") // 급여 방식: "hourly" 또는 "daily"
	const [fixedDailyWage, setFixedDailyWage] = useState(0) // 일급제 직접 입력 금액



	const resetForm = useCallback(() => {
		setStartTime("")
		setEndTime("")
		setMealAllowance(0)
		setNotes("")

		setRecordId(null)
        paymentDraftTouched.current=false;seedJob.current=null;setAppliedPresetKey(null);setPresetReview(false);setAdditionalPayments([defaultMeal(0)]);setIncomeOnly(false);setRestOverride("");setBreakRows([]);setHolidayFact("");setAgreedMinutes("");setRecheckPremium(false)

		setWageType("hourly")
		setFixedDailyWage(0)
		setSelectedJobId(null)

	}, [])

	// jobs가 변경될 때만 첫 번째 job으로 설정
	useEffect(() => {
		if (jobs.length > 0 && !selectedJobId) {
			setSelectedJobId(jobs[0].id)
		}
	}, [jobs, selectedJobId])

 // The record/draft identity, not an unrelated job-list refresh, owns initialization.
 const initialScope=useRef(null)
 const scopeKey=JSON.stringify([session?.user?.id,selectedDate?dayjs(selectedDate).format("YYYY-MM-DD"):null,recordToEdit?.id,prefill])
 useEffect(()=>{
   if(!isOpen){initialScope.current=null;setAppliedPresetKey(null);setPresetReview(false);return}
   if(initialScope.current===scopeKey)return
   initialScope.current=scopeKey
   paymentDraftTouched.current=false;seedJob.current=null;setAppliedPresetKey(null);setPresetReview(false);setAdditionalPayments([defaultMeal(0)]);setIncomeOnly(false);setRestOverride("");setBreakRows([]);setHolidayFact("");setAgreedMinutes("");setRecheckPremium(false)
			if (recordToEdit) {
				// 수정 모드: 기존 레코드 데이터로 폼 초기화

				setRecordId(recordToEdit.id)
				setSelectedJobId(recordToEdit.job_id)
				setStartTime(recordToEdit.start_time ? recordToEdit.start_time.slice(0, 5) : "")
				setEndTime(recordToEdit.end_time ? recordToEdit.end_time.slice(0, 5) : "")
				setMealAllowance(Number(recordToEdit.meal_allowance || 0))
                const loadedPayments=paymentsForRecord(recordToEdit).map(p=>({...p,amount:String(p.amount),receivedDate:p.receivedDate||""}))
                setAdditionalPayments(loadedPayments.some(p=>p.kind==="meal")?loadedPayments:[defaultMeal(0),...loadedPayments])
                setIncomeOnly(recordToEdit.income_only===true)
                const old=recordToEdit.calculation_snapshot
                setRestOverride(old?.observed_break_minutes!=null?String(old.observed_break_minutes):"")
                setBreakRows(old?.premium?.inputs?.breaks?.map(b=>({...b,minutes:String(b.minutes)}))||(old?.premium?.inputs?.breakStart?[{start:old.premium.inputs.breakStart,minutes:String(old.premium.inputs.breakMinutes)}]:[]))
                setHolidayFact(old?.premium?.inputs?.holiday===true?"yes":old?.premium?.inputs?.holiday===false?"no":"")
                setAgreedMinutes(old?.premium?.inputs?.dailyLimitMinutes!=null?String(old.premium.inputs.dailyLimitMinutes):"")
				setNotes(recordToEdit.notes || "")

				setWageType(recordToEdit.wage_type || "hourly")

				setFixedDailyWage(recordToEdit.wage_type==="daily"?storedWage(recordToEdit)-Number(recordToEdit.meal_allowance||0)-extraBeyondMeal(recordToEdit):0)

			} else {
				// 새 레코드 생성 모드: 폼 초기화 후 프리필 적용

				resetForm()
				if (jobs.length > 0) {
					setSelectedJobId(jobs[0].id) // 초기화 시 첫 번째 직업으로 설정
				}
				// 프리필 값이 있으면 적용
				if (prefill) {
					if (prefill.jobId) setSelectedJobId(prefill.jobId)
					if (prefill.start) setStartTime(prefill.start)
					if (prefill.end) setEndTime(prefill.end)
					if (prefill.wageType) setWageType(prefill.wageType)
                    if(prefill.calculatorDraft?.version===1&&!premiumPersistenceEnabled)setRestOverride(String(prefill.calculatorDraft.breakMinutes))
				}
			}
 },[isOpen,scopeKey,recordToEdit,prefill,jobs,resetForm])

	// 모달이 닫힐 때 폼 리셋 (별도 useEffect로 분리)
	useEffect(() => {
		if (!isOpen) {
			const timer = setTimeout(() => resetForm(), 350)
			return () => clearTimeout(timer)
		}
	}, [isOpen, resetForm])

 const [commitRateRevision,setCommitRateRevision]=useState(0)
 const {rateKey,rateStatus,hourlyRateForDate}=useRecordRate(session?.user?.id,selectedJobId,selectedDate?dayjs(selectedDate).format("YYYY-MM-DD"):null,isOpen,rateRevision+":"+commitRateRevision)

	// 현재 선택된 직업 정보 메모이제이션
	const currentJob = useMemo(() => {
		return jobs.find(job => job.id === selectedJobId)
	}, [jobs, selectedJobId])

	const recordDate = dayjs(selectedDate).format("YYYY-MM-DD")
	const existingCalculation = recordedCalculation(recordToEdit, selectedJobId, recordDate)
 const existingWageBasis=existingCalculation?.wage_type===wageType&&existingCalculation?.policy
 const condition=useJobCondition(session?.user?.id,selectedJobId,recordDate,isOpen&&!incomeOnly&&!existingWageBasis)
 const datedJob=useMemo(()=>condition.value?combineDatedJob(currentJob,condition.value):currentJob,[condition.value,currentJob])
 const usingConditionHistory=CONDITION_HISTORY_ENABLED&&!incomeOnly
 const conditionBlocked=usingConditionHistory&&!existingWageBasis&&condition.status!=="ready"

	const lockedHourly = wageType==="hourly" && existingCalculation?.wage_type==="hourly" && Number(existingCalculation.hourly_rate)>0
	const appliedRate = lockedHourly ? Number(existingCalculation.hourly_rate) : hourlyRateForDate
	const appliedRateId = lockedHourly ? existingCalculation.rate_history_id : rateStatus.rateId
 const policy=useMemo(()=>selectPremiumPolicy(currentJob?.premium_policy_history,recordDate),[currentJob,recordDate])
 const defaults=useMemo(()=>defaultsForRecord(policy,recordDate),[policy,recordDate])
 const presetKey=scopeKey+":"+selectedJobId+":"+incomeOnly+":"+JSON.stringify(policy)
 useEffect(()=>{
  if(!isOpen||recordToEdit||!premiumPersistenceEnabled||!selectedJobId||!currentJob)return
  if(appliedPresetKey===presetKey){setPresetReview(false);return}
  if(paymentDraftTouched.current){
   setPresetReview(seedJob.current!==null&&seedJob.current!==selectedJobId+":"+incomeOnly)
   return
  }
  setAdditionalPayments(recurringPaymentDrafts(policy,incomeOnly))
  seedJob.current=selectedJobId+":"+incomeOnly;setAppliedPresetKey(presetKey);setPresetReview(false)
 },[isOpen,recordToEdit,selectedJobId,currentJob,policy,incomeOnly,presetKey,appliedPresetKey])
 const reloadPaymentPresets=()=>{
  paymentDraftTouched.current=false;seedJob.current=selectedJobId+":"+incomeOnly;setAdditionalPayments(recurringPaymentDrafts(policy,incomeOnly));setAppliedPresetKey(presetKey);setPresetReview(false)
 }
 const normalizedPayments=normalizeAdditionalPayments(additionalPayments)
 const totals=paymentTotals(normalizedPayments||normalizeAdditionalPayments(additionalPayments,{allowFuture:true})||[])
 const effectiveMeal=premiumPersistenceEnabled?totals.meal:mealAllowance
 const baseJob=useMemo(()=>existingCalculation?.policy && existingCalculation.wage_type===wageType ? {...currentJob,...existingCalculation.policy}:datedJob,[currentJob,datedJob,existingCalculation,wageType])
 const restValue=restOverride===""?null:Number(restOverride)
 const shiftLength=getShiftDurationMinutes(startTime,endTime)
 const restInvalid=restValue!==null&&(!Number.isSafeInteger(restValue)||restValue<0||restValue>=shiftLength)
 const importedRest=!!prefill?.calculatorDraft&&!premiumPersistenceEnabled&&restValue!==null&&wageType==="hourly"
 const hourlyNovice=noviceBeginner&&wageType==="hourly"
 const contractRest=hourlyNovice?noviceRestFor?.(recordDate,selectedJobId,shiftLength):null
 const confirmedNoviceRest=hourlyNovice?(noviceRestChoice==="no-deduction"?0:noviceRestChoice==="contract"&&contractRest?contractRest.minutes:noviceRestChoice==="actual"&&Number.isSafeInteger(noviceRestActualMinutes)&&noviceRestActualMinutes>0&&noviceRestActualMinutes<shiftLength?noviceRestActualMinutes:null):null
 const calculationJobBase=useMemo(()=>restValue===null||restInvalid||(!premiumPersistenceEnabled&&!importedRest)?baseJob:{...baseJob,break_time_enabled:true,...(importedRest?{break_time_paid:false}:{}),break_time_policies:[{minHours:0,maxHours:24,breakMinutes:restValue}]},[baseJob,restValue,restInvalid,importedRest])
 const calculationJob=useMemo(()=>!recordToEdit&&wageType==="daily"?{...calculationJobBase,break_time_enabled:false,break_time_paid:false,break_time_policies:[]}:hourlyNovice&&confirmedNoviceRest!==null?{...calculationJobBase,break_time_enabled:true,break_time_paid:false,break_time_policies:[{minHours:0,maxHours:24,breakMinutes:confirmedNoviceRest}]}:calculationJobBase,[calculationJobBase,recordToEdit,wageType,hourlyNovice,confirmedNoviceRest])
 const inspection=usePriorWorkContext({userId:session?.user?.id,jobId:selectedJobId,date:recordDate,start:startTime,end:endTime,history:currentJob?.premium_policy_history,defaults,editingId:recordId,holidayFact,agreedMinutes,enabled:isOpen&&premiumPersistenceEnabled&&!incomeOnly})
	const effectiveStart = recordToEdit && (recordToEdit.start_time || "").slice(0,5)===startTime ? recordToEdit.start_time:startTime
	const effectiveEnd = recordToEdit && (recordToEdit.end_time || "").slice(0,5)===endTime ? recordToEdit.end_time:endTime
	const preserveWage = !recheckPremium&&(!recordToEdit?.calculation_snapshot?.premium||policy?.employment!=="part-time"||policy?.schedule!=="variable"||Number(agreedMinutes)===recordToEdit.calculation_snapshot.premium.inputs.dailyLimitMinutes)&&(!recordToEdit?.calculation_snapshot?.premium||JSON.stringify(breakRows.map(b=>({start:b.start,minutes:Number(b.minutes)})))===JSON.stringify(recordToEdit.calculation_snapshot.premium.inputs.breaks||(recordToEdit.calculation_snapshot.premium.inputs.breakStart?[{start:recordToEdit.calculation_snapshot.premium.inputs.breakStart,minutes:recordToEdit.calculation_snapshot.premium.inputs.breakMinutes}]:[])))&&(restOverride===""||Number(restOverride)===recordToEdit?.calculation_snapshot?.observed_break_minutes)&&(!recordToEdit?.calculation_snapshot?.premium||holidayFact===(recordToEdit.calculation_snapshot.premium.inputs.holiday?"yes":"no"))&&hasUnchangedWageInputs(recordToEdit, {
		jobId: selectedJobId, date: recordDate, start: startTime, end: endTime, wageType, fixedDailyWage
	})
	const preservedWage = preserveWage ? storedWage(recordToEdit) - Number(recordToEdit.meal_allowance || 0) + Number(effectiveMeal) : null
	const legalMinimum = minimumWageForDate(recordDate)
 const imported=prefill?.calculatorDraft
 const [importConfirmed,setImportConfirmed]=useState(false)

 const {dailyWage:baseDailyWage,timeError,breakTimeInfo,breakTimeWageDiff,showRecalculationNotice}=previewRecord({wageType,startTime,endTime,effectiveStart,effectiveEnd,calculationJob,appliedRate,mealAllowance:effectiveMeal,fixedDailyWage,preserveWage,preservedWage,recordId,recordToEdit})
 const wagePreviewBlocked = !incomeOnly && !preserveWage && shiftLength>0 && (
   hourlyNovice&&confirmedNoviceRest===null ? "휴게 차감 여부를 확인하면 급여를 계산해요. 시간만 먼저 저장할 수 있어요." :
   conditionBlocked&&wageType==="hourly" ? (condition.status==="loading"?"해당 날짜 근로조건 확인 중":"해당 날짜 근로조건이 미확인입니다. 적용 시작일과 실제 조건을 확인해 주세요.") :
   !getShiftBreakForCalculation(shiftLength,calculationJob) ? "휴게시간 규칙을 확인해 주세요." :
   wageType==="hourly"&&!(appliedRate>0) ? "이 날짜에 적용할 시급을 확인해 주세요." :
   wageType==="daily"&&(!Number.isSafeInteger(fixedDailyWage)||fixedDailyWage<=0||fixedDailyWage>100000000) ? "이번 근무 금액을 입력해 주세요." : null
 )
 const savedPremium=preserveWage?premiumBreakdown(recordToEdit):null
 const auto= premiumPersistenceEnabled&&!incomeOnly&&wageType==="hourly"&&!restInvalid?automaticPremium({policy,date:recordDate,start:startTime,end:endTime,rate:appliedRate,breakMinutes:breakTimeInfo.breakMinutes,paidBreak:breakTimeInfo.isPaid,breaks:breakRows.map(b=>({start:b.start,minutes:Number(b.minutes)})),holidayFact,prior:inspection?.prior,priorReason:inspection?.reason,agreedMinutes}):null
 const premiumResult=!preserveWage&&auto?.status==="estimate"?auto:null
 const premiumInputs=premiumResult?.inputs||null
 const baseAmount=preserveWage?baseDailyWage-extraBeyondMeal(recordToEdit):baseDailyWage
 const dailyWage=incomeOnly?totals.total:(premiumResult?premiumResult.total+effectiveMeal:baseAmount)+(premiumPersistenceEnabled?totals.total-totals.meal:0)
 const contextReview=preserveWage?savedContextReview(recordToEdit,policy,inspection):null
 const overlappingShift=!preserveWage&&inspection?.reason==="overlap"&&!incomeOnly
 const checkingPrior=!!(premiumPersistenceEnabled&&defaults&&!incomeOnly&&!preserveWage&&shiftLength>0&&!inspection)
 const needsPremiumReview=recordToEdit?.calculation_snapshot?.version===2&&!preserveWage&&!premiumInputs
 const premiumReview=preserveWage?recordToEdit?.premium_review??null:auto?.status==="pending"?{reason:auto.reason}:null
 useEffect(()=>setImportConfirmed(false),[imported,startTime,endTime,selectedJobId,wageType,appliedRate,dailyWage,restOverride])

	const saving = useRef(false)
 const [isSaving,setIsSaving]=useState(false)
 const commitScope=useRef(null)
 const commitKey=JSON.stringify([isOpen,scopeKey,selectedJobId,startTime,endTime,wageType,fixedDailyWage,effectiveMeal,notes,restOverride,holidayFact,agreedMinutes,breakRows,calculationJob,normalizedPayments,appliedRate,appliedRateId])
 commitScope.current=commitKey
 const handleSave = async () => {
        if (saving.current) return
        if(checkingPrior){showToast("다른 근무기록을 확인하고 있어요. 잠시 후 저장해 주세요.","error");return}
        if(overlappingShift){showToast("같은 직업의 다른 근무시간과 겹쳐요. 시간을 확인하세요.","error");return}
        if(needsPremiumReview){showToast("기존 수당을 잃지 않도록 근로조건과 실제 근무 정보를 확인해 주세요.","error");return}
        if(premiumPersistenceEnabled&&(!normalizedPayments||(restInvalid&&!incomeOnly))){showToast("추가 지급 금액, 받은 날짜 또는 휴게시간을 확인하세요.","error");return}
        if(importedRest&&restInvalid){showToast("무급 휴게시간이 근무시간보다 짧아야 합니다.","error");return}
        if(imported&&!importConfirmed){showToast("계산기 입력값과 장부 계산값을 확인해 주세요.","error");return}
        if(!incomeOnly&&strictClock&&(!validClock(startTime)||!validClock(endTime))){
            showToast("출근·퇴근 시간을 HH:mm 형식으로 입력해주세요.","error");return
        }
		if (!session || !selectedJobId || !selectedDate || !currentJob || (currentJob.is_deleted&&(!recordId||recordToEdit?.job_id!==selectedJobId))) {
			showToast("필수 정보를 입력해주세요.", "error")
			return
		}

        if(noviceBeginner){
            if(hourlyNovice&&confirmedNoviceRest===null){showToast("휴게 차감 여부를 확인하거나 시간만 저장하세요.","error");return}
            if(novicePendingOverlap?.({date:recordDate,start:startTime,end:endTime,jobId:selectedJobId})){showToast("이미 시간만 저장한 근무와 겹쳐요.","error");return}
        }
		// 급여 방식별 유효성 검사
		if (!incomeOnly&&wageType === "hourly") {
			// 시급제 유효성 검사
			if (!startTime || !endTime) {
				showToast("시간을 입력해주세요.", "error")
				return
			}
			if (!preserveWage && !lockedHourly && (rateStatus.key !== rateKey || rateStatus.status !== "ready" || Number(hourlyRateForDate) <= 0)) {
				showToast(rateStatus.status === "ambiguous" ? "시급 적용 기간이 겹칩니다. 기존 기록 보존을 위해 새 계산을 중단했어요." : rateStatus.status === "loading" || rateStatus.key !== rateKey ? "시급을 확인하고 있어요. 다시 시도해주세요." : "해당 직업의 시급을 확인해주세요.", "error")
				return
			}
			// 시간 유효성 검사
            const startMoment = parseHHmm(startTime)
            const endMoment = parseHHmm(endTime)
            if (!startMoment || !endMoment) {
                showToast("시간 형식을 확인해주세요.", "error")
                return
            }
			if (getShiftDurationMinutes(startTime, endTime) === 0) {
				showToast("출근·퇴근 시간이 같아요. 다른 시간을 선택해 주세요.", "error")
				return
			}
		} else if (!incomeOnly&&wageType === "daily") {
			// 일급제 유효성 검사
			if (!preserveWage && (!Number.isSafeInteger(fixedDailyWage)||fixedDailyWage<=0||fixedDailyWage>100000000)) {
				showToast("이번 근무 금액을 입력해 주세요.", "error")
				return
			}
			// 시간 입력 검사 (일급제에서도 근무시간 기록)
			if (!startTime || !endTime) {
				showToast("근무시간을 입력해주세요.", "error")
				return
			}
			// 시간 유효성 검사
            const startMoment = parseHHmm(startTime)
            const endMoment = parseHHmm(endTime)
            if (!startMoment || !endMoment) {
                showToast("시간 형식을 확인해주세요.", "error")
                return
            }
			if (getShiftDurationMinutes(startTime, endTime) === 0) {
				showToast("출근·퇴근 시간이 같아요. 다른 시간을 선택해 주세요.", "error")
				return
			}
		}

        if(conditionBlocked&&wageType==="hourly"&&!preserveWage){
          showToast(condition.status==="loading"?"해당 날짜 근로조건 확인 중입니다.":condition.status==="error"?"해당 날짜 근로조건을 읽지 못했어요. 다시 열어 주세요.":"해당 날짜 근로조건이 미확인입니다. 먼저 적용 시작일과 실제 조건을 확인해 주세요.","error");return
        }
        // Date-scoped verified revisions cannot be replaced by a current form/import override.
        if(usingConditionHistory&&!preserveWage&&restValue!==null){showToast("기록별 휴게 변경은 조건 이력에서 먼저 확인해 주세요.","error");return}
        const active=condition.value
        const conditionRef=existingWageBasis?existingCalculation.condition_history:active?{version:1,revision:active.revision,effective_date:active.effective_date}:null
        const datedWeekly=!recordToEdit?noviceWeeklyFor?.(recordDate,selectedJobId):null
        const weeklyPolicy=noviceBeginner?noviceWeeklyFor?.(recordDate,selectedJobId)||null:active?{version:1,source:"effective_job_revision",revision:active.revision,effective_date:active.effective_date,enabled:active.weekly_enabled,minimum_hours:active.weekly_min_hours}:datedWeekly||((recordToEdit||["on","off"].includes(currentJob.weekly_estimate_preference))?captureWeeklyPolicy({recordToEdit,job:recordToEdit?currentJob:{...currentJob,weekly_allowance_enabled:currentJob.weekly_estimate_preference==="on"},recordDate,today:dayjs().format("YYYY-MM-DD")}):null)
        const result=buildRecord({weeklyPolicy,conditionRef,userId:session.user.id,selectedJobId,recordDate,mealAllowance:effectiveMeal,notes,wageType,startTime,endTime,effectiveStart,effectiveEnd,calculationJob,appliedRate,appliedRateId,preserveWage,preservedWage,fixedDailyWage,recordToEdit,premiumInputs,...(premiumPersistenceEnabled?{additionalPayments:normalizedPayments,incomeOnly,premiumReview}:{})})
        if(result.error){showToast(result.error,"error");return}
        const newRecord=result.record
        if(hourlyNovice&&newRecord.calculation_snapshot){
            if(SERVER_NOVICE_ENABLED&&wageType==="hourly")newRecord.calculation_snapshot.confirmed_payroll_deduction={version:1,source:"user_confirmed_for_this_record",minutes:confirmedNoviceRest}
            else newRecord.calculation_snapshot.preview_contract_break={scope:noviceRestChoice,contract_effective_date:noviceRestChoice==="contract"?contractRest?.effective??null:null,confirmed_payroll_deduction_minutes:confirmedNoviceRest}
        }
        if(newRecord.calculation_snapshot&&restValue!==null&&premiumPersistenceEnabled)newRecord.calculation_snapshot.observed_break_minutes=restValue

		saving.current=true
        setIsSaving(true)
		try {
            const ledgerState=!recordId&&shouldObserveLedgerState()?await observeLedgerPresence(supabase,session.user.id):null
            const sameShift = recordToEdit && recordToEdit.job_id===selectedJobId && recordToEdit.date===recordDate &&
                recordToEdit.start_time===newRecord.start_time && recordToEdit.end_time===newRecord.end_time
            if(!incomeOnly&&!sameShift&&await checkWorkRecordOverlap(supabase,session.user.id,recordId,newRecord)){
                showToast("같은 직업의 다른 근무시간과 겹쳐요. 시간을 확인하세요.","error")
                return
            }
            if(!incomeOnly&&wageType==="hourly"&&!preserveWage&&!lockedHourly){
                const currentRate=await queryEffectiveRate(supabase,session.user.id,selectedJobId,recordDate)
                if(currentRate.status!=="ready"||currentRate.rateId!==appliedRateId||currentRate.rate!==Number(appliedRate)){
                    setCommitRateRevision(v=>v+1)
                    showToast("적용 시급이 바뀌었거나 확인되지 않아요. 새 계산값을 확인하고 다시 저장해 주세요.","error")
                    return
                }
            }
            if(commitScope.current!==commitKey)return
            await saveRecord(supabase,session.user.id,recordId,newRecord)
            if(!recordId)observeNewRecordSaved({ledgerState,imported:!!imported})
            showToast(recordId?"수정했어요":"저장했어요","success")

            // Broadcast change for screens not subscribed or throttled
            try { window.dispatchEvent(new Event('sigub-badge-record-saved')); window.dispatchEvent(new Event('work-records-changed')) } catch (_) {}
            onSaved?.(newRecord)
            onClose()
            resetForm()
		} catch (error) {
                if(error?.code==="23P01"&&error?.message==="overlapping_work_record"){
                    showToast("같은 직업의 다른 근무시간과 겹쳐요. 시간을 확인하세요.","error")
                    return
                }
                if(error?.code==="40001"&&error?.message==="condition revision changed; reload and review"){
                    window.dispatchEvent(new Event("sigub-condition-history-changed"))
                    showToast("저장 중 적용 근로조건이 바뀌었어요. 새 계산값을 확인하고 다시 저장해 주세요.","error")
                    return
                }
                if(error?.code==="23514"&&error?.message==="work_record_effective_rate_changed"){
                    setCommitRateRevision(v=>v+1)
                    showToast("저장 중 적용 시급이 바뀌었어요. 새 계산값을 확인하고 다시 저장해 주세요.","error")
                    return
                }
			console.error("근무 기록 저장 오류:", error)
			showToast("저장하지 못했어요", "error")
		} finally {saving.current=false;setIsSaving(false)}
	}

	const handleDelete = async () => {
		if (!recordId) {
			showToast("삭제할 기록이 없어요", "error")
			return
		}

		showConfirm("정말 삭제하시겠어요?", async () => {
			try {
                await deleteRecord(supabase,session.user.id,recordId)

				showToast("삭제했어요", "success")

        window.dispatchEvent(new Event("work-records-changed"))
				onClose() // 모달 닫기
				resetForm() // 폼 초기화
			} catch (error) {
				console.error("근무 기록 삭제 오류:", error)
				showToast("삭제하지 못했어요", "error")
			}
		})
	}


 return {rateStatus,refreshRate:()=>setCommitRateRevision(v=>v+1),contractRest,confirmedNoviceRest,contextReview,overlappingShift,checkingPrior,additionalPayments,setAdditionalPayments:changeAdditionalPayments,presetReview,reloadPaymentPresets,incomeOnly,setIncomeOnly,restOverride,setRestOverride,breakRows,setBreakRows,holidayFact,setHolidayFact,agreedMinutes,setAgreedMinutes,policy,auto,savedPremium,restInvalid,recheckPremium,setRecheckPremium,startTime,setStartTime,endTime,setEndTime,mealAllowance,setMealAllowance,notes,setNotes,recordId,selectedJobId,setSelectedJobId,wageType,setWageType,fixedDailyWage,setFixedDailyWage,resetForm,currentJob,recordDate,existingCalculation,lockedHourly,appliedRate,preserveWage,legalMinimum,imported,importConfirmed,setImportConfirmed,dailyWage,wagePreviewBlocked,timeError,breakTimeInfo,breakTimeWageDiff,showRecalculationNotice,appliedPremium:premiumResult,needsPremiumReview,isSaving,handleSave,handleDelete}
}
