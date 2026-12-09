import React from "react"
import "@testing-library/jest-dom"
import {act,fireEvent,render,screen,within} from "@testing-library/react"
import RightsVerticalFeed from "./RightsVerticalFeed"
import {rightsTips} from "./rightsTips"
const visible=()=>within(screen.getByRole("region",{name:"권리 가이드 순환 목록"})).getAllByRole("link")
const ids=()=>visible().map(e=>e.dataset.guideId)
const advance=ms=>act(()=>jest.advanceTimersByTime(ms))
function media(mobile=false,reduced=false){
 window.matchMedia=jest.fn(q=>({matches:q.includes("max-width")?mobile:reduced,addEventListener:jest.fn(),removeEventListener:jest.fn()}))
}
beforeEach(()=>{jest.useFakeTimers();sessionStorage.removeItem("sigub-public-rights-index");media()})
afterEach(()=>{jest.useRealTimers()})
test("desktop shows four links and rotates up every 4 seconds, without rendering the corpus",()=>{
 const {container}=render(<RightsVerticalFeed onOpenArticle={jest.fn()}/>)
 expect(ids()).toEqual(rightsTips.slice(0,4).map(t=>t.id))
 expect(container.querySelectorAll(".rights-feed-entry")).toHaveLength(6)
 advance(4000)
 expect(container.querySelector(".rights-feed-track")).toHaveAttribute("data-direction","1")
 advance(420)
 expect(ids()).toEqual(rightsTips.slice(1,5).map(t=>t.id))
})
test("mobile renders three accessible links, manual navigation wraps in either direction",()=>{
 media(true,true)
 const {container}=render(<RightsVerticalFeed onOpenArticle={jest.fn()}/>)
 expect(visible()).toHaveLength(3)
 expect(container.querySelectorAll(".rights-feed-entry")).toHaveLength(5)
 fireEvent.click(screen.getByRole("button",{name:"이전 권리 가이드"}))
 expect(ids()).toEqual([rightsTips.at(-1).id,rightsTips[0].id,rightsTips[1].id])
 fireEvent.click(screen.getByRole("button",{name:"다음 권리 가이드"}))
 expect(ids()[0]).toBe(rightsTips[0].id)
})
test("all 150 guides occur exactly once in a complete manual rotation",()=>{
 media(false,true)
 render(<RightsVerticalFeed onOpenArticle={jest.fn()}/>)
 const seen=new Set()
 for(let i=0;i<rightsTips.length;i++){seen.add(ids()[0]);fireEvent.click(screen.getByRole("button",{name:"다음 권리 가이드"}))}
 expect(seen.size).toBe(150)
 expect(ids()[0]).toBe(rightsTips[0].id)
})
test("hover, focus, explicit pause and touch interrupt automatic movement; title opens selected article",()=>{
 const onOpenArticle=jest.fn()
 render(<RightsVerticalFeed onOpenArticle={onOpenArticle}/>)
 const region=screen.getByRole("region",{name:"권리 가이드 순환 목록"})
 fireEvent.mouseEnter(region);advance(9000);expect(ids()[0]).toBe(rightsTips[0].id)
 fireEvent.mouseLeave(region);fireEvent.focus(visible()[0]);advance(9000);expect(ids()[0]).toBe(rightsTips[0].id)
 fireEvent.blur(visible()[0],{relatedTarget:document.body})
 fireEvent.click(screen.getByRole("button",{name:"자동 순환 정지"}));advance(9000);expect(ids()[0]).toBe(rightsTips[0].id)
 fireEvent.click(screen.getByRole("button",{name:"자동 순환 재생"}))
 fireEvent.touchStart(region.querySelector(".rights-feed-viewport"),{touches:[{clientY:120}]});advance(9000)
 expect(ids()[0]).toBe(rightsTips[0].id)
 fireEvent.touchEnd(region.querySelector(".rights-feed-viewport"),{changedTouches:[{clientY:60}]});advance(420)
 expect(ids()[0]).toBe(rightsTips[1].id)
 fireEvent.click(visible()[0]);expect(onOpenArticle).toHaveBeenCalledWith(rightsTips[1].id)
})
test("reduced motion defaults to paused",()=>{
 media(false,true)
 render(<RightsVerticalFeed onOpenArticle={jest.fn()}/>)
 advance(10000)
 expect(ids()[0]).toBe(rightsTips[0].id)
 expect(screen.getByRole("button",{name:"자동 순환 재생"})).toBeInTheDocument()
})
