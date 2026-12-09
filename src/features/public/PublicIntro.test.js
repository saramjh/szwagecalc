import React from "react"
import "@testing-library/jest-dom"
import {fireEvent,render,screen} from "@testing-library/react"
import PublicIntro from "./PublicIntro"

jest.mock("../../app/runtime",()=>({DEMO_ENABLED:true,RIGHTS_PUBLIC_ENABLED:true,RIGHTS_ENABLED:true,COMMUNITY_ENABLED:true,SERVER_COMMUNITY_ENABLED:true}))
jest.mock("../../components/DesignShell",()=>({IncubatorBrand:()=> <span>시급이요</span>}))
jest.mock("./AnimatedLedgerDemo",()=>()=> <div aria-label="실제 화면 사용 시연"/>)
jest.mock("../community/RightsCommunity",()=>({ArticleDiscussion:()=> <div data-testid="authenticated-discussion"/>}))
jest.mock("../calculator/calculatorDraft",()=>({readCalculatorDraft:()=>null}))

beforeEach(()=>{document.documentElement.dataset.refinement="v03";window.history.replaceState(null,"","/");window.scrollTo=jest.fn();sessionStorage.setItem("sigub-rights-index","0")})
afterEach(()=>{delete document.documentElement.dataset.refinement;window.history.replaceState(null,"","/")})

test("both first-screen SSO entry points share the official icon, Korean CTA and existing action",()=>{
 const onLogin=jest.fn()
 render(<PublicIntro onLogin={onLogin} authFailed={false}/>)
 const main=screen.getByRole("button",{name:"Google 계정으로 계속하기"})
 const header=screen.getByRole("button",{name:"Google 로그인"})
 for(const button of [main,header]){
  expect(button.querySelector("img")).toHaveAttribute("src","/assets/google/google-g-icon.png")
  expect(button.querySelector("img")).toHaveAttribute("alt","")
  expect(button.querySelector("img")).toHaveAttribute("aria-hidden","true")
  expect(button).toHaveAttribute("type","button")
  fireEvent.click(button)
 }
 expect(onLogin).toHaveBeenCalledTimes(2)
 expect(header).toHaveClass("google-sso-button--icon-only")
 expect(header).not.toHaveTextContent("Google 로그인")
 expect(header).toHaveAttribute("aria-label","Google 로그인")
 expect(header.querySelector("img")).toHaveAttribute("width","28")
 expect(main).toHaveClass("google-sso-button--primary")
 expect(screen.getByRole("link",{name:"시급 계산기"})).toHaveAttribute("href","/hourly-pay/")
})

test("landing preserves simulation and reuses rights carousel before it; guest opens full guide without OAuth",()=>{
 const onLogin=jest.fn()
 const {container}=render(<PublicIntro onLogin={onLogin}/>)
 const carousel=container.querySelector(".public-discovery .rights-vertical-feed")
 const demo=screen.getByLabelText("실제 화면 사용 시연")
 expect(carousel).toBeTruthy()
 expect(carousel.compareDocumentPosition(demo)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
 fireEvent.click(screen.getByRole("link",{name:"전체 150개 가이드"}))
 expect(screen.getByRole("searchbox")).toBeInTheDocument()
 expect(onLogin).not.toHaveBeenCalled()
 expect(screen.queryByTestId("authenticated-discussion")).not.toBeInTheDocument()
})
test("direct guest article opens full source-backed content without authenticated discussion",()=>{
 window.history.replaceState(null,"","/#/rights/rest-time-001")
 const onLogin=jest.fn()
 render(<PublicIntro onLogin={onLogin}/>)
 expect(screen.getByText("공식 출처",{selector:"h2"})).toBeInTheDocument()
 expect(screen.queryByTestId("authenticated-discussion")).not.toBeInTheDocument()
 fireEvent.click(screen.getByRole("button",{name:"로그인하고 커뮤니티 이용하기"}))
 expect(onLogin).toHaveBeenCalledTimes(1)
})
test.each(["#/payroll","#/analytics","#/community/moderation","#/community/new"])("guest private route %s renders landing instead of protected workspace",hash=>{
 window.history.replaceState(null,"","/"+hash)
 render(<PublicIntro onLogin={jest.fn()}/>)
 expect(screen.getByRole("heading",{level:1,name:/일한 시간은/})).toBeInTheDocument()
 expect(screen.queryByTestId("authenticated-discussion")).not.toBeInTheDocument()
})

test("guest community uses the shared workspace, active navigation, and login gate without private data",()=>{
 window.history.replaceState(null,"","/#/community")
 const onLogin=jest.fn()
 const {container}=render(<PublicIntro onLogin={onLogin}/>)
 expect(container.querySelector(".v02-workspace .v02-sidebar .v02-nav")).toBeTruthy()
 expect(screen.getByRole("link",{name:"커뮤니티"})).toHaveAttribute("aria-current","page")
 expect(screen.getByRole("link",{name:"권리 가이드"})).not.toHaveAttribute("aria-current")
 expect(screen.queryByTestId("authenticated-discussion")).not.toBeInTheDocument()
 fireEvent.click(screen.getByRole("button",{name:"Google 계정으로 계속하기"}))
 expect(onLogin).toHaveBeenCalledTimes(1)
})
