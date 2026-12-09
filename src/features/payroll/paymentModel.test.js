import {buildPaymentEstimate,readPaymentEstimate,paymentGroups,paymentRows,validDeductionPolicy,emptyDeductionPolicy,wageComposition} from './paymentModel'
const no={pension:{included:false},health:{included:false},employment:{included:false}}
const input={mode:'business',month:'2026-12',gross:1000000,taxable:1000000,confirmed:true,otherDeduction:0,insurance:no}
const p=buildPaymentEstimate({jobId:'j',workMonth:'2026-12',input,recordedGross:1000000,actual:960000})
test('saved payout is recomputed, rejects tampered amounts and wrong job or month',()=>{expect(p.net).toBe(967000);expect(readPaymentEstimate(p,'j','2026-12')).toEqual(p);expect(readPaymentEstimate({...p,net:1},'j','2026-12')).toBeNull();expect(readPaymentEstimate(p,'other','2026-12')).toBeNull()})
test('group comparison leaves incomplete actual amount unknown',()=>{expect(paymentGroups([p,{...p,actual:null}],'workMonth')[0]).toMatchObject({gross:2000000,net:1934000,actual:null,count:2});expect(paymentRows([{id:'j',job_name:'매장',payment_estimates:{'2026-12':p}}],{start:'2026-11-01',end:'2026-12-09'})).toHaveLength(1)})
test('legacy wage stays unclassified not fabricated base pay',()=>expect(wageComposition([{daily_wage:100}],100,20)).toMatchObject({total:120,entries:[['주휴수당 추정',20,'weekly'],['기존 기록 임금 (미분류)',100,'legacy']],unclassified:1}))
test('policy preferences not confirmed payroll',()=>{expect(validDeductionPolicy(emptyDeductionPolicy())).toBe(true);expect(validDeductionPolicy({...emptyDeductionPolicy(),family:1,children:1})).toBe(false)})
