const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'measure.js'),'utf8');
function harness({origin='https://sigub.kr',tool='/hourly-pay/',story=true,basic=true,hasResult=true,advanced=false,panel=false}={}){
 const callbacks={},formCallbacks={},advancedCallbacks={},timers=[],storage=new Map(),result={dataset:{invalid:'false'}};
 let ready=false,mutation,mutationDisconnects=0,disconnects=0;
 const observers=[];
 class IntersectionObserver{constructor(fn){this.fn=fn;observers.push(this)}observe(){}disconnect(){disconnects++}}
 class MutationObserver{constructor(fn){mutation=fn}observe(){}disconnect(){mutationDisconnects++}}
 const window={IntersectionObserver,MutationObserver,setTimeout:fn=>timers.push(fn)};
 const document={title:'시급 계산기',querySelector(s){return ({
  'link[rel=canonical]':{href:'https://sigub.kr'+tool},
  '#calculator,#work-time-form,#holiday-form':basic?{addEventListener(n,fn){formCallbacks[n]=fn}}:null,
  '#result':hasResult?result:null,
  '.record-rights-story':story?{}:null,
  '.acquisition-panel':panel?{getAttribute:()=> 'tool-result'}:null,
  '#advanced-calculator-root':advanced?{querySelector:()=>ready?{}:null,addEventListener(n,fn){advancedCallbacks[n]=fn}}:null
 })[s]},createElement(){return{}},head:{append(){}},addEventListener(n,fn){callbacks[n]=fn}};
 vm.runInNewContext(code,{window,document,location:{origin},URL,IntersectionObserver,MutationObserver,sessionStorage:{setItem:(k,v)=>storage.set(k,v)}});
 return {
  events:()=>JSON.parse(JSON.stringify(Array.from(window.dataLayer||[],x=>Array.from(x)))).filter(x=>x[0]==='event'),
  result,click:(id,disabled=false,attrs={},event={})=>callbacks.click({target:{closest:()=>({id,disabled,classList:{contains:()=>false},getAttribute:n=>attrs[n]||null})},...event}),
  carry:placement=>callbacks["sigub-calculator-carried"]({detail:{placement}}),
  input:()=>formCallbacks.input?.(),change:()=>formCallbacks.change?.(),
  advancedInput:()=>advancedCallbacks.input?.({target:{matches:()=>true}}),
  ready:value=>{ready=value},mutate:()=>mutation?.(),flush:()=>{while(timers.length)timers.shift()()},
  observe:entries=>observers[0]?.fn(entries),disconnects:()=>disconnects,mutationDisconnects:()=>mutationDisconnects,storage
 }
}
const count=(x,event)=>x.events().filter(e=>e[1]===event).length;
test('rights story tracks valid result and story CTA once per click without private input',()=>{
 const x=harness();
 x.observe([{isIntersecting:true,intersectionRatio:.1}]);assert.equal(count(x,'public_rights_story_view'),0);
 x.observe([{isIntersecting:true,intersectionRatio:.5}]);assert.equal(x.disconnects(),1);
 x.result.dataset.invalid='true';x.input();x.click('carry',true);x.click('story-carry',true);
 x.result.dataset.invalid='false';x.input();x.change();x.carry('result');x.carry('story');
 assert.deepEqual(x.events().slice(1),[
 ['event','public_rights_story_view',{tool:'/hourly-pay/',variant:'rights_v1'}],
 ['event','public_calculator_used',{tool:'/hourly-pay/'}],
 ['event','public_ledger_open',{tool:'/hourly-pay/'}],
 ['event','public_context_cta_click',{tool:'/hourly-pay/',placement:'result'}],
 ['event','public_rights_cta_click',{tool:'/hourly-pay/',variant:'rights_v1',placement:'result'}],
 ['event','public_ledger_open',{tool:'/hourly-pay/'}],
 ['event','public_context_cta_click',{tool:'/hourly-pay/',placement:'story'}],
 ['event','public_rights_cta_click',{tool:'/hourly-pay/',variant:'rights_v1',placement:'story'}]
 ]);
 assert.equal(JSON.parse(x.storage.get('sigub-acquisition-v1')).placement,'story');
});
test('nonproduction and demo paths are not measured',()=>{assert.equal(harness({origin:'http://127.0.0.1'}).events().length,0);assert.equal(harness({tool:'/demo/'}).events().length,0)});
test('missing result and unrelated forms cannot count as calculator use',()=>{
 const x=harness({tool:'/rights/',story:false,basic:false,hasResult:false});x.input();x.change();assert.equal(count(x,'public_calculator_used'),0);
 const y=harness({hasResult:false});y.input();assert.equal(count(y,'public_calculator_used'),0);
 const z=harness();delete z.result.dataset.invalid;z.input();assert.equal(count(z,'public_calculator_used'),0);z.result.dataset.invalid='false';z.change();assert.equal(count(z,'public_calculator_used'),1);
});
test('advanced result waits until input settles; observer disconnects after valid result',()=>{
 const x=harness({tool:'/night-pay/',story:false,basic:false,hasResult:false,advanced:true});
 x.ready(true);x.mutate();assert.equal(count(x,'public_calculator_used'),0);
 x.advancedInput();assert.equal(count(x,'public_calculator_used'),0);
 x.ready(false);x.mutate();x.flush();assert.equal(count(x,'public_calculator_used'),0);
 x.advancedInput();x.ready(true);x.mutate();x.flush();assert.equal(count(x,'public_calculator_used'),1);assert.equal(x.mutationDisconnects(),1);
});
test('modified click does not replace same-tab attribution; prevented click is not counted',()=>{
 const x=harness({tool:'/net-pay/',story:false,basic:false,hasResult:false,panel:true});
 const attrs={'data-acquisition-cta':'tool-result',href:'/'};
 x.click('',false,attrs,{ctrlKey:true});assert.equal(count(x,'public_context_cta_click'),1);assert.equal(x.storage.size,0);
 x.click('',false,attrs,{defaultPrevented:true});assert.equal(count(x,'public_context_cta_click'),1);
 x.click('',false,attrs);assert.equal(count(x,'public_context_cta_click'),2);assert.equal(JSON.parse(x.storage.get('sigub-acquisition-v1')).path,'/net-pay/');
});

test('only successful valid draft carry measures default result and handoff',()=>{
 const x=harness();x.click('carry');assert.equal(count(x,'public_ledger_open'),0);
 x.result.dataset.invalid='true';x.carry('result');assert.equal(count(x,'public_calculator_used'),0);
 x.result.dataset.invalid='false';x.carry('result');assert.equal(count(x,'public_calculator_used'),1);assert.equal(count(x,'public_context_cta_click'),1);
 x.carry('story');assert.equal(count(x,'public_calculator_used'),1);
 assert.equal(JSON.parse(x.storage.get('sigub-acquisition-v1')).placement,'story');
});
