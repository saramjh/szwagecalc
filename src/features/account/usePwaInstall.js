import {useState,useEffect} from "react"

export function usePwaInstall(){
 const [deferredPrompt,setDeferredPrompt]=useState(null)
 useEffect(()=>{
   const install=e=>{e.preventDefault();setDeferredPrompt(e)}
   window.addEventListener("beforeinstallprompt",install)
   return()=>window.removeEventListener("beforeinstallprompt",install)
 },[])
	const handleInstallPWA = async () => {
		if (deferredPrompt) {
			deferredPrompt.prompt()
            await deferredPrompt.userChoice
            setDeferredPrompt(null) // 프롬프트 사용 후 초기화
		}
	}

 return {deferredPrompt,handleInstallPWA}
}
