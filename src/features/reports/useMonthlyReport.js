import {useState,useEffect,useCallback,useMemo,useRef} from "react"
import dayjs from "dayjs"
import {supabase} from "../../supabaseClient"
import {useReportCache} from "../../contexts/ReportCacheContext"
import {fetchHourlyRateMap} from "../../utils/rateLookup"
import {calculateMonthlyWeeklyAllowance} from "../../utils/weeklyAllowance"
import {queryMonthlyReport} from "./reportRepository"
import {summarizeMonthlyRecords,summarizeBreakDeductions} from "./monthlyReportModel"
import {premiumPersistenceEnabled} from "../payroll/premiumSnapshot"
import {reviewSavedContexts} from "../payroll/priorWorkContext"

const EMPTY_RATES=new Map()

export function useMonthlyReport({isOpen,selectedMonth,session,jobs}){
	const [monthlyRecords, setMonthlyRecords] = useState([])
 const requestSequence=useRef(0)
 const invalidateReportRequest=useCallback(()=>{requestSequence.current++},[])
 const [loadedKey,setLoadedKey]=useState("")
 const [failedKey,setFailedKey]=useState("")
 const [refresh,setRefresh]=useState(0)

	const [rates,setRates]=useState(null)
 const hourlyRatesMap=rates&&rates.userId===session?.user?.id&&rates.records===monthlyRecords?rates.map:EMPTY_RATES
	
	const [selectedJobFilterId, setSelectedJobFilterId] = useState(()=>process.env.REACT_APP_SIGUB_FIXTURE==="1"&&new URLSearchParams(window.location.search).get("payroll")==="sample"?(new URLSearchParams(window.location.search).get("job")||"all"):"all") // 선택된 직업 필터 ID 상태 ('all' 또는 job.id)

  const {getCachedReport,setCachedReport,revision,getRevision}=useReportCache()
  const userId=session?.user?.id
  const month=dayjs(selectedMonth).format("YYYY-MM")

	// 직업 ID로 빠른 조회를 위한 Map 생성 (메모이제이션)
	const jobsMap = useMemo(() => {
		const map = new Map()
		jobs.forEach(job => map.set(job.id, job))
		return map
	}, [jobs])

  // 🎯 선택된 월의 기록만 필터링 (메모이제이션)
  const recordsForSelectedMonth = useMemo(() => {
    if (!monthlyRecords || !selectedMonth) return [];
    const targetMonth = dayjs(selectedMonth).format("YYYY-MM");
    return monthlyRecords.filter(record => dayjs(record.date).format("YYYY-MM") === targetMonth);
  }, [monthlyRecords, selectedMonth]);

 const summary=useMemo(()=>summarizeMonthlyRecords(recordsForSelectedMonth,jobsMap,hourlyRatesMap),[recordsForSelectedMonth,jobsMap,hourlyRatesMap])

  const reportKey=JSON.stringify([userId,month,selectedJobFilterId,revision,refresh])
  const fetchMonthlyRecords = useCallback(async () => {
    if (!userId) return;
    const seq=++requestSequence.current,epoch=getRevision();setFailedKey("");
    const monthStr = userId + ':' + month;
    const cachedData = getCachedReport(monthStr, selectedJobFilterId);

    if (cachedData) {
      setMonthlyRecords(cachedData);setLoadedKey(reportKey);
      return;
    }

    const {data,error}=await queryMonthlyReport(supabase,userId,month+"-01",selectedJobFilterId).catch(error=>({data:null,error}))
    if(seq!==requestSequence.current||getRevision()!==epoch)return;
    if (error) {
      console.error("Error fetching monthly work records:", error);
      setMonthlyRecords([]);setFailedKey(reportKey);setLoadedKey("");
    } else {
      const allFetchedRecords = data || [];
      setCachedReport(monthStr, selectedJobFilterId, allFetchedRecords);
      setMonthlyRecords(allFetchedRecords);setLoadedKey(reportKey);
    }
  }, [userId,month,selectedJobFilterId,getCachedReport,setCachedReport,reportKey,getRevision]);

	useEffect(() => {
		if (isOpen && userId) {
			fetchMonthlyRecords()
		}
	return invalidateReportRequest
	}, [isOpen,userId,fetchMonthlyRecords,invalidateReportRequest])

  useEffect(()=>{
    if(!userId||!monthlyRecords.length||loadedKey!==reportKey||!isOpen)return
    let active=true
    fetchHourlyRateMap(supabase,userId,monthlyRecords).then(map=>{
      if(active)setRates({userId,records:monthlyRecords,map})
    }).catch(error=>{
      if(active){console.error("Rate estimate unavailable",error);setRates({userId,records:monthlyRecords,map:EMPTY_RATES})}
    })
    return()=>{active=false}
  },[monthlyRecords,userId,loadedKey,reportKey,isOpen])

  const weeklyAllowanceSummary=useMemo(()=>calculateMonthlyWeeklyAllowance(monthlyRecords,jobs,selectedMonth),[monthlyRecords,jobs,selectedMonth])

 const jobBreakdowns=useMemo(()=>summarizeBreakDeductions(recordsForSelectedMonth,hourlyRatesMap),[recordsForSelectedMonth,hourlyRatesMap])
 const contextReviews=useMemo(()=>premiumPersistenceEnabled&&loadedKey===reportKey?reviewSavedContexts(recordsForSelectedMonth,monthlyRecords,jobs):new Map(),[recordsForSelectedMonth,monthlyRecords,jobs,loadedKey,reportKey])
 return {...summary,contextReviews,jobBreakdowns,weeklyAllowanceSummary,recordsForSelectedMonth,hourlyRatesMap,selectedJobFilterId,setSelectedJobFilterId,loadedKey,failedKey,reportKey,setRefresh}
}
