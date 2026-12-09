import React from 'react'
import {createRoot} from 'react-dom/client'
import AdvancedCalculator from '../../src/features/calculator/AdvancedCalculator'
import {validateCalculatorDraft,CALCULATOR_DRAFT_KEY} from '../../src/features/calculator/calculatorDraft'
const root=document.getElementById('advanced-calculator-root')
if(root){
 const kind=root.dataset.kind
 const carry=d=>{
  const draft=validateCalculatorDraft(d);if(!draft)return false
  try{
   const preview=document.documentElement.dataset.payrollPreview==='true'
   sessionStorage.setItem(preview?'sigub-preview-premium-draft':CALCULATOR_DRAFT_KEY,JSON.stringify(draft))
   location.assign(preview?'/demo/?from=payroll-tool#/calendar':'/');return true
  }catch{return false}
 }
 createRoot(root).render(<AdvancedCalculator kind={kind} standalone onCarry={carry}/>)
}
