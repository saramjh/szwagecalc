import {estimateState,readEstimateState,saveEstimateState} from './paymentEstimateRepository'
import {buildPaymentEstimate} from './paymentModel'
import {createFixtureClient} from '../../testing/fixtureClient'
jest.mock('./wageReceiptModel',()=>({...jest.requireActual('./wageReceiptModel'),wageReceiptsEnabled:true}))
const scope={userId:'incubator-user',jobId:'job-shop',month:'2026-12'}
const input={mode:'business',month:'2026-12',gross:1000000,taxable:1000000,confirmed:true,otherDeduction:0,insurance:{pension:{included:false},health:{included:false},employment:{included:false}}}
const save=(client,patch={})=>saveEstimateState(client,{...scope,baseRevision:0,input,recordedGross:1000000,...patch})
test('two stale concurrent saves yield one winner; other month and legacy actual remain',async()=>{
 const client=createFixtureClient('demo')
 const old=buildPaymentEstimate({jobId:scope.jobId,workMonth:scope.month,input,recordedGross:1000000,actual:960000})
 const prior=buildPaymentEstimate({jobId:scope.jobId,workMonth:'2026-11',input,recordedGross:1000000})
 await client.from('jobs').update({payment_estimates:{'2026-11':prior,'2026-12':old}}).eq('id',scope.jobId)
 const outcomes=await Promise.allSettled([save(client),save(client,{input:{...input,gross:900000,taxable:900000}})])
 expect(outcomes.filter(x=>x.status==='fulfilled')).toHaveLength(1)
 expect(outcomes.find(x=>x.status==='rejected').reason.code).toBe('ESTIMATE_CONFLICT')
 const state=await readEstimateState(client,scope.userId,scope.jobId,scope.month)
 expect(state.revision).toBe(1);expect(state.payment.actual).toBe(960000);expect(state.history['2026-11']).toEqual(prior)
 await expect(save(client)).rejects.toMatchObject({code:'ESTIMATE_CONFLICT'})
 const next=await save(client,{baseRevision:1,month:'2026-10'})
 expect(next.history['2026-12']).toEqual(state.payment)
 expect(next.revision).toBe(2)
 await expect(save(client,{userId:'other',baseRevision:2})).rejects.toMatchObject({code:'PGRST116'})
})
test('invalid history and revision fail closed',()=>{
 const job={id:scope.jobId,payment_estimates_revision:0,payment_estimates:{'2026-12':{version:99}}}
 expect(estimateState(job,scope.month)).toBeNull()
 expect(estimateState({...job,payment_estimates:[]},scope.month)).toBeNull()
 expect(estimateState({...job,payment_estimates:{},payment_estimates_revision:undefined},scope.month)).toBeNull()
})
