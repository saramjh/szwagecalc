import {parseHHmm} from "./time"

export function formatDurationMinutes(minutes){
 const m=Number.isFinite(minutes)?Math.max(0,Math.round(minutes)):0
 const h=Math.floor(m/60),rest=m%60
 return h ? h+"시간"+(rest?" "+rest+"분":"") : rest+"분"
}

// Full clock-span display used by daily records and monthly reports.
// Preserve historical display (including explicit zero minutes).
export function formatShiftDuration(startTime,endTime){
 const start=parseHHmm(startTime)
 let end=parseHHmm(endTime)
 if(!start||!end)return "0시간 0분"
 if(end.isBefore(start))end=end.add(1,"day")
 const minutes=end.diff(start,"minute"),hours=Math.floor(minutes/60)
 return (hours>0?hours+"시간 ":"")+(minutes%60)+"분"
}
