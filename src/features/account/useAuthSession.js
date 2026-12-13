import {useState,useEffect,useRef} from "react"
import {supabase} from "../../supabaseClient"
import {FIXTURE_BUILD,QA_LOCAL} from "../../app/runtime"
import {observeAuthCompleted,clearAcquisitionAttribution} from '../public/acquisitionMeasurement'
import {clearCalculatorDraft} from "../calculator/calculatorDraft"

export function useAuthSession(showToast){
  const [session,setSession]=useState(null)
  const [authReady,setAuthReady]=useState(false)
  const [authFailed,setAuthFailed]=useState(false)
  const [oauthPending,setOauthPending]=useState(false)
  const oauthInFlight=useRef(false)
  const finishOAuth=()=>{oauthInFlight.current=false;setOauthPending(false)}
  useEffect(()=>{const restore=e=>{if(e.persisted){oauthInFlight.current=false;setOauthPending(false)}};window.addEventListener("pageshow",restore);return()=>window.removeEventListener("pageshow",restore)},[])
  useEffect(()=>{
    let active=true,eventSeen=false,retryTimer=null
    const current=()=>active&&!eventSeen
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{
      if(!active)return
      // INITIAL_SESSION may be null when storage/refresh initialization fails.
      // Let getSession distinguish an actual absent session from an error.
      if(event==="INITIAL_SESSION"&&!next)return
      eventSeen=true
      if(retryTimer!==null)clearTimeout(retryTimer)
      setSession(next);setAuthReady(true);setAuthFailed(false);if(next)observeAuthCompleted(next.user);else if(event==='SIGNED_OUT')clearAcquisitionAttribution()
    })
    async function readInitial(retry=true){
      try{
        const {data,error}=await supabase.auth.getSession()
        if(!current())return
        if(error)throw error
        setSession(data?.session||null);setAuthReady(true);setAuthFailed(false);if(data?.session)observeAuthCompleted(data.session.user)
      }catch{
        if(!current())return
        if(retry){retryTimer=setTimeout(()=>{retryTimer=null;readInitial(false)},1500);return}
        setAuthFailed(true);setAuthReady(true)
      }
    }
    readInitial()
    return ()=>{active=false;if(retryTimer!==null)clearTimeout(retryTimer);subscription.unsubscribe()}
  },[])

  const handleGoogleLogin = async () => {
    if(oauthInFlight.current)return
    oauthInFlight.current=true;setOauthPending(true)
    try{
      const {data,error}=await supabase.auth.signInWithOAuth({provider:"google",options:{queryParams:{prompt:"select_account"},...(QA_LOCAL?{redirectTo:window.location.origin+"/"}:{})}})
      if(error)throw error
      // Supabase owns the redirect; no extra delay or manual token handling.
      if(!data?.url)finishOAuth()
    }catch(error){finishOAuth();showToast("Google 로그인에 연결하지 못했습니다. 다시 시도해 주세요.","error")}
  }

	const handleLogout = async () => {
        clearCalculatorDraft()
        clearAcquisitionAttribution()
		try {
			// 로그아웃 진행 표시
			showToast("로그아웃 중...", "info")
			
			// 로컬 상태 먼저 정리
			setSession(null)
			
			// Supabase 로그아웃 시도
			const { error } = await supabase.auth.signOut()
			
			if (error) {
				console.warn("Supabase logout warning:", error.message)
				// 에러가 있어도 로컬 정리는 완료되었으므로 계속 진행
			}
			
			// 로컬 스토리지 정리
			if(!FIXTURE_BUILD){localStorage.removeItem('supabase.auth.token');localStorage.removeItem('sb-llvtylnqjemgsnvbfxch-auth-token')}
			
			// 성공 알림 후 새로고침
			showToast(error?"이 기기에서 로그아웃했습니다.":"안전하게 로그아웃되었습니다",error?"info":"success")
			
			setTimeout(() => {
				window.location.reload()
			}, 1000)
			
		} catch (err) {
			console.warn("Logout process error:", err.message)
			// 에러가 발생해도 강제 로그아웃 진행
			if(!FIXTURE_BUILD){localStorage.removeItem("supabase.auth.token");localStorage.removeItem("sb-llvtylnqjemgsnvbfxch-auth-token")}
			showToast("이 기기에서 로그아웃했습니다.", "info")
			setSession(null)
			setTimeout(() => {
				window.location.reload()
			}, 1000)
		}
	}

 return {session,authReady,authFailed,oauthPending,handleGoogleLogin,handleLogout}
}
