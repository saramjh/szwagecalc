import {estimatePremium} from './premiumEngine'
const sample={start:'18:00',end:'04:00',rate:12000,breakMinutes:60,breakStart:'20:00',night:true,overtime:true,confirmed:true,priorDayMinutes:0,priorWeekOrdinaryMinutes:0,dailyLimitMinutes:480}
test('overnight, observed break and overlapping night/overtime',()=>expect(estimatePremium(sample)).toMatchObject({base:108000,nightMinutes:360,overtimeMinutes:60,nightPay:36000,overtimePay:6000,total:150000}))
test('night break is excluded, even if paid',()=>expect(estimatePremium({...sample,breakStart:'23:00',paidBreak:true})).toMatchObject({base:120000,nightMinutes:300,overtimeMinutes:60,total:156000}))
test('weekly and daily overlap counted once',()=>expect(estimatePremium({...sample,priorWeekOrdinaryMinutes:2340})).toMatchObject({overtimeMinutes:480}))
test('holiday tiers and night without extra daily overtime',()=>expect(estimatePremium({...sample,holiday:true,priorHolidayMinutes:0})).toMatchObject({holidayHalfMinutes:480,holidayFullMinutes:60,overtimeMinutes:0,holidayPay:60000,total:204000}))
test('part time confirmed contractual daily limit',()=>expect(estimatePremium({...sample,dailyLimitMinutes:360})).toMatchObject({overtimeMinutes:180}))
test.each([{confirmed:false},{breakStart:''},{breakStart:'17:30'},{priorDayMinutes:undefined},{priorWeekOrdinaryMinutes:undefined},{rate:-1},{breakMinutes:600}])('incomplete or invalid context never returns zero or final amount %j',change=>expect(estimatePremium({...sample,...change})).toMatchObject({status:'needs-input',total:null}))
test('exact night boundaries',()=>expect(estimatePremium({start:'06:00',end:'22:00',rate:12000,breakMinutes:0,confirmed:true,night:true})).toMatchObject({nightMinutes:0,nightPay:0}))
test('holiday prior work hours apply higher tier',()=>expect(estimatePremium({...sample,holiday:true,priorHolidayMinutes:420})).toMatchObject({holidayHalfMinutes:60,holidayFullMinutes:480}))
test('unchanged ordinary calculator does not require break time',()=>expect(estimatePremium({...sample,night:false,overtime:false,confirmed:false,breakStart:''})).toMatchObject({total:108000}))
