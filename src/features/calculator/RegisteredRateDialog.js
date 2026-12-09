import React,{useEffect,useRef} from "react"
import {createPortal} from "react-dom"
import {useModalManager} from "../../utils/modalManager"
import {X} from "lucide-react"
export default function RegisteredRateDialog({jobs,jobId,setJobId,rateDate,setRateDate,busy,status,onApply,onClose}){
 const dialog=useRef(null)
 const {openModal,closeModal}=useModalManager()
 useEffect(()=>{const el=dialog.current;el.showModal();openModal();return()=>{el.close();closeModal()}},[openModal,closeModal])
 return createPortal(<dialog ref={dialog} className="ledger-dialog-panel feedback-dialog calculator-rate-dialog" aria-labelledby="registered-rate-title" onCancel={e=>{e.preventDefault();onClose()}}>
  <div className="ledger-dialog-heading"><h2 id="registered-rate-title">등록 시급 사용</h2><button type="button" className="ledger-control" aria-label="닫기" onClick={onClose}><X size={20}/></button></div>
  <div className="calculator-rate-picker"><label htmlFor="calculator-job">직업</label><select id="calculator-job" value={jobId} onChange={e=>setJobId(e.target.value)}><option value="">직업 선택</option>{jobs.map(j=><option key={j.id} value={j.id}>{j.job_name}</option>)}</select><label htmlFor="calculator-rate-date">시급 기준일</label><input id="calculator-rate-date" type="date" value={rateDate} onChange={e=>setRateDate(e.target.value)}/><p role="status">{status||"계산기에만 적용되며 직업 설정은 변경되지 않습니다."}</p></div>
  <div className="ledger-dialog-actions"><button type="button" className="sigub-secondary" onClick={onClose}>취소</button><button type="button" className="sigub-primary" disabled={!jobs.some(j=>j.id===jobId)||!rateDate||busy} onClick={onApply}>{busy?"불러오는 중…":"등록 시급 불러오기"}</button></div>
 </dialog>,document.body)
}
