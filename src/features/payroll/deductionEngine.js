import {policyForMonth} from './policyRegistry'
import {estimateEmployeeTax} from './employeeTax'
const validAmount=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000000
const floor10=v=>Math.floor(v/10)*10
const clamp=(v,[lo,hi])=>Math.max(lo,Math.min(hi,v))
const pending=reason=>({status:'needs-input',reason,net:null})
const zeroInsurance={pension:0,health:0,care:0,employment:0}
// One payer, one actual payment group. No inferred tax classification or coverage.
export function estimateTax({mode,gross,taxable,dailyTaxable,incomeTax,localTax,confirmed,month,family,children,withholdingPercent,secondary}){
 if(!confirmed||!validAmount(gross))return pending('payment-context')
 if(mode==='none')return {status:'estimate',incomeTax:0,localTax:0}
 if(mode==='business'){
  if(!validAmount(taxable)||taxable>gross)return pending('taxable')
  // Only confirmed resident personal-service withholding (post-2024-07); no small-tax exemption.
  const income=floor10(taxable*3/100)
  return {status:'estimate',incomeTax:income,localTax:floor10(income/10)}
 }
 if(mode==='daily'){
  if(!Array.isArray(dailyTaxable)||!dailyTaxable.length||dailyTaxable.length>366||!dailyTaxable.every(validAmount)||dailyTaxable.reduce((a,b)=>a+b,0)>gross)return pending('daily-taxable')
  const raw=dailyTaxable.reduce((sum,v)=>sum+Math.max(0,v-150000)*27/1000,0)
  const income=raw<1000?0:floor10(raw)
  return {status:'estimate',incomeTax:income,localTax:floor10(income/10)}
 }
 // Regular employee: wait for the versioned official simplified withholding table.
 // Until then only the payer-confirmed tax amounts are accepted; do not guess a percentage.
 if(mode==='employee'){
  if(!validAmount(taxable)||taxable>gross)return pending('taxable')
  const estimated=estimateEmployeeTax({month,taxable,family,children,withholdingPercent,secondary})
  return estimated?{status:'estimate',...estimated}:pending('employee-table')
 }
 if(mode==='manual')return validAmount(incomeTax)&&validAmount(localTax)?{status:'estimate',incomeTax,localTax}:pending('confirmed-tax')
 return pending('tax-mode')
}
export function estimateInsurance({month,insurance,confirmed}){
 if(!confirmed||!insurance)return pending('coverage')
 const policy=policyForMonth(month);if(!policy)return pending('policy-period')
 const result={...zeroInsurance}
 for(const key of ['pension','health','employment']){
  const item=insurance[key]
  if(item?.included===false)continue
  if(item?.included!==true||!validAmount(item.assessedBase)||item.assessedBase===0)return pending('coverage-'+key)
  const base=item.assessedBase
  if(key==='pension'){
   if(!policy.pensionCap||base%1000!==0||base<policy.pensionCap[0]||base>policy.pensionCap[1])return pending('pension-base-or-cap')
   result.pension=Math.round(base*policy.pensionRate/10000)
  }else if(key==='health'){
   if(!policy.healthTotalCap)return pending('health-cap')
   result.health=Math.round(clamp(base*policy.healthRate/10000,policy.healthTotalCap)/2)
   // Separately confirmed exemption, not inferred from insurance enrolment.
   if(item.careIncluded===true)result.care=Math.round(result.health*policy.careRate/10000)
   else if(item.careIncluded!==false)return pending('care-coverage')
  }else{
   if(policy.employmentRate==null)return pending('employment-policy')
   result.employment=Math.round(base*policy.employmentRate/10000)
  }
 }
 return {status:'estimate',policyId:policy.id,...result}
}
export function estimateNetPay(input){
 if(!validAmount(input?.gross)||!validAmount(input?.otherDeduction))return pending('amounts')
 const tax=estimateTax(input);if(tax.status!=='estimate')return tax
 if(input.mode==='business'&&Object.values(input.insurance||{}).some(x=>x?.included===true))return pending('business-coverage')
 const insurance=estimateInsurance(input);if(insurance.status!=='estimate')return insurance
 const items={incomeTax:tax.incomeTax,localTax:tax.localTax,pension:insurance.pension,health:insurance.health,care:insurance.care,employment:insurance.employment,other:input.otherDeduction}
 const totalDeduction=Object.values(items).reduce((a,b)=>a+b,0)
 if(totalDeduction>input.gross)return pending('deductions-exceed-gross')
 return {status:'estimate',policyId:insurance.policyId,gross:input.gross,items,totalDeduction,net:input.gross-totalDeduction,rounding:'tax_payment_floor_10_insurance_nearest_won_estimate'}
}
