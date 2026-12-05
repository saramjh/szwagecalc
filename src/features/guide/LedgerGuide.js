import {DEMO_ENABLED,BADGES_ENABLED,RIGHTS_ENABLED,COMMUNITY_ENABLED,FIXTURE_BUILD} from "../../app/runtime"
import React,{useState} from "react"
import AnimatedLedgerDemo from "../public/AnimatedLedgerDemo"
import {BriefcaseBusiness,Clock,CalendarDays,ReceiptText,ChevronRight,Play,UserRound} from "lucide-react"

export default function LedgerGuide({navigate,onJobs,onRates,onReport,onTour,progress={}}){
 const [showDemo,setShowDemo]=useState(false)
 const topics=[
  {title:"직업과 시급 설정",steps:["직업별 시급·급여일·휴게 정책을 설정합니다.","시급이 바뀌면 적용 시작일을 확인하세요."],actions:[["직업 관리",onJobs],["시급 설정",onRates]]},
  {title:"날짜를 눌러 근무 기록",steps:["빈 날짜는 새 기록, 기록된 날짜는 목록이 열립니다.","직업과 출퇴근 시간을 입력합니다.","예상 임금을 확인하고 저장하세요."],detail:"같은 날 여러 기록을 추가하거나 수정·삭제할 수 있습니다. 넓은 화면의 직업 색상은 직업 관리에서 설정합니다. 계정 메뉴에서 직업명 표시로 바꿀 수 있습니다. 날짜의 녹색 농도는 기록 임금의 상대적 크기입니다.",actions:[["캘린더 열기",()=>navigate("calendar")]]},
  {title:"월급 확인",steps:["조회 월과 직업을 선택합니다.","급여명세서·실제 입금액과 대조하세요."],note:"주휴수당은 추정액이며 실제 지급액과 다를 수 있습니다.",actions:[["월급 확인",onReport]]},
  {title:"통계 분석",steps:["기간을 선택하거나 시작일·종료일을 지정합니다.","차트 막대를 눌러 수치를 확인합니다."],actions:[["통계 분석",()=>navigate("analytics")]]},
  ...(RIGHTS_ENABLED?[{title:"권리 가이드",steps:["권리 가이드에서 궁금한 주제를 검색합니다."],detail:"캘린더의 권리 팁 제목을 눌러 가이드를 읽습니다.",actions:[["권리 가이드",()=>navigate("rights")]]}]:[]),
  ...(COMMUNITY_ENABLED?[{title:"커뮤니티",steps:["커뮤니티에서 익명으로 질문합니다."],note:"실명·사업장명 등 개인정보는 올리지 마세요.",actions:[["커뮤니티",()=>navigate("community")]]}]:[]),
  {title:"기록 내보내기",steps:["월급 보고서의 CSV: 선택한 월과 직업의 기록.","통계 분석의 CSV: 선택 기간의 집계표."],detail:"월급 보고서와 통계 분석에서 내려받은 CSV 파일은 엑셀 등에서 열 수 있습니다.",actions:[["월급 보고서",onReport],["통계 분석",()=>navigate("analytics")]]}
 ]
 return <section className="v03-route-page ledger-guide-page guide-quick">
  <div className="guide-masthead"><span>시급이요 / 사용 가이드</span><h1>기록의 시작<span>.</span></h1><p>직업 설정부터 월급 확인까지.</p></div>
  <section className="guide-start">
   <div className="guide-start-heading"><h3>처음 사용하시나요?</h3><button type="button" className="ledger-control" onClick={onTour}>단계별 화면 안내</button>{DEMO_ENABLED&&<button className="ledger-control guide-demo-toggle" onClick={()=>setShowDemo(x=>!x)} aria-expanded={showDemo}><Play size={16} aria-hidden="true"/>{showDemo?"사용 시연 닫기":"실제 화면 사용 시연 보기"}</button>}</div>
   {!progress.hasJobs?<p className="guide-note">직업을 먼저 추가해 주세요.</p>:!progress.hasSetHourlyRate?<p className="guide-note">직업의 적용 시급을 확인해 주세요.</p>:!progress.hasCheckedReport?<p className="guide-note">월급 확인에서 기록 임금을 대조해 보세요.</p>:null}<div className="guide-path">{[[BriefcaseBusiness,"직업"],[Clock,"시급"],[CalendarDays,"기록"],[ReceiptText,"월급"]].map(([Icon,label],i)=><React.Fragment key={label}><span><Icon size={20}/><b>{label}</b></span>{i<3&&<ChevronRight size={15}/>}</React.Fragment>)}</div>
   {DEMO_ENABLED&&showDemo&&<AnimatedLedgerDemo/>}
  </section>
  <div className="guide-topics">{topics.map(({title,steps,note,detail,actions},i)=><section key={title} className="guide-topic">
   <span className="guide-step" aria-hidden="true">{String(i+1).padStart(2,"0")}</span>
   <div><h3>{title}</h3><ul className="guide-steps">{steps.map(step=><li key={step}>{step}</li>)}</ul>
   {note&&<p className="guide-note">{note}</p>}
   {detail&&<details className="guide-topic-detail"><summary>자세히 보기</summary><p>{detail}</p></details>}
   <div className="guide-actions">{actions.map(([label,fn])=><button key={label} className="ledger-control" onClick={fn}>{label}<ChevronRight size={15}/></button>)}</div></div>
  </section>)}</div>
  <details className="guide-extra"><summary><UserRound size={18}/>계정 및 화면 설정</summary><p>우측 상단 프로필에서 직업·시급, 화면 모드, 피드백과 로그아웃을 관리합니다.</p></details>
  {BADGES_ENABLED&&<details className="guide-extra"><summary>나의 뱃지</summary><p>기록 습관과 장부 관리 활동으로 뱃지를 모으세요. 프로필에서 획득 상태를 확인합니다.</p><button className="ledger-control" onClick={()=>navigate("badges")}>나의 뱃지 보기</button></details>}
  <details className="guide-extra"><summary>홈 화면에 추가</summary><p>운영 사이트에서 iOS Safari 공유 메뉴의 ‘홈 화면에 추가’, Android Chrome 메뉴의 ‘설치’ 또는 ‘홈 화면에 추가’를 선택하세요. {FIXTURE_BUILD?" 인큐베이터에서는 설치할 수 없습니다.":""}</p></details>
 </section>
}
