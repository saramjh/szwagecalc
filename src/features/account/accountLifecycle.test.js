import React from "react"
import {act,render,screen,waitFor} from "@testing-library/react"
import {useAccountWorkspace} from "./useAccountWorkspace"
import {useAuthSession} from "./useAuthSession"
const mockProfile=jest.fn(),mockInit=jest.fn(),mockJobs=jest.fn(),mockRate=jest.fn()
const mockGetSession=jest.fn(),mockSubscribe=jest.fn(),mockGoogleOAuth=jest.fn()
jest.mock("../../supabaseClient",()=>({supabase:{auth:{getSession:(...a)=>mockGetSession(...a),onAuthStateChange:(...a)=>mockSubscribe(...a),signInWithOAuth:(...a)=>mockGoogleOAuth(...a)}}}))
jest.mock("./accountRepository",()=>({...jest.requireActual("./accountRepository"),ensureProfile:(...a)=>mockProfile(...a),ensureDefaultJob:(...a)=>mockInit(...a),queryJobs:(...a)=>mockJobs(...a),updateHourlyRate:(...a)=>mockRate(...a)}))
jest.mock("../../utils/breakTime",()=>({warmupBreakTimeCache:jest.fn()}))
const A={user:{id:"a",email:"a@example.invalid"}},B={user:{id:"b",email:"b@example.invalid"}},toast=jest.fn()
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
function Workspace({session}){
 const {username,jobs}=useAccountWorkspace(session,toast)
 return <output>{(username||"-")+"|"+jobs.map(j=>j.id).join(",")}</output>
}
function Auth(){const {session,authReady}=useAuthSession(toast);return <output>{authReady?session?.user?.id||"signed-out":"loading"}</output>}
beforeEach(()=>{for(const m of [mockProfile,mockInit,mockJobs,mockRate,mockGetSession,mockSubscribe,mockGoogleOAuth,toast])m.mockReset()})
test("initialization finishes before first job list",async()=>{
 const init=deferred()
 mockProfile.mockResolvedValue("A");mockInit.mockReturnValue(init.promise);mockJobs.mockResolvedValue([{id:"default"}])
 render(<Workspace session={A}/>)
 await waitFor(()=>expect(mockInit).toHaveBeenCalled())
 expect(mockJobs).not.toHaveBeenCalled()
 await act(async()=>init.resolve())
 await waitFor(()=>expect(screen.getByText("A|default")).toBeTruthy())
})
test("account switch ignores old profile and job responses",async()=>{
 const profile=deferred(),jobs=deferred()
 mockProfile.mockImplementation((_,u)=>u.id==="a"?profile.promise:Promise.resolve("B"))
 mockInit.mockResolvedValue()
 mockJobs.mockImplementation((_,id)=>id==="a"?jobs.promise:Promise.resolve([{id:"b-job"}]))
 const {rerender}=render(<Workspace session={A}/>)
 await waitFor(()=>expect(mockJobs).toHaveBeenCalledWith(expect.anything(),"a"))
 rerender(<Workspace session={B}/>)
 await waitFor(()=>expect(screen.getByText("B|b-job")).toBeTruthy())
 await act(async()=>{profile.resolve("A");jobs.resolve([{id:"a-job"}])})
 expect(screen.getByText("B|b-job")).toBeTruthy()
})
test("auth event wins over older initial getSession result; cleanup unsubscribes",async()=>{
 const old=deferred(),unsubscribe=jest.fn();let event
 mockSubscribe.mockImplementation(cb=>{event=cb;return {data:{subscription:{unsubscribe}}}})
 mockGetSession.mockReturnValue(old.promise)
 const {unmount}=render(<Auth/>)
 await act(async()=>event("SIGNED_IN",B))
 await act(async()=>old.resolve({data:{session:A},error:null}))
 expect(screen.getByText("b")).toBeTruthy()
 await act(async()=>event("SIGNED_OUT",null))
 expect(screen.getByText("signed-out")).toBeTruthy()
 unmount();expect(unsubscribe).toHaveBeenCalledTimes(1)
})
test("default-job migration does not start further writes after account switch",async()=>{
 const insert=deferred();let current=true
 const from=jest.fn(table=>{
  if(table!=="jobs")throw Error("Unexpected write "+table)
  return {select:()=>({eq:async()=>({data:[],error:null})}),insert:()=>({select:()=>({single:()=>insert.promise})})}
 })
 const run=jest.requireActual("./accountRepository").ensureDefaultJob({from},"a",()=>current)
 await act(async()=>{await Promise.resolve()})
 current=false;insert.resolve({data:{id:"new"},error:null})
 await run
 expect(from.mock.calls.every(([table])=>table==="jobs")).toBe(true)
})

