import {parseWorkspaceRoute,isLegacyAddShortcut} from "./useWorkspaceRoute"
test.each([["","calendar"],["#/payroll","payroll"],["#analytics","analytics"],["#/rights/rest-time-001","rights/rest-time-001"],["#/wrong","calendar"],["#/rights/../private","calendar"]])("route %s maps to %s",(a,b)=>expect(parseWorkspaceRoute(a)).toBe(b))

test.each(["rights/questions","rights/questions/new/rest-time-001","rights/questions/abc-123"])("community route %s",r=>expect(parseWorkspaceRoute("#/"+r)).toBe(r.replace("rights/questions","community")))

test.each(["community","community/new/rest-time-001","community/abc-123"])("separate route %s",r=>expect(parseWorkspaceRoute("#/"+r)).toBe(r))

test("usage guide route",()=>expect(parseWorkspaceRoute("#/guide")).toBe("guide"))

test.each(["#monthly-report","#/monthly-report"])("legacy report %s",hash=>expect(parseWorkspaceRoute(hash)).toBe("payroll"))
test.each(["#add-record","#/add-record"])("legacy add %s",hash=>{expect(isLegacyAddShortcut(hash)).toBe(true);expect(parseWorkspaceRoute(hash)).toBe("calendar")})
test.each(["#add-record/other","#/badges","#/calendar"])("reject invalid add shortcut %s",hash=>expect(isLegacyAddShortcut(hash)).toBe(false))

test("closed community management links cannot expose a disabled preview",()=>{
 const keys=["REACT_APP_SIGUB_FIXTURE","REACT_APP_SIGUB_QA_LOCAL","REACT_APP_SIGUB_COMMUNITY_QA","REACT_APP_SIGUB_SERVER_COMMUNITY"]
 const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]))
 try{
  keys.forEach(k=>{process.env[k]="0"});jest.resetModules()
  const {allowedRoute}=require("./useWorkspaceRoute")
  expect(allowedRoute("#/community/mine")).toBe("calendar")
  expect(allowedRoute("#/community/moderation")).toBe("calendar")
  expect(allowedRoute("#/community")).toBe("calendar")
 }finally{keys.forEach(k=>{if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k]});jest.resetModules()}
})

test("activity and reply deep link",()=>{
 expect(parseWorkspaceRoute("#/community/activity")).toBe("community/activity")
 expect(parseWorkspaceRoute("#/community/20000000-0000-0000-0000-000000000001/10000000-0000-0000-0000-000000000002")).toBe("community/20000000-0000-0000-0000-000000000001/10000000-0000-0000-0000-000000000002")
})

test.each(["tools","tools/hourly-pay","tools/work-time","tools/weekly-holiday-pay"])("calculator route %s",r=>expect(parseWorkspaceRoute("#/"+r)).toBe(r))
test("reject unknown calculator route",()=>expect(parseWorkspaceRoute("#/tools/unknown")).toBe("calendar"))
