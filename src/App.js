import {useAuthSession} from "./features/account/useAuthSession"
import {useAccountWorkspace} from "./features/account/useAccountWorkspace"
import {usePwaInstall} from "./features/account/usePwaInstall"
import {useWorkRecordExport} from "./features/reports/useWorkRecordExport"
import {FIXTURE_BUILD,QA_LOCAL} from "./app/runtime"
import PublicIntro from "./features/public/PublicIntro"
import AuthPending from "./features/account/AuthPending"
import ProfileMenu from "./features/account/ProfileMenu"
import { IncubatorBrand } from "./components/DesignShell"
import React, { useState, useEffect, useCallback, Suspense, lazy } from "react"
import CalendarView from "./components/CalendarView"
import { ToastProvider, useToast } from "./contexts/ToastContext"
import { ConfirmProvider } from "./contexts/ConfirmContext"
import { ReportCacheProvider,useReportCache } from "./contexts/ReportCacheContext";

const HourlyRateSettingModal = lazy(() => import("./components/HourlyRateSettingModal"))
const JobManagementModal = lazy(() => import("./components/JobManagementModal"))

const AppContent = () => {
 const [badgeProfile,setBadgeProfile]=useState(null)
 const showToast=useToast()
 const {session,authReady,authFailed,handleGoogleLogin,handleLogout}=useAuthSession(showToast)
 const userId=session?.user?.id
 const {clearCache}=useReportCache()
 useEffect(()=>{clearCache()},[userId,clearCache])
 const [modal,setModal]=useState(null)
 useEffect(()=>{setModal(null)},[userId])
 const isHourlyRateModalOpen=modal?.userId===userId&&modal?.name==="rate"
 const isJobManagementModalOpen=modal?.userId===userId&&modal?.name==="jobs"
 const setIsHourlyRateModalOpen=useCallback(open=>setModal(open?{userId,name:"rate"}:null),[userId])
 const setIsJobManagementModalOpen=useCallback(open=>setModal(open?{userId,name:"jobs"}:null),[userId])
 const {username,jobs,fetchJobs,saveHourlyRate}=useAccountWorkspace(session,showToast)
 const {deferredPrompt,handleInstallPWA}=usePwaInstall()
 useWorkRecordExport(session,showToast)

 const handleGoHome = () => window.dispatchEvent(new CustomEvent("sigub-route",{detail:"calendar"}))

 return (
  <>
   {session && (
    <header className="sigub-header fixed top-0 left-0 right-0 z-layer-nav bg-transparent pointer-events-none">
     <div className="sigub-header-inner flex justify-between items-center px-3 py-4 pointer-events-auto max-w-[390px] w-full mx-auto">
      <IncubatorBrand onClick={handleGoHome}/>
      <div className="sigub-preview-account">
       {FIXTURE_BUILD&&<span className="v02-preview-label">미리보기 · 가상 데이터</span>}
       {QA_LOCAL&&<span className="v02-preview-label">운영 DB · 인증 검증</span>}
       <ProfileMenu onInstall={deferredPrompt?handleInstallPWA:undefined} badgeReceipt={badgeProfile?.userId===session?.user?.id?badgeProfile?.receipt:null} session={session} username={username} onJobs={()=>setIsJobManagementModalOpen(true)} onRates={()=>window.dispatchEvent(new Event("sigub-open-rate"))} onLogout={handleLogout}/>
      </div>
     </div>
    </header>
   )}
   <div className="App bg-gradient-to-b from-cream-white to-gray-50 dark:from-deep-navy dark:to-charcoal-gray min-h-screen flex flex-col items-center justify-center px-4 py-6 pt-16 max-w-[390px] w-full mx-auto overflow-hidden">
    {!authReady?<AuthPending/>:!session?<PublicIntro onLogin={handleGoogleLogin} authFailed={authFailed}/>:(

					<>
                        <CalendarView key={session.user.id} onBadgeProfile={setBadgeProfile} onOpenJobManagement={() => setIsJobManagementModalOpen(true)} onOpenHourlyRateModal={() => setIsHourlyRateModalOpen(true)} session={session} jobs={jobs} />
                        <Suspense fallback={null}>
                        <HourlyRateSettingModal key={session.user.id}
							isOpen={isHourlyRateModalOpen}
							onClose={() => {
								setIsHourlyRateModalOpen(false)
							}}
							onSaveHourlyRate={saveHourlyRate}
							session={session}
							jobs={jobs}
							fetchJobs={fetchJobs}
                        />
                        </Suspense>
                        <Suspense fallback={null}>
                        <JobManagementModal key={session.user.id} isOpen={isJobManagementModalOpen} onClose={() => setIsJobManagementModalOpen(false)} session={session} jobs={jobs} fetchJobs={fetchJobs} />
                        </Suspense>
					</>
				)}
			</div>

		</>
	)
}

function App() {
	return (
		<ToastProvider>
			<ConfirmProvider>
				<ReportCacheProvider>
					<AppContent />
				</ReportCacheProvider>
			</ConfirmProvider>
		</ToastProvider>
	)
}

export default App
