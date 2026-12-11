import React from 'react'
import {ArrowRight,ClipboardCheck,MessageCircle} from 'lucide-react'
export default function AcquisitionCta({profile,placement='guide',onStart,currentPath='',action}){
 const links=profile.links.filter(([href])=>href!==currentPath)
 return <section className="acquisition-panel" aria-label="근무기록으로 권리 확인" data-acquisition-panel={placement}>
  <div className="acquisition-panel-main">
   <span className="acquisition-kicker"><MessageCircle size={18} aria-hidden="true"/> 이런 상황, 겪을 수 있습니다</span>
   <h2>{profile.title}</h2>
   <blockquote className="acquisition-quote">{profile.quote}</blockquote>
   <p>{profile.copy}</p>
  </div>
  <div className="acquisition-panel-actions">
   <div className="acquisition-record-example">
    <div className="acquisition-example-heading"><ClipboardCheck size={18} aria-hidden="true"/><strong>내가 남길 기록</strong><span>예시</span></div>
    <dl>{profile.record.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
   </div>
   <p className="acquisition-benefit">{profile.benefit}</p>
   {action||(onStart?<button type="button" className="sigub-primary acquisition-action" data-acquisition-cta={placement} onClick={onStart}>무료 근무기록 시작하기 <ArrowRight size={18} aria-hidden="true"/></button>:<a className="sigub-primary acquisition-action" data-acquisition-cta={placement} href="/">무료 근무기록 시작하기 <ArrowRight size={18} aria-hidden="true"/></a>)}
   <small>오늘 일한 시간부터 · 무료</small>
   {links.length>0&&<nav aria-label="관련 계산과 권리 안내" className="acquisition-related">{links.map(([href,label])=><a key={href} href={href}>{label} <ArrowRight size={14} aria-hidden="true"/></a>)}</nav>}
  </div>
 </section>
}
