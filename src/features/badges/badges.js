import dayjs from "dayjs"
import {getShiftDurationMinutes} from "../../utils/time"
import {koreaToday} from "../../utils/statistics"

const item=(id,group,title,description,metric,target,mark)=>({id,group,title,description,metric,target,mark})
export const BADGES=[
 item("first","기록의 시작","첫 기록","첫 근무기록 남기기","records",1,"01"),
 item("records-10","기록의 시작","작은 장부","근무기록 10건","records",10,"10"),
 item("records-30","기록의 시작","나의 장부","근무기록 30건","records",30,"30"),
 item("records-100","기록의 시작","기록의 축적","근무기록 100건","records",100,"100"),
 item("days-7","꾸준한 관리","일곱 번의 기록일","서로 다른 근무일 7일 기록","days",7,"07"),
 item("weeks-4","꾸준한 관리","한 달의 습관","4주 연속 근무일 기록 · 주마다 1일 이상","weeks",4,"04"),
 item("months-3","꾸준한 관리","차곡차곡","3개월 연속 근무일 기록 · 월마다 1일 이상","months",3,"03"),
 item("clock-10","꾸준한 관리","시간을 남기다","출퇴근 시각이 유효한 기록 10건","clock",10,"10"),
 item("report","나를 위한 관리","월급 확인","월급 확인 페이지 열기","report",1,"receipt"),
 item("analytics","나를 위한 관리","나의 패턴","통계 분석 페이지 열기","analytics",1,"chart"),
 item("rights","나를 위한 관리","권리 알아보기","권리 가이드 열기","rights",1,"book")
]
function longest(keys,unit){
 let best=0,run=0,prev=null
 for(const k of [...keys].sort()){
  run=prev&&dayjs(prev).add(1,unit).format("YYYY-MM-DD")===k?run+1:1
  best=Math.max(best,run);prev=k
 }
 return best
}
export function badgeMetrics(records,today=koreaToday()){
 const seen=new Set(),days=new Set(),weeks=new Set(),months=new Set();let count=0,clock=0
 for(const r of records){
  if(!r.id||seen.has(r.id)||r.is_unexcused_absence||typeof r.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!dayjs(r.date).isValid()||dayjs(r.date).format("YYYY-MM-DD")!==r.date||r.date>today)continue
  seen.add(r.id);count++;days.add(r.date)
  // Monday-based weeks, independent of locale week-start settings.
  const d=dayjs(r.date);weeks.add(d.subtract((d.day()+6)%7,"day").format("YYYY-MM-DD"))
  months.add(d.startOf("month").format("YYYY-MM-DD"))
  if(getShiftDurationMinutes(r.start_time,r.end_time)>0)clock++
 }
 return {records:count,days:days.size,weeks:longest(weeks,"week"),months:longest(months,"month"),clock}
}
export function unlockBadges(metrics,earned={},now=koreaToday()){
 const result={...earned}
 for(const b of BADGES)if(!result[b.id]&&(metrics[b.metric]||0)>=b.target)result[b.id]=now
 return result
}
export async function fetchBadgeRecords(client,userId,today=koreaToday()){
 const records=[],size=500
 for(let offset=0;offset<50000;offset+=size){
  const {data,error}=await client.from("work_records").select("id,date,start_time,end_time,is_unexcused_absence").eq("user_id",userId).lte("date",today).order("id").range(offset,offset+size-1)
  if(error||!Array.isArray(data))throw Error("기록을 불러오지 못했습니다.")
  records.push(...data)
  if(data.length<size)return records
 }
 throw Error("조회 가능한 기록 범위를 초과했습니다.")
}
