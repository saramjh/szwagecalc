import {prepState,addNovicePending,reviseNovicePending,inspectNovicePending,reviewNovicePending,commitNovicePending} from "./novicePendingLedger"
// Isolated design fixture. No real credentials, fetch, or production data.
import dayjs from "dayjs"
import {buildRecord} from "../features/records/recordModel"
import {buildPaymentEstimate,emptyDeductionPolicy} from "../features/payroll/paymentModel"
import {emptyPremiumPolicy} from "../features/payroll/jobPremiumPolicy"
import {jobColorOwners} from "../constants/JobColors"
import { calculateHourlyWage, makeCalculationSnapshot } from "../utils/payroll"
const uid="incubator-user"
const session={user:{id:uid,email:"design@example.invalid",user_metadata:{}}}
const clone=x=>JSON.parse(JSON.stringify(x))
const day=(n)=>dayjs().subtract(n,"day").format("YYYY-MM-DD")
let fixtureSequence=0
const id=()=>"fixture-"+(++fixtureSequence)
const options={payment_estimates_revision:0,wage_receipts:{},wage_receipts_revision:0,break_time_enabled:false,break_time_paid:false,break_time_policies:[],weekly_allowance_enabled:false,weekly_estimate_preference:null,weekly_estimate_preference_since:null,weekly_allowance_min_hours:15,is_deleted:false}
export function makeFixture(scenario="normal"){
 if(scenario==="novice-demo")return {jobs:[{...options,id:"job-demo-cafe",user_id:uid,job_name:"카페",description:"가상 직업",color:"#087D61",created_at:day(1)}],hourly_rate_history:[],work_records:[],profiles:[{id:uid,user_id:uid,username:"가상 사용자"}]}
 if(scenario==="signed-out-new"||scenario==="novice-preview")return {jobs:[],hourly_rate_history:[],work_records:[],profiles:[]}
 const jobs=[{...options,id:"job-cafe",user_id:uid,job_name:"카페",description:"가상 직업",payday:10,color:"#087D61",created_at:day(60)},{...options,id:"job-shop",user_id:uid,job_name:"매장",description:"가상 직업",payday:25,color:"#64748b",created_at:day(45)}]
 if(scenario==="allowance"){jobs[0].weekly_allowance_enabled=true;jobs[0].weekly_estimate_preference="on";jobs[0].break_time_enabled=true;jobs[0].break_time_policies=[{minHours:4,maxHours:8,breakMinutes:30},{minHours:8,maxHours:24,breakMinutes:60}]}
 const boundary=day(8),priorEnd=day(9)
 const rates=[{id:"rate-old",user_id:uid,job_id:jobs[0].id,hourly_rate:10320,effective_date:day(400),end_date:priorEnd},{id:"rate-new",user_id:uid,job_id:jobs[0].id,hourly_rate:12000,effective_date:boundary,end_date:null},{id:"rate-shop",user_id:uid,job_id:jobs[1].id,hourly_rate:11500,effective_date:day(400),end_date:null}]
 const rows=[]
 for(const n of [0,1,3,4,6,8,9,11,14,18,25,40,65,95,150,250]){
  const job=jobs[n%4===0?1:0],date=day(n),rate=rates.find(r=>r.job_id===job.id&&r.effective_date<=date&&(!r.end_date||r.end_date>=date))
  const start="09:00",end=n%3===0?"17:00":"15:00",meal=n%3===0?5000:0
  const wage=calculateHourlyWage(start,end,job,rate.hourly_rate,meal)
  rows.push({id:"record-"+n,user_id:uid,job_id:job.id,date,start_time:start,end_time:end,wage_type:"hourly",daily_wage:wage,meal_allowance:meal,notes:"",is_unexcused_absence:false,calculation_snapshot:makeCalculationSnapshot({date,start,end,job,rate:rate.hourly_rate,rateId:rate.id,wageType:"hourly",baseWage:wage-meal})})
 }
 if(scenario==="multi"||scenario==="duplicate-colors"){
  for(const [i,name,rate,color] of [[2,"행사",15000,"#a28149"],[3,"편의점",11200,"#7582a1"]]){
   const job={...options,id:"job-"+i,user_id:uid,job_name:name,description:"가상 직업",payday:i===2?15:5,color,created_at:day(45)}
   jobs.push(job);rates.push({id:"rate-"+i,user_id:uid,job_id:job.id,hourly_rate:rate,effective_date:day(400),end_date:null})
  }
  for(const [n,j,start,end] of [[0,0,"18:00","19:00"],[0,2,"19:00","20:30"],[0,3,"21:00","22:00"],[1,1,"16:00","20:00"],[1,3,"21:00","23:00"]]){
   const job=jobs[j],date=day(n),rate=rates.find(r=>r.job_id===job.id&&r.effective_date<=date&&(!r.end_date||r.end_date>=date))
   const wage=calculateHourlyWage(start,end,job,rate.hourly_rate,0)
   rows.push({id:"multi-"+n+"-"+j,user_id:uid,job_id:job.id,date,start_time:start,end_time:end,wage_type:"hourly",daily_wage:wage,meal_allowance:0,notes:"",is_unexcused_absence:false,calculation_snapshot:makeCalculationSnapshot({date,start,end,job,rate:rate.hourly_rate,rateId:rate.id,wageType:"hourly",baseWage:wage})})
  }
 }
 if(scenario==="duplicate-colors"){jobs[1].color=jobs[0].color.toUpperCase();jobs.push({...options,id:"archived-job",user_id:uid,job_name:"이전 직업",color:"#C026D3",is_deleted:true,created_at:day(90)})}
 if(scenario==="badge-stress"){
  // Synthetic only: repeated records intentionally test extreme count and total duration.
  for(const [n,count,long] of [[0,12,false],[1,48,true],[2,4,false]]){
   const date=day(n)
   for(let i=rows.length-1;i>=0;i--)if(rows[i].date===date)rows.splice(i,1)
   for(let i=0;i<count;i++){
    const job=jobs[i%jobs.length],start="09:00",end=long?"17:30":i===0?"11:30":"11:00"
    const rate=rates.find(r=>r.job_id===job.id&&r.effective_date<=date&&(!r.end_date||r.end_date>=date))
    const wage=calculateHourlyWage(start,end,job,rate.hourly_rate,0)
    rows.push({id:"badge-stress-"+n+"-"+i,user_id:uid,job_id:job.id,date,start_time:start,end_time:end,wage_type:"hourly",daily_wage:wage,meal_allowance:0,notes:"가상 레이아웃 스트레스 테스트",is_unexcused_absence:false,calculation_snapshot:makeCalculationSnapshot({date,start,end,job,rate:rate.hourly_rate,rateId:rate.id,wageType:"hourly",baseWage:wage})})
   }
  }
 }
 if(scenario==="payroll-auto"){
  const job=jobs[1];job.premium_policy_history=[{...emptyPremiumPolicy('2026-09-01'),coverage:'covered',confirmed:true,night:true,overtime:true,holiday:true,mealDefault:10000,schedule:'fixed',fixedMinutes:480}]
  for(let i=rows.length-1;i>=0;i--)if(rows[i].job_id===job.id&&rows[i].date>='2026-12-06')rows.splice(i,1)
 }
 if(scenario==="payroll-sample"){
  rows.splice(0,rows.length)
  for(const r of rates)r.hourly_rate=r.job_id==='job-cafe'?22000:19000
  for(const job of jobs){
   job.break_time_enabled=true
   job.break_time_policies=[{minHours:8,maxHours:24,breakMinutes:60}]
   job.premium_policy_history=[{...emptyPremiumPolicy('2026-09-01'),coverage:'covered',confirmed:true,night:true,overtime:true}]
   job.deduction_policy={...emptyDeductionPolicy(),mode:'employee',insurance:{pension:{included:true},health:{included:true,careIncluded:true},employment:{included:true}}}
   job.payment_estimates={}
  }
  for(const [month,count] of [['2026-10',16],['2026-11',18],['2026-12',9]]){
   for(let n=1;n<=count;n++){
    const job=jobs[(n+1)%2],date=month+'-'+String(n).padStart(2,'0'),isShop=job.id==='job-shop'
    const start=isShop?'18:00':'09:00',end=isShop?'04:00':'18:00',rate=rates.find(r=>r.job_id===job.id&&r.effective_date<=date&&(!r.end_date||r.end_date>=date))
    const premiumInputs={start,end,rate:rate.hourly_rate,breakMinutes:60,breaks:[{start:isShop?'20:00':'13:00',minutes:60}],paidBreak:false,night:true,overtime:true,holiday:false,confirmed:true,priorDayMinutes:0,priorWeekOrdinaryMinutes:0,dailyLimitMinutes:480}
    const built=buildRecord({userId:uid,selectedJobId:job.id,recordDate:date,wageType:'hourly',startTime:start,endTime:end,effectiveStart:start,effectiveEnd:end,calculationJob:job,appliedRate:rate.hourly_rate,appliedRateId:rate.id,mealAllowance:0,notes:'가상 근무',preserveWage:false,premiumInputs})
    if(built.record)rows.push({...built.record,id:'sample-premium-'+date})
   }
   for(const job of jobs){
    const gross=rows.filter(r=>r.job_id===job.id&&r.date.startsWith(month)).reduce((n,r)=>n+r.daily_wage,0)
    const input={month,gross,taxable:gross,mode:'employee',family:1,children:0,withholdingPercent:100,secondary:false,confirmed:true,otherDeduction:0,insurance:{pension:{included:true,assessedBase:Math.floor(gross/1000)*1000},health:{included:true,assessedBase:gross,careIncluded:true},employment:{included:true,assessedBase:gross}}}
    const estimate=buildPaymentEstimate({jobId:job.id,workMonth:month,input,recordedGross:gross})
    if(estimate)job.payment_estimates[month]=estimate
   }
  }
 }
 if(scenario==="long")jobs[0].job_name="긴 직업명 테스트 · 주말 카페 및 행사 지원 업무"
 return {jobs,hourly_rate_history:rates,work_records:scenario==="empty"?[]:rows,profiles:[{id:uid,user_id:uid,username:"가상 사용자"}]}
}
export function createFixtureClient(scenario="normal"){
 let data=makeFixture(scenario),signedIn=!["signed-out","signed-out-new","novice-preview"].includes(scenario)
 const benchKey="sigub-fixture-records:"+scenario
 const storeBench=()=>{if(scenario==="novice-preview")sessionStorage.setItem(benchKey,JSON.stringify(data))}
 if(scenario==="novice-preview")try{const stored=JSON.parse(sessionStorage.getItem(benchKey));if(stored&&["jobs","hourly_rate_history","work_records","profiles"].every(k=>Array.isArray(stored[k])))data=stored}catch{}
 if(["novice-preview","novice-demo"].includes(scenario)){data=prepState(data);for(const rows of [data.jobs,data.hourly_rate_history,data.work_records,data.profiles])for(const row of rows){const m=/^fixture-(\d+)$/.exec(row.id||"");if(m)fixtureSequence=Math.max(fixtureSequence,Number(m[1]))}}
 const noviceAllowed=(user)=>signedIn&&["novice-preview","novice-demo"].includes(scenario)&&user===uid
 const persistNovice=next=>{if(scenario==="novice-preview")sessionStorage.setItem(benchKey,JSON.stringify(next));data=next}
 const authKey="sigub-fixture-session:"+scenario
 try{const stored=sessionStorage.getItem(authKey);if(!["demo","novice-demo","payroll-sample","payroll-auto"].includes(scenario)&&stored!==null)signedIn=stored==="1"}catch{}
 const saveAuth=()=>{if(["demo","novice-demo","payroll-sample","payroll-auto"].includes(scenario))return;try{sessionStorage.setItem(authKey,signedIn?"1":"0")}catch{}}
 const listeners=new Set()
 const notify=()=>listeners.forEach(fn=>fn(signedIn?"SIGNED_IN":"SIGNED_OUT",signedIn?session:null))
 const fail=(message,code="FIXTURE_ERROR")=>({data:null,error:{message,code}})
 class Query{
  constructor(table){this.table=table;this.filters=[];this.orders=[];this.op="read";this.begin=0;this.end=Infinity;this.one=false;this.returnRows=false}
  select(){this.returnRows=true;return this}
  eq(k,v){this.filters.push(r=>r[k]===v);return this}
  is(k,v){this.filters.push(r=>r[k]===v);return this}
  gte(k,v){this.filters.push(r=>r[k]!=null&&r[k]>=v);return this}
  lte(k,v){this.filters.push(r=>r[k]!=null&&r[k]<=v);return this}
  in(k,v){this.filters.push(r=>v.includes(r[k]));return this}
  or(expr){const items=expr.split(",").map(x=>{const [k,op,...rest]=x.split(".");const v=rest.join(".");if(op==="is"&&v==="null")return r=>r[k]==null;if(op==="gte")return r=>r[k]!=null&&r[k]>=v;throw Error("Unsupported fixture filter "+op)});this.filters.push(r=>items.some(f=>f(r)));return this}
  order(k,{ascending=true}={}){this.orders.push([k,ascending]);return this}
  range(a,b){this.begin=a;this.end=b+1;return this}
  limit(n){this.end=this.begin+n;return this}
  single(){this.one=true;return this}
  insert(v){this.op="insert";this.value=Array.isArray(v)?v:[v];return this}
  update(v){this.op="update";this.value=v;return this}
  delete(){this.op="delete";return this}
  then(resolve,reject){return Promise.resolve().then(()=>this.run()).then(resolve,reject)}
  run(){
   if(!signedIn)return fail("Fixture login required","42501")
   if(!Object.hasOwn(data,this.table))return fail("Unsupported table")
   let source=data[this.table], matches=source.filter(r=>r.user_id===uid&&this.filters.every(f=>f(r)))
   if(this.op==="insert"){
    if(this.value.some(v=>v.user_id!==uid))return fail("Fixture owner mismatch")
    if(this.table==="jobs"){
     const pending=[...source];
     for(const v of this.value){if(jobColorOwners(pending,v.color).length)return fail("Job color already assigned","23505");pending.push({...v,id:"pending-"+pending.length})}
    }
    matches=this.value.map(v=>({id:id(),created_at:new Date().toISOString(),...(this.table==="jobs"?options:{}),...clone(v)}));source.push(...matches)
   }else if(this.op==="update"){if(this.value.user_id&&this.value.user_id!==uid)return fail("Fixture owner mismatch");if(this.table==="jobs"&&Object.hasOwn(this.value,"color")&&matches.some(r=>jobColorOwners(source,this.value.color,r.id).length))return fail("Job color already assigned","23505");matches.forEach(r=>Object.assign(r,clone(this.value)))}
   else if(this.op==="delete"){data[this.table]=source.filter(r=>!matches.includes(r))}
   if(this.op!=="read")storeBench()
   if(this.op!=="read"&&!this.returnRows)return {data:null,error:null}
   const count=matches.length
   matches=matches.slice().sort((a,b)=>{for(const [k,asc] of this.orders){if(a[k]<b[k])return asc?-1:1;if(a[k]>b[k])return asc?1:-1}return 0}).slice(this.begin,this.end)
   if(this.table==="work_records")matches=matches.map(r=>({...r,jobs:data.jobs.find(j=>j.id===r.job_id)||null}))
   if(this.one&&matches.length!==1)return fail("Expected one row","PGRST116")
   return {data:clone(this.one?matches[0]:matches),count,error:null}
  }
 }
 return {
  auth:{getSession:async()=>({data:{session:signedIn?session:null},error:null}),getUser:async()=>({data:{user:signedIn?session.user:null},error:null}),onAuthStateChange(fn){listeners.add(fn);return {data:{subscription:{unsubscribe:()=>listeners.delete(fn)}}}},signInWithOAuth:async()=>{signedIn=true;saveAuth();notify();return {error:null}},signOut:async()=>{signedIn=false;saveAuth();notify();return {error:null}}},
  from:table=>new Query(table),
  novicePending:(user,job)=>noviceAllowed(user)?clone(data.novice_pending.filter(r=>r.user_id===user&&r.job_id===job)):[],
  addNovicePending:(user,job,row)=>{if(!noviceAllowed(user))throw Error("invalid-scope");persistNovice(addNovicePending(data,user,job,row))},
  reviseNovicePending:(user,job,id,change)=>{if(!noviceAllowed(user))throw Error("invalid-scope");persistNovice(reviseNovicePending(data,user,job,id,change))},
  inspectNovicePending:(user,job,choices)=>{if(!noviceAllowed(user))return [];return clone(inspectNovicePending(data,user,job,choices))},
  reviewNovicePending:(user,job,ids,choices,scope)=>{if(!noviceAllowed(user))throw Error("invalid-scope");return clone(reviewNovicePending(data,user,job,ids,choices,scope))},
  commitNovicePending:(user,job,review,confirmationId)=>{if(!noviceAllowed(user))throw Error("invalid-scope");const next=commitNovicePending(data,user,job,review,confirmationId);if(!next.replay)persistNovice(next.data);return clone({receipt:next.receipt,replay:next.replay})},
  channel:()=>{const c={on:()=>c,subscribe:()=>c};return c},
  removeChannel:async()=>{},
  async rpc(name,p){
   if(!signedIn||name!=="atomic_update_hourly_rate"||p.p_user_id!==uid||!data.jobs.some(j=>j.id===p.p_job_id&&j.user_id===uid))return fail("Unsupported fixture RPC","42501")
   const {p_job_id:job,p_new_rate:rate,p_effective_date:date}=p
   if(!Number.isFinite(rate)||rate<=0||!dayjs(date).isValid())return fail("Invalid fixture rate")
   const history=data.hourly_rate_history.filter(r=>r.job_id===job)
   const exact=history.find(r=>r.effective_date===date)
   if(exact)exact.hourly_rate=rate
   else{
    const next=history.filter(r=>r.effective_date>date).sort((a,b)=>a.effective_date.localeCompare(b.effective_date))[0]
    history.filter(r=>r.effective_date<date&&(!r.end_date||r.end_date>=date)).forEach(r=>{r.end_date=dayjs(date).subtract(1,"day").format("YYYY-MM-DD")})
    data.hourly_rate_history.push({id:id(),user_id:uid,job_id:job,hourly_rate:rate,effective_date:date,end_date:next?dayjs(next.effective_date).subtract(1,"day").format("YYYY-MM-DD"):null})
   }
   storeBench()
   return {data:{success:true},error:null}
  }
 }
}
