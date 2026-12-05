import React, {useLayoutEffect,useRef} from "react"

export default function UpdateDialog({onLater,onUpdate}){
  const panel=useRef(null)
  const later=useRef(null)
  useLayoutEffect(()=>{
    later.current?.focus()
  },[])
  const handleKey=event=>{
    if(event.key==="Escape"){
      event.preventDefault()
      onLater()
    }else if(event.key==="Tab"){
      const buttons=panel.current.querySelectorAll("button")
      if(event.shiftKey&&document.activeElement===buttons[0]){
        event.preventDefault()
        buttons[buttons.length-1].focus()
      }else if(!event.shiftKey&&document.activeElement===buttons[buttons.length-1]){
        event.preventDefault()
        buttons[0].focus()
      }
    }
  }
  return <div id="update-prompt" className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center opacity-100 z-layer-modal ledger-dialog-overlay">
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="update-dialog-title" aria-describedby="update-dialog-message" onKeyDown={handleKey}
      className="ledger-dialog-panel ledger-confirm-panel bg-cream-white dark:bg-gray-900 rounded-lg p-6 w-full">
      <h2 id="update-dialog-title" className="ledger-confirm-title">새 버전이 준비되었어요</h2>
      <p id="update-dialog-message" className="ledger-confirm-message">업데이트하면 화면을 다시 불러옵니다.</p>
      <div className="ledger-dialog-actions">
        <button ref={later} type="button" id="update-later" className="sigub-secondary" onClick={onLater}>나중에</button>
        <button type="button" id="update-now" className="sigub-primary" onClick={onUpdate}>지금 업데이트</button>
      </div>
    </div>
  </div>
}
