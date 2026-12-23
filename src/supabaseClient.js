import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL;
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY;

// Synthetic mode is compiled explicitly for offline QA. No production URL parameter can switch clients.
function acquisitionScenario(){
  try{
    const selected=new URLSearchParams(window.location.search).get("scenario")
    if(["new","existing"].includes(selected))sessionStorage.setItem("sigub-preview-scenario",selected)
    return sessionStorage.getItem("sigub-preview-scenario")==="new"?"signed-out-new":"signed-out"
  }catch{return "signed-out"}
}
export const supabase = process.env.REACT_APP_SIGUB_FIXTURE==="1"
 ? require("./testing/fixtureClient").createFixtureClient(process.env.REACT_APP_SIGUB_DEMO_FRAME==='1'?(new URLSearchParams(window.location.search).get('novice')==='1'?'novice-demo':new URLSearchParams(window.location.search).get('payroll')==='sample'?'payroll-sample':new URLSearchParams(window.location.search).get('payroll')==='auto'?'payroll-auto':'demo'):process.env.REACT_APP_SIGUB_ACQUISITION_PREVIEW==='1'?acquisitionScenario():new URLSearchParams(window.location.search).get('scenario')||'normal')
 : createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    storage: localStorage
  }
});