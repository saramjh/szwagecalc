/* Existing first-party property. Never attach wages, dates, hours, input text,
 * account IDs, query strings or session draft values to custom events. */
'use strict';
(()=>{
 const canonical=document.querySelector('link[rel=canonical]')?.href;
 if(!canonical||location.origin!=='https://sigub.kr')return;
 const path=new URL(canonical).pathname;
 if(!/^\/(?:hourly-pay|work-time|weekly-holiday-pay|night-pay|overtime-pay|holiday-pay|net-pay|withholding-tax|social-insurance|rights)(?:\/|$)/.test(path))return;
 window.dataLayer=window.dataLayer||[];
 function gtag(){window.dataLayer.push(arguments)}
 gtag('js',new Date());
 gtag('config','G-HQJW9HVVTW',{send_page_view:false,page_location:canonical});
 gtag('event','page_view',{page_location:canonical,page_title:document.title});
 const script=document.createElement('script');
 script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id=G-HQJW9HVVTW';document.head.append(script);
 let observed=false;
 const used=()=>{if(observed)return;observed=true;gtag('event','public_calculator_used',{tool:path})};
 const form=document.querySelector('#calculator,#work-time-form,#holiday-form');
 const result=document.querySelector('#result');
 if(form&&result){
  const ready=()=>{if(result.dataset.invalid==='false')used()};
  form.addEventListener('input',ready);
  form.addEventListener('change',ready);
 }
 const advanced=document.querySelector('#advanced-calculator-root');
 if(advanced){
  let pending=false,interacted=false,observer;
  const ready=()=>{
   if(interacted&&!observed&&advanced.querySelector('[data-calculation-ready="true"]')){
    used();observer?.disconnect();
   }
  };
  // React may still have the previous result in the DOM during native bubbling.
  const changed=e=>{
   if(observed||!e.target.matches('input,select,textarea'))return;
   interacted=true;
   if(!pending){pending=true;window.setTimeout(()=>{pending=false;ready()},0)}
  };
  advanced.addEventListener('input',changed);
  advanced.addEventListener('change',changed);
  if('MutationObserver' in window){
   observer=new MutationObserver(ready);
   observer.observe(advanced,{subtree:true,childList:true,attributes:true,attributeFilter:['data-calculation-ready']});
  }
 }
 const story=document.querySelector('.record-rights-story');
 const panel=document.querySelector('.acquisition-panel');
 function onceVisible(element,event,params){
  if(!element||!('IntersectionObserver' in window))return;
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting&&e.intersectionRatio>=0.25)){
    gtag('event',event,params);observer.disconnect();
   }
  },{threshold:0.25});
  observer.observe(element);
 }
 if(panel)onceVisible(panel,'public_context_cta_view',{tool:path,placement:panel.getAttribute('data-acquisition-panel')});
 onceVisible(story,'public_rights_story_view',{tool:path,variant:'rights_v1'});
 const mark=placement=>{try{sessionStorage.setItem('sigub-acquisition-v1',JSON.stringify({path,placement,createdAt:Date.now()}))}catch{}};
 // The controller dispatches only after a valid draft has been stored.
 // A carried default result is a genuine calculator use without an edit.
 document.addEventListener('sigub-calculator-carried',e=>{
  const placement=e.detail?.placement
  if(path!=='/hourly-pay/'||!['result','story'].includes(placement)||result?.dataset.invalid!=='false')return
  used()
  gtag('event','public_ledger_open',{tool:path})
  gtag('event','public_context_cta_click',{tool:path,placement})
  if(story)gtag('event','public_rights_cta_click',{tool:path,variant:'rights_v1',placement})
  mark(placement)
 })
 document.addEventListener('click',e=>{
  const a=e.target.closest('a,button');
  if(!a||a.disabled||e.defaultPrevented)return;
   const context=a.getAttribute('data-acquisition-cta');
  const sameTab=!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&(!a.getAttribute('target')||a.getAttribute('target')==='_self');
  if(context&&a.getAttribute('href')==='/'){
   gtag('event','public_context_cta_click',{tool:path,placement:context});
   gtag('event','public_ledger_open',{tool:path});
   if(sameTab)mark(context);
  }else if(a.classList.contains('seo-primary')&&a.getAttribute('href')==='/'){
   gtag('event','public_ledger_open',{tool:path});
  }
 });
})();
