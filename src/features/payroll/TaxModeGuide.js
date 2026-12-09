import React from 'react'
export const taxOptions=[['','잘 모르겠어요 · 나중에 확인'],['none','세금을 떼지 않는다고 확인했어요'],['business','사업소득 (3.3% 원천징수)으로 신고'],['daily','일용근로소득으로 신고'],['employee','일반 근로소득으로 신고'],['manual','명세서에 적힌 세금 직접 입력']]
export default function TaxModeGuide({mode}){
 return <div className="tax-mode-guide"><p className="shift-hint">급여명세서나 지급명세서에 표시된 소득 종류를 선택하세요. 일급을 받는다고 모두 일용근로소득인 것은 아니고, 3.3%를 뗀다고 근로자 여부가 결정되는 것도 아니에요.</p>
 {!mode&&<p className="shift-hint">모르면 지금은 선택하지 않아도 돼요. 근무급과 추가 지급액은 계속 기록할 수 있고, 실수령액만 확인 전으로 남습니다.</p>}
 <details className="guide-advanced"><summary>어디서 확인할 수 있나요?</summary><p className="shift-hint">급여명세서의 소득세·지방소득세 항목, 원천징수영수증 또는 지급명세서를 확인하세요. 구분하기 어렵다면 지급하는 곳에 어떤 소득으로 신고하는지 물어보세요. 이미 공제된 세금 금액을 알고 있다면 직접 입력할 수 있어요.</p><a className="guide-link" href="/rights/contract/" target="_blank" rel="noreferrer">근로계약서 확인 방법</a></details>
 </div>
}
