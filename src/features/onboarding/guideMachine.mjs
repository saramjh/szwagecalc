export const tourRoutes={"tour-calendar":"calendar","tour-payroll-nav":"calendar","tour-followup-entry":"calendar","tour-followup-review":"payroll","tour-followup-apply":"payroll","tour-followup-open":"payroll","tour-followup-return":"payroll","tour-payroll":"payroll","tour-payroll-stats":"payroll","tour-analytics":"analytics","tour-insights":"analytics","tour-done":"analytics"}
const stepSet=new Set(["start","home","time","saved","rate","date-gap","known-rest","conditions",...Object.keys(tourRoutes)])
export function initialGuide(seen){return {view:seen?"home":"start",scope:null,date:"",recordId:null,start:"",end:"",rate:"",effective:"",rest:"",weekly:"",mode:"initial",target:null,explicit:false,followupDate:null,followupJobId:null,confirmUnknown:false,notice:"",review:false}}
export function restoreGuide(value,seen,route){
 if(!value||!stepSet.has(value.view)||value.view==="home"||(value.scope&&value.scope.route!==route))return initialGuide(seen)
 return {...initialGuide(false),...value,target:tourRoutes[value.view]===route?null:tourRoutes[value.view]||null}
}
export function guideMove(g,a){
 if(g.target&&a.type!=="arrived"&&a.type!=="finish")return g
 switch(a.type){
  case "field":return {...g,[a.field]:a.value,confirmUnknown:false,notice:"",review:false}
  case "question-review":return {...g,review:true,confirmUnknown:false,notice:""}
  case "cancel-review":return {...g,confirmUnknown:false,
    notice:a.reason||"",review:a.reason?false:g.review}
  case "save-failed":return {...g,notice:a.reason||"저장하지 못했어요. 입력은 남겨뒀어요. 다시 시도해 주세요.",review:true}
  case "time":return {...g,view:"time",scope:null,date:a.date,recordId:null,start:"",end:"",mode:a.mode||"initial",notice:"",confirmUnknown:false,review:false}
  case "time-saved":return {...g,view:"saved",recordId:a.id,notice:""}
  case "invalid-time":return {...g,notice:a.reason}
  case "open-question":return {...g,view:a.question,scope:a.scope||null,rate:String(a.amount??""),effective:a.date||"",rest:a.rest??"",weekly:a.weekly||"",notice:"",confirmUnknown:false,review:false}
  case "rate-back":return {...g,view:"rate",scope:null,rate:String(a.amount??""),effective:a.date||"",review:false,notice:"",confirmUnknown:false}
  case "unknown-confirm":return {...g,confirmUnknown:true,notice:""}
  case "question-done":
    if(g.scope?.resume)return {...g,view:g.scope.resume,scope:null,target:tourRoutes[g.scope.resume],rate:"",effective:"",rest:"",weekly:"",confirmUnknown:false,review:false,notice:a.notice||""}
    if(g.scope)return {...g,view:"home",scope:null,rate:"",effective:"",rest:"",weekly:"",confirmUnknown:false,review:false,notice:a.notice||""}
    return {...g,view:"known-rest",scope:null,rate:"",effective:"",restEffective:a.restEffective,rest:a.rest??"",weekly:"",confirmUnknown:false,review:false,notice:a.notice||""}
  case "guide":return {...g,view:a.view,scope:null,target:tourRoutes[a.view],followupDate:a.followupDate??g.followupDate,followupJobId:a.followupJobId??g.followupJobId,notice:"",confirmUnknown:false,review:false}
  case "route":return {...g,target:a.route}
  case "arrived":return {...g,target:null}
  case "back":return {...g,view:a.view,notice:"",confirmUnknown:false,review:false}
  case "abandon-scope":return {...initialGuide(true)}
  case "finish":return {...initialGuide(true),target:a.route||"calendar"}
  case "reopen":return {...initialGuide(false),view:tourRoutes[a.view]?a.view:"tour-calendar",target:tourRoutes[a.view]||"calendar",explicit:true}
  default:return g
 }
}
