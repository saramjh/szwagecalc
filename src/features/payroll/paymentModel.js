import {reportJobName} from "./wageReceiptModel"
import {paymentsForRecord,paymentTotals,paymentKinds} from './additionalPayments'
import {estimateNetPay} from './deductionEngine'
import {summarizePremiums,premiumBreakdown} from './premiumSnapshot'
export const money=n=>Number.isFinite(n)?n.toLocaleString('ko-KR')+'원':'미확인'
export const deductionLabels={incomeTax:'소득세',localTax:'지방소득세',pension:'국민연금',health:'건강보험',care:'장기요양보험',employment:'고용보험',other:'기타 공제'}
export const emptyDeductionPolicy=()=>({mode:'',family:1,children:0,withholdingPercent:100,secondary:false,insurance:{pension:{included:null},health:{included:null,careIncluded:null},employment:{included:null}}})
export function validDeductionPolicy(p){
 if(!p||!['','none','business','daily','employee','manual'].includes(p.mode)||!Number.isInteger(p.family)||p.family<1||p.family>11||!Number.isInteger(p.children)||p.children<0||p.children>=p.family||![80,100,120].includes(p.withholdingPercent)||typeof p.secondary!=='boolean'||(p.secondary&&(p.family!==1||p.children!==0)))return false
 return ['pension','health','employment'].every(k=>[true,false,null].includes(p.insurance?.[k]?.included))&&[true,false,null].includes(p.insurance?.health?.careIncluded)
}
const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000
export function buildPaymentEstimate({jobId,workMonth,input,recordedGross,actual=null}){
 if(!jobId||!/^\d{4}-(0[1-9]|1[0-2])$/.test(workMonth)||!amount(recordedGross)||(actual!==null&&!amount(actual)))return null
 const calc=estimateNetPay(input);if(calc.status!=='estimate')return null
 return {version:1,jobId,workMonth,recordedGross,input:JSON.parse(JSON.stringify(input)),...calc,actual}
}
export function readPaymentEstimate(p,jobId,month){
 if(p?.version!==1||p.jobId!==jobId||p.workMonth!==month)return null
 const fresh=buildPaymentEstimate(p)
 if(!fresh||fresh.net!==p.net||fresh.totalDeduction!==p.totalDeduction||fresh.gross!==p.gross||Object.keys(deductionLabels).some(k=>fresh.items[k]!==p.items?.[k]))return null
 return fresh
}
export function paymentRows(jobs,bounds){
 return jobs.flatMap(job=>Object.entries(job.payment_estimates||{}).flatMap(([month,p])=>{
  if(month<bounds.start.slice(0,7)||month>bounds.end.slice(0,7))return []
  const value=readPaymentEstimate(p,job.id,month)
  return value?[{...value,jobName:reportJobName(job)}]:[]
 })).sort((a,b)=>a.workMonth.localeCompare(b.workMonth)||a.jobName.localeCompare(b.jobName))
}
export function paymentGroups(rows,key){
 const result=new Map()
 for(const r of rows){const id=r[key],g=result.get(id)||{id,gross:0,net:0,actual:0,count:0,actualCount:0};g.gross+=r.gross;g.net+=r.net;g.count++;if(r.actual!==null){g.actual+=r.actual;g.actualCount++}result.set(id,g)}
 return [...result.values()].map(g=>({...g,actual:g.actualCount===g.count?g.actual:null}))
}
export function wageComposition(records,gross,weekly){
 const p=summarizePremiums(records),all=gross+weekly
 const extras=records.flatMap(paymentsForRecord)
 const unclassifiedExtras=records.filter(r=>!premiumBreakdown(r)).reduce((n,r)=>n+paymentTotals(paymentsForRecord(r)).total,0)
 const legacy=Math.max(0,gross-p.total-unclassifiedExtras)
 const entries=[['기본 근무급',p.base,'base'],['주휴수당 추정',weekly,'weekly'],['야간 가산',p.night,'night'],['연장 가산',p.overtime,'overtime'],['휴일 가산',p.holiday,'holiday'],...paymentKinds.map(([k,n])=>[n,extras.filter(x=>x.kind===k).reduce((v,x)=>v+x.amount,0),k]),['기존 기록 임금 (미분류)',legacy,'legacy']].filter(x=>x[1]>0)
 return {total:all,entries,classified:p.records,unclassified:p.unclassified}
}
