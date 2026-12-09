import React,{useEffect,useRef,useState} from "react"
import {Share2,Download,X} from "lucide-react"
import {createPortal} from "react-dom"
import {useModalManager} from "../../utils/modalManager"
import {buildWorkShareModel,shareText,SHARE_URL,SHARE_WIDTH,SHARE_HEIGHT} from "./workShareModel"

const cardPalette={paper:"#f5f5f1",ink:"#202824",muted:"#5c6862",accent:"#08765b",tint:"#e1eee7",line:"#d9dfdb",sheet:"#fff"}
function drawCard(canvas,model,logo){
 const c=canvas.getContext("2d");if(!c)throw new Error("canvas unavailable")
 const {paper,ink,muted,accent,tint,line,sheet}=cardPalette
 const font=(size,weight=500)=>weight+" "+size+"px -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
 const text=(s,x,y,size,weight,color=ink,max=920)=>{c.fillStyle=color;c.font=font(size,weight);c.fillText(String(s),x,y,max)}
 c.fillStyle=paper;c.fillRect(0,0,SHARE_WIDTH,SHARE_HEIGHT)
 c.fillStyle=accent;c.fillRect(0,0,SHARE_WIDTH,20)
 if(logo)c.drawImage(logo,72,65,80,80)
 text("시급이요.",logo?168:72,120,44,750)
 text("나의 근무 기록",72,236,52,750)
 text("선택한 "+model.periodDays+"일 동안",72,302,32,500,muted)
 text(model.recordDays+"일",68,510,172,750,accent)
 text("근무를 기록했습니다.",76,578,44,650)
 c.fillStyle=line;c.fillRect(72,638,936,2)
 text("조회 기간 중 기록일",72,708,32,600)
 text(model.recordDays+" / "+model.periodDays+"일",72,756,30,600,muted)
 c.fillStyle=tint;c.fillRect(72,788,936,24)
 c.fillStyle=accent;c.fillRect(72,788,936*model.coverage,24)
 c.fillStyle=sheet;c.fillRect(72,872,936,240)
 text(model.missingDuration?"확인된 출퇴근 간격":"출퇴근 간격 합계",104,940,29,600,muted)
 text(model.duration,104,1006,52,750,ink,570)
 text("기록 "+model.recordCount+"건",104,1067,35,650)
 text("출퇴근 간격은 휴게시간을 포함할 수 있습니다.",72,1177,24,500,muted)
 text("일한 시간은, 내가 기록합니다.",72,1250,35,700)
 text("sigub.kr",72,1300,28,650,accent)
}
export default function WorkShareCard({stats,onClose}){
 const dialog=useRef(null)
 const {openModal,closeModal}=useModalManager()
 useEffect(()=>{const el=dialog.current;el.showModal();openModal();return()=>{el.close();closeModal()}},[openModal,closeModal])
 const [file,setFile]=useState(null),[error,setError]=useState(""),[status,setStatus]=useState("")
 const canvas=useRef(null)
 const model=buildWorkShareModel(stats),signature=JSON.stringify(model)
 useEffect(()=>{
  let active=true
  const current=JSON.parse(signature)
  setFile(null);setError("");setStatus("")
  const logo=new Image()
  function render(image){
   if(!active||!canvas.current)return
   try{
    drawCard(canvas.current,current,image)
    canvas.current.toBlob(blob=>{
     if(!active)return
     if(!blob){setError("이미지를 만들지 못했습니다.");return}
     setFile({signature,file:new File([blob],"sigub-work-record.png",{type:"image/png"})})
    },"image/png")
   }catch{if(active)setError("이미지를 만들지 못했습니다.")}
  }
  logo.onload=()=>render(logo);logo.onerror=()=>render(null)
  logo.src=process.env.PUBLIC_URL+"/brand-mark.svg"
  return()=>{active=false;logo.onload=null;logo.onerror=null}
 },[signature])
 const currentFile=file?.signature===signature?file.file:null
 let canShare=false
 try{canShare=Boolean(currentFile&&navigator.share&&navigator.canShare?.({files:[currentFile]}))}catch{}
 function download(){
  if(!currentFile)return
  const url=URL.createObjectURL(currentFile),a=document.createElement("a")
  a.href=url;a.download=currentFile.name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
  setStatus("이미지 저장을 요청했습니다.")
 }
 async function share(){
  if(!currentFile)return
  try{await navigator.share({files:[currentFile],title:"시급이요 · 나의 근무 기록",text:shareText(model),url:SHARE_URL});setStatus("공유 요청을 전달했습니다.")}
  catch(e){if(e?.name!=="AbortError")setError("이 기기에서는 이미지 공유를 지원하지 않을 수 있습니다. 이미지 저장을 이용해 주세요.")}
 }
 return createPortal(<dialog ref={dialog} className="ledger-dialog-panel feedback-dialog work-share-dialog" aria-labelledby="work-share-title" onCancel={e=>{e.preventDefault();onClose()}}>
  <div className="ledger-dialog-heading"><h2 id="work-share-title">나의 근무 기록 공유</h2><button type="button" className="ledger-control" aria-label="닫기" onClick={onClose}><X size={20}/></button></div>
  <div className="work-share-content"><canvas ref={canvas} width={SHARE_WIDTH} height={SHARE_HEIGHT} role="img" aria-label={shareText(model)+" · 출퇴근 간격 "+model.duration+" · 기록 "+model.recordCount+"건"}/>
   <div className="work-share-controls"><h3>공유 미리보기</h3><p>조회 기간의 기록일·근무 간격·기록 건수만 담았습니다. 계정, 직업명, 임금, 상세 일정과 실제 날짜는 포함하지 않습니다.</p>
    {canShare&&<button type="button" className="sigub-primary" onClick={share}><Share2 size={16}/>공유하기</button>}
    <button type="button" className={canShare?"sigub-secondary":"sigub-primary"} disabled={!currentFile} onClick={download}><Download size={16}/>이미지 저장</button>
    <small>1080 × 1350 PNG · 기기에서 생성</small>{!currentFile&&!error&&<p role="status">이미지를 준비하는 중입니다.</p>}
    {error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
   </div></div>
 </dialog>,document.body)
}
