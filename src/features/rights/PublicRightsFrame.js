import React from "react"
import {CalendarDays,ReceiptText,Clock3,BookOpen,MessagesSquare} from "lucide-react"
import {WorkspaceFrame,WorkspaceNav} from "../../components/WorkspaceFrame"

export default function PublicRightsFrame({children,footer,activeSection="rights"}){
 const links=[{title:"무료 근무장부",shortTitle:"장부",Icon:CalendarDays,href:"/"},{title:"시급 계산기",shortTitle:"시급",Icon:ReceiptText,href:"/hourly-pay/"},{title:"근무시간 계산기",shortTitle:"시간",Icon:Clock3,href:"/work-time/"},{title:"권리 가이드",shortTitle:"권리",Icon:BookOpen,href:"/rights/",active:activeSection==="rights",secondary:true},{title:"커뮤니티",shortTitle:"커뮤니티",Icon:MessagesSquare,href:"/#/community",active:activeSection==="community",secondary:true}]
 const sidebar=<WorkspaceNav items={links}/>
 return <WorkspaceFrame sidebar={sidebar} className="public-rights-workspace"><div className="v03-route-content">{children}</div>{footer}</WorkspaceFrame>
}
