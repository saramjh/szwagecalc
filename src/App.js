import {useAuthSession} from "./features/account/useAuthSession"
import {useAccountWorkspace} from "./features/account/useAccountWorkspace"
import {usePwaInstall} from "./features/account/usePwaInstall"
import {useWorkRecordExport} from "./features/reports/useWorkRecordExport"
import {FIXTURE_BUILD,QA_LOCAL} from "./app/runtime"
import PublicIntro from "./features/public/PublicIntro"
import AuthPending from "./features/account/AuthPending"
import ProfileMenu from "./features/account/ProfileMenu"
import {WorkspaceHeader} from "./components/WorkspaceFrame"
import React, { useState, useEffect, useCallback, Suspense, lazy } from "react"
import CalendarView from "./components/CalendarView"
import { ToastProvider, useToast } from "./contexts/ToastContext"
import { ConfirmProvider } from "./contexts/ConfirmContext"
import { ReportCacheProvider,useReportCache } from "./contexts/ReportCacheContext";

const HourlyRateSettingModal = lazy(() => import("./components/HourlyRateSettingModal"))
const JobManagementModal = lazy(() => import("./components/JobManagementModal"))

const AppContent = () => {
 const showToast=useToast()
 const {session,authReady,authFailed,oauthPending,handleGoogleLogin,handleLogout}=useAuthSession(showToast)
 const userId=session?.user?.id
 const {clearCache}=useReportCache()
 useEffect(()=>{clearCache()},[userId,clearCache])
 const [workspaceStatus,setWorkspaceStatus]=useState(null)
 const [modal,setModal]=useState(null)
 const [rateRevision,setRateRevision]=useState(0)
 useEffect(()=>{setModal(null)},[userId])
 const isHourlyRateModalOpen=modal?.userId===userId&&modal?.name==="rate"
 const isJobManagementModalOpen=modal?.userId===userId&&modal?.name==="jobs"
 const setIsHourlyRateModalOpen=useCallback(open=>setModal(open?{userId,name:"rate",prefill:typeof open==="object"?open:null}:null),[userId])
 const setIsJobManagementModalOpen=useCallback(open=>setModal(open?{userId,name:"jobs",prefill:open?.jobId?open:null}:null),[userId])
 const {username,jobs,historyJobs,historyJobsReady,fetchJobs,saveHourlyRate}=useAccountWorkspace(session,showToast)
 const saveRate=async(...args)=>{
  const saved=await saveHourlyRate(...args)
  if(saved)setRateRevision(n=>n+1)
  return saved
 }
 const {deferredPrompt,handleInstallPWA}=usePwaInstall()
 useWorkRecordExport(session,showToast)

 const handleGoHome = () => window.dispatchEvent(new CustomEvent("sigub-route",{detail:"calendar"}))

 return (
  <>
   {session && !oauthPending && (
    <WorkspaceHeader onHome={handleGoHome}>
       {FIXTURE_BUILD&&<span className="v02-preview-label">미리보기 · 가상 데이터</span>}
       {QA_LOCAL&&<span className="v02-preview-label">운영 DB · 인증 검증</span>}
       <ProfileMenu onInstall={deferredPrompt?handleInstallPWA:undefined} session={session} username={username} onJobs={()=>setIsJobManagementModalOpen(true)} onRates={()=>window.dispatchEvent(new Event("sigub-open-rate"))} onLogout={handleLogout} workspaceStatus={workspaceStatus?.userId===userId?workspaceStatus:null}/>
    </WorkspaceHeader>
   )}
   <div className="App bg-gradient-to-b from-cream-white to-gray-50 dark:from-deep-navy dark:to-charcoal-gray min-h-screen flex flex-col items-center justify-center px-4 py-6 pt-16 max-w-[390px] w-full mx-auto overflow-hidden">
    {(!authReady||oauthPending)?<AuthPending oauthPending={oauthPending}/>:!session?<PublicIntro onLogin={handleGoogleLogin} authFailed={authFailed}/>:(

					<>
                        <CalendarView onWorkspaceStatus={setWorkspaceStatus} key={session.user.id} onOpenJobManagement={(prefill) => setIsJobManagementModalOpen(prefill||true)} onOpenHourlyRateModal={(prefill) => setIsHourlyRateModalOpen(prefill||true)} rateRevision={rateRevision} onSaveHourlyRate={saveRate} session={session} jobs={jobs} historyJobs={historyJobs} historyJobsReady={historyJobsReady} />
                        <Suspense fallback={null}>
                        <HourlyRateSettingModal key={session.user.id}
							isOpen={isHourlyRateModalOpen}
							onClose={() => {
								setIsHourlyRateModalOpen(false)
							}}
							onSaveHourlyRate={saveRate}
                            prefill={isHourlyRateModalOpen?modal?.prefill:null}
							session={session}
							jobs={jobs}
							fetchJobs={fetchJobs}
                        />
                        </Suspense>
                        <Suspense fallback={null}>
                        <JobManagementModal key={session.user.id} isOpen={isJobManagementModalOpen} prefill={isJobManagementModalOpen?modal?.prefill:null} onClose={() => setIsJobManagementModalOpen(false)} session={session} jobs={jobs} fetchJobs={fetchJobs} />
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
