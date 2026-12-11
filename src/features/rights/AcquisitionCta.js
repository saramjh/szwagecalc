import React from 'react'
import {ArrowRight,ClipboardCheck} from 'lucide-react'
// One compact, accessible action panel; existing ledger/auth route is the only destination.
export default function AcquisitionCta({profile,placement='guide',onStart,currentPath='',showItems=true,action}){
 const links=profile.links.filter(([href])=>href!==currentPath)
 return <section className="acquisition-panel" aria-label="근무기록으로 권리 확인" data-acquisition-panel={placement}>
  <div className="acquisition-panel-main"><span className="acquisition-kicker"><ClipboardCheck size={18} aria-hidden="true"/> 내가 일한 시간, 내가 지키는 권리</span><h2>{profile.title}</h2><p>{profile.copy}</p>
   {showItems&&<ul className="acquisition-checks">{profile.items.map(t=><li key={t}>{t}</li>)}</ul>}
  </div><div className="acquisition-panel-actions">
   {action|| (onStart?<button type="button" className="sigub-primary acquisition-action" data-acquisition-cta={placement} onClick={onStart}>무료 근무기록 시작하기 <ArrowRight size={18} aria-hidden="true"/></button>:<a className="sigub-primary acquisition-action" data-acquisition-cta={placement} href="/">무료 근무기록 시작하기 <ArrowRight size={18} aria-hidden="true"/></a>)}
   <small>Google 계정으로 시작 · 직접 확인 후 저장</small>
   {links.length>0&&<nav aria-label="관련 계산과 권리 안내" className="acquisition-related">{links.map(([href,label])=><a key={href} href={href}>{label} <ArrowRight size={14} aria-hidden="true"/></a>)}</nav>}
  </div>
 </section>
}
