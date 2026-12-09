import React from "react"
import {CalendarDays,ReceiptText,Clock3,BookOpen,MessagesSquare} from "lucide-react"
import {WorkspaceFrame} from "../../components/WorkspaceFrame"

export default function PublicRightsFrame({children,footer,activeSection="rights"}){
 const links=[{title:"무료 근무장부",short:"장부",Icon:CalendarDays,href:"/"},{title:"시급 계산기",short:"시급",Icon:ReceiptText,href:"/hourly-pay/"},{title:"근무시간 계산기",short:"시간",Icon:Clock3,href:"/work-time/"},{title:"권리 가이드",short:"권리",Icon:BookOpen,href:"/rights/",active:activeSection==="rights",secondary:true},{title:"커뮤니티",short:"커뮤니티",Icon:MessagesSquare,href:"/#/community",active:activeSection==="community",secondary:true}]
 const sidebar=<nav className="v02-nav" aria-label="주 메뉴" style={{"--workspace-nav-count":links.length}}>{links.map(({title,short,Icon,href,active,secondary})=><a key={href} href={href} aria-label={title} aria-current={active?"page":undefined} data-secondary={secondary?"true":undefined}><Icon/><span className="ledger-nav-wide">{title}</span><span className="ledger-nav-short">{short}</span></a>)}</nav>
 return <WorkspaceFrame sidebar={sidebar} className="public-rights-workspace"><div className="v03-route-content">{children}</div>{footer}</WorkspaceFrame>
}
