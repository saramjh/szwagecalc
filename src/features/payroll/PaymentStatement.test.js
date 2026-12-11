import React from 'react'
import {render,screen,within,fireEvent,waitFor} from '@testing-library/react'
import PaymentStatement from './PaymentStatement'
import {createFixtureClient} from '../../testing/fixtureClient'
import {readEstimateState} from './paymentEstimateRepository'
import {supabase} from '../../supabaseClient'
jest.mock('../../supabaseClient',()=>({supabase:{from:jest.fn()}}))
jest.mock('./premiumSnapshot',()=>({...jest.requireActual('./premiumSnapshot'),premiumPersistenceEnabled:true}))
jest.mock('./wageReceiptModel',()=>({...jest.requireActual('./wageReceiptModel'),wageReceiptsEnabled:true}))
jest.mock('./WageReceiptLedger',()=>()=>null)
test('stale mounted form retains input, blocks overwrite and reloads only on explicit action',async()=>{
 const client=createFixtureClient('demo')
 supabase.from.mockImplementation(client.from)
 const job={id:'job-shop',job_name:'매장',payment_estimates_revision:0}
 render(<><div data-testid="first"><PaymentStatement job={job} userId="incubator-user" workMonth="2026-12" recordedGross={1000000}/></div><div data-testid="second"><PaymentStatement job={job} userId="incubator-user" workMonth="2026-12" recordedGross={1000000}/></div></>)
 const a=within(screen.getByTestId('first')),b=within(screen.getByTestId('second'))
 function fill(testId,gross){
   fireEvent.change(within(screen.getByTestId(testId)).getByLabelText('소득 유형'),{target:{value:'business'}})
   fireEvent.change(within(screen.getByTestId(testId)).getByLabelText('지급액(원)',{exact:true}),{target:{value:String(gross)}})
   fireEvent.change(within(screen.getByTestId(testId)).getByLabelText('이번 지급 건 과세 대상 금액(원)'),{target:{value:String(gross)}})
   fireEvent.click(within(screen.getByTestId(testId)).getByRole('checkbox',{name:/근로자 부담 보험이 공제되지/}))
   fireEvent.click(within(screen.getByTestId(testId)).getByRole('checkbox',{name:/동일 지급처/}))
 }
 fill("first",1000000);fill("second",900000)
 fireEvent.click(a.getByRole('button',{name:'예상 지급 내역 저장',hidden:true}))
 expect(await a.findByText('예상 지급 내역을 저장했습니다.')).toBeTruthy()
 fireEvent.click(b.getByRole('button',{name:'예상 지급 내역 저장',hidden:true}))
 expect(await b.findByText(/다른 화면에서 예상 지급 내역이 변경됐어요/)).toBeTruthy()
 expect(b.getByLabelText('지급액(원)',{exact:true}).value).toBe('900000')
 expect(b.getByRole('button',{name:'최신 내역 확인 필요',hidden:true}).disabled).toBe(true)
 expect((await readEstimateState(client,'incubator-user',job.id,'2026-12')).payment.net).toBe(967000)
 fireEvent.click(b.getByRole('button',{name:'최신 예상 지급 내역 불러오기 (입력 취소)'}))
 await waitFor(()=>expect(b.getByLabelText('지급액(원)',{exact:true}).value).toBe('1000000'))
 expect(b.getByRole('region',{name:'예상 급여명세서'}).textContent).toContain('967,000원')
})
