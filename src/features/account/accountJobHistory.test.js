import {queryJobs} from './accountRepository'
import {createFixtureClient} from '../../testing/fixtureClient'
import {recordEditorJobs} from '../records/recordEditorJobs'
// Legacy production field contract: no v2-only columns requested.
test('legacy schema returns archived owner jobs without requesting payroll migration columns',async()=>{
 const client=createFixtureClient('demo')
 await client.from('jobs').update({is_deleted:true}).eq('id','job-shop')
 let selected=''
 const wrap={from(table){const q=client.from(table),select=q.select.bind(q);q.select=(fields,...rest)=>{selected=fields;return select(fields,...rest)};return q}}
 const history=await queryJobs(wrap,'incubator-user')
 expect(selected).toContain('is_deleted')
 expect(selected).not.toMatch(/premium_policy_history|wage_receipts|payment_estimates/)
 const active=history.filter(j=>!j.is_deleted)
 expect(active.map(j=>j.id)).toEqual(['job-cafe'])
 expect(recordEditorJobs(active,history,{job_id:'job-shop'}).map(j=>j.id)).toEqual(['job-shop'])
 expect(await queryJobs(client,'unrelated-owner')).toEqual([])
})
