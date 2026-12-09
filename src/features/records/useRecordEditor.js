import {validClock} from "../../utils/clockDraft"
import {useState,useEffect,useCallback,useMemo,useRef} from "react"
import dayjs from "dayjs"
import {estimatePremium} from "../payroll/premiumEngine"
import {premiumPersistenceEnabled,premiumBreakdown} from "../payroll/premiumSnapshot"
import {previewRecord,buildRecord} from "./recordModel"
import {saveRecord,deleteRecord} from "./recordRepository"
import {useRecordRate} from "./useRecordRate"
import {storedWage,hasUnchangedWageInputs,minimumWageForDate,recordedCalculation} from "../../utils/payroll"
import {parseHHmm,getShiftDurationMinutes} from "../../utils/time"
import {supabase} from "../../supabaseClient"
import {useToast} from "../../contexts/ToastContext"
import {useConfirm} from "../../contexts/ConfirmContext"

export function useRecordEditor({selectedDate,isOpen,onClose,session,jobs,recordToEdit,prefill,onSaved,strictClock}){
	const showToast = useToast()
	const showConfirm = useConfirm()

	const [startTime, setStartTime] = useState("")
	const [endTime, setEndTime] = useState("")
	const [mealAllowance, setMealAllowance] = useState(0)
	const [notes, setNotes] = useState("")

	const [recordId, setRecordId] = useState(null)
 const [appliedPremium,setAppliedPremium]=useState(null)

	const [selectedJobId, setSelectedJobId] = useState(null) // 선택된 직업 ID 상태
	const [wageType, setWageType] = useState("hourly") // 급여 방식: "hourly" 또는 "daily"
	const [fixedDailyWage, setFixedDailyWage] = useState(0) // 일급제 직접 입력 금액



	const resetForm = useCallback(() => {
		setStartTime("")
		setEndTime("")
		setMealAllowance(0)
		setNotes("")

		setRecordId(null)
        setAppliedPremium(null)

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
   if(!isOpen){initialScope.current=null;return}
   if(initialScope.current===scopeKey)return
   initialScope.current=scopeKey
   setAppliedPremium(null)
			if (recordToEdit) {
				// 수정 모드: 기존 레코드 데이터로 폼 초기화

				setRecordId(recordToEdit.id)
				setSelectedJobId(recordToEdit.job_id)
				setStartTime(recordToEdit.start_time ? recordToEdit.start_time.slice(0, 5) : "")
				setEndTime(recordToEdit.end_time ? recordToEdit.end_time.slice(0, 5) : "")
				setMealAllowance(Number(recordToEdit.meal_allowance || 0))
				setNotes(recordToEdit.notes || "")

				setWageType(recordToEdit.wage_type || "hourly")

				setFixedDailyWage(recordToEdit.wage_type==="daily"?storedWage(recordToEdit)-Number(recordToEdit.meal_allowance||0):0)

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

 const {rateKey,rateStatus,hourlyRateForDate}=useRecordRate(session?.user?.id,selectedJobId,selectedDate?dayjs(selectedDate).format("YYYY-MM-DD"):null,isOpen)

	// 현재 선택된 직업 정보 메모이제이션
	const currentJob = useMemo(() => {
		return jobs.find(job => job.id === selectedJobId)
	}, [jobs, selectedJobId])

	const recordDate = dayjs(selectedDate).format("YYYY-MM-DD")
	const existingCalculation = recordedCalculation(recordToEdit, selectedJobId, recordDate)
	const lockedHourly = wageType==="hourly" && existingCalculation?.wage_type==="hourly" && Number(existingCalculation.hourly_rate)>0
	const appliedRate = lockedHourly ? Number(existingCalculation.hourly_rate) : hourlyRateForDate
	const appliedRateId = lockedHourly ? existingCalculation.rate_history_id : rateStatus.rateId
	const calculationJob = useMemo(()=>existingCalculation?.policy && existingCalculation.wage_type===wageType ? {...currentJob,...existingCalculation.policy} : currentJob,[currentJob,existingCalculation,wageType])
	const effectiveStart = recordToEdit && (recordToEdit.start_time || "").slice(0,5)===startTime ? recordToEdit.start_time:startTime
	const effectiveEnd = recordToEdit && (recordToEdit.end_time || "").slice(0,5)===endTime ? recordToEdit.end_time:endTime
	const preserveWage = hasUnchangedWageInputs(recordToEdit, {
		jobId: selectedJobId, date: recordDate, start: startTime, end: endTime, wageType, fixedDailyWage
	})
	const preservedWage = preserveWage ? storedWage(recordToEdit) - Number(recordToEdit.meal_allowance || 0) + Number(mealAllowance) : null
	const legalMinimum = minimumWageForDate(recordDate)
 const imported=prefill?.calculatorDraft
 const [importConfirmed,setImportConfirmed]=useState(false)

 const {dailyWage:baseDailyWage,timeError,breakTimeInfo,breakTimeWageDiff,showRecalculationNotice}=previewRecord({wageType,startTime,endTime,effectiveStart,effectiveEnd,calculationJob,appliedRate,mealAllowance,fixedDailyWage,preserveWage,preservedWage,recordId,recordToEdit})
 const premiumKey=JSON.stringify([scopeKey,selectedJobId,wageType,startTime,endTime,appliedRate,breakTimeInfo.breakMinutes,breakTimeInfo.isPaid])
 useEffect(()=>setAppliedPremium(null),[premiumKey])
 const premiumInputs=premiumPersistenceEnabled&&appliedPremium?.key===premiumKey?appliedPremium.inputs:null
 const premiumResult=premiumInputs?estimatePremium(premiumInputs):null
 const dailyWage=premiumResult?.status==='estimate'?premiumResult.total+Number(mealAllowance):baseDailyWage
 const savedPremium=preserveWage?premiumBreakdown(recordToEdit):null
 const applyPremium=inputs=>setAppliedPremium(inputs?{key:premiumKey,inputs}:null)
 const needsPremiumReview=recordToEdit?.calculation_snapshot?.version===2&&!preserveWage&&!premiumInputs
 useEffect(()=>setImportConfirmed(false),[imported,startTime,endTime,selectedJobId,wageType,appliedRate,dailyWage])

	const saving = useRef(false)
 const [isSaving,setIsSaving]=useState(false)
 const handleSave = async () => {
        if (saving.current) return
        if(needsPremiumReview){showToast("가산수당을 다시 계산하고 적용해 주세요.","error");return}
        if(imported&&!importConfirmed){showToast("계산기 입력값과 장부 계산값을 확인해 주세요.","error");return}
        if(strictClock&&(!validClock(startTime)||!validClock(endTime))){
            showToast("출근·퇴근 시간을 HH:mm 형식으로 입력해주세요.","error");return
        }
		if (!session || !selectedJobId || !selectedDate) {
			showToast("필수 정보를 입력해주세요.", "error")
			return
		}

		// 급여 방식별 유효성 검사
		if (wageType === "hourly") {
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
		} else if (wageType === "daily") {
			// 일급제 유효성 검사
			if (!preserveWage && fixedDailyWage <= 0) {
				showToast("일급을 입력해주세요.", "error")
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

        const result=buildRecord({userId:session.user.id,selectedJobId,recordDate,mealAllowance,notes,wageType,startTime,endTime,effectiveStart,effectiveEnd,calculationJob,appliedRate,appliedRateId,preserveWage,preservedWage,fixedDailyWage,recordToEdit,premiumInputs})
        if(result.error){showToast(result.error,"error");return}
        const newRecord=result.record

		saving.current=true
        setIsSaving(true)
		try {
            await saveRecord(supabase,session.user.id,recordId,newRecord)
            showToast(recordId?"수정했어요":"저장했어요","success")

            // Broadcast change for screens not subscribed or throttled
            try { window.dispatchEvent(new Event('sigub-badge-record-saved')); window.dispatchEvent(new Event('work-records-changed')) } catch (_) {}
            onSaved?.()
            onClose()
            resetForm()
		} catch (error) {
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


 return {startTime,setStartTime,endTime,setEndTime,mealAllowance,setMealAllowance,notes,setNotes,recordId,selectedJobId,setSelectedJobId,wageType,setWageType,fixedDailyWage,setFixedDailyWage,resetForm,currentJob,recordDate,existingCalculation,lockedHourly,appliedRate,preserveWage,legalMinimum,imported,importConfirmed,setImportConfirmed,dailyWage,timeError,breakTimeInfo,breakTimeWageDiff,showRecalculationNotice,appliedPremium:premiumResult,savedPremium,applyPremium,needsPremiumReview,isSaving,handleSave,handleDelete}
}
