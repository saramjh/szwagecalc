import {beginGuestAuth,observeAuthCompleted,observeNewRecordSaved,clearAcquisitionAttribution,shouldObserveLedgerState,observeCalculatorEntry} from './acquisitionMeasurement'
jest.mock('../../app/runtime',()=>({FIXTURE_BUILD:false}))
const KEY='sigub-acquisition-v1'
const original=window.location
beforeAll(()=>{
 delete window.location
 Object.defineProperty(window,'location',{configurable:true,value:{origin:'https://sigub.kr'}})
})
afterAll(()=>{Object.defineProperty(window,'location',{configurable:true,value:original});delete window.gtag})
beforeEach(()=>{sessionStorage.clear();window.gtag=jest.fn()})
const names=()=>window.gtag.mock.calls.map(c=>c[1])
test('same-tab attributed signup flow emits each stage once, not before auth completion',()=>{
 sessionStorage.setItem(KEY,JSON.stringify({path:'/night-pay/',placement:'tool-result',createdAt:Date.now()}))
 beginGuestAuth('home');beginGuestAuth('home');observeNewRecordSaved()
 expect(names()).toEqual(['public_auth_started'])
 observeAuthCompleted();observeAuthCompleted();observeNewRecordSaved();observeNewRecordSaved()
 expect(names()).toEqual(['public_auth_started','public_auth_completed','public_record_saved'])
 expect(window.gtag.mock.calls.every(c=>Object.keys(c[2]).sort().join(',')==='placement,tool')).toBe(true)
 expect(window.gtag.mock.calls[2][2]).toEqual({tool:'/night-pay/',placement:'tool-result'})
})
test('logout removes attribution even if tracking unavailable, new attempt uses fresh origin',()=>{
 beginGuestAuth('home');observeAuthCompleted();observeNewRecordSaved()
 delete window.gtag;clearAcquisitionAttribution();expect(sessionStorage.getItem(KEY)).toBeNull()
 window.gtag=jest.fn();beginGuestAuth('community')
 expect(names()).toEqual(['public_context_cta_click','public_auth_started'])
 expect(window.gtag.mock.calls[1][2]).toEqual({tool:'/',placement:'community'})
})
test('completed prior attempt does not attach a later direct login to its old calculator',()=>{
 sessionStorage.setItem(KEY,JSON.stringify({path:'/net-pay/',placement:'tool-result',createdAt:Date.now(),authStarted:true,authCompleted:true}))
 beginGuestAuth('home')
 expect(window.gtag.mock.calls[0][2]).toEqual({tool:'/',placement:'home'})
})
test('expired attribution and invalid route do not emit events',()=>{
 sessionStorage.setItem(KEY,JSON.stringify({path:'/net-pay/',placement:'tool-result',createdAt:Date.now()-86400001,authStarted:true}))
 observeAuthCompleted();observeNewRecordSaved();beginGuestAuth('home','/private/')
 expect(names()).toEqual([])
})

test('classifies new account observed and empty ledger only after successful attributed save',()=>{
 const now=Date.now()
 sessionStorage.setItem(KEY,JSON.stringify({path:'/hourly-pay/',placement:'result',createdAt:now-1000}))
 beginGuestAuth('home')
 expect(shouldObserveLedgerState()).toBe(false)
 observeAuthCompleted({created_at:new Date(now-500).toISOString(),id:'private-account'})
 expect(shouldObserveLedgerState()).toBe(true)
 observeNewRecordSaved({ledgerState:'empty',imported:true})
 observeNewRecordSaved({ledgerState:'existing',imported:true})
 expect(shouldObserveLedgerState()).toBe(false)
 expect(names()).toEqual(['public_auth_started','public_auth_completed','public_new_account_observed','public_record_saved','public_draft_saved','public_empty_ledger_saved'])
 expect(window.gtag.mock.calls.every(c=>Object.keys(c[2]).sort().join(',')==='placement,tool')).toBe(true)
})
test('existing account and unknown ledger state never claim signup or first record',()=>{
 beginGuestAuth('home')
 observeAuthCompleted({created_at:'2025-01-01T00:00:00Z'})
 observeNewRecordSaved({ledgerState:null,imported:false})
 expect(names()).toEqual(['public_context_cta_click','public_auth_started','public_auth_completed','public_record_saved'])
})
test('observed existing ledger is separate from empty ledger',()=>{
 beginGuestAuth('home');observeAuthCompleted()
 observeNewRecordSaved({ledgerState:'existing'})
 expect(names()).toContain('public_existing_ledger_saved')
 expect(names()).not.toContain('public_empty_ledger_saved')
})
test('home calculator entry uses only canonical route and placement',()=>{
 observeCalculatorEntry()
 expect(window.gtag).toHaveBeenCalledWith('event','public_calculator_entry',{tool:'/hourly-pay/',placement:'home'})
})
