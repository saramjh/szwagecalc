// The edit session is one state machine, not a set of loosely synchronized fields.
// A review receipt is immutable; edits invalidate it and its selected records.
export const initialPendingReview=()=>({
 open:false,fields:{},ids:[],review:null,notice:"",activeId:null,confirmed:{},busy:false
})
export function pendingReviewReducer(state,action){
 const {type,id}=action
 if(state.busy&&!["reviewed","failed","committed","end"].includes(type))return state
 switch(type){
  case "open":return {...state,open:true}
  case "close":return initialPendingReview()
  case "activate":return {...state,activeId:id}
  case "edit":return {...state,activeId:id,fields:{...state.fields,[id]:{...state.fields[id],...action.value}},ids:state.ids.filter(x=>x!==id),confirmed:{...state.confirmed,[id]:undefined},review:null,notice:""}
  case "confirm":return {...state,confirmed:{...state.confirmed,[id]:action.value}}
  case "select":return {...state,ids:action.checked?[...new Set([...state.ids,id])]:state.ids.filter(x=>x!==id),review:null}
  case "start":return {...state,busy:true}
  case "reviewed":return {...state,review:action.review,notice:""}
  case "failed":return {...state,notice:action.notice,...(action.stale?{review:null,ids:[]}:null)}
  case "back":return {...state,review:null,notice:""}
  case "committed":return initialPendingReview()
  case "end":return {...state,busy:false}
  default:return state
 }
}
export function derivePendingReview(state,rows){
 const {open,fields,ids,review,activeId,confirmed}=state
 const singleFixed=rows.length===1&&fields[rows[0].id]?.kind==="fixed"
 const ready=rows.filter(r=>r.status==="ready"&&(singleFixed||ids.includes(r.id))).map(r=>r.id)
 const activeRow=rows.find(r=>r.id===activeId)
 const firstWithRate=rows.find(r=>r.rate)
 const field=activeRow&&fields[activeRow.id],value=activeRow&&confirmed[activeRow.id]
 let guideStage
 if(!open)guideStage="open"
 else if(review)guideStage="save"
 else if(field?.kind==="fixed"&&(activeRow.status!=="ready"||value!==field.amount))guideStage="fixed-amount"
 else if(field?.kind==="deduct"&&activeRow?.rate&&value!==field.minutes)guideStage="minutes"
 else if(ready.length)guideStage="preview"
 else if(activeRow?.status==="ready")guideStage="select"
 else if(activeRow?.rate)guideStage=field?.kind==="deduct"?"minutes":"deduction"
 else guideStage=firstWithRate?"rest":"unknown"
 return {singleFixed,ready,selected:ready.length,guideStage,firstWithRate}
}
