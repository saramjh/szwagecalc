import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL;
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY;

// Synthetic mode is compiled explicitly for offline QA. No production URL parameter can switch clients.
export const supabase = process.env.REACT_APP_SIGUB_FIXTURE==="1"
 ? require("./testing/fixtureClient").createFixtureClient(process.env.REACT_APP_SIGUB_DEMO_FRAME==='1'?(new URLSearchParams(window.location.search).get('payroll')==='sample'?'payroll-sample':new URLSearchParams(window.location.search).get('payroll')==='auto'?'payroll-auto':'demo'):process.env.REACT_APP_SIGUB_ACQUISITION_PREVIEW==='1'?'signed-out':new URLSearchParams(window.location.search).get('scenario')||'normal')
 : createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    storage: localStorage
  }
});