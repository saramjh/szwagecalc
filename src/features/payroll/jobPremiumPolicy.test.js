import {emptyPremiumPolicy,validPremiumPolicy,appendPremiumPolicy,selectPremiumPolicy,defaultsForRecord} from './jobPremiumPolicy'
const a={...emptyPremiumPolicy('2026-12-01'),coverage:'covered',confirmed:true,night:true,overtime:true,holiday:true,holidayDays:[0]}
const b={...a,effectiveDate:'2026-12-09',night:false}
test('only future-effective additions and old policy remains valid',()=>{expect(appendPremiumPolicy([a],b)).toEqual([a,b]);expect(appendPremiumPolicy([a],a)).toEqual([a,{...a,policyRevision:1}]);expect(selectPremiumPolicy([a,b],'2026-12-08')).toEqual(a);expect(selectPremiumPolicy([a,b],'2026-12-09')).toEqual(b);expect(selectPremiumPolicy([a],'2026-11-30')).toBeNull()})
test('unknown coverage or unconfirmed premium cannot silently apply',()=>{expect(validPremiumPolicy({...a,coverage:'unknown'})).toBe(false);expect(validPremiumPolicy({...a,confirmed:false})).toBe(false);expect(defaultsForRecord(emptyPremiumPolicy('2026-12-01'),'2026-12-08')).toBeNull()})
test('confirmed holiday and part-time contract daily defaults',()=>{expect(defaultsForRecord(a,'2026-12-06')).toMatchObject({holiday:true,overtime:false,night:true});expect(defaultsForRecord({...a,employment:'part-time',schedule:'weekday',dayMinutes:[0,360,240,360,360,360,0]},'2026-12-08')).toMatchObject({dailyLimitMinutes:240,holiday:false,overtime:true})})
test('new job schedule is unspecified, no implicit 56-hour week',()=>{const p=emptyPremiumPolicy('2026-12-01');expect(p.schedule).toBe('variable');expect(p.dayMinutes).toEqual([0,0,0,0,0,0,0]);expect(appendPremiumPolicy([],{...p,schedule:'weekday'})).toBeNull();expect(appendPremiumPolicy([],{...p,schedule:'fixed',fixedDays:[]})).toBeNull()})
test('legacy 56-hour policy remains readable, confirmed fixed weekdays give actual daily reference',()=>{const old={...a,schedule:'weekday',dayMinutes:Array(7).fill(480)};expect(selectPremiumPolicy([old],'2026-12-08')).toEqual(old);const fixed={...a,schedule:'fixed',fixedDays:[1,2,3,4,5],fixedMinutes:450,employment:'part-time'};expect(defaultsForRecord(fixed,'2026-12-08').dailyLimitMinutes).toBe(450);expect(defaultsForRecord(fixed,'2026-12-12').dailyLimitMinutes).toBe(0)})

test("same-day corrections append revisions and reject ambiguous history",()=>{
 const first=appendPremiumPolicy([a],{...a,mealDefault:5000})
 const second=appendPremiumPolicy(first,{...first[1],mealDefault:10000})
 expect(second).toEqual([a,{...a,mealDefault:5000,policyRevision:1},{...a,mealDefault:10000,policyRevision:2}])
 expect(selectPremiumPolicy(second,a.effectiveDate)).toEqual(second[2])
 expect(selectPremiumPolicy([a,{...a}],a.effectiveDate)).toBeNull()
 expect(selectPremiumPolicy([a,second[2]],a.effectiveDate)).toBeNull()
 expect(appendPremiumPolicy(second,{...a,effectiveDate:"2026-11-30"})).toBeNull()
 const next=appendPremiumPolicy(second,{...second[2],effectiveDate:b.effectiveDate})
 expect(next.at(-1).policyRevision).toBeUndefined()
 expect(selectPremiumPolicy(next,b.effectiveDate)).toEqual(next.at(-1))
})

test('recurring shift extras are explicit, effective-dated, unique and never include actual receipt dates',()=>{
 const p={...a,mealDefault:10000,recurringPayments:[{kind:'transport',amount:3000,label:''},{kind:'other',amount:2000,label:'유니폼'}]}
 const next=appendPremiumPolicy([a],{...p,effectiveDate:b.effectiveDate})
 expect(selectPremiumPolicy(next,'2026-12-08')).toEqual(a)
 expect(selectPremiumPolicy(next,b.effectiveDate).recurringPayments).toEqual(p.recurringPayments)
 for(const bad of [[{kind:'meal',amount:1,label:''}],[{kind:'transport',amount:1,label:'',receivedDate:null}],[{kind:'other',amount:1,label:''}],[{kind:'transport',amount:0,label:''}],[...p.recurringPayments,p.recurringPayments[0]],[{kind:'transport',amount:1000000000,label:''}]])expect(validPremiumPolicy({...p,recurringPayments:bad})).toBe(false)
})
