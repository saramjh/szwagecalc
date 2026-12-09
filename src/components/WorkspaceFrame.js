import React from "react"

// All workspace surfaces share one header, navigation, scroll owner and frame.
export function WorkspaceHeader({onHome,homeHref="/",children}){
 const brand=<><img src="/brand-mark.svg" alt="" className="sigub-mark" width="36" height="36"/><span className="sigub-wordmark">시급이요<span className="sigub-brand-period" aria-hidden="true">.</span></span></>
 return <header className="sigub-header workspace-header fixed top-0 left-0 right-0 z-layer-nav bg-transparent pointer-events-none">
  <div className="sigub-header-inner ledger-site-frame flex justify-between items-center pointer-events-auto w-full mx-auto">
   {onHome?<button type="button" className="sigub-brand" onClick={onHome}>{brand}</button>:<a className="sigub-brand" href={homeHref}>{brand}</a>}
   <div className="sigub-preview-account">{children}</div>
  </div>
 </header>
}
export function WorkspaceNav({items}){
 return <nav className="v02-nav" aria-label="주 메뉴" style={{"--workspace-nav-count":items.length,"--workspace-mobile-nav-count":items.filter(i=>!i.mobileProfile).length}}>{items.map(({title,shortTitle,Icon,href,action,active,tour,secondary,unread,badge,mobileProfile})=>{
  const content=<>{(title==="커뮤니티"||badge)?<span className="workspace-nav-icon"><Icon/>{unread>0&&<span className={badge?"community-unread-badge workspace-badge-unread":"community-unread-badge"} aria-hidden="true">{unread>99?"99+":unread}</span>}</span>:<Icon/>}{shortTitle?<><span className="ledger-nav-wide">{title}</span><span className="ledger-nav-short">{shortTitle}</span></>:title}</>
  const props={"data-tour":tour,"data-mobile-profile":mobileProfile?"true":undefined,"data-secondary":secondary?"true":undefined,"aria-label":unread>0?title+(badge?" 새 뱃지 ":" 미확인 반응 ")+unread+"개":title,"aria-current":active?"page":undefined}
  return href?<a key={title} href={href} {...props}>{content}</a>:<button key={title} type="button" onClick={action} {...props}>{content}</button>
 })}</nav>
}
export const WorkspaceFrame=React.forwardRef(function WorkspaceFrame({sidebar,children,className=""},ref){
 return <div className="workspace-viewport"><main ref={ref} className={"v02-workspace"+(className?" "+className:"")}>
  <aside className="v02-sidebar">{sidebar}</aside>
  <section className="v02-content">{children}</section>
 </main></div>
})
