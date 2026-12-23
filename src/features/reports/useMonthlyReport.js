import {useState,useEffect,useCallback,useMemo,useRef} from "react"
import dayjs from "dayjs"
import {supabase} from "../../supabaseClient"
import {useReportCache} from "../../contexts/ReportCacheContext"
import {fetchHourlyRateMap} from "../../utils/rateLookup"
import {calculateMonthlyWeeklyAllowance} from "../../utils/weeklyAllowance"
import {queryMonthlyReport} from "./reportRepository"
import {summarizeMonthlyRecords,summarizeBreakDeductions,monthlyReportJobs} from "./monthlyReportModel"
import {premiumPersistenceEnabled} from "../payroll/premiumSnapshot"
import {wageReceiptsEnabled} from "../payroll/wageReceiptModel"
import useAdditionalReceipts from "../payroll/useAdditionalReceipts"
import {reviewSavedContexts} from "../payroll/priorWorkContext"

const EMPTY_RATES=new Map()

export function useMonthlyReport({isOpen,selectedMonth,session,jobs,historyJobsReady=true,novicePending,confirmedWeeklyFor}){
	const [monthlyRecords, setMonthlyRecords] = useState([])
 const requestSequence=useRef(0)
 const invalidateReportRequest=useCallback(()=>{requestSequence.current++},[])
 const [loadedKey,setLoadedKey]=useState("")
 const [failedKey,setFailedKey]=useState("")
 const [refresh,setRefresh]=useState(0)

	const [rates,setRates]=useState(null)
 const hourlyRatesMap=rates&&rates.userId===session?.user?.id&&rates.records===monthlyRecords?rates.map:EMPTY_RATES
	
	const [requestedJobFilterId, setSelectedJobFilterId] = useState(()=>process.env.REACT_APP_SIGUB_FIXTURE==="1"&&new URLSearchParams(window.location.search).get("payroll")==="sample"?(new URLSearchParams(window.location.search).get("job")||"all"):"all") // 선택된 직업 필터 ID 상태 ('all' 또는 job.id)

  const {getCachedReport,setCachedReport,revision,getRevision}=useReportCache()
  const userId=session?.user?.id
  const month=dayjs(selectedMonth).format("YYYY-MM")

  // One owner-scoped month query (including boundary weeks). Selection must not
  // change the available-job evidence or trigger another database read.
  const reportKey=JSON.stringify([userId,month,revision,refresh])
  const ready=!!userId&&loadedKey===reportKey&&historyJobsReady
  const allMonthRecords=useMemo(()=>ready?monthlyRecords.filter(record=>record.date.slice(0,7)===month):[],[ready,monthlyRecords,month])
  const adjacentPending =useMemo(()=>novicePending?.({jobId:"all",range:{start:dayjs(selectedMonth).startOf("month").subtract(8,"day").format("YYYY-MM-DD"),end:dayjs(selectedMonth).endOf("month").add(8,"day").format("YYYY-MM-DD")}})||[],[novicePending,selectedMonth])
  const allWeeklyAllowance=useMemo(()=>calculateMonthlyWeeklyAllowance(ready?monthlyRecords:[],jobs,selectedMonth,adjacentPending,confirmedWeeklyFor),[ready,monthlyRecords,jobs,selectedMonth,adjacentPending,confirmedWeeklyFor])
  const receiptResult=useAdditionalReceipts({userId,start:month+"-01",end:dayjs(selectedMonth).endOf("month").format("YYYY-MM-DD"),jobId:"all",enabled:isOpen&&premiumPersistenceEnabled})
  const visibleJobs=useMemo(()=>monthlyReportJobs(jobs,month,allMonthRecords,allWeeklyAllowance,receiptResult,wageReceiptsEnabled),[jobs,month,allMonthRecords,allWeeklyAllowance,receiptResult])
  const selectedJobFilterId=visibleJobs.some(j=>j.id===requestedJobFilterId)?requestedJobFilterId:"all"
  useEffect(()=>{
    if(ready&&(!premiumPersistenceEnabled||receiptResult.status!=="loading")&&requestedJobFilterId!==selectedJobFilterId)setSelectedJobFilterId(selectedJobFilterId)
  },[ready,receiptResult.status,requestedJobFilterId,selectedJobFilterId])
  const selectedRecords=useMemo(()=>selectedJobFilterId==="all"?monthlyRecords:monthlyRecords.filter(r=>r.job_id===selectedJobFilterId),[monthlyRecords,selectedJobFilterId])
  const recordsForSelectedMonth=useMemo(()=>selectedJobFilterId==="all"?allMonthRecords:allMonthRecords.filter(r=>r.job_id===selectedJobFilterId),[allMonthRecords,selectedJobFilterId])
  const summary=useMemo(()=>summarizeMonthlyRecords(recordsForSelectedMonth),[recordsForSelectedMonth])

  const fetchMonthlyRecords = useCallback(async () => {
    if (!userId) return;
    const seq=++requestSequence.current,epoch=getRevision();setFailedKey("");
    const monthStr = userId + ':' + month;
    const cachedData = getCachedReport(monthStr, "all");

    if (cachedData) {
      setMonthlyRecords(cachedData);setLoadedKey(reportKey);
      return;
    }

    const {data,error}=await queryMonthlyReport(supabase,userId,month+"-01","all").catch(error=>({data:null,error}))
    if(seq!==requestSequence.current||getRevision()!==epoch)return;
    if (error) {
      console.error("Error fetching monthly work records:", error);
      setMonthlyRecords([]);setFailedKey(reportKey);setLoadedKey("");
    } else {
      const allFetchedRecords = data || [];
      setCachedReport(monthStr, "all", allFetchedRecords);
      setMonthlyRecords(allFetchedRecords);setLoadedKey(reportKey);
    }
  }, [userId,month,getCachedReport,setCachedReport,reportKey,getRevision]);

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

  const weeklyAllowanceSummary=useMemo(()=>selectedJobFilterId==="all"?allWeeklyAllowance:calculateMonthlyWeeklyAllowance(ready?selectedRecords:[],jobs,selectedMonth,adjacentPending.filter(r=>r.job_id===selectedJobFilterId),confirmedWeeklyFor),[selectedJobFilterId,allWeeklyAllowance,ready,selectedRecords,jobs,selectedMonth,adjacentPending,confirmedWeeklyFor])

 const jobBreakdowns=useMemo(()=>summarizeBreakDeductions(recordsForSelectedMonth,hourlyRatesMap),[recordsForSelectedMonth,hourlyRatesMap])
 const contextReviews=useMemo(()=>premiumPersistenceEnabled&&loadedKey===reportKey?reviewSavedContexts(recordsForSelectedMonth,selectedRecords,jobs):new Map(),[recordsForSelectedMonth,selectedRecords,jobs,loadedKey,reportKey])
 return {...summary,visibleJobs,receiptResult,contextReviews,jobBreakdowns,weeklyAllowanceSummary,recordsForSelectedMonth,hourlyRatesMap,selectedJobFilterId,setSelectedJobFilterId,loadedKey,failedKey,reportKey,setRefresh}
}
