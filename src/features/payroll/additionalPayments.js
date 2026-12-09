export const paymentKinds=[['meal','식대'],['bonus','보너스·격려금'],['transport','교통비'],['tip','팁'],['performance','성과급'],['other','기타']]
export const paymentName=p=>p.kind==='other'?p.label||'기타':paymentKinds.find(([k])=>k===p.kind)?.[1]||'기타'
export const defaultMeal=amount=>({kind:'meal',amount:String(amount||''),receivedDate:'',label:''})
const dateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d
export function normalizeAdditionalPayments(rows){
 if(!Array.isArray(rows)||rows.length>50)return null
 const out=[]
 for(const row of rows){
  if(!row||!paymentKinds.some(([k])=>k===row.kind))return null
  const amount=Number(row.amount||0)
  if(!Number.isSafeInteger(amount)||amount<0||amount>1000000000)return null
  if(!amount)continue
  const receivedDate=row.receivedDate||null,label=String(row.label||'').trim()
  if((receivedDate!==null&&!dateOk(receivedDate))||label.length>80||(row.kind==='other'&&!label))return null
  out.push({kind:row.kind,amount,receivedDate,label:row.kind==='other'?label:''})
 }
 if(out.reduce((n,p)=>n+p.amount,0)>1000000000)return null
 return out
}
export function paymentsForRecord(record){
 if(Array.isArray(record?.additional_payments))return normalizeAdditionalPayments(record.additional_payments)||[]
 return Number(record?.meal_allowance)>0?[{kind:'meal',amount:Number(record.meal_allowance),receivedDate:null,label:''}]:[]
}
export function paymentTotals(rows){
 return (rows||[]).reduce((t,p)=>({total:t.total+Number(p.amount),meal:t.meal+(p.kind==='meal'?Number(p.amount):0),received:t.received+(p.receivedDate?Number(p.amount):0)}),{total:0,meal:0,received:0})
}
export const extraBeyondMeal=r=>Array.isArray(r?.additional_payments)?paymentTotals(paymentsForRecord(r)).total-Number(r.meal_allowance||0):0
export function receiptRows(records,start,end){
 return records.flatMap(r=>paymentsForRecord(r).filter(p=>p.receivedDate&&p.receivedDate>=start&&p.receivedDate<=end).map(p=>({...p,recordId:r.id,jobId:r.job_id,earnedDate:r.date})))
}
