import table from './nts20260301.json'
export const EMPLOYEE_TAX_TABLE={source:table.source,sha256:table.sha256,effective:table.effective,verifiedThrough:table.verifiedThrough}
export function estimateEmployeeTax({month,taxable,family,children,withholdingPercent,secondary=false}){
 if(!/^2026-(0[3-9]|1[0-2])$/.test(month||'')||!Number.isSafeInteger(taxable)||taxable<770000||taxable>=10000000)return null
 if(!Number.isInteger(family)||family<1||family>11||!Number.isInteger(children)||children<0||children>=family||![80,100,120].includes(withholdingPercent)||typeof secondary!=='boolean')return null
 if(secondary&&(family!==1||children!==0))return null
 const row=table.rows.find(r=>taxable>=r[0]&&taxable<r[1]);if(!row)return null
 const childCredit=children===0?0:children===1?20830:45830+Math.max(0,children-2)*33330
 const base=Math.max(0,row[1+family]-childCredit)
 const raw=base*withholdingPercent/100
 // Do not guess low-tax threshold interaction: leave ambiguous 1–999 won to manual.
 if(raw>0&&raw<1000)return null
 const incomeTax=Math.floor(raw/10)*10
 return {incomeTax,localTax:Math.floor(incomeTax/100)*10,tableId:'nts-20260301',basisAmount:row[1+family],childCredit}
}
