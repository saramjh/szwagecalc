import {normalizeWageLedger,readWageLedger,validWorkMonth,wageReceiptsEnabled} from './wageReceiptModel'
const conflict=()=>Object.assign(new Error('Receipt ledger changed'),{code:'RECEIPT_CONFLICT'})
export async function readReceiptState(client,userId,jobId,month){
 if(!wageReceiptsEnabled||!userId||!jobId||!validWorkMonth(month))throw Error('Receipt access unavailable')
 const {data,error}=await client.from('jobs').select('wage_receipts,wage_receipts_revision').eq('user_id',userId).eq('id',jobId).single()
 if(error||!data)throw Object.assign(new Error(error?.message||'Job missing'),{code:error?.code})
 const revision=data.wage_receipts_revision,ledger=readWageLedger(data.wage_receipts,month)
 if(!Number.isSafeInteger(revision)||revision<0||!ledger)throw Error('Invalid receipt history')
 return {revision,ledger,history:data.wage_receipts||{}}
}
export async function saveReceiptState(client,{userId,jobId,month,baseRevision,ledger}){
 const next=normalizeWageLedger(ledger)
 if(!next)throw Error('Invalid receipt input')
 const current=await readReceiptState(client,userId,jobId,month)
 if(current.revision!==baseRevision)throw conflict()
 const revision=current.revision+1
 if(!Number.isSafeInteger(revision))throw Error('Invalid receipt revision')
 const {data,error}=await client.from('jobs').update({wage_receipts:{...current.history,[month]:next},wage_receipts_revision:revision}).eq('user_id',userId).eq('id',jobId).eq('wage_receipts_revision',baseRevision).select('id,wage_receipts_revision').single()
 if(error||!data||data.id!==jobId||data.wage_receipts_revision!==revision)throw conflict()
 return {ledger:next,revision}
}
