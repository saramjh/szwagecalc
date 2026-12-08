import React from "react"
import "@testing-library/jest-dom"
import {fireEvent,render,screen} from "@testing-library/react"
import PublicIntro from "./PublicIntro"

jest.mock("../../app/runtime",()=>({DEMO_ENABLED:false}))
jest.mock("../../components/DesignShell",()=>({IncubatorBrand:()=> <span>시급이요</span>}))
jest.mock("./AnimatedLedgerDemo",()=>()=>null)
jest.mock("../calculator/calculatorDraft",()=>({readCalculatorDraft:()=>null}))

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
 expect(screen.getByRole("link",{name:"시급 계산기"})).toHaveAttribute("href","/seo-preview/hourly-pay/index.html")
})
