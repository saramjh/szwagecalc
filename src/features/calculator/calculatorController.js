/* One calculation engine for canonical public tools and the signed-in workspace.
 * No network, authentication or record mutation occurs in this module. */
function clock(v){const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(v);return m?Number(m[1])*60+Number(m[2]):null}
function duration(m){return Math.floor(m/60)+'시간'+(m%60?' '+m%60+'분':'')}
function validRate(rate){return Number.isInteger(rate)&&rate>0&&rate<=100000000}
function shift(start,end,breakMinutes){const a=clock(start),b=clock(end),span=a===null||b===null?0:(b-a+1440)%1440;if(!span||!Number.isInteger(breakMinutes)||breakMinutes<0||breakMinutes>=span)return null;return {start,end,breakMinutes,span,paid:span-breakMinutes,overnight:b<a}}
function holiday(rate,hours,attendance){const valid=validRate(rate)&&Number.isFinite(hours)&&hours>=0&&hours<=40&&Number.isInteger(hours*4);let result='조건을 확인하세요',time='—',note='개근 여부와 소정근로시간을 확인하세요.',error='';if(!valid){error='시급과 0~40시간 범위의 소정근로시간을 확인하세요.'}else if(hours<15){result='15시간 요건 미충족';note='입력한 평균 소정근로시간이 15시간 미만입니다. 이 예시에서는 지급 대상으로 계산하지 않습니다.'}else if(attendance==='no'){result='개근 요건 확인 필요';note='입력상 개근하지 않은 것으로 선택했습니다. 휴가·휴업 등은 결근과 다르게 판단될 수 있습니다.'}else if(attendance==='yes'){const h=hours/5;result=Math.round(h*rate).toLocaleString('ko-KR')+'원';time=Number(h.toFixed(2))+'시간';note='주 5일 통상근로 사업장과 지급 요건 충족을 전제로 한 세전 예시입니다.'}return {result,time,note,error,valid:valid&&hours>=15&&attendance==='yes'}}
function mountCalculator(root,{onCarry,onNavigate}={}){
 const get=id=>root.querySelector('#'+id),form=root.querySelector('#calculator,#work-time-form,#holiday-form');if(!form)return null;
 const kind=form.id==='calculator'?'hourly-pay':form.id==='work-time-form'?'work-time':'weekly-holiday-pay',out=get('result'),err=get('error'),carry=get('carry'),storyCarry=get('story-carry');
 const handlers=[];let currentShift=null,draft=null;const listen=(el,event,fn)=>{el.addEventListener(event,fn);handlers.push(()=>el.removeEventListener(event,fn))};
 const text=(id,value)=>{const e=get(id);if(e)e.textContent=value};
 function compute(e){e?.preventDefault();draft=null;currentShift=null;
  if(kind==='weekly-holiday-pay'){const r=holiday(get('holiday-rate').valueAsNumber,get('holiday-hours').valueAsNumber,get('holiday-attendance').value);out.dataset.invalid=String(!r.valid);out.textContent=r.result;text('holiday-duration',r.time);text('holiday-note',r.note);err.textContent=r.error;return}
  const hourly=kind==='hourly-pay',a=get(hourly?'start':'time-start').value,b=get(hourly?'end':'time-end').value,br=get(hourly?'break':'time-break').valueAsNumber,s=shift(a,b,br);currentShift=s;
  if(!hourly){out.dataset.invalid=String(!s);out.textContent=s?duration(s.paid):'계산할 수 없습니다';err.textContent=s?'':'출퇴근 시각과 무급 휴게시간을 확인하세요.';text('time-gross',s?duration(s.span):'—');text('time-break-result',s?duration(br):'—');text('time-decimal',s?(s.paid/60).toFixed(2)+'시간':'—');get('time-next').hidden=!s||!s.overnight;return}
  const rate=get('rate').valueAsNumber,valid=Boolean(s&&validRate(rate));carry.disabled=!valid;if(storyCarry)storyCarry.disabled=!valid;out.dataset.invalid=String(!valid);err.textContent=valid?'':'시급, 출퇴근 시간과 휴게시간을 확인하세요.';const amount=valid?Math.round(rate*s.paid/60):0;out.textContent=valid?amount.toLocaleString('ko-KR')+'원':'계산할 수 없습니다.';text('gross-time',valid?duration(s.span):'—');text('paid-time',valid?duration(s.paid):'—');get('next-day').hidden=!valid||!s.overnight;get('paid-share').style.width=valid?s.paid/s.span*100+'%':'0%';get('break-share').style.width=valid?br/s.span*100+'%':'0%';text('paid-time-label',valid?duration(s.paid):'—');text('break-time-label',valid?duration(br):'—');if(valid)draft={version:1,createdAt:Date.now(),start:a,end:b,rate,breakMinutes:br,amount};
 }
 listen(form,'input',compute);listen(form,'change',compute);listen(form,'submit',compute);
 const carryDraft=()=>{compute();if(!draft)return;try{if(onCarry){if(onCarry(draft)===false)text('carry-error','먼저 이전에 가져온 근무를 확인하거나 취소해 주세요.')}else{sessionStorage.setItem('sigub-calculator-draft-v1',JSON.stringify(draft));window.location.assign('/')}}catch{const message='임시 보관을 사용할 수 없습니다. 입력값을 확인하고 다시 시도하세요.';text('carry-error',message);text('story-carry-error',message)}};
 if(carry)listen(carry,'click',carryDraft);
 if(storyCarry)listen(storyCarry,'click',carryDraft);
 if(onNavigate)listen(root,'click',e=>{const link=e.target.closest('a[href]');if(!link||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const href=link.getAttribute('href');if(!href.startsWith('/')||href.startsWith('//'))return;if(onNavigate(href,currentShift)!==false)e.preventDefault()});
 compute();return {dispose:()=>handlers.forEach(fn=>fn()),setRate:rate=>{const input=get(kind==='weekly-holiday-pay'?'holiday-rate':'rate');if(input&&validRate(rate)){input.value=String(rate);compute();return true}return false},setShift:s=>{if(kind!=='hourly-pay'||!s||!shift(s.start,s.end,s.breakMinutes))return;get('start').value=s.start;get('end').value=s.end;get('break').value=String(s.breakMinutes);compute()}};
}
if(typeof module==='object'&&module.exports){module.exports={mountCalculator,shift,holiday,validRate}}else{mountCalculator(document)}
