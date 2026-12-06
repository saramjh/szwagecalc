import React from "react"
import "@testing-library/jest-dom"
import {act,fireEvent,render,screen} from "@testing-library/react"
import {CommunityComposer} from "./RightsCommunity"
jest.mock("./useCommunityServer",()=>({getCommunityConnection:jest.fn(),useCommunityPage:jest.fn(),activityChanged:jest.fn()}))
jest.mock("../rights/rightsTips",()=>({rightsTips:[]}))
beforeAll(()=>{if(!globalThis.crypto?.randomUUID)Object.defineProperty(globalThis,"crypto",{configurable:true,value:{randomUUID:()=>"00000000-0000-4000-8000-000000000001"}})})
const fill=(kind)=>{
 if(kind==="question")fireEvent.change(screen.getByLabelText("제목"),{target:{value:"휴게시간 질문"}})
 fireEvent.change(screen.getByLabelText(kind==="question"?"상황과 질문":kind==="answer"?"답변":"내용"),{target:{value:"휴게시간이 궁금합니다."}})
}
const form=()=>document.querySelector(".rights-compose")
const button=()=>form().querySelector("button[type=submit]")
const checkbox=()=>screen.getByRole("checkbox")
test.each(["question","answer","comment"])("%s: confirmation gates submission, edits revoke confirmation, successful submit resets",async kind=>{
 const onSubmit=jest.fn().mockResolvedValue(undefined)
 render(<CommunityComposer kind={kind} onSubmit={onSubmit} server/>)
 expect(button()).toBeDisabled()
 fill(kind);expect(button()).toBeDisabled()
 // Programmatic form submission still validates even without native button behavior.
 fireEvent.submit(form());expect(onSubmit).not.toHaveBeenCalled()
 fireEvent.click(checkbox());expect(button()).toBeEnabled()
 fireEvent.change(form().querySelector("textarea"),{target:{value:"내용을 수정했습니다."}})
 expect(checkbox()).not.toBeChecked();expect(button()).toBeDisabled()
 fireEvent.click(checkbox());expect(button()).toBeEnabled()
 await act(async()=>fireEvent.click(button()))
 expect(onSubmit).toHaveBeenCalledTimes(1)
 expect(onSubmit.mock.calls[0][0]).toMatchObject({confirmed:true,body:"내용을 수정했습니다."})
 expect(button()).toBeDisabled();expect(checkbox()).not.toBeChecked()
})
test("checking an empty or identifiable draft never enables submission",()=>{
 render(<CommunityComposer kind="comment" server onSubmit={jest.fn()}/>)
 fireEvent.click(checkbox());expect(button()).toBeDisabled()
 fireEvent.change(form().querySelector("textarea"),{target:{value:"example@example.invalid"}})
 fireEvent.click(checkbox());expect(button()).toBeDisabled()
 expect(screen.getByText("이메일 정보를 지운 뒤 다시 확인하세요.")).toBeInTheDocument()
})
