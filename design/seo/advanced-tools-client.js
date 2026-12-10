import React from 'react'
import {createRoot} from 'react-dom/client'
import AdvancedCalculator from '../../src/features/calculator/AdvancedCalculator'
import {validateCalculatorDraft} from '../../src/features/calculator/calculatorDraft'
const root=document.getElementById('advanced-calculator-root')
if(root){
 const kind=root.dataset.kind
 const carry=d=>{
  const draft=validateCalculatorDraft(d);if(!draft)return false
  try{
   // New premium persistence is not enabled on live accounts in this release.
   sessionStorage.setItem('sigub-preview-premium-draft',JSON.stringify(draft))
   location.assign('/demo/?from=payroll-tool#/calendar');return true
  }catch{return false}
 }
 createRoot(root).render(<AdvancedCalculator kind={kind} standalone onCarry={carry}/>)
}
