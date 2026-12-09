import React,{useEffect,useRef,useState} from "react"
import {createPortal} from "react-dom"
import {X,Mail,Copy} from "lucide-react"
import {useModalManager} from "../../utils/modalManager"
import {APP_VERSION} from "../../app/version"
export const FEEDBACK_ADDRESS="devtestudinidae@gmail.com"
export function feedbackLinks(category,message,version=APP_VERSION){
 const subject="[시급이요] "+category,body=message.trim()+"\n\n앱 버전: "+version
 return {body,subject,gmail:"https://mail.google.com/mail/?view=cm&fs=1&to="+encodeURIComponent(FEEDBACK_ADDRESS)+"&su="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body),mailto:"mailto:"+FEEDBACK_ADDRESS+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body)}
}
export default function FeedbackDialog({onClose,preview=false}){
 const dialog=useRef(null),[category,setCategory]=useState("오류 제보"),[message,setMessage]=useState(""),[notice,setNotice]=useState("")
 const {openModal,closeModal}=useModalManager()
 const links=feedbackLinks(category,message),ready=Boolean(message.trim())
 useEffect(()=>{const el=dialog.current;el.showModal();openModal();return()=>{el.close();closeModal()}},[openModal,closeModal])
 async function copy(){try{await navigator.clipboard.writeText("받는 사람: "+FEEDBACK_ADDRESS+"\n제목: "+links.subject+"\n\n"+links.body);setNotice("피드백 내용을 복사했습니다.")}catch{setNotice("자동 복사가 지원되지 않습니다. 입력한 내용을 직접 복사해 주세요.")}}
 return createPortal(<dialog ref={dialog} className="ledger-dialog-panel feedback-dialog" aria-labelledby="feedback-title" onCancel={e=>{e.preventDefault();onClose()}}>
  <div className="ledger-dialog-heading"><h2 id="feedback-title">피드백 보내기</h2><button type="button" className="ledger-control" aria-label="닫기" onClick={onClose}><X size={20}/></button></div>
  <p>서비스 오류나 개선 의견을 알려주세요. 메일 작성 화면에서 내용을 확인하고 직접 전송합니다.</p>
  <label htmlFor="feedback-category">유형</label><select id="feedback-category" value={category} onChange={e=>setCategory(e.target.value)}><option>오류 제보</option><option>기능 제안</option><option>기타 문의</option></select>
  <label htmlFor="feedback-message">내용</label><textarea id="feedback-message" value={message} onChange={e=>setMessage(e.target.value)} rows={5} maxLength={2000} placeholder="어떤 문제가 있었나요?"/><small>비밀번호나 민감한 개인정보는 적지 마세요.</small>
  <p className="feedback-address">받는 사람: {FEEDBACK_ADDRESS}</p>
  <div className="feedback-actions">{ready&&!preview?<a className="sigub-primary" href={links.gmail} target="_blank" rel="noopener noreferrer"><Mail size={17}/> Gmail에서 작성</a>:<button type="button" className="sigub-primary" disabled={!ready||preview}>Gmail에서 작성</button>}{ready&&!preview?<a className="sigub-secondary" href={links.mailto}>기본 메일 앱</a>:<button type="button" className="sigub-secondary" disabled>기본 메일 앱</button>}<button type="button" className="sigub-secondary" onClick={copy} disabled={!ready}><Copy size={16}/> 내용 복사</button></div>
  {preview&&<small>가상 데이터 미리보기에서는 외부 메일을 열지 않습니다.</small>}
  <p role="status">{notice}</p>
 </dialog>,document.body)
}
