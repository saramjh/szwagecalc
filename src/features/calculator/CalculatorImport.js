import React,{useState} from "react"
import dayjs from "../../utils/dayjsUtils"
export default function CalculatorImport({draft,jobs,onOpen,onDiscard,onJobs}){
 const [date,setDate]=useState(()=>dayjs().format("YYYY-MM-DD"))
 const [jobId,setJobId]=useState("")
 const selected=jobs.find(j=>j.id===jobId)
 return <section className="calculator-import ledger-section" aria-label="계산기에서 가져온 근무">
  <div className="ledger-section-heading"><h2>계산한 근무 이어서 기록하기</h2><button className="ledger-control" onClick={onDiscard}>가져오기 취소</button></div>
  <dl><div><dt>출퇴근</dt><dd>{draft.start} – {draft.end}</dd></div><div><dt>입력 시급</dt><dd>{draft.rate.toLocaleString("ko-KR")}원</dd></div><div><dt>무급 휴게</dt><dd>{draft.breakMinutes}분</dd></div><div><dt>{draft.version===2?"가산 포함 계산 결과":"계산 결과"}</dt><dd>{draft.amount.toLocaleString("ko-KR")}원</dd></div></dl>
  <p>근무일과 직업을 선택하세요. 실제 장부는 해당 날짜의 시급 이력과 직업별 휴게 정책으로 다시 계산합니다. 계산기 입력값은 자동으로 직업 설정에 반영하지 않습니다.</p>
  <div className="calculator-import-fields"><label>근무일<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>직업<select value={jobId} onChange={e=>setJobId(e.target.value)}><option value="">직업 선택</option>{jobs.map(j=><option key={j.id} value={j.id}>{j.job_name}</option>)}</select></label></div>
  <div className="calculator-import-actions"><button className="sigub-secondary" onClick={onJobs}>직업 관리</button><button className="sigub-primary" disabled={!selected||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!dayjs(date).isValid()} onClick={()=>onOpen(dayjs(date).toDate(),jobId)}>기록 확인하고 저장하기</button></div>
 </section>
}
