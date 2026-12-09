// Answers are observations, not a legal eligibility determination.
// Older confirmed policies keep their existing interpretation.
export function initialGuidance(policy){
 return policy.guidance||{staff:'unknown',agreement:'unknown',employmentKnown:!!policy.confirmed,weekKnown:!!policy.confirmed,holidayKnown:!!policy.confirmed}
}
export function validGuidance(g){
 return !!g&&['unknown','under-five','five-plus'].includes(g.staff)&&['unknown','none','separate'].includes(g.agreement)&&['employmentKnown','weekKnown','holidayKnown'].every(k=>typeof g[k]==='boolean')
}
export function guidedDraft(policy){
 return {...policy,guidance:initialGuidance(policy),...(!policy.confirmed?{night:false,overtime:false,holiday:false}:{})}
}
export function missingJobFacts(policy,holidayFact){
 if(!policy?.guidance)return null
 if(!policy.guidance.employmentKnown)return 'employment'
 if(!policy.guidance.weekKnown)return 'week'
 if(!policy.guidance.holidayKnown&&!['yes','no'].includes(holidayFact))return 'holiday'
 return null
}
