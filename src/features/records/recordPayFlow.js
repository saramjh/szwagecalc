import {parseHHmm,getShiftDurationMinutes} from "../../utils/time"
export const validFixedAmount=value=>Number.isSafeInteger(value)&&value>0&&value<=100000000
// This model is intentionally independent of contract/employment classification.
export function recordPayFlow(input){
 const {startTime,endTime,guideConfirmed,payChoice,wageType,appliedRate,novice,guideInRecord,incomeOnly,recordToEdit,imported,rateStatus,rateFormOpen,hasRateSaver,hasPendingSaver,confirmedNoviceRest,wagePreviewBlocked,fixedDailyWage,fixedConfirmed,noviceRestChoice}=input
 const duration=getShiftDurationMinutes(startTime,endTime)
 const validDuration=Number.isFinite(duration)&&duration>0
 const hasRate=appliedRate>0
 const modeChosen=novice?(payChoice||(wageType==="hourly"&&hasRate?"hourly":null)):wageType
 const guidedEditor=Boolean(guideInRecord&&novice&&!incomeOnly)
 const startConfirmed=Boolean(parseHHmm(startTime)&&guideConfirmed.start===startTime)
 const endConfirmed=Boolean(parseHHmm(endTime)&&guideConfirmed.end===endTime)
 const guideReady=guidedEditor&&validDuration&&startConfirmed&&endConfirmed
 const timeStage=startConfirmed?"end":"start"
 const canEnterRate=novice&&wageType==="hourly"&&rateStatus==="missing"&&hasRateSaver
 const rateEntryOpen=novice&&wageType==="hourly"&&rateFormOpen&&!hasRate
 const validFixed=validFixedAmount(fixedDailyWage)
 const missingNovice=novice&&(!modeChosen||(wageType==="hourly"&&confirmedNoviceRest===null)||Boolean(wagePreviewBlocked))
 const missingExisting=!novice&&!recordToEdit&&!incomeOnly&&!imported&&hasPendingSaver&&validDuration&&Boolean(wagePreviewBlocked)&&rateStatus!=="loading"
 const needOnlyTime=missingNovice||missingExisting
 let guidePhase=null
 if(guidedEditor){
  if(!guideReady)guidePhase="time-"+timeStage
  else if(!modeChosen)guidePhase="pay-choice"
  else if(wageType==="daily")guidePhase=!validFixed||fixedConfirmed!==fixedDailyWage?"fixed-amount":"save"
  else if(rateEntryOpen)guidePhase="rate-entry"
  else if(canEnterRate)guidePhase="rate-choice"
  else if(hasRate&&confirmedNoviceRest===null)guidePhase=noviceRestChoice==="actual"?"rest-minutes":"rest-choice"
  else guidePhase="save"
 }
 return {duration,validDuration,modeChosen,guidedEditor,guideReady,timeStage,hasRate,canEnterRate,rateEntryOpen,validFixed,needOnlyTime,guidePhase}
}
