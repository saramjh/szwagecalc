import {koreaToday} from "../../utils/time"

export const paymentKinds=[['meal','식대'],['bonus','보너스·격려금'],['transport','교통비'],['tip','팁'],['performance','성과급'],['other','기타']]
export const paymentName=p=>p.kind==='other'?p.label||'기타':paymentKinds.find(([k])=>k===p.kind)?.[1]||'기타'
export const defaultMeal=amount=>({kind:'meal',amount:String(amount||''),receivedDate:'',label:''})
// Explicit per-work-record defaults, not monthly/occasional entitlements.
export function validRecurringPayments(rows,meal=0){
 if(rows===undefined)return true
 if(!Array.isArray(rows)||rows.length>12)return false
 let total=meal;const names=new Set()
 for(const r of rows){
  if(!r||r.kind==='meal'||!paymentKinds.some(([k])=>k===r.kind)||!Number.isSafeInteger(r.amount)||r.amount<=0||r.amount>1000000000||typeof r.label!=='string'||r.label.length>80||r.label!==r.label.trim()||(r.kind==='other'?!r.label:r.label!=='')||Object.hasOwn(r,'receivedDate'))return false
  const key=r.kind+':'+r.label
  if(names.has(key))return false
  names.add(key);total+=r.amount
 }
 return total<=1000000000
}
export function recurringPaymentDrafts(policy,incomeOnly=false){
 if(incomeOnly||!policy)return [defaultMeal(0)]
 const meal=policy.mealDefault||0,items=policy.recurringPayments
 return [defaultMeal(meal),...(validRecurringPayments(items,meal)?items||[]:[]).map(p=>({...p,amount:String(p.amount),receivedDate:''}))]
}
const dateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d
export function normalizeAdditionalPayments(rows,{today=koreaToday(),allowFuture=false}={}){
 if(!Array.isArray(rows)||rows.length>50)return null
 const out=[]
 for(const row of rows){
  if(!row||!paymentKinds.some(([k])=>k===row.kind))return null
  const amount=Number(row.amount||0)
  if(!Number.isSafeInteger(amount)||amount<0||amount>1000000000)return null
  if(!amount)continue
  const receivedDate=row.receivedDate||null,label=String(row.label||'').trim()
  if((receivedDate!==null&&(!dateOk(receivedDate)||(!allowFuture&&receivedDate>today)))||label.length>80||(row.kind==='other'&&!label))return null
  out.push({kind:row.kind,amount,receivedDate,label:row.kind==='other'?label:''})
 }
 if(out.reduce((n,p)=>n+p.amount,0)>1000000000)return null
 return out
}
export function paymentsForRecord(record){
 if(Array.isArray(record?.additional_payments))return normalizeAdditionalPayments(record.additional_payments,{allowFuture:true})||[]
 return Number(record?.meal_allowance)>0?[{kind:'meal',amount:Number(record.meal_allowance),receivedDate:null,label:''}]:[]
}
export const confirmedReceipt=(date,today=koreaToday())=>dateOk(date)&&date<=today
export const receiptLabel=p=>confirmedReceipt(p.receivedDate)?p.receivedDate+" 수령":p.receivedDate?"수령일 확인 필요":"수령일 미기록"
export function paymentTotals(rows,today=koreaToday()){
 return (rows||[]).reduce((t,p)=>({total:t.total+Number(p.amount),meal:t.meal+(p.kind==='meal'?Number(p.amount):0),received:t.received+(confirmedReceipt(p.receivedDate,today)?Number(p.amount):0)}),{total:0,meal:0,received:0})
}
export const extraBeyondMeal=r=>Array.isArray(r?.additional_payments)?paymentTotals(paymentsForRecord(r)).total-Number(r.meal_allowance||0):0
export function receiptRows(records,start,end,today=koreaToday()){
 return records.flatMap(r=>paymentsForRecord(r).filter(p=>confirmedReceipt(p.receivedDate,today)&&p.receivedDate>=start&&p.receivedDate<=end).map(p=>({...p,recordId:r.id,jobId:r.job_id,earnedDate:r.date})))
}
