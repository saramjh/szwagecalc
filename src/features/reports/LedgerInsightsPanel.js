import React from "react"
import {ChevronRight} from "lucide-react"
import {buildLedgerInsights} from "./buildLedgerInsights"
export default function LedgerInsights({stats,records,onSelect,onCalendar}){
 const findings=buildLedgerInsights(stats,records)
 return <section className="ledger-insights" aria-label="기록 기반 인사이트">
  <div className="ledger-insights-heading"><h3>기록에서 발견한 패턴</h3><span>{findings.length}개</span></div>
  <p className="ledger-insights-note">선택한 기간의 실제 기록 기준. 근무 권장량이나 지급액 예측이 아닙니다.</p>
  {findings.length?<div className="ledger-insight-grid">{findings.map(f=><button type="button" key={f.id} className="ledger-insight" onClick={()=>onSelect(f.tab)}><span className="ledger-insight-label">{f.title}<ChevronRight size={16}/></span><strong>{f.value}</strong><span className="ledger-insight-detail">{f.detail}</span></button>)}</div>:<div className="ledger-section"><p>선택한 기간에 분석할 기록이 없습니다.</p><button className="sigub-secondary" onClick={onCalendar}>캘린더에서 기록하기</button></div>}
 </section>
}
