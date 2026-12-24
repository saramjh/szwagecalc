import dayjs from "../../utils/dayjsUtils"
import {FIXTURE_BUILD} from "../../app/runtime"
import {CONDITION_HISTORY_ENABLED} from "./jobConditionHistory"
import {premiumPersistenceEnabled} from "../payroll/premiumSnapshot"
import {validDeductionPolicy} from "../payroll/paymentModel"
import {appendPremiumPolicy} from "../payroll/jobPremiumPolicy"
import {useState,useEffect,useRef} from "react"
import {supabase} from "../../supabaseClient"
import {useToast} from "../../contexts/ToastContext"
import {useConfirm} from "../../contexts/ConfirmContext"
import {JOB_COLORS,resolveJobColor,jobColorKey,jobColorOwners,firstAvailableJobColor,isValidJobColor} from "../../constants/JobColors"
import {DEFAULT_BREAK_POLICIES,normalizeBreakPolicies,clearBreakTimeCache,validateBreakPolicies} from "../../utils/breakTime"
import {queryReservedColors,saveJob,archiveJob} from "./jobRepository"
export const colorPresets=JOB_COLORS.map(({name,value})=>({name,value}))

export function useJobEditor({isOpen,session,jobs,fetchJobs,onSavedJob}){
 const userId=session?.user?.id

	const showToast = useToast()
	const showConfirm = useConfirm()

	const [newJobName, setNewJobName] = useState("")
	const [newJobDescription, setNewJobDescription] = useState("")
	const [newPayday, setNewPayday] = useState("")
	const [newColor, setNewColor] = useState(colorPresets[0].value)
	const [paydayError, setPaydayError] = useState("")
	const [editingJob, setEditingJob] = useState(null)
 const [premiumDraft,setPremiumDraft]=useState(null)
 const [deductionDraft,setDeductionDraft]=useState(null)
	const [viewMode, setViewMode] = useState("list") // 'list', 'add', 'edit'
	
	// 휴게시간 정책 상태
	const [breakTimeEnabled, setBreakTimeEnabled] = useState(true)
	const [breakTimePaid, setBreakTimePaid] = useState(false)
	const [breakTimePolicies, setBreakTimePolicies] = useState(DEFAULT_BREAK_POLICIES)
	
	// 주휴수당 정책 상태
	const [weeklyAllowanceEnabled, setWeeklyAllowanceEnabled] = useState(true)
 const [weeklyPreference,setWeeklyPreference]=useState(null)
 const [weeklyPreferenceTouched,setWeeklyPreferenceTouched]=useState(false)
 const chooseWeeklyPreference=value=>{if(value!==weeklyPreference)setWeeklyPreferenceTouched(true);setWeeklyPreference(value);if(value!==null)setWeeklyAllowanceEnabled(value==="on")}
	const [weeklyAllowanceMinHours, setWeeklyAllowanceMinHours] = useState(15)

	const [reservedJobs,setReservedJobs]=useState(null)
 const [colorLoadError,setColorLoadError]=useState(false)
 const savingRef=useRef(false)
 const [saving,setSaving]=useState(false)
 const allColorJobs=reservedJobs||jobs
 const colorConflict=newColor?jobColorOwners(allColorJobs,newColor,editingJob?.id):[]
 const duplicateJobs=jobs.filter(j=>jobColorOwners(allColorJobs,j.color,j.id).length)
 const loadColors=()=>queryReservedColors(supabase,session.user.id)
 useEffect(()=>{
  if(!isOpen||!userId)return
  let active=true
  setReservedJobs(null);setColorLoadError(false)
  queryReservedColors(supabase,userId).then(data=>{
    if(active)setReservedJobs(data)
  }).catch(()=>{if(active)setColorLoadError(true)})
  return()=>{active=false}
 },[isOpen,userId,jobs])

 useEffect(()=>{
   if(isOpen){setViewMode("list");return}
   const timer=setTimeout(()=>{
      setPremiumDraft(null);setDeductionDraft(null);setEditingJob(null);setNewJobName("");setNewJobDescription("");setNewPayday("")
      setNewColor(colorPresets[0].value);setBreakTimeEnabled(true);setBreakTimePaid(false)
      setBreakTimePolicies(DEFAULT_BREAK_POLICIES);setWeeklyAllowanceEnabled(true);setWeeklyPreference(null);setWeeklyPreferenceTouched(false);setWeeklyAllowanceMinHours(15)
      setPaydayError("");setViewMode("list")
   },300)
   return()=>clearTimeout(timer)
 },[isOpen])

	const handlePaydayChange = (e) => {
		const value = e.target.value
		// Allow empty string to clear the input, but validate numbers
		if (value === "" || (Number(value) >= 1 && Number(value) <= 31)) {
			setNewPayday(value)
			setPaydayError("")
		} else {
			setPaydayError("월급일은 1에서 31 사이의 숫자여야 합니다.")
		}
	}

	const handleSaveJob = async () => {
        if(savingRef.current)return
		if (!session || !newJobName.trim()) {
			showToast("직업 이름은 필수입니다.", "error")
			return
		}
		if(deductionDraft&&!validDeductionPolicy(deductionDraft)){showToast("공제 설정을 확인해 주세요.","error");return}
        if(premiumDraft&&!appendPremiumPolicy(editingJob?.premium_policy_history||[],premiumDraft)){showToast("적용일은 마지막 근로조건 적용일과 같거나 이후여야 합니다. 입력 조건을 확인하세요.","error");return}
        if (paydayError) {
			showToast(paydayError, "error")
			return
		}

        const breakPolicyUnchanged=editingJob && breakTimeEnabled===(editingJob.break_time_enabled!==false) &&
            breakTimePaid===(editingJob.break_time_paid||false) &&
            JSON.stringify(breakTimePolicies)===JSON.stringify(normalizeBreakPolicies(editingJob.break_time_policies))
        if(breakTimeEnabled&&!breakPolicyUnchanged&&!validateBreakPolicies(breakTimePolicies)){
          showToast("겹치는 휴게시간 규칙이나 근무시간보다 긴 휴게시간을 수정해 주세요.","error");return
        }
        if(!isValidJobColor(newColor)){
          showToast("사용하지 않는 직업 색상을 선택해 주세요.","error");return
        }
        savingRef.current=true;setSaving(true)
        try {
          const latest=await loadColors()
          setReservedJobs(latest)
          if(jobColorOwners(latest,newColor,editingJob?.id).length){
            showToast("이미 다른 직업에서 사용하는 색상입니다.","error");return
          }

		const jobData = {
			job_name: newJobName,
			description: newJobDescription,
			payday: newPayday ? parseInt(newPayday, 10) : null,
			color: jobColorKey(newColor),
			break_time_enabled: breakTimeEnabled,
			break_time_paid: breakTimePaid,
			break_time_policies: breakTimePolicies,
			weekly_allowance_enabled: weeklyPreference===null?(editingJob?.weekly_allowance_enabled??true):weeklyAllowanceEnabled,
            weekly_estimate_preference:weeklyPreference,
            weekly_estimate_preference_since:weeklyPreferenceTouched?dayjs().format("YYYY-MM-DD"):editingJob?.weekly_estimate_preference_since??null,
			weekly_allowance_min_hours: weeklyAllowanceMinHours,
            ...(premiumPersistenceEnabled&&deductionDraft?{deduction_policy:deductionDraft}:{}),
            ...(premiumPersistenceEnabled&&premiumDraft?{premium_policy_history:appendPremiumPolicy(editingJob?.premium_policy_history||[],premiumDraft)}:{}),
		}

        try{
          if(CONDITION_HISTORY_ENABLED)for(const field of ["break_time_enabled","break_time_paid","break_time_policies","weekly_allowance_enabled","weekly_allowance_min_hours"])delete jobData[field]
          const payload={...jobData}
          if(editingJob&&!weeklyPreferenceTouched){delete payload.weekly_estimate_preference;delete payload.weekly_estimate_preference_since;delete payload.weekly_allowance_enabled}
          await saveJob(supabase,session.user.id,editingJob?.id,payload)
        }catch(error){
          console.error("Error saving job:",error)
          showToast(error.code==="23505"?"다른 직업에서 이미 사용하는 색상입니다.":editingJob?"수정하지 못했어요":"추가하지 못했어요","error")
          return
        }
        try{await onSavedJob?.(editingJob?.id,jobData)}catch(error){showToast("직업 정보는 저장됐지만 근로조건 이력의 저장 결과를 확인하지 못했어요. 다시 확인해 주세요.","error");await fetchJobs();return}
        showToast(editingJob?"직업 정보를 바꿨어요":"새로운 직업을 추가했어요","success")
        clearBreakTimeCache()

        setViewMode("list")
        await fetchJobs()
        try{setReservedJobs(await loadColors())}catch{setReservedJobs(null);setColorLoadError(true)}
        window.dispatchEvent(new Event("work-records-changed"))

        }catch(error){
          console.error("Job save failed",error)
          showToast("직업 색상이나 저장 상태를 확인하지 못했어요. 다시 시도해 주세요.","error")
        }finally{savingRef.current=false;setSaving(false)}
	}

	const handleDeleteJob = async (jobId) => {
    if(!session||jobs[0]?.id===jobId)return
    if(FIXTURE_BUILD&&supabase.novicePending?.(session.user.id,jobId)?.length){showToast("급여 미계산 기록을 확인한 뒤 직업을 종료해 주세요.","error");return}
    showConfirm(premiumPersistenceEnabled?"직업을 종료할까요? 새 근무 선택에서는 제외되지만 기존 근무와 수령 기록은 유지됩니다.":"직업을 종료할까요? 새 근무 선택에서는 제외되지만 기존 근무기록은 유지됩니다.",async()=>{
      try{
        await archiveJob(supabase,session.user.id,jobId)
        showToast("삭제했어요","success")
        clearBreakTimeCache()

        await fetchJobs()
        window.dispatchEvent(new Event("work-records-changed"))
        handleCancelEdit()
      }catch(error){
        console.error("Error deleting job:",error)
        showToast("삭제하지 못했어요","error")
      }
    })
  }

	const handleEditClick = (job) => {
		setEditingJob(job)
        setPremiumDraft(null)
        setDeductionDraft(null)
		setNewJobName(job.job_name)
		setNewJobDescription(job.description || "")
		setNewPayday(job.payday || "")
		setNewColor(resolveJobColor(job.color))
		setBreakTimeEnabled(job.break_time_enabled !== false) // 기본값 true
		setBreakTimePaid(job.break_time_paid || false)
		setBreakTimePolicies(normalizeBreakPolicies(job.break_time_policies))
		setWeeklyPreferenceTouched(false);setWeeklyPreference(["on","off"].includes(job.weekly_estimate_preference)?job.weekly_estimate_preference:null)
        setWeeklyAllowanceEnabled(job.weekly_estimate_preference==="off"?false:job.weekly_estimate_preference==="on"?true:job.weekly_allowance_enabled!==false)
		setWeeklyAllowanceMinHours(job.weekly_allowance_min_hours || 15)
		setPaydayError("")
		setViewMode("edit") // Switch to edit view
	}

	const handleCancelEdit = () => {
		setEditingJob(null)
        setPremiumDraft(null)
        setDeductionDraft(null)
		setNewJobName("")
		setNewJobDescription("")
		setNewPayday("")
		setNewColor(colorPresets[0].value)
		setBreakTimeEnabled(true)
		setBreakTimePaid(false)
		setBreakTimePolicies(DEFAULT_BREAK_POLICIES)
		setWeeklyAllowanceEnabled(true)
        setWeeklyPreference(null);setWeeklyPreferenceTouched(false)
		setWeeklyAllowanceMinHours(15)
		setPaydayError("")
		setViewMode("list") // Switch back to list view
	}

	const handleAddJobClick = () => {
		setPremiumDraft(null)
        setDeductionDraft(null)
        setEditingJob(null) // Ensure no job is being edited
		setNewJobName("")
		setNewJobDescription("")
		setNewPayday("")
		setNewColor(firstAvailableJobColor(allColorJobs))
		setBreakTimeEnabled(true)
		setBreakTimePaid(false)
		setBreakTimePolicies(DEFAULT_BREAK_POLICIES)
		setWeeklyAllowanceEnabled(true)
        setWeeklyPreference(null);setWeeklyPreferenceTouched(false)
		setWeeklyAllowanceMinHours(15)
		setPaydayError("")
		setViewMode("add") // Switch to add view
	}

 return {premiumDraft,setPremiumDraft,deductionDraft,setDeductionDraft,newJobName,setNewJobName,newJobDescription,setNewJobDescription,newPayday,newColor,setNewColor,paydayError,editingJob,viewMode,breakTimeEnabled,setBreakTimeEnabled,breakTimePaid,setBreakTimePaid,breakTimePolicies,setBreakTimePolicies,weeklyAllowanceEnabled,weeklyPreference,chooseWeeklyPreference,weeklyAllowanceMinHours,setWeeklyAllowanceMinHours,reservedJobs,colorLoadError,saving,allColorJobs,colorConflict,duplicateJobs,handlePaydayChange,handleSaveJob,handleDeleteJob,handleEditClick,handleCancelEdit,handleAddJobClick}
}
