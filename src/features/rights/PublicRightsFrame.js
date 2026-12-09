import React from "react"
import {CalendarDays,ReceiptText,Clock3,CalendarCheck,BookOpen,MessagesSquare} from "lucide-react"
import {WorkspaceFrame,WorkspaceNav} from "../../components/WorkspaceFrame"

export default function PublicRightsFrame({children,footer,activeSection="rights"}){
 const links=[{title:"무료 근무장부",shortTitle:"장부",Icon:CalendarDays,href:"/"},{title:"시급 계산기",shortTitle:"시급",Icon:ReceiptText,href:"/hourly-pay/",active:activeSection==="hourly-pay"},{title:"근무시간 계산기",shortTitle:"시간",Icon:Clock3,href:"/work-time/",active:activeSection==="work-time"},{title:"주휴수당 계산기",shortTitle:"주휴",Icon:CalendarCheck,href:"/weekly-holiday-pay/",active:activeSection==="weekly-holiday-pay"},{title:"권리 가이드",shortTitle:"권리",Icon:BookOpen,href:"/rights/",active:activeSection==="rights",secondary:true},{title:"커뮤니티",shortTitle:"커뮤니티",Icon:MessagesSquare,href:"/#/community",active:activeSection==="community",secondary:true}]
 const sidebar=<WorkspaceNav items={links}/>
 return <WorkspaceFrame sidebar={sidebar} className={"public-workspace "+(["rights","community"].includes(activeSection)?"public-rights-workspace":"public-tool-workspace")}><div className="v03-route-content">{children}</div>{footer}</WorkspaceFrame>
}
