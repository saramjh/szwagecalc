'use strict';
(()=>{const f=document.querySelector('#work-time-form'),get=id=>document.getElementById(id),duration=m=>Math.floor(m/60)+'시간'+(m%60?' '+m%60+'분':'');
const clock=v=>{const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(v);return m?Number(m[1])*60+Number(m[2]):null};
function compute(e){e?.preventDefault();const a=clock(get('time-start').value),b=clock(get('time-end').value),br=get('time-break').valueAsNumber,span=a===null||b===null?0:(b-a+1440)%1440,valid=span>0&&Number.isInteger(br)&&br>=0&&br<span;
get('result').dataset.invalid=String(!valid);get('result').textContent=valid?duration(span-br):'계산할 수 없습니다';get('error').textContent=valid?'':'출퇴근 시각과 무급 휴게시간을 확인하세요.';get('time-gross').textContent=valid?duration(span):'—';get('time-break-result').textContent=valid?duration(br):'—';get('time-decimal').textContent=valid?((span-br)/60).toFixed(2)+'시간':'—';get('time-next').hidden=!valid||b>=a;}
f.addEventListener('input',compute);f.addEventListener('submit',compute);compute();})();
