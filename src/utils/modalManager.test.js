import React from "react"
import {render,fireEvent,screen} from "@testing-library/react"
import {modalManager,useModalManager} from "./modalManager"
function Probe({id}){
 const {openModal,closeModal}=useModalManager()
 return <><button onClick={openModal}>{id} open</button><button onClick={closeModal}>{id} close</button></>
}
beforeEach(()=>modalManager.resetAllModals())
test("duplicate open, unopened close, and nested modal ownership",()=>{
 const {unmount}=render(<><Probe id="a"/><Probe id="b"/></>)
 fireEvent.click(screen.getByText("a open"));fireEvent.click(screen.getByText("a open"))
 fireEvent.click(screen.getByText("b close"))
 expect(modalManager.getActiveModals()).toBe(1)
 expect(document.body.classList.contains("modal-open")).toBe(true)
 fireEvent.click(screen.getByText("b open"));expect(modalManager.getActiveModals()).toBe(2)
 fireEvent.click(screen.getByText("a close"));expect(modalManager.getActiveModals()).toBe(1)
 unmount();expect(modalManager.getActiveModals()).toBe(0)
 expect(document.body.classList.contains("modal-open")).toBe(false)
})
