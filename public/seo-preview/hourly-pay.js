"use strict";
const f=document.querySelector("#calculator"),out=document.querySelector("#result"),err=document.querySelector("#error"),carry=document.querySelector("#carry");
let draft=null;
const gross=document.querySelector("#gross-time"),paid=document.querySelector("#paid-time"),nextDay=document.querySelector("#next-day");
const paidShare=document.querySelector("#paid-share"),breakShare=document.querySelector("#break-share"),paidLabel=document.querySelector("#paid-time-label"),breakLabel=document.querySelector("#break-time-label");
const duration=mins=>Math.floor(mins/60)+"시간"+(mins%60?" "+mins%60+"분":"");
function clock(v){const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(v);return m?Number(m[1])*60+Number(m[2]):null}
function compute(e){
 e?.preventDefault();const rate=document.querySelector("#rate").valueAsNumber,br=document.querySelector("#break").valueAsNumber,startText=document.querySelector("#start").value,endText=document.querySelector("#end").value,start=clock(startText),end=clock(endText);
 err.textContent="";draft=null;carry.disabled=true;out.dataset.invalid="true";
 const span=start===null||end===null?0:(end-start+1440)%1440;
 if(!Number.isInteger(rate)||rate<1||rate>100000000||!Number.isInteger(br)||br<0||br>=span||span===0){err.textContent="시급, 출퇴근 시간과 휴게시간을 확인하세요.";out.textContent="계산할 수 없습니다.";gross.textContent="—";paid.textContent="—";nextDay.hidden=true;paidShare.style.width="0%";breakShare.style.width="0%";paidLabel.textContent="—";breakLabel.textContent="—";return}
 const mins=span-br,amount=Math.round(rate*mins/60);
 draft={version:1,createdAt:Date.now(),start:startText,end:endText,rate,breakMinutes:br,amount};
 out.textContent=amount.toLocaleString("ko-KR")+"원";
 gross.textContent=duration(span);paid.textContent=duration(mins);nextDay.hidden=end>=start;paidShare.style.width=mins/span*100+"%";breakShare.style.width=br/span*100+"%";paidLabel.textContent=duration(mins);breakLabel.textContent=duration(br);
 carry.disabled=false;out.dataset.invalid="false";
}
f.addEventListener("submit",compute);f.addEventListener("input",compute);
carry.addEventListener("click",()=>{compute();if(!draft)return;try{sessionStorage.setItem("sigub-calculator-draft-v1",JSON.stringify(draft));location.assign("/")}catch{document.querySelector("#carry-error").textContent="임시 보관을 사용할 수 없습니다. 입력값을 확인하고 다시 시도하세요."}});
compute();
