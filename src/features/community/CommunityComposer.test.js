import React from "react"
import "@testing-library/jest-dom"
import {fireEvent,render,screen,waitFor} from "@testing-library/react"
import {CommunityComposer} from "./RightsCommunity"
jest.mock("./useCommunityServer",()=>({getCommunityConnection:jest.fn(),useCommunityPage:jest.fn(),activityChanged:jest.fn()}))
jest.mock("../rights/rightsTips",()=>({rightsTips:[]}))
beforeAll(()=>{if(!window.crypto?.randomUUID)Object.defineProperty(window,"crypto",{configurable:true,value:{randomUUID:()=>"00000000-0000-4000-8000-000000000001"}})})
const fill=(kind)=>{
 if(kind==="question")fireEvent.change(screen.getByLabelText("제목"),{target:{value:"휴게시간 질문"}})
 fireEvent.change(screen.getByLabelText(kind==="question"?"상황과 질문":kind==="answer"?"답변":"내용"),{target:{value:"휴게시간이 궁금합니다."}})
}
const form=()=>screen.getByRole("form",{name:"커뮤니티 글 작성"})
const button=()=>screen.getByRole("button",{name:/^(질문|답변|댓글) 등록$/})
const checkbox=()=>screen.getByRole("checkbox")
test.each(["question","answer","comment"])("%s: confirmation gates submission, edits revoke confirmation, successful submit resets",async kind=>{
 const onSubmit=jest.fn().mockResolvedValue(undefined)
 render(<CommunityComposer kind={kind} onSubmit={onSubmit} server/>)
 expect(button()).toBeDisabled()
 fill(kind);expect(button()).toBeDisabled()
 // Programmatic form submission still validates even without native button behavior.
 fireEvent.submit(form());expect(onSubmit).not.toHaveBeenCalled()
 fireEvent.click(checkbox());expect(button()).toBeEnabled()
 fireEvent.change(screen.getByRole("textbox",{name:/^(상황과 질문|답변|내용)$/}),{target:{value:"내용을 수정했습니다."}})
 expect(checkbox()).not.toBeChecked();expect(button()).toBeDisabled()
 fireEvent.click(checkbox());expect(button()).toBeEnabled()
 fireEvent.click(button());await waitFor(()=>expect(button()).toBeDisabled());await waitFor(()=>expect(checkbox()).not.toBeChecked())
 expect(onSubmit).toHaveBeenCalledTimes(1)
 expect(onSubmit.mock.calls[0][0]).toMatchObject({confirmed:true,body:"내용을 수정했습니다."})
 expect(button()).toBeDisabled();expect(checkbox()).not.toBeChecked()
})
test("checking an empty or identifiable draft never enables submission",()=>{
 render(<CommunityComposer kind="comment" server onSubmit={jest.fn()}/>)
 fireEvent.click(checkbox());expect(button()).toBeDisabled()
 fireEvent.change(screen.getByRole("textbox",{name:/^(상황과 질문|답변|내용)$/}),{target:{value:"example@example.invalid"}})
 fireEvent.click(checkbox());expect(button()).toBeDisabled()
 expect(screen.getByText("이메일 정보를 지운 뒤 다시 확인하세요.")).toBeInTheDocument()
})

test.each(["answer","comment"])("inline reply composer preserves confirmation and binds exact %s target",async kind=>{
 const {ThreadedReplies}=require("./RightsCommunity")
 const page={mutate:jest.fn().mockResolvedValue({})},connection={client:{},userId:"synthetic",qa:true}
 const entry={id:"reply-target",threadId:"thread-target",articleId:kind==="comment"?"rest-time-001":null,kind,title:"",topic:"",body:"원댓글",status:"visible",aliasNo:2,isMine:false,date:"2026-12-09"}
 render(<ThreadedReplies entries={[entry]} page={page} connection={connection} postingOpen/>)
 fireEvent.click(screen.getByRole("button",{name:"답글 달기"}))
 expect(screen.getByRole("heading",{name:"익명 2에게 답글 작성"})).toBeInTheDocument()
 fireEvent.change(screen.getByLabelText("답글"),{target:{value:"대댓글 검증 내용"}})
 expect(screen.getByRole("button",{name:"답글 등록"})).toBeDisabled()
 fireEvent.click(screen.getByRole("checkbox"))
 fireEvent.click(screen.getByRole("button",{name:"답글 등록"}));await screen.findByText("답글을 등록했습니다.")
 expect(page.mutate).toHaveBeenCalledTimes(1)
 expect(page.mutate).toHaveBeenCalledWith("post",expect.objectContaining({kind,parent_id:entry.id,confirmed:true,...(kind==="answer"?{thread_id:entry.threadId}:{article_id:entry.articleId})}))
 expect(screen.queryByRole("heading",{name:"익명 2에게 답글 작성"})).not.toBeInTheDocument()
 expect(screen.getByText("답글을 등록했습니다.")).toBeInTheDocument()
})
