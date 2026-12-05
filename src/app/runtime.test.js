describe("release fixture isolation",()=>{
 const old=process.env.REACT_APP_SIGUB_FIXTURE
 afterEach(()=>{if(old===undefined)delete process.env.REACT_APP_SIGUB_FIXTURE;else process.env.REACT_APP_SIGUB_FIXTURE=old;jest.resetModules()})
 test("query parameters cannot opt in to mock features in a release bundle",()=>{
  process.env.REACT_APP_SIGUB_FIXTURE="0";jest.resetModules()
  window.history.replaceState({}, "", "/?design=v03&scenario=demo&demo=1")
  const r=require("./runtime")
  expect([r.FIXTURE_BUILD,r.COMMUNITY_ENABLED,r.BADGES_ENABLED,r.RIGHTS_ENABLED,r.DEMO_ENABLED]).toEqual([false,false,false,false,false])
  window.history.replaceState({}, "", "/")
 })
 test("only explicit synthetic build activates preview-only modules",()=>{
  process.env.REACT_APP_SIGUB_FIXTURE="1";jest.resetModules()
  expect(require("./runtime").FIXTURE_BUILD).toBe(true)
 })
})

test("community SQL bridge cannot activate in a real build or demo frame",()=>{
 const names=["REACT_APP_SIGUB_FIXTURE","REACT_APP_SIGUB_COMMUNITY_QA","REACT_APP_SIGUB_DEMO_FRAME","REACT_APP_SIGUB_SERVER_COMMUNITY"]
 const old=Object.fromEntries(names.map(n=>[n,process.env[n]]))
 try{
  process.env.REACT_APP_SIGUB_COMMUNITY_QA="1";process.env.REACT_APP_SIGUB_FIXTURE="0";process.env.REACT_APP_SIGUB_SERVER_COMMUNITY="0";jest.resetModules()
  expect(require("./runtime").COMMUNITY_SQL_QA).toBe(false)
  process.env.REACT_APP_SIGUB_FIXTURE="1";process.env.REACT_APP_SIGUB_DEMO_FRAME="1";jest.resetModules()
  expect(require("./runtime").COMMUNITY_SQL_QA).toBe(false)
 }finally{for(const n of names){if(old[n]===undefined)delete process.env[n];else process.env[n]=old[n]}jest.resetModules()}
})

test("rights guide can be enabled independently from production community",()=>{
 const names=["REACT_APP_SIGUB_FIXTURE","REACT_APP_SIGUB_QA_LOCAL","REACT_APP_SIGUB_SERVER_COMMUNITY","REACT_APP_SIGUB_RIGHTS_PUBLIC"]
 const saved=Object.fromEntries(names.map(n=>[n,process.env[n]]))
 try{
  process.env.REACT_APP_SIGUB_FIXTURE="0"
  process.env.REACT_APP_SIGUB_QA_LOCAL="0"
  process.env.REACT_APP_SIGUB_SERVER_COMMUNITY="0"
  process.env.REACT_APP_SIGUB_RIGHTS_PUBLIC="1"
  jest.resetModules()
  const r=require("./runtime")
  expect([r.RIGHTS_ENABLED,r.RIGHTS_PUBLIC_ENABLED,r.COMMUNITY_ENABLED,r.FIXTURE_BUILD]).toEqual([true,true,false,false])
  const {allowedRoute}=require("./useWorkspaceRoute")
  expect(allowedRoute("#/rights/rest-time-001")).toBe("rights/rest-time-001")
  expect(allowedRoute("#/community")).toBe("calendar")
  process.env.REACT_APP_SIGUB_RIGHTS_PUBLIC="0"
  process.env.REACT_APP_SIGUB_SERVER_COMMUNITY="1"
  jest.resetModules()
  const c=require("./runtime")
  expect([c.RIGHTS_ENABLED,c.COMMUNITY_ENABLED]).toEqual([false,true])
 }finally{
  for(const n of names){if(saved[n]===undefined)delete process.env[n];else process.env[n]=saved[n]}
  jest.resetModules()
 }
})
