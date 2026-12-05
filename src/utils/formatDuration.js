export function formatDurationMinutes(minutes){
 const m=Number.isFinite(minutes)?Math.max(0,Math.round(minutes)):0
 const h=Math.floor(m/60),rest=m%60
 return h ? h+"시간"+(rest?" "+rest+"분":"") : rest+"분"
}
