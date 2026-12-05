import {useState,useEffect,useMemo} from "react"
import {analyzeRecords,periodBounds,koreaToday,customPeriodError} from "../../utils/statistics"
import {supabase} from "../../supabaseClient"
import {fetchAnalyticsRecords} from "./reportRepository"

export function useAnalyticsReport(isOpen,session){
	const [selectedPeriod, setSelectedPeriod] = useState("3months") // 3months, 6months, 1year
	const [customOpen,setCustomOpen]=useState(false)
 const [draft,setDraft]=useState(()=>periodBounds("3months"))

	// Analytics has a dedicated range, independent of the calendar cache.
	const [loaded, setLoaded] = useState({key:null,status:"idle",records:[]})
	const [refresh,setRefresh] = useState(0)
	const today=koreaToday()
	const userId=session?.user?.id
	const activeBounds=periodBounds(selectedPeriod,today)
 const custom=typeof selectedPeriod==="object"
 const draftError=customPeriodError(draft.start,draft.end,today)
 const periodLabel=custom?"사용자 지정":selectedPeriod==="3months"?"최근 3개월":selectedPeriod==="6months"?"최근 6개월":"최근 1년"
 const requestKey=[userId,activeBounds.start,activeBounds.end,refresh].join("|")
 const openCustom=()=>{setDraft(activeBounds);setCustomOpen(v=>!v)}
 const applyCustom=e=>{e.preventDefault();if(!draftError){setSelectedPeriod({...draft});setCustomOpen(false)}}
	useEffect(()=>{
		if(!isOpen)return
		const reload=()=>setRefresh(n=>n+1)
		window.addEventListener("work-records-changed",reload)
		return ()=>window.removeEventListener("work-records-changed",reload)
	},[isOpen])
	useEffect(()=>{
		if(!isOpen||!userId)return
		let cancelled=false
		setLoaded({key:requestKey,status:"loading",records:[]})
		fetchAnalyticsRecords(supabase,userId,periodBounds(selectedPeriod,today))
			.then(records=>{if(!cancelled)setLoaded({key:requestKey,status:"ready",records})})
			.catch(error=>{if(!cancelled){console.error("Analytics query failed",error);setLoaded({key:requestKey,status:"error",records:[]})}})
		return ()=>{cancelled=true}
	},[isOpen,userId,selectedPeriod,today,requestKey])
	const ready=loaded.key===requestKey&&loaded.status==="ready"
	const failed=loaded.key===requestKey&&loaded.status==="error"
	const {bounds,overallStats,monthlyTrends,jobAnalytics,weekdayAnalysis,incomeAnalysis,productivityAnalysis}=useMemo(
		()=>analyzeRecords(ready?loaded.records:[],selectedPeriod,today),[ready,loaded.records,selectedPeriod,today])

 return {selectedPeriod,setSelectedPeriod,customOpen,setCustomOpen,draft,setDraft,custom,draftError,today,periodLabel,activeBounds,openCustom,applyCustom,ready,failed,loaded,setRefresh,bounds,overallStats,monthlyTrends,jobAnalytics,weekdayAnalysis,incomeAnalysis,productivityAnalysis}
}
