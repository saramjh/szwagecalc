import React from "react"
import ReactDOM from "react-dom"
import UpdateDialog from "./UpdateDialog"
import {modalManager} from "../../utils/modalManager"
import {activateWaitingWorker} from "../../utils/pwaUpdate"

const DEFER_MS=10*60*1000
const EDITOR_RETRY_MS=30000
let pendingWorker=null, timer=null, closePrompt=null, clearPending=null, applying=false

const canReload=()=>!document.body.classList.contains("modal-open")
const notify=message=>window.dispatchEvent(new CustomEvent("sigub-pwa-notice",{detail:message}))

function mountPrompt(onLater,onUpdate){
  const root=document.getElementById("root")
  const host=document.createElement("div")
  const previousFocus=document.activeElement
  const wasInert=root?.hasAttribute("inert")
  document.body.appendChild(host)
  root?.setAttribute("inert","")
  modalManager.openModal()
  ReactDOM.render(<UpdateDialog onLater={onLater} onUpdate={onUpdate}/>,host)
  return ()=>{
    ReactDOM.unmountComponentAtNode(host)
    host.remove()
    if(!wasInert)root?.removeAttribute("inert")
    modalManager.closeModal()
    if(previousFocus?.isConnected)previousFocus.focus()
  }
}

// A single waiting worker owns a single dialog and deferral timer.
export function offerPwaUpdate(registration){
  const worker=registration.waiting
  if(!worker||worker===pendingWorker||applying)return
  clearPending?.()
  pendingWorker=worker
  const clear=()=>{
    if(timer!==null){clearTimeout(timer);timer=null}
    if(closePrompt){closePrompt();closePrompt=null}
    if(pendingWorker===worker){pendingWorker=null;clearPending=null}
    worker.removeEventListener("statechange",onStateChange)
  }
  function onStateChange(){
    if(registration.waiting!==worker&&!applying)clear()
  }
  clearPending=clear
  worker.addEventListener("statechange",onStateChange)
  const schedule=delay=>{
    if(timer!==null)clearTimeout(timer)
    timer=setTimeout(()=>{timer=null;show()},delay)
  }
  function show(){
    if(pendingWorker!==worker)return
    if(registration.waiting!==worker){clear();return}
    if(closePrompt||applying)return
    if(!canReload()){schedule(EDITOR_RETRY_MS);return}
    const dismiss=()=>{if(closePrompt){closePrompt();closePrompt=null}}
    closePrompt=mountPrompt(()=>{
      dismiss()
      schedule(DEFER_MS)
    },()=>{
      dismiss()
      applying=true
      clear()
      const started=activateWaitingWorker(registration,{
        serviceWorker:navigator.serviceWorker,
        canReload,
        reload:()=>window.location.reload(),
        onBlocked:()=>{
          applying=false
          notify("열린 작업을 저장하거나 닫은 후 새로고침해 주세요.")
          if(registration.waiting)offerPwaUpdate(registration)
        },
        onError:()=>{
          applying=false
          notify("업데이트를 적용하지 못했습니다. 작업을 마친 뒤 새로고침해 주세요.")
        }
      })
      if(!started)applying=false
    })
  }
  show()
}
