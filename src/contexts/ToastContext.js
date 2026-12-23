import React,{createContext,useState,useContext,useCallback,useRef,useEffect,useLayoutEffect} from 'react'
import ToastNotification from '../components/ToastNotification'
const ToastContext=createContext(null)

export const ToastProvider=({children})=>{
 const [toast,setToast]=useState(null)
 const timer=useRef(null),release=useRef(null),shown=useRef(null),hold=useRef(null),queue=useRef(null),holdSources=useRef(new Set())
 const storageKey=owner=>"sigub-pending-guide-badges:"+owner
 const clear=useCallback(()=>{clearTimeout(timer.current);shown.current=null;setToast(null)},[])
 const render=useCallback((item)=>{
   clearTimeout(timer.current);shown.current=item;setToast(item)
   timer.current=setTimeout(clear,item.type==="achievement"?6500:3000)
 },[clear])
 const collect=useCallback(item=>{
   const existing=queue.current?.options?.badges||[],next=item.options?.badges||[]
   const badges=[...new Map([...existing,...next].map(b=>[b.id||b.title,b])).values()]
   queue.current={...item,options:{...item.options,badges}}
   if(hold.current)try{sessionStorage.setItem(storageKey(hold.current),JSON.stringify(badges))}catch{}
 },[])
 const showToast=useCallback((message,type='info',options=null)=>{
   const item={message,type,options}
   if(type==="achievement"&&hold.current){collect(item);return}
   render(item)
 },[collect,render])
 useLayoutEffect(()=>{
  const block=e=>{
   const {owner,blocked,source="guide"}=e.detail||{}
   if(!owner)return
   clearTimeout(release.current)
   if(blocked){
    if(hold.current&&hold.current!==owner){queue.current=null;holdSources.current.clear()}
    holdSources.current.add(source)
    hold.current=owner
    if(!queue.current)try{
      const pending=JSON.parse(sessionStorage.getItem(storageKey(owner))||"[]")
      if(Array.isArray(pending)&&pending.length)queue.current={message:"새로운 뱃지 획득",type:"achievement",options:{badges:pending,onOpen:()=>window.dispatchEvent(new CustomEvent("sigub-route",{detail:"badges"}))}}
    }catch{}
    if(shown.current?.type==="achievement"){collect(shown.current);clear()}
   }else if(hold.current===owner){
    holdSources.current.delete(source);if(holdSources.current.size)return
    hold.current=null
    // A same-render scope handoff can acquire the hold before this paints.
    release.current=setTimeout(()=>{if(!hold.current&&queue.current){const item=queue.current;queue.current=null;try{sessionStorage.removeItem(storageKey(owner))}catch{}render(item)}},60)
   }
  }
  const clearAchievement=()=>{
    if(!hold.current){clearTimeout(release.current);queue.current=null}
    if(shown.current?.type==="achievement")clear()
  }
  window.addEventListener("sigub-guide-toast-block",block)
  window.addEventListener("sigub-clear-achievement-toast",clearAchievement)
  return()=>{clearTimeout(timer.current);clearTimeout(release.current);window.removeEventListener("sigub-guide-toast-block",block);window.removeEventListener("sigub-clear-achievement-toast",clearAchievement)}
 },[clear,collect,render])
 useEffect(()=>{
   const notice=e=>{if(typeof e.detail==="string")showToast(e.detail,"info")}
   window.addEventListener("sigub-pwa-notice",notice);return()=>window.removeEventListener("sigub-pwa-notice",notice)
 },[showToast])
 return <ToastContext.Provider value={showToast}>{children}{toast&&<ToastNotification message={toast.message} type={toast.type} options={toast.options} onDismiss={clear}/>}</ToastContext.Provider>
}
export const useToast=()=>{
 const context=useContext(ToastContext)
 if(!context)throw new Error('useToast must be used within a ToastProvider')
 return context
}
