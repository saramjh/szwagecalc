import {suggestPriorWorkContext,workWeekStart,inspectPriorWorkContext,queryPriorWorkRecords,savedContextReview,reviewSavedContexts} from './priorWorkContext'
import {emptyPremiumPolicy} from './jobPremiumPolicy'
import {buildRecord} from '../records/recordModel'
import {automaticPremium} from './automaticPremium'
import {createFixtureClient} from '../../testing/fixtureClient'
const policy={...emptyPremiumPolicy('2026-11-01'),coverage:'covered',confirmed:true,night:true,overtime:true}
const row={id:'a',job_id:'j',date:'2026-12-07',start_time:'09:00',end_time:'17:00',calculation_snapshot:{version:1,basis_date:'2026-12-07',clock_minutes:480,estimated_break_minutes:0}}
const input={rows:[row],history:[policy],date:'2026-12-08',start:'18:00',end:'22:00',jobId:'j'}
test('confirmed Monday-start history, same-day earlier record',()=>{expect(workWeekStart(input.date,1)).toBe('2026-12-07');expect(suggestPriorWorkContext({...input,rows:[row,{...row,id:'b',date:input.date,calculation_snapshot:{...row.calculation_snapshot,basis_date:input.date}}]})).toEqual({priorDayMinutes:480,priorWeekOrdinaryMinutes:960,priorHolidayMinutes:0})})
test('ambiguous breaks, week-boundary overnight and overlapping shifts fail closed',()=>{expect(suggestPriorWorkContext({...input,rows:[{...row,calculation_snapshot:null}]})).toBeNull();expect(suggestPriorWorkContext({...input,date:'2026-12-13',end:'04:00'})).toBeNull();expect(suggestPriorWorkContext({...input,end:'04:00'})).toMatchObject({priorWeekOrdinaryMinutes:480});expect(suggestPriorWorkContext({...input,rows:[row,{...row,id:'b'}]})).toBeNull()})
test('policy change inside week needs manual review',()=>expect(suggestPriorWorkContext({...input,history:[{...policy,effectiveDate:input.date}]})).toBeNull())
test('same-day holiday override with ambiguous earlier record is not auto-attributed',()=>{
 const earlier={...row,date:input.date,calculation_snapshot:{...row.calculation_snapshot,basis_date:input.date}}
 expect(suggestPriorWorkContext({...input,rows:[earlier],holidayFact:'yes'})).toBeNull()
 expect(suggestPriorWorkContext({...input,rows:[earlier],holidayFact:'no'})).toMatchObject({priorDayMinutes:480,priorWeekOrdinaryMinutes:480})
})

test("policy revision rejects prior records with different or unknown revision",()=>{
 const revised={...policy,policyRevision:1}
 expect(suggestPriorWorkContext({...input,history:[policy,revised]})).toBeNull()
 expect(suggestPriorWorkContext({...input,history:[policy,revised],rows:[]})).toMatchObject({priorDayMinutes:0,priorWeekOrdinaryMinutes:0})
})

