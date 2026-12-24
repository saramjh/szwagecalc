import {recordPayFlow,validFixedAmount} from "./recordPayFlow"
const base={startTime:"09:00",endTime:"13:00",guideConfirmed:{start:"09:00",end:"13:00"},novice:true,guideInRecord:true,wageType:"hourly",appliedRate:0,rateStatus:"missing",hasRateSaver:true,hasPendingSaver:true,confirmedNoviceRest:null}
test("guide waits on confirmed clocks and offers neutral mode choice",()=>{
 expect(recordPayFlow({...base,guideConfirmed:{start:"09:00",end:null}}).guidePhase).toBe("time-end")
 expect(recordPayFlow(base)).toMatchObject({guidePhase:"pay-choice",modeChosen:null,needOnlyTime:true})
})
test("fixed pay does not request an hourly rate/rest, and advances only after amount confirmation",()=>{
 const fixed={...base,wageType:"daily",payChoice:"daily",fixedDailyWage:85000}
 expect(recordPayFlow(fixed).guidePhase).toBe("fixed-amount")
 expect(recordPayFlow({...fixed,fixedConfirmed:85000})).toMatchObject({guidePhase:"save",needOnlyTime:false})
 expect(validFixedAmount(100000001)).toBe(false)
 expect(validFixedAmount(1.5)).toBe(false)
})
test("registered hourly path and existing user defer without restarting onboarding",()=>{
 const hourly={...base,appliedRate:12000,rateStatus:"ready"}
 expect(recordPayFlow(hourly).guidePhase).toBe("rest-choice")
 expect(recordPayFlow({...hourly,confirmedNoviceRest:0})).toMatchObject({guidePhase:"save",needOnlyTime:false})
 expect(recordPayFlow({...base,novice:false,wagePreviewBlocked:"missing"})).toMatchObject({guidePhase:null,modeChosen:"hourly",needOnlyTime:true})
})
