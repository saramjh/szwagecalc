import {useState,useEffect,useRef} from "react"
import dayjs from "dayjs"
import {supabase} from "../../supabaseClient"
import {minimumWageForDate} from "../../utils/payroll"
import {queryLatestRate} from "./jobRepository"

export function useRateEditor({isOpen,onClose,onSaveHourlyRate,session,jobs,prefill=null}){
 const userId=session?.user?.id

	const [hourlyRate, setHourlyRate] = useState(0)
	const [saving, setSaving] = useState(false)
 const saveLock=useRef(false)
 const [suggested,setSuggested]=useState(false)
 const suggestedJobId=prefill?.jobId
 const suggestedRate=prefill?.rate
 const suggestedDate=prefill?.date
    const [rateLoading,setRateLoading]=useState(false)
    const [rateError,setRateError]=useState(false)
    const [rateFocused,setRateFocused]=useState(false)
	const [selectedJobId, setSelectedJobId] = useState(null)
    const [effectiveDate, setEffectiveDate] = useState(dayjs().format("YYYY-MM-DD"))


	useEffect(() => {
		let canceled=false
        const fetchCurrentHourlyRate = async () => {
			if (!userId || !selectedJobId) return
            setRateLoading(true);setRateError(false);setSuggested(false)

            try{
              const rate=await queryLatestRate(supabase,userId,selectedJobId)
              if(canceled)return
              const offer=!rate&&selectedJobId===suggestedJobId&&Number.isSafeInteger(suggestedRate)&&suggestedRate>0&&suggestedRate<=100000000&&/^\d{4}-\d{2}-\d{2}$/.test(suggestedDate||"")&&dayjs(suggestedDate).format("YYYY-MM-DD")===suggestedDate
              setSuggested(offer)
              setHourlyRate(rate?.hourly_rate||(offer?suggestedRate:0))
              setEffectiveDate(rate?.effective_date||(offer?suggestedDate:dayjs().format("YYYY-MM-DD")))
            }catch(error){
              if(canceled)return
              setRateError(true)
              setHourlyRate(0)
              setEffectiveDate(dayjs().format("YYYY-MM-DD"))
              console.error("Error fetching current hourly rate:",error)
            }finally{if(!canceled)setRateLoading(false)}

		}

		if (isOpen && userId && selectedJobId) {
			fetchCurrentHourlyRate()
		}
        return()=>{canceled=true}
	}, [isOpen,userId,selectedJobId,suggestedJobId,suggestedRate,suggestedDate])

	useEffect(() => {
		if (isOpen && jobs.length > 0 && !selectedJobId) {
			setSelectedJobId(jobs.find(j=>j.id===suggestedJobId)?.id||jobs[0].id)
		}
		if (!isOpen) {
            setSelectedJobId(null);setSuggested(false)
            setEffectiveDate(dayjs().format("YYYY-MM-DD"))
		}
	}, [isOpen, jobs, selectedJobId,suggestedJobId])

	const handleSave = async () => {
		if (!session || !selectedJobId || saveLock.current || rateLoading || rateError || !effectiveDate || !Number.isFinite(Number(hourlyRate)) || Number(hourlyRate) <= 0) return
		saveLock.current=true;setSaving(true)
		try {
			// A newly appeared history must not be silently replaced by the suggested rate.
            if(suggested){
              try{
                const latest=await queryLatestRate(supabase,userId,selectedJobId)
                if(latest){setRateError(true);return}
              }catch{setRateError(true);return}
            }
            if (await onSaveHourlyRate(selectedJobId, hourlyRate, effectiveDate)) onClose()
		} finally {
			saveLock.current=false;setSaving(false)
		}
	}
	const minimum = minimumWageForDate(effectiveDate)

 return {hourlyRate,setHourlyRate,saving,rateLoading,setRateLoading,rateError,rateFocused,setRateFocused,selectedJobId,setSelectedJobId,effectiveDate,setEffectiveDate,handleSave,minimum,suggested}
}
