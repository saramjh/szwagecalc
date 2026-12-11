const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'measure.js'),'utf8');
function harness({origin='https://sigub.kr',tool='/hourly-pay/',story=true}={}){
 const callbacks={},result={dataset:{invalid:'false'}},window={},document={title:'시급 계산기',querySelector(s){return ({'link[rel=canonical]':{href:'https://sigub.kr'+tool},form:{addEventListener(n,fn){callbacks[n]=fn}},'#result':result,'.record-rights-story':story?{}:null})[s]},createElement(){return{}},head:{append(){}},addEventListener(n,fn){callbacks[n]=fn}};
 let observer,disconnects=0;class IntersectionObserver{constructor(fn){observer=fn}observe(){}disconnect(){disconnects++}}
 window.IntersectionObserver=IntersectionObserver;
 vm.runInNewContext(code,{window,document,location:{origin},URL,IntersectionObserver});
 return {events:()=>JSON.parse(JSON.stringify(Array.from(window.dataLayer||[],x=>Array.from(x)))).filter(x=>x[0]==='event'),result,click:(id,disabled=false)=>callbacks.click({target:{closest:()=>({id,disabled,classList:{contains:()=>false},getAttribute:()=>null})}}),input:()=>callbacks.input(),observe:entries=>observer(entries),disconnects:()=>disconnects}
}
test('rights measurement records exact valid button placement once each and no amounts or private input',()=>{
 const x=harness();
 x.observe([{isIntersecting:true,intersectionRatio:.1}]);assert.equal(x.events().filter(e=>e[1]==='public_rights_story_view').length,0);
 x.observe([{isIntersecting:true,intersectionRatio:.5}]);assert.equal(x.disconnects(),1);
 x.result.dataset.invalid='true';x.input();x.click('carry',true);x.click('story-carry',true);
 x.result.dataset.invalid='false';x.input();x.input();x.click('carry');x.click('story-carry');
 assert.deepEqual(x.events().slice(1),[
 ['event','public_rights_story_view',{tool:'/hourly-pay/',variant:'rights_v1'}],
 ['event','public_calculator_used',{tool:'/hourly-pay/'}],
 ['event','public_ledger_open',{tool:'/hourly-pay/'}],
 ['event','public_rights_cta_click',{tool:'/hourly-pay/',variant:'rights_v1',placement:'result'}],
 ['event','public_ledger_open',{tool:'/hourly-pay/'}],
 ['event','public_rights_cta_click',{tool:'/hourly-pay/',variant:'rights_v1',placement:'story'}]
 ]);
});
test('nonproduction and demo paths are not measured',()=>{assert.equal(harness({origin:'http://127.0.0.1'}).events().length,0);assert.equal(harness({tool:'/demo/'}).events().length,0)});
