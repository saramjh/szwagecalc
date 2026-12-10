import {buildPaymentEstimate,readPaymentEstimate} from './paymentModel'
import {validWorkMonth,wageReceiptsEnabled} from './wageReceiptModel'
const conflict=()=>Object.assign(new Error('Payment estimate changed'),{code:'ESTIMATE_CONFLICT'})
export function estimateState(job,month){
 if(!job?.id||!validWorkMonth(month)||!Number.isSafeInteger(job.payment_estimates_revision)||job.payment_estimates_revision<0)return null
 const history=job.payment_estimates??{}
 if(typeof history!=='object'||Array.isArray(history))return null
 const payment=Object.hasOwn(history,month)?readPaymentEstimate(history[month],job.id,month):null
 if(Object.hasOwn(history,month)&&!payment)return null
 return {revision:job.payment_estimates_revision,history,payment}
}
export async function readEstimateState(client,userId,jobId,month){
 if(!wageReceiptsEnabled||!userId||!jobId||!validWorkMonth(month))throw Error('Estimate access unavailable')
 const {data,error}=await client.from('jobs').select('id,payment_estimates,payment_estimates_revision').eq('user_id',userId).eq('id',jobId).single()
 if(error||!data)throw Object.assign(Error(error?.message||'Job missing'),{code:error?.code})
 const state=estimateState(data,month)
 if(!state)throw Error('Invalid estimate history')
 return state
}
export async function saveEstimateState(client,{userId,jobId,month,baseRevision,input,recordedGross}){
 const current=await readEstimateState(client,userId,jobId,month)
 if(current.revision!==baseRevision)throw conflict()
 const payment=buildPaymentEstimate({jobId,workMonth:month,input,recordedGross,actual:current.payment?.actual??null})
 const revision=baseRevision+1
 if(!payment||!Number.isSafeInteger(revision))throw Error('Invalid estimate')
 const history={...current.history,[month]:payment}
 const {data,error}=await client.from('jobs').update({payment_estimates:history,payment_estimates_revision:revision}).eq('user_id',userId).eq('id',jobId).eq('payment_estimates_revision',baseRevision).select('id,payment_estimates_revision').single()
 if(error?.code==='PGRST116'||(!error&&!data))throw conflict()
 if(error)throw error
 if(data.id!==jobId||data.payment_estimates_revision!==revision)throw conflict()
 return {payment,revision,history}
}
