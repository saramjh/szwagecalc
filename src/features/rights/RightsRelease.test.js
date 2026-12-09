import React from "react"
import {render,fireEvent,screen} from "@testing-library/react"
import RightsArticlePage from "./RightsArticlePage"
import RightsNote from "./RightsNote"
import {rightsTips} from "./rightsTips"
jest.mock("../../app/runtime",()=>({COMMUNITY_ENABLED:false,RIGHTS_ENABLED:true}))
jest.mock("../community/RightsCommunity",()=>({ArticleDiscussion:()=> <div>UNEXPECTED_COMMENTS</div>}))
jest.mock("../../utils/modalManager",()=>({useModalManager:()=>({openModal:()=>{},closeModal:()=>{}})}))
test("rights-only detail routes do not render community composers; all articles have sources",()=>{
 const navigate=jest.fn()
 const {rerender}=render(<RightsArticlePage route="rights" navigate={navigate}/>)
 for(const tip of rightsTips){
  rerender(<RightsArticlePage route={"rights/"+tip.id} navigate={navigate}/>)
  expect(screen.getByRole("heading",{level:1}).textContent).toBe(tip.headline)
  expect(screen.queryByText("UNEXPECTED_COMMENTS")).toBeNull()
  expect(screen.getByText("공식 출처")).toBeTruthy()
 }
})
test("carousel traverses all approved tips and opens the matching article",()=>{
 sessionStorage.setItem("sigub-rights-index","0")
 const open=jest.fn()
 render(<RightsNote compact onOpenArticle={open}/>)
 for(const tip of rightsTips){
  fireEvent.click(screen.getByRole("button",{name:"권리 팁: "+tip.headline}))
  expect(open).toHaveBeenLastCalledWith(tip.id)
  fireEvent.click(screen.getByRole("button",{name:"다음 권리 팁"}))
 }
 expect(screen.getByRole("button",{name:"권리 팁: "+rightsTips[0].headline})).toBeTruthy()
})

test("compact carousel rotates, pauses on hover/manual action, resumes only when requested",()=>{
 const {act}=require("@testing-library/react")
 jest.useFakeTimers()
 try{
  sessionStorage.setItem("sigub-rights-index","0")
  const {container}=render(<RightsNote compact onOpenArticle={()=>{}}/>)
  const region=container.querySelector(".rights-note")
  const current=()=>container.querySelector(".rights-link").getAttribute("aria-label")
  const first=current()
  act(()=>jest.advanceTimersByTime(7000))
  expect(current()).not.toBe(first)
  const second=current()
  fireEvent.mouseEnter(region)
  act(()=>jest.advanceTimersByTime(14000))
  expect(current()).toBe(second)
  fireEvent.mouseLeave(region)
  fireEvent.click(screen.getByRole("button",{name:"다음 권리 팁"}))
  const third=current()
  act(()=>jest.advanceTimersByTime(14000))
  expect(current()).toBe(third)
  fireEvent.click(screen.getByRole("button",{name:"자동 순환 재생"}))
  act(()=>jest.advanceTimersByTime(7000))
  expect(current()).not.toBe(third)
 }finally{jest.useRealTimers()}
})

test("evidence-only filter shows 103 case articles and combines with category search",()=>{
 render(<RightsArticlePage route="rights" navigate={jest.fn()}/>)
 fireEvent.click(screen.getByLabelText("실제 사례 포함 글만 보기"))
 expect(screen.getByRole("status").textContent).toContain("103개")
 fireEvent.click(screen.getByRole("button",{name:"근무시간·휴게"}))
 expect(screen.getByRole("status").textContent).toContain("12개")
})

test("daily feature follows actual article ID, hides only during text search",()=>{
 const navigate=jest.fn()
 const {container}=render(<RightsArticlePage route="rights" navigate={navigate}/>)
 const feature=container.querySelector(".editorial-feature")
 expect(feature).toBeTruthy()
 expect(container.querySelectorAll(".editorial-feature")).toHaveLength(1)
 fireEvent.click(feature)
 expect(navigate).toHaveBeenCalledWith("rights/"+feature.dataset.articleId)
 fireEvent.change(screen.getByRole("searchbox"),{target:{value:"주휴수당"}})
 expect(container.querySelector(".editorial-feature")).toBeNull()
 fireEvent.change(screen.getByRole("searchbox"),{target:{value:""}})
 expect(container.querySelector(".editorial-feature").dataset.articleId).toBe(feature.dataset.articleId)
 fireEvent.click(screen.getByLabelText("실제 사례 포함 글만 보기"))
 expect(container.querySelector(".editorial-feature")).toBeTruthy()
})

test("all 150 articles are traversable once across 13 pages; category features and filters reset page",()=>{
 const {container}=render(<RightsArticlePage route="rights" navigate={jest.fn()}/>)
 const ids=()=>Array.from(container.querySelectorAll(".editorial-story"),node=>node.dataset.articleId)
 const seen=[]
 for(let page=1;page<=13;page++){
  expect(ids()).toHaveLength(page===13?6:12)
  expect(container.querySelector(".editorial-headline h2").textContent).toBe("전체 헤드라인")
  expect(screen.getByRole("status").textContent).toContain(`${page}/13`)
  seen.push(...ids())
  if(page<13)fireEvent.click(screen.getByRole("button",{name:"다음 페이지"}))
 }
 expect(new Set(seen).size).toBe(150)
 expect(new Set(seen)).toEqual(new Set(rightsTips.map(t=>t.id)))
 expect(screen.getByRole("button",{name:"다음 페이지"}).disabled).toBe(true)
 for(const cat of ["근로계약","임금·수당","근무시간·휴게","사회보험·세금","퇴직·휴가"]){
  fireEvent.click(screen.getByRole("button",{name:cat,exact:true}))
  expect(container.querySelector(".editorial-headline h2").textContent).toBe(cat+" 헤드라인")
  expect(container.querySelector(".editorial-headline .editorial-feature .editorial-category").textContent).toBe(cat)
  expect(container.querySelector(".rights-article-index .editorial-feature")).toBeNull()
  expect(ids().every(id=>rightsTips.find(t=>t.id===id).category===cat)).toBe(true)
  expect(screen.getByRole("status").textContent).toContain("1/")
 }
 fireEvent.change(screen.getByRole("searchbox"),{target:{value:"不存在의검색어"}})
 expect(ids()).toHaveLength(0)
 expect(container.querySelector(".rights-pagination")).toBeNull()
})

test("category-specific headline remains above the case-only result list",()=>{
 const {container}=render(<RightsArticlePage route="rights" navigate={jest.fn()}/>)
 fireEvent.click(screen.getByRole("button",{name:"근무시간·휴게"}))
 fireEvent.click(screen.getByLabelText("실제 사례 포함 글만 보기"))
 const feature=container.querySelector(".editorial-headline .editorial-feature")
 expect(feature).toBeTruthy()
 expect(rightsTips.find(t=>t.id===feature.dataset.articleId).case).toBeTruthy()
 expect(container.querySelector(".rights-article-index .editorial-feature")).toBeNull()
 expect(container.querySelectorAll(".editorial-story")).toHaveLength(12)
})
