// Contextual acquisition copy uses only existing, supported ledger capabilities.
// Never describe a calculator result as a legal determination or imply v2 storage.
export const toolProfiles={
 'work-time':{title:'일한 시간, 나중에도 확인할 수 있게',copy:'출퇴근 시각과 실제 쉬었던 시간을 매번 남기면 근무표와 급여를 비교하기 수월합니다.',items:['출근·퇴근 시각','실제 무급 휴게시간'],links:[['/hourly-pay/','시급으로 임금 계산'],['/rights/rest-time-001/','휴게시간 확인']]},
 'weekly-holiday-pay':{title:'주휴수당, 한 주의 기록부터 확인하세요',copy:'근로계약의 소정근로일·시간과 실제 근무일을 구분해 두세요. 계산 예시와 실제 지급 요건을 비교할 자료가 됩니다.',items:['계약상 근무 일정','실제 출근일·근무시간'],links:[['/rights/weekly-holiday/','주휴수당 적용 요건'],['/work-time/','실제 근무시간 계산']]},
 'night-pay':{title:'밤에 일한 시간도 빠짐없이 기록하세요',copy:'자정을 넘긴 출퇴근과 실제 휴게시간을 남기고 급여명세서의 야간수당과 대조하세요.',items:['야간 출퇴근 시각','실제 휴게시간'],links:[['/work-time/','야간 근무시간 계산'],['/rights/','가산수당 적용 조건']]},
 'overtime-pay':{title:'더 일한 시간, 기억에만 맡기지 마세요',copy:'매일의 출퇴근과 휴게시간을 기록해 계약상 시간과 비교하세요. 실제 연장수당은 적용 조건을 따로 확인해야 합니다.',items:['근무일별 출퇴근','계약상 근무시간'],links:[['/work-time/','근무시간 계산'],['/rights/','연장근로 권리 가이드']]},
 'holiday-pay':{title:'쉬는 날 일했다면, 날짜부터 남기세요',copy:'계약상 휴일과 실제 근무일을 구분하고 근무시간을 남겨 급여명세서와 비교하세요. 주말이라고 자동으로 휴일수당이 적용되지는 않습니다.',items:['계약상 휴일·근무일','출퇴근·휴게시간'],links:[['/rights/','휴일근로 적용 조건'],['/hourly-pay/','기본 임금 계산']]},
 'net-pay':{title:'월급날, 예상 급여와 입금액을 비교하세요',copy:'매일 기록한 기본 임금과 실제 지급명세서를 나란히 확인하면 차이를 파악하는 데 도움이 됩니다.',items:['직업별 근무기록','급여명세서·입금 내역 별도 보관'],links:[['/withholding-tax/','3.3% 원천징수 확인'],['/social-insurance/','보험 공제 확인']]},
 'withholding-tax':{title:'공제된 금액과 일한 대가를 구분하세요',copy:'기록한 근무 임금과 지급명세서의 소득 유형·공제액을 대조하세요. 3.3% 공제만으로 근로자성이 결정되는 것은 아닙니다.',items:['일한 날짜·세전 임금','지급명세서 별도 보관'],links:[['/net-pay/','예상 실수령액 계산'],['/rights/withholding/','3.3% 신고와 근로자 권리']]},
 'social-insurance':{title:'보험료가 빠진 월급, 근무기록과 비교하세요',copy:'실제 근무시간과 기록 임금을 보관하고 가입 여부 및 산정 기준은 급여명세서나 공단에서 확인하세요.',items:['근무시간·기록 임금','보험 공제 기준 별도 확인'],links:[['/net-pay/','실수령액 계산'],['/rights/insurance/','사회보험 가입 조건']]}
}
const general={
 title:'내 권리는 내가 남긴 기록에서 시작합니다',copy:'근무일과 시간을 직접 정리하고 근로계약서·급여명세서·근무표 등과 함께 보관하세요.',items:['날짜·출퇴근·휴게시간','계약서·명세서 별도 보관'],links:[['/hourly-pay/','예상 기본 임금 계산'],['/work-time/','근무시간 계산']]
}
const categoryProfiles={
 '근로계약':{title:'일하기로 한 조건과 실제 근무를 함께 확인하세요',copy:'계약서 사본과 약속한 시급·근무 일정을 보관하고 실제 출퇴근 기록과 비교하세요.',items:['계약 조건 별도 보관','날짜·출퇴근·시급'],links:[['/hourly-pay/','시급·알바비 계산'],['/rights/minimum-wage/','최저임금 확인']]},
 '임금·수당':{title:'급여가 맞는지 확인할 기록을 남기세요',copy:'일한 날짜와 적용 시급을 기록하고 급여명세서 및 입금 내역과 비교하세요.',items:['근무일·근무시간·시급','명세서·입금 내역 별도 보관'],links:[['/hourly-pay/','기본 임금 계산'],['/weekly-holiday-pay/','주휴수당 계산']]},
 '근무시간·휴게':toolProfiles['work-time'],
 '사회보험·세금':toolProfiles['net-pay'],
 '퇴직·휴가':{title:'퇴직하거나 휴가를 확인할 때도 기록이 필요합니다',copy:'일한 기간과 근무일을 정리하고 근로계약서, 휴가 신청·승인 자료를 함께 보관하세요.',items:['근무 기간·실제 근무일','휴가·계약 자료 별도 보관'],links:[['/work-time/','근무시간 계산'],['/hourly-pay/','기본 임금 계산']]}
}
export function articleProfile(t){
 const subject=[t.id,t.topic,t.shortTitle].join(' ')
 if(/체불|미지급|wage-arrears/.test(subject))return {title:'월급이 밀렸다면, 근무기록을 정리해 두세요',copy:'언제 얼마나 일했는지와 약속한 임금을 정리하고 입금 내역·명세서·메시지를 별도로 보관하세요. 상담이나 사실 확인에 활용할 자료가 됩니다.',items:['근무일·시급·출퇴근','지급 약속·입금 내역 별도 보관'],links:[['/hourly-pay/','예상 기본 임금 계산'],['/rights/wage-arrears/','임금체불 대응 가이드']]}
 if(/주휴|weekly-holiday/.test(subject))return toolProfiles['weekly-holiday-pay']
 if(/야간|night-pay/.test(subject))return toolProfiles['night-pay']
 if(/연장|overtime/.test(subject))return toolProfiles['overtime-pay']
 if(/휴일근로|휴일수당|holiday-pay/.test(subject))return toolProfiles['holiday-pay']
 if(/원천징수|3\.3%|사업소득/.test(subject))return toolProfiles['withholding-tax']
 if(/보험|pension/.test(subject)&&t.category==='사회보험·세금')return toolProfiles['social-insurance']
 if(/최저임금|minimum-wage/.test(subject))return {title:'최저임금, 실제 근무시간으로 확인하세요',copy:'출퇴근과 실제 휴게시간, 적용 시급을 남겨 기본 임금을 계산하세요. 최저임금 판단에 포함되는 임금 범위는 별도로 확인해야 합니다.',items:['적용 시급·유급 근무시간','급여명세서 별도 보관'],links:[['/hourly-pay/','내 시급으로 계산'],['/work-time/','근무시간 계산']]}
 return categoryProfiles[t.category]||general
}
export const indexProfile=general
export const communityProfile={title:'질문할 때도 내 근무기록이 도움이 됩니다',copy:'근무일과 시급·실제 휴게시간을 먼저 정리해 보세요. 개인정보는 게시하지 않고 로그인 후 질문과 답변을 이용할 수 있습니다.',items:['내 근무기록 정리','관련 공식 자료 확인'],links:[['/rights/','권리 가이드 먼저 읽기'],['/hourly-pay/','예상 임금 계산']]}
