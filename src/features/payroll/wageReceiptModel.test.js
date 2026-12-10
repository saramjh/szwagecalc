import {emptyWageLedger,normalizeWageLedger,readWageLedger,wageLedgerTotals,wageReceiptRows,wageBalanceRows} from './wageReceiptModel'
import {readReceiptState,saveReceiptState} from './wageReceiptRepository'
import {createFixtureClient} from '../../testing/fixtureClient'
jest.mock('./wageReceiptModel',()=>({...jest.requireActual('./wageReceiptModel'),wageReceiptsEnabled:true}))
const today='2026-12-10',ledger={version:1,target:900000,receipts:[{date:'2026-11-28',amount:200000},{date:'2026-12-09',amount:300000}]}
beforeEach(()=>jest.useFakeTimers().setSystemTime(new Date('2026-12-10T00:00:00Z')))
afterEach(()=>jest.useRealTimers())
test('unknown target, partial and excess receipt balances remain distinct',()=>{
 expect(wageLedgerTotals(emptyWageLedger())).toEqual({received:0,remaining:null,excess:null})
 expect(wageLedgerTotals(ledger)).toEqual({received:500000,remaining:400000,excess:0})
 expect(wageLedgerTotals({...ledger,target:400000})).toEqual({received:500000,remaining:0,excess:100000})
 expect(wageLedgerTotals({...ledger,target:0})).toEqual({received:500000,remaining:0,excess:500000})
 expect(wageLedgerTotals({...ledger,target:null})).toEqual({received:500000,remaining:null,excess:null})
})
test('strict actual date and integer amounts, including Korean midnight',()=>{
 expect(normalizeWageLedger(ledger,today)).toEqual(ledger)
 for(const r of [{date:'2026-12-11',amount:1},{date:'2026-02-30',amount:1},{date:'2026-12-09',amount:0},{date:'2026-12-09',amount:0.5},{date:'',amount:1},{date:'2026-12-09',amount:-1}])expect(normalizeWageLedger({...ledger,receipts:[r]},today)).toBeNull()
 expect(normalizeWageLedger({...ledger,target:-1},today)).toBeNull()
 expect(normalizeWageLedger({...ledger,receipts:Array(51).fill(ledger.receipts[0])},today)).toBeNull()
 expect(normalizeWageLedger({...ledger,receipts:[{...ledger.receipts[0],amount:900000000},{...ledger.receipts[1],amount:200000000}]},today)).toBeNull()
 jest.setSystemTime(new Date('2026-12-09T14:59:59Z'))
 expect(normalizeWageLedger({...ledger,receipts:[{date:'2026-12-10',amount:1}]})).toBeNull()
 jest.setSystemTime(new Date('2026-12-09T15:00:00Z'))
 expect(normalizeWageLedger({...ledger,receipts:[{date:'2026-12-10',amount:1}]})).not.toBeNull()
})
test('receipt date range independent of work-month allocation; legacy actual is not added',()=>{
 const jobs=[{id:'j',job_name:'매장',payment_estimates:{'2026-11':{actual:999999}},wage_receipts:{'2026-11':ledger}}]
 expect(wageReceiptRows(jobs,{start:'2026-12-01',end:today},today)).toEqual([{date:'2026-12-09',amount:300000,workMonth:'2026-11',jobId:'j',jobName:'매장'}])
 expect(wageBalanceRows(jobs,{start:'2026-11-01',end:'2026-11-30'},today)).toEqual([{workMonth:'2026-11',jobId:'j',jobName:'매장',target:900000,received:500000,remaining:400000,excess:0}])
 expect(wageBalanceRows(jobs,{start:'2026-12-01',end:today},today)).toEqual([])
 expect(readWageLedger({'2026-11':{...ledger,version:99}},'2026-11',today)).toBeNull()
})
test('fixture repository preserves other months, owner isolation and rejects stale concurrent writes',async()=>{
 const client=createFixtureClient('demo'),scope={userId:'incubator-user',jobId:'job-shop',month:'2026-11'}
 expect(await readReceiptState(client,scope.userId,scope.jobId,scope.month)).toMatchObject({revision:0,ledger:emptyWageLedger()})
 const concurrent=await Promise.allSettled([saveReceiptState(client,{...scope,baseRevision:0,ledger}),saveReceiptState(client,{...scope,baseRevision:0,ledger:{...ledger,target:1}})])
 expect(concurrent.filter(r=>r.status==='fulfilled')).toHaveLength(1)
 expect(concurrent.filter(r=>r.status==='rejected')[0].reason.code).toBe('RECEIPT_CONFLICT')
 const first=await readReceiptState(client,scope.userId,scope.jobId,scope.month)
 await saveReceiptState(client,{...scope,month:'2026-12',baseRevision:1,ledger:emptyWageLedger()})
 expect(await readReceiptState(client,scope.userId,scope.jobId,scope.month)).toMatchObject({revision:2,ledger:first.ledger})
 await expect(saveReceiptState(client,{...scope,userId:'someone-else',baseRevision:2,ledger})).rejects.toMatchObject({code:'PGRST116'})
 expect(await readReceiptState(client,scope.userId,scope.jobId,scope.month)).toMatchObject({revision:2,ledger:first.ledger})
 await expect(saveReceiptState(client,{...scope,baseRevision:1,ledger})).rejects.toMatchObject({code:'RECEIPT_CONFLICT'})
})

test('archived owner history keeps receipts and balances, independent from new-work choices',async()=>{
 const client=createFixtureClient('demo'),scope={userId:'incubator-user',jobId:'job-shop',month:'2026-11'}
 await saveReceiptState(client,{...scope,baseRevision:0,ledger})
 const {archiveJob}=require('../jobs/jobRepository')
 await archiveJob(client,scope.userId,scope.jobId)
 const {queryJobs}=require('../account/accountRepository')
 const jobs=await queryJobs(client,scope.userId)
 expect(jobs.filter(j=>!j.is_deleted).map(j=>j.id)).toEqual(['job-cafe'])
 expect(jobs.find(j=>j.id===scope.jobId).is_deleted).toBe(true)
 expect(wageReceiptRows(jobs,{start:'2026-12-01',end:today},today)).toEqual([{date:'2026-12-09',amount:300000,workMonth:'2026-11',jobId:'job-shop',jobName:'매장 (종료된 직업)'}])
 expect(wageBalanceRows(jobs,{start:'2026-11-01',end:'2026-11-30'},today)[0]).toMatchObject({remaining:400000,jobName:'매장 (종료된 직업)'})
 expect(await queryJobs(client,'wrong-owner')).toEqual([])
})
