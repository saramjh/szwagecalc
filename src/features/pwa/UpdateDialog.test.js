import React from "react"
import {render,screen,fireEvent} from "@testing-library/react"
import UpdateDialog from "./UpdateDialog"

test("update prompt is an accessible confirmation using shared controls",()=>{
 const onLater=jest.fn(),onUpdate=jest.fn()
 render(<UpdateDialog onLater={onLater} onUpdate={onUpdate}/>)
 const dialog=screen.getByRole("dialog",{name:"새 버전이 준비되었어요"})
 const later=screen.getByRole("button",{name:"나중에"}),now=screen.getByRole("button",{name:"지금 업데이트"})
 expect(dialog.classList.contains("ledger-confirm-panel")).toBe(true)
 expect(later.classList.contains("sigub-secondary")).toBe(true)
 expect(now.classList.contains("sigub-primary")).toBe(true)
 expect(document.activeElement).toBe(later)
 fireEvent.keyDown(later,{key:"Tab",shiftKey:true})
 expect(document.activeElement).toBe(now)
 fireEvent.keyDown(now,{key:"Tab"})
 expect(document.activeElement).toBe(later)
 fireEvent.keyDown(later,{key:"Escape"})
 expect(onLater).toHaveBeenCalledTimes(1)
 expect(onUpdate).not.toHaveBeenCalled()
 fireEvent.click(now)
 expect(onUpdate).toHaveBeenCalledTimes(1)
})
