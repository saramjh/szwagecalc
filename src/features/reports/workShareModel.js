import {formatDurationMinutes} from "../../utils/formatDuration"

export const SHARE_WIDTH=1080,SHARE_HEIGHT=1350
export const SHARE_URL="https://sigub.kr/"
const safeCount=n=>Number.isSafeInteger(n)&&n>=0?n:0
// A strict allowlist: never pass records, job names, earnings, dates or account
// attributes to the image renderer or the native share payload.
export function buildWorkShareModel(stats){
 const o=stats.overallStats
 const start=Date.parse(stats.bounds.start+"T00:00:00Z"),end=Date.parse(stats.bounds.end+"T00:00:00Z")
 const days=Math.max(1,Math.round((end-start)/86400000)+1)
 const recordDays=Math.min(days,safeCount(o.uniqueWorkDays))
 const count=safeCount(o.totalRecords),missing=Math.min(count,safeCount(o.missingDurations))
 const minutes=Number.isFinite(o.totalHours)&&o.totalHours>=0?Math.round(o.totalHours*60):0
 return {periodDays:days,recordDays,recordCount:count,duration:count>missing?formatDurationMinutes(minutes):"—",missingDuration:missing>0,coverage:recordDays/days}
}
export function shareText(model){return "시급이요 · "+model.periodDays+"일 동안 "+model.recordDays+"일의 근무를 기록했습니다."}
