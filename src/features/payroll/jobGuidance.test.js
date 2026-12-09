import {guidedDraft,initialGuidance,missingJobFacts} from './jobGuidance'
import {emptyPremiumPolicy,validPremiumPolicy,appendPremiumPolicy} from './jobPremiumPolicy'
import {automaticPremium} from './automaticPremium'
const newPolicy=guidedDraft(emptyPremiumPolicy('2026-12-01'))
const facts={date:'2026-12-08',start:'18:00',end:'04:00',rate:12000,breakMinutes:0,paidBreak:false,prior:{priorDayMinutes:0,priorWeekOrdinaryMinutes:0,priorHolidayMinutes:0}}
test('five-plus and separate agreement are observations only; unknown can be saved',()=>{
 const p={...newPolicy,guidance:{...newPolicy.guidance,staff:'five-plus',agreement:'separate'}}
 expect(appendPremiumPolicy([],p)).toEqual([p]);expect(automaticPremium({...facts,policy:p})).toMatchObject({status:'pending',reason:'policy'})
})
test('confirmed coverage does not silently infer employment, week or holiday',()=>{
 const p={...newPolicy,coverage:'covered',confirmed:true}
 expect(validPremiumPolicy(p)).toBe(true)
 expect(automaticPremium({...facts,policy:p})).toMatchObject({status:'pending',reason:'employment'})
 p.guidance={...p.guidance,employmentKnown:true};expect(missingJobFacts(p)).toBe('week')
 p.guidance={...p.guidance,weekKnown:true};expect(missingJobFacts(p)).toBe('holiday')
 expect(automaticPremium({...facts,policy:p,holidayFact:'no'})).toMatchObject({status:'estimate',base:120000,nightPay:36000,overtimePay:12000})
})
test('older confirmed settings are not changed; invalid facts rejected',()=>{
 const p={...emptyPremiumPolicy('2026-12-01'),coverage:'covered',confirmed:true}
 expect(initialGuidance(p)).toMatchObject({employmentKnown:true,weekKnown:true,holidayKnown:true});expect(missingJobFacts(p)).toBeNull()
 expect(validPremiumPolicy({...p,guidance:{...newPolicy.guidance,staff:'guessed'}})).toBe(false)
})
