import {useEffect,useState} from "react"
import {useModalManager} from "../../utils/modalManager"

// Share transition timing and modal-lock ownership; form reset belongs to the editor.
export function useDialogPresence(isOpen){
  const {openModal,closeModal}=useModalManager()
  const [showModal,setShowModal]=useState(false)
  const [animateModal,setAnimateModal]=useState(false)
  useEffect(()=>{
    let timer
    if(isOpen){
      setShowModal(true)
      openModal()
      timer=setTimeout(()=>setAnimateModal(true),10)
    }else{
      setAnimateModal(false)
      closeModal()
      timer=setTimeout(()=>setShowModal(false),300)
    }
    return()=>clearTimeout(timer)
  },[isOpen,openModal,closeModal])
  useEffect(()=>closeModal,[closeModal])
  return {showModal,animateModal}
}
