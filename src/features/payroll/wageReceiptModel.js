import {confirmedReceipt} from './additionalPayments'
import {NOVICE_DEMO_FRAME} from "../../app/runtime"
import {koreaToday} from '../../utils/time'

// This feature is deliberately fixture-only until the real database migration,
// owner-scoped CAS and rollback have been independently validated.
export const reportJobName=job=>job?job.job_name+(job.is_deleted?' (종료된 직업)':''):'직업'
export const wageReceiptsEnabled=!NOVICE_DEMO_FRAME&&process.env.REACT_APP_SIGUB_FIXTURE==='1'&&process.env.REACT_APP_SIGUB_NOVICE_PREVIEW!=='1'&&process.env.REACT_APP_SIGUB_ACQUISITION_PREVIEW!=='1'
const max=1000000000
export const validWorkMonth=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m)
const won=n=>Number.isSafeInteger(n)&&n>=0&&n<=max
export const emptyWageLedger=()=>({version:1,target:null,receipts:[]})
export function normalizeWageLedger(value,today=koreaToday()){
 if(!value||value.version!==1||!(value.target===null||won(value.target))||!Array.isArray(value.receipts)||value.receipts.length>50)return null
 const receipts=[]
 for(const r of value.receipts){
  if(!r||!won(r.amount)||r.amount===0||!confirmedReceipt(r.date,today))return null
  receipts.push({date:r.date,amount:r.amount})
 }
 if(receipts.reduce((sum,r)=>sum+r.amount,0)>max)return null
 return {version:1,target:value.target,receipts}
}
export function readWageLedger(history,month,today=koreaToday()){
 if(!validWorkMonth(month)||(history!=null&&(typeof history!=='object'||Array.isArray(history))))return null
 if(!Object.hasOwn(history||{},month))return emptyWageLedger()
 return normalizeWageLedger(history[month],today)
}
export function wageLedgerTotals(ledger){
 const received=ledger.receipts.reduce((sum,r)=>sum+r.amount,0)
 return {received,remaining:ledger.target===null?null:Math.max(0,ledger.target-received),excess:ledger.target===null?null:Math.max(0,received-ledger.target)}
}
export function wageReceiptRows(jobs,bounds,today=koreaToday()){
 return jobs.flatMap(job=>Object.entries(job.wage_receipts||{}).flatMap(([workMonth,v])=>{
  const ledger=readWageLedger(job.wage_receipts,workMonth,today)
  return ledger?ledger.receipts.filter(r=>r.date>=bounds.start&&r.date<=bounds.end).map(r=>({...r,workMonth,jobId:job.id,jobName:reportJobName(job)})):[]
 })).sort((a,b)=>a.date.localeCompare(b.date)||a.workMonth.localeCompare(b.workMonth)||String(a.jobName).localeCompare(String(b.jobName)))
}
export function wageBalanceRows(jobs,bounds,today=koreaToday()){
 return jobs.flatMap(job=>Object.keys(job.wage_receipts||{}).filter(m=>m>=bounds.start.slice(0,7)&&m<=bounds.end.slice(0,7)).flatMap(workMonth=>{
  const ledger=readWageLedger(job.wage_receipts,workMonth,today)
  return ledger?[{workMonth,jobId:job.id,jobName:reportJobName(job),target:ledger.target,...wageLedgerTotals(ledger)}]:[]
 })).sort((a,b)=>a.workMonth.localeCompare(b.workMonth)||String(a.jobName).localeCompare(String(b.jobName)))
}
