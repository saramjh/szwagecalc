import {FIXTURE_BUILD} from '../../app/runtime'
const KEY='sigub-acquisition-v1',DAY=24*60*60*1000
const allowed=/^\/(?:hourly-pay\/|work-time\/|weekly-holiday-pay\/|night-pay\/|overtime-pay\/|holiday-pay\/|net-pay\/|withholding-tax\/|social-insurance\/|rights\/(?:[a-z0-9-]+\/|page\/[0-9]+\/)?|)$/
const placements=new Set(['result','story','tool-result','guide-index','guide-article','home','community'])
const production=()=>!FIXTURE_BUILD&&typeof window!=='undefined'&&window.location.origin==='https://sigub.kr'
const enabled=()=>production()&&typeof window.gtag==='function'
function read(){
 if(!enabled())return null
 try{const a=JSON.parse(sessionStorage.getItem(KEY));return a&&allowed.test(a.path)&&placements.has(a.placement)&&Number.isFinite(a.createdAt)&&Date.now()-a.createdAt>=0&&Date.now()-a.createdAt<DAY?a:null}catch{return null}
}
function emit(name,a){if(enabled()&&a)try{window.gtag('event',name,{tool:a.path,placement:a.placement})}catch{}}
function store(a){try{sessionStorage.setItem(KEY,JSON.stringify(a))}catch{}}
export function beginGuestAuth(placement,path='/'){
 if(!enabled()||!placements.has(placement)||!allowed.test(path))return
 const previous=read(),existing=previous&&!previous.authCompleted&&!previous.recordSaved?previous:null
 const a=existing||{path,placement,createdAt:Date.now()}
 if(!existing)emit('public_context_cta_click',a)
 if(!a.authStarted){emit('public_auth_started',a);store({...a,authStarted:true})}
}
export function observeCalculatorEntry(){
 if(enabled())emit('public_calculator_entry',{path:'/hourly-pay/',placement:'home'})
}
export function observeAuthCompleted(user){
 const a=read();if(a?.authStarted&&!a.authCompleted){
  emit('public_auth_completed',a)
  // A creation timestamp within the acquisition window is an observed new
  // account, not proof that the current OAuth operation created the account.
  const created=Date.parse(user?.created_at)
  if(Number.isFinite(created)&&created>=a.createdAt&&created<=Date.now())emit('public_new_account_observed',a)
  store({...a,authCompleted:true})
 }
}
export function shouldObserveLedgerState(){
 const a=read()
 return !!(a&&!a.recordSaved&&(!a.authStarted||a.authCompleted))
}
// This is the first newly inserted record observed in the attributed session,
// not a claim of first lifetime use. Do not query or send account information.
export function observeNewRecordSaved({ledgerState,imported=false}={}){
 const a=read();if(a&&!a.recordSaved&&(!a.authStarted||a.authCompleted)){
  emit('public_record_saved',a)
  if(imported)emit('public_draft_saved',a)
  if(ledgerState==='empty')emit('public_empty_ledger_saved',a)
  else if(ledgerState==='existing')emit('public_existing_ledger_saved',a)
  store({...a,recordSaved:true})
 }
}

export function clearAcquisitionAttribution(){
 if(production())try{sessionStorage.removeItem(KEY)}catch{}
}