const check=patch=>inspectPriorWorkContext({...input,rows:[],...patch})
const mk=(date,start,end,p=policy,prior={priorDayMinutes:0,priorWeekOrdinaryMinutes:0,priorHolidayMinutes:0},agreedMinutes)=>{
 const result=automaticPremium({policy:p,date,start,end,rate:12000,breakMinutes:0,paidBreak:false,breaks:[],prior,agreedMinutes})
 const built=buildRecord({userId:'u',selectedJobId:'j',recordDate:date,startTime:start,endTime:end,effectiveStart:start,effectiveEnd:end,calculationJob:{break_time_enabled:false},appliedRate:12000,wageType:'hourly',mealAllowance:0,notes:'',preserveWage:false,premiumInputs:result.inputs})
 if(!built.record?.calculation_snapshot?.premium)throw Error('invalid fixture')
 return {...built.record,id:date+start}
}
test('next-day overlap and exact adjacent clocks are distinguished',()=>{
 const later={...row,date:'2026-12-09',start_time:'03:00',end_time:'08:00'}
 expect(check({end:'04:00',rows:[later]})).toEqual({prior:null,reason:'overlap'})
 expect(check({end:'04:00',rows:[{...later,start_time:'04:00'}]}).prior).toEqual({priorDayMinutes:0,priorWeekOrdinaryMinutes:0,priorHolidayMinutes:0})
 expect(check({rows:[{...later,date:input.date,start_time:'21:00',end_time:'23:00'}]}).reason).toBe('overlap')
 expect(check({rows:[{...later,date:input.date,start_time:'22:00',end_time:'23:00'}]}).prior).not.toBeNull()
 expect(check({end:'04:00',rows:[{...later,income_only:true}]}).prior).not.toBeNull()
})
test('exact midnight does not cross the week while minutes after midnight do',()=>{
 const sunday={date:'2026-12-13',start:'20:00'}
 expect(check({...sunday,end:'00:00'}).prior).not.toBeNull()
 expect(check({...sunday,end:'00:01'}).reason).toBe('boundary')
 expect(check({end:'04:00',history:[policy,{...policy,effectiveDate:'2026-12-09'}]}).reason).toBe('boundary')
 expect(check({end:'04:00',history:[{...policy,holidayDays:[3]}]}).reason).toBe('boundary')
 expect(check({end:'04:00',holidayFact:'yes'}).reason).toBe('boundary')
})
test('previous overnight is counted only with verified evidence and no spillover ambiguity',()=>{
 const night=mk('2026-12-07','18:00','04:00')
 expect(check({date:'2026-12-09',rows:[night]}).prior).toMatchObject({priorWeekOrdinaryMinutes:480})
 expect(check({date:'2026-12-08',rows:[night]}).reason).toBe('boundary')
 expect(check({date:'2026-12-08',start:'03:00',end:'07:00',rows:[night]}).reason).toBe('overlap')
 const other=mk('2026-12-08','09:00','12:00')
 expect(check({date:'2026-12-09',rows:[night,other]}).reason).toBe('boundary')
 expect(check({date:'2026-12-09',rows:[{...night,calculation_snapshot:null}]}).reason).toBe('boundary')
})
test('verified variable part-time agreement is used per prior day, not inferred from clock span',()=>{
 const part={...policy,employment:'part-time',schedule:'variable'}
 const previous=mk('2026-12-07','09:00','15:00',part,undefined,240)
 expect(check({history:[part],rows:[previous],agreedMinutes:180}).prior).toMatchObject({priorWeekOrdinaryMinutes:240})
 const sameDay=mk(input.date,'09:00','12:00',part,undefined,180)
 expect(check({history:[part],rows:[sameDay],agreedMinutes:180}).prior).toMatchObject({priorDayMinutes:180,priorWeekOrdinaryMinutes:180})
 expect(check({history:[part],rows:[sameDay],agreedMinutes:240}).reason).toBe('schedule')
 expect(check({history:[part],rows:[row],agreedMinutes:180}).reason).toBe('prior')
 expect(check({history:[part],rows:[],agreedMinutes:180,end:'04:00'}).reason).toBe('boundary')
})
test('verified prior holiday work is not ordinary time in this estimate; unknown holiday record stays pending',()=>{
 const holiday={...policy,holidayDays:[1]}
 const prev=mk('2026-12-07','09:00','17:00',holiday)
 expect(check({history:[holiday],rows:[prev]}).prior).toMatchObject({priorWeekOrdinaryMinutes:0})
 expect(check({history:[holiday],rows:[row]}).reason).toBe('prior')
})
test('stored downstream calculation flagged after backdated edit without modifying stored amounts',()=>{
 const saved=mk(input.date,'18:00','22:00'),before=JSON.stringify(saved)
 expect(savedContextReview(saved,policy,check({}))).toBeNull()
 const early=mk(input.date,'09:00','17:00')
 const reviews=reviewSavedContexts([saved],[early,saved],[{id:'j',premium_policy_history:[policy]}])
 expect(reviews.get(saved.id)).toBe('changed')
 expect(JSON.stringify(saved)).toBe(before)
 expect(reviewSavedContexts([saved],[saved],[{id:'j',premium_policy_history:[policy]}]).size).toBe(0)
 expect(reviewSavedContexts([saved],[saved],[{id:'j',premium_policy_history:[policy,{...policy,policyRevision:1}]}]).get(saved.id)).toBe('unverified')
})
test('prior query includes next day, previous week boundary and owner/job scope',async()=>{
 const client=createFixtureClient('payroll-auto'),userId='incubator-user'
 await client.from('work_records').insert([{user_id:userId,job_id:'job-shop',date:'2026-12-06',id:'before'},{user_id:userId,job_id:'job-shop',date:'2026-12-09',id:'next'},{user_id:userId,job_id:'job-shop',date:'2026-12-10',id:'too-late'},{user_id:userId,job_id:'job-cafe',date:'2026-12-09',id:'wrong-job'}])
 const rows=await queryPriorWorkRecords(client,userId,'job-shop','2026-12-08',1)
 expect(rows.map(r=>r.id)).toEqual(['before','next'])
 expect(await queryPriorWorkRecords(client,'wrong-user','job-shop','2026-12-08',1)).toEqual([])
})
