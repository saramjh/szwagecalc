// Minimum Wage Commission year-by-year final decisions, nominal KRW per hour.
// https://minimumwage.go.kr/minWage/policy/decisionMain.do
export const MINIMUM_WAGE = Object.freeze({2017:6470,2018:7530,2019:8350,2020:8590,2021:8720,2022:9160,2023:9620,2024:9860,2025:10030,2026:10320,2027:10700})
export function minimumWageForDate(date) {
  if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null
  const parsed=new Date(date+"T00:00:00Z")
  if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return null
  return MINIMUM_WAGE[Number(date.slice(0,4))]??null
}
export function minimumWage2027Notice(effectiveDate,now=new Date()){
  if(minimumWageForDate(effectiveDate)===null)return null
  const koreaDay=new Date(now.getTime()+9*3600000).toISOString().slice(0,10)
  if(koreaDay<"2026-08-05"||koreaDay>"2027-12-31"||effectiveDate>"2027-12-31")return null
  return effectiveDate<"2027-01-01"?"2027년 1월 1일부터 최저임금은 시간당 10,700원입니다. 실제 시급이 바뀌면 새 적용 시작일과 금액을 저장하세요.":"실제 시급의 적용 시작일을 확인하세요. 이미 저장한 이전 급여는 자동으로 변경하지 않아요."
}
