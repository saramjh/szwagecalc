import React from "react"
import {ChevronLeft,ChevronRight} from "lucide-react"

export default function PeriodControl({label,onPrev,onNext,onToday,prevDisabled=false,nextDisabled=false,unit="달",todayLabel="이번 달"}){
 return <div className={"ledger-period"+(unit==="주"?" ledger-period-week":"")+(onToday?" has-today":"")} role="group" aria-label={unit==="주"?"조회 주간":"조회 월"}>
  <button type="button" className="ledger-control" aria-label={"이전 "+unit} onClick={onPrev} disabled={prevDisabled}><ChevronLeft size={18}/></button>
  <span className="ledger-period-label" aria-live="polite">{label}</span>
  <button type="button" className="ledger-control" aria-label={"다음 "+unit} onClick={onNext} disabled={nextDisabled}><ChevronRight size={18}/></button>
  {onToday&&<button type="button" className="ledger-control ledger-period-today" onClick={onToday}>{todayLabel}</button>}
 </div>
}
