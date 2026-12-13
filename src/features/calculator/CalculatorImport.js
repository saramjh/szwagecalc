import React,{useState} from "react"
import dayjs from "../../utils/dayjsUtils"
import {useRecordRate} from "../records/useRecordRate"
export default function CalculatorImport({draft,jobs,onOpen,onDiscard,onJobs,onRates,userId,rateRevision,historyJobsReady=true}){
 const [date,setDate]=useState(()=>dayjs().format("YYYY-MM-DD"))
 const [jobId,setJobId]=useState("")
 const [retry,setRetry]=useState(0)
 const selected=jobs.find(j=>j.id===jobId)||(jobs.length===1?jobs[0]:null)
 const validDate=/^\d{4}-\d{2}-\d{2}$/.test(date)&&dayjs(date).isValid()&&dayjs(date).format("YYYY-MM-DD")===date
 const canCheck=historyJobsReady&&!!selected&&validDate
 const {rateStatus}=useRecordRate(userId,selected?.id,validDate?date:null,canCheck,rateRevision+":"+retry)
 const ready=rateStatus.status==="ready"
 const canConfigure=canCheck&&rateStatus.status==="missing"
 const lookupFailed=canCheck&&rateStatus.status==="error"
 return <section className="calculator-import ledger-section" aria-label="계산기에서 가져온 근무">
  <div className="ledger-section-heading"><h2>계산한 근무 이어서 기록하기</h2><button className="ledger-control" onClick={onDiscard}>가져오기 취소</button></div>
  <dl><div><dt>출퇴근</dt><dd>{draft.start} – {draft.end}</dd></div><div><dt>입력 시급</dt><dd>{draft.rate.toLocaleString("ko-KR")}원</dd></div><div><dt>무급 휴게</dt><dd>{draft.breakMinutes}분</dd></div><div><dt>{draft.version===2?"가산 포함 계산 결과":"계산 결과"}</dt><dd>{draft.amount.toLocaleString("ko-KR")}원</dd></div></dl>
  <p>근무일과 직업을 확인하세요. 저장할 급여는 해당 날짜의 시급과 휴게 조건으로 다시 계산합니다.</p>
  <div className="calculator-import-fields"><label>근무일<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>직업<select value={selected?.id||""} onChange={e=>setJobId(e.target.value)}><option value="">직업 선택</option>{jobs.map(j=><option key={j.id} value={j.id}>{j.job_name}</option>)}</select></label></div>
  {canCheck&&<p role="status">{ready?`등록 시급 ${rateStatus.rate.toLocaleString("ko-KR")}원${rateStatus.rate!==draft.rate?" · 계산기 입력값과 다릅니다.":""}`:rateStatus.status==="missing"?"이 근무일에 적용할 시급을 먼저 등록하세요.":rateStatus.status==="loading"?"시급 확인 중":rateStatus.status==="ambiguous"?"시급 적용 기간이 겹칩니다. 시급 이력을 확인하세요.":"시급을 불러오지 못했습니다."}</p>}
  <div className="calculator-import-actions"><button type="button" className="sigub-secondary" onClick={onJobs}>직업 관리</button>{lookupFailed?<button type="button" className="sigub-primary" onClick={()=>setRetry(n=>n+1)}>시급 다시 확인하기</button>:canConfigure?<button type="button" className="sigub-primary" onClick={()=>onRates({jobId:selected.id,rate:draft.rate,date})}>시급 설정하고 계속하기</button>:<button type="button" className="sigub-primary" disabled={!canCheck||!ready} onClick={()=>onOpen(dayjs(date).toDate(),selected.id)}>기록 확인하고 저장하기</button>}</div>
 </section>
}
