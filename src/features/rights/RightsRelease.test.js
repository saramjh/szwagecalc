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
