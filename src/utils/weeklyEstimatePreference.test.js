import {weeklyEstimateRequested,weeklyFactForPreference} from './weeklyPolicyEvidence'
const oldOff={effective:'2026-12-01',weekly:{enabled:false,minHours:15}}
test.each([true,false,null])('raw initial value %s is not explicit preference',legacy=>{
 const j={id:'a',weekly_allowance_enabled:legacy,weekly_estimate_preference:null}
 expect(weeklyEstimateRequested(j,'2026-12-23')).toBe(true)
 expect(weeklyEstimateRequested({...j,weekly_estimate_preference:'off'},'2026-12-23')).toBe(false)
 expect(weeklyEstimateRequested({...j,weekly_estimate_preference:'on'},'2026-12-23')).toBe(true)
})
test('OFF -> ON opens new dates, preserves prior OFF evidence including same day transition',()=>{
 const j={weekly_estimate_preference:'on',weekly_estimate_preference_since:'2026-12-23'}
 expect(weeklyFactForPreference(j,'2026-12-22',oldOff)).toBe(oldOff)
 expect(weeklyFactForPreference(j,'2026-12-23',oldOff)).toBeNull()
 expect(weeklyFactForPreference(j,'2026-12-23',{...oldOff,effective:'2026-12-23'})).toBeNull()
 const explicitNew={effective:'2026-12-23',weekly:{enabled:true,minHours:15}}
 expect(weeklyFactForPreference(j,'2026-12-23',explicitNew)).toBe(explicitNew)
 expect(weeklyFactForPreference({...j,weekly_estimate_preference:null},'2026-12-23',explicitNew)).toBeNull()
})
