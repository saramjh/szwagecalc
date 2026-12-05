import {searchRightsArticles} from "./rightsSearch"
import {rightsTips} from "./rightsTips"
test("empty query returns corpus in editorial order",()=>expect(searchRightsArticles(" ")).toEqual(rightsTips))
test.each([
 ["4 대 보험","insurance"],["사대보험","insurance"],["보험 미가입","insurance"],["4대 보험 안 들어줘요","insurance"],
 ["근로계약서 안 써줌","contract"],["급여명세서 안 줌","statement"],["3.3%","withholding"],["３．３％","withholding"],
 ["세금 안 떼요","withholding"],["가짜 프리랜서","worker"],["쉬는 시간","rest-time-001"],["점심시간","rest-time-001"],["대법원 2021다225845","rest-time-001"],
 ["주휴수당","weekly-holiday"],["퇴직금","severance"],["최저시급","minimum-wage"],["5인 미만","small-workplace"],["실업급여","unemployment"],["제54조","rest-time-001"],["근로기준법 제48조","statement"]
])("ranks %s by its topic",(q,id)=>expect(searchRightsArticles(q)[0]?.id).toBe(id))
test.each(["퇴직금 계산기","없는단어","???"])("does not fabricate results for %s",q=>expect(searchRightsArticles(q)).toEqual([]))
test("multi-term body matches and preserves unique IDs",()=>{const r=searchRightsArticles("경비원 미지급");expect(r.map(x=>x.id)).toEqual(["rest-time-001"])})

test.each([["2013다28926","waiting-bus"],["2015두41401","dismissal-email"],["2015두48136","probation-rejection"],["2024두32973","platform-driver"],["2011두12528","renewal-expectation"],["2020다247190","ordinary-wage-bonus"],["콜센터 교육생","call-center-training"],["사업장 쪼개기","bakery-split-workplace"]])("finds actual case %s",(q,id)=>expect(searchRightsArticles(q)[0]?.id).toBe(id))

test.each([["2014다74254","guard-actual-rest"],["2008다6052","inclusive-wage-shortfall"],["2001다25184","wage-offset-consent"],["2012다12870","standby-shutdown-pay"],["2016다202947","harassment-complaint-retaliation"],["조기퇴사 급여","cafe-early-quit-deduction"],["2018다260602","lecture-extra-agreed-hours"],["2007다90760","severance-in-monthly-wage"],["2019두52386","dismissal-remedy-contract-expiry"]])("finds independent R70 evidence %s",(q,id)=>expect(searchRightsArticles(q)[0]?.id).toBe(id))