function AuthStatus(){const {session,authReady,authFailed}=useAuthSession(toast);return <output>{authReady?(authFailed?"check-failed":session?.user?.id||"signed-out"):"loading"}</output>}
test("null INITIAL_SESSION cannot hide a transient startup error; bounded retry recovers session",async()=>{
 jest.useFakeTimers()
 try{
  let event
  mockSubscribe.mockImplementation(cb=>{event=cb;return {data:{subscription:{unsubscribe:jest.fn()}}}})
  mockGetSession.mockResolvedValueOnce({data:{session:null},error:new Error("network")}).mockResolvedValueOnce({data:{session:A},error:null})
  render(<AuthStatus/>)
  await act(async()=>event("INITIAL_SESSION",null))
  expect(screen.getByText("loading")).toBeTruthy()
  await act(async()=>{jest.advanceTimersByTime(1500)})
  expect(screen.getByText("a")).toBeTruthy()
  expect(mockGetSession).toHaveBeenCalledTimes(2)
 }finally{jest.useRealTimers()}
})
test("persistent auth error is reported, never represented as a confirmed sign-out",async()=>{
 jest.useFakeTimers()
 try{
  mockSubscribe.mockImplementation(cb=>{cb("INITIAL_SESSION",null);return {data:{subscription:{unsubscribe:jest.fn()}}}})
  mockGetSession.mockRejectedValue(new Error("network"))
  render(<AuthStatus/>)
  await act(async()=>{await Promise.resolve()})
  await act(async()=>{jest.advanceTimersByTime(1500)})
  expect(screen.getByText("check-failed")).toBeTruthy()
  expect(mockGetSession).toHaveBeenCalledTimes(2)
 }finally{jest.useRealTimers()}
})
test("authoritative sign-out wins over pending initialization retry",async()=>{
 jest.useFakeTimers()
 try{
  let event
  mockSubscribe.mockImplementation(cb=>{event=cb;return {data:{subscription:{unsubscribe:jest.fn()}}}})
  mockGetSession.mockResolvedValue({data:{session:null},error:new Error("network")})
  render(<AuthStatus/>)
  await act(async()=>{await Promise.resolve()})
  await act(async()=>event("SIGNED_OUT",null))
  await act(async()=>{jest.advanceTimersByTime(1500)})
  expect(screen.getByText("signed-out")).toBeTruthy()
  expect(mockGetSession).toHaveBeenCalledTimes(1)
 }finally{jest.useRealTimers()}
})

function GoogleLogin(){const {handleGoogleLogin}=useAuthSession(toast);return <button onClick={handleGoogleLogin}>Google 로그인</button>}
test("Google OAuth always asks Google to show the account chooser",async()=>{
 mockSubscribe.mockImplementation(()=>({data:{subscription:{unsubscribe:jest.fn()}}}))
 mockGetSession.mockResolvedValue({data:{session:null},error:null})
 mockGoogleOAuth.mockResolvedValue({error:null})
 render(<GoogleLogin/>)
 await act(async()=>screen.getByRole("button",{name:"Google 로그인"}).click())
 expect(mockGoogleOAuth).toHaveBeenCalledTimes(1)
 expect(mockGoogleOAuth).toHaveBeenCalledWith(expect.objectContaining({
  provider:"google",
  options:expect.objectContaining({queryParams:{prompt:"select_account"}})
 }))
})
test("Google OAuth keeps the account chooser when login returns an error",async()=>{
 mockSubscribe.mockImplementation(()=>({data:{subscription:{unsubscribe:jest.fn()}}}))
 mockGetSession.mockResolvedValue({data:{session:null},error:null})
 mockGoogleOAuth.mockResolvedValue({error:new Error("oauth unavailable")})
 const error=jest.spyOn(console,"error").mockImplementation(()=>{})
 render(<GoogleLogin/>)
 await act(async()=>screen.getByRole("button",{name:"Google 로그인"}).click())
 expect(mockGoogleOAuth).toHaveBeenCalledWith(expect.objectContaining({options:expect.objectContaining({queryParams:{prompt:"select_account"}})}))
 error.mockRestore()
})

test("OAuth connecting state prevents duplicate requests and recovers from failure or returning from provider",async()=>{
 mockSubscribe.mockImplementation(()=>({data:{subscription:{unsubscribe:jest.fn()}}}))
 mockGetSession.mockResolvedValue({data:{session:null},error:null})
 const request=deferred();mockGoogleOAuth.mockReturnValueOnce(request.promise).mockResolvedValueOnce({data:{url:"https://provider.invalid"},error:null})
 function Harness(){const {oauthPending,handleGoogleLogin}=useAuthSession(toast);return <><output>{oauthPending?"connecting":"idle"}</output><button onClick={handleGoogleLogin}>Google 로그인</button></>}
 render(<Harness/>);await act(async()=>{})
 act(()=>screen.getByRole("button",{name:"Google 로그인"}).click())
 expect(screen.getByText("connecting")).toBeTruthy()
 act(()=>screen.getByRole("button",{name:"Google 로그인"}).click());expect(mockGoogleOAuth).toHaveBeenCalledTimes(1)
 await act(async()=>request.resolve({error:new Error("unavailable")}));expect(screen.getByText("idle")).toBeTruthy();expect(toast).toHaveBeenCalledWith(expect.any(String),"error")
 await act(async()=>screen.getByRole("button",{name:"Google 로그인"}).click());expect(screen.getByText("connecting")).toBeTruthy()
 act(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));expect(screen.getByText("idle")).toBeTruthy()
})

// Feedback is composed locally; no user data is sent by the application.
test("feedback destinations encode only the chosen message and running version",()=>{
 const {feedbackLinks,FEEDBACK_ADDRESS}=require("./FeedbackDialog")
 const links=feedbackLinks("기능 제안","가나다 & test?","0.2.0-rc.36")
 const url=new URL(links.gmail);expect(url.origin).toBe("https://mail.google.com");expect(url.searchParams.get("to")).toBe(FEEDBACK_ADDRESS);expect(url.searchParams.get("body")).toBe("가나다 & test?\n\n앱 버전: 0.2.0-rc.36");expect(links.mailto).toContain(encodeURIComponent("가나다 & test?"))
})
test("release check reads actual deployment metadata without caching",async()=>{
 const {fetchDeployedVersion}=require("../../app/version");const fetcher=jest.fn().mockResolvedValue({ok:true,json:async()=>({version:"0.2.0-rc.36"})});expect(await fetchDeployedVersion(fetcher)).toBe("0.2.0-rc.36");expect(fetcher).toHaveBeenCalledWith("/version.json",{cache:"no-store",credentials:"same-origin"});await expect(fetchDeployedVersion(async()=>({ok:true,json:async()=>({version:"unknown"})}))).rejects.toThrow()
})
