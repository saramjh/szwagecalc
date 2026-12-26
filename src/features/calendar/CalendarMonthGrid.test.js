import React from "react"
import {render,fireEvent,screen} from "@testing-library/react"
import CalendarMonthGrid from "./CalendarMonthGrid"

function pointer(node,type,x,y,id=1,primary=true){
 const e=new MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y})
 Object.defineProperties(e,{pointerType:{value:"touch"},pointerId:{value:id},isPrimary:{value:primary}})
 fireEvent(node,e)
}
function setup(){
 const onPrev=jest.fn(),onNext=jest.fn(),onDate=jest.fn()
 render(<CalendarMonthGrid month="2026-05" date={new Date(2026,4,1)} calendar={[<button key="1" onClick={onDate}>날짜</button>]} onPrev={onPrev} onNext={onNext} onToday={jest.fn()}/>)
 const viewport=screen.getByRole("group",{name:"날짜 선택"}),cell=screen.getByRole("button",{name:"날짜"})
 Object.defineProperty(viewport,"clientWidth",{value:350})
 viewport.setPointerCapture=jest.fn()
 return {viewport,cell,onPrev,onNext,onDate}
}
test("implicit child capture loss does not cancel a deliberate swipe or open a date",()=>{
 const {viewport,cell,onNext,onDate}=setup()
 pointer(cell,"pointerdown",250,100)
 pointer(cell,"pointermove",225,102)
 expect(viewport.setPointerCapture).toHaveBeenCalledWith(1)
 pointer(cell,"lostpointercapture",225,102)
 pointer(viewport,"pointermove",140,105)
 pointer(viewport,"pointerup",130,105)
 expect(onNext).toHaveBeenCalledTimes(1)
 fireEvent.click(cell,{detail:1})
 expect(onDate).not.toHaveBeenCalled()
 pointer(cell,"pointerdown",150,100)
 pointer(cell,"pointerup",150,100)
 fireEvent.click(cell,{detail:1})
 expect(onDate).toHaveBeenCalledTimes(1)
})
test("vertical, short horizontal, and cancelled gestures never change months",()=>{
 const {viewport,cell,onPrev,onNext,onDate}=setup()
 pointer(cell,"pointerdown",200,200)
 pointer(cell,"pointermove",201,120)
 pointer(cell,"pointerup",201,120)
 pointer(cell,"pointerdown",200,200)
 pointer(cell,"pointermove",172,200)
 pointer(viewport,"pointerup",172,200)
 fireEvent.click(cell,{detail:1})
 expect(onDate).not.toHaveBeenCalled()
 pointer(cell,"pointerdown",200,200)
 pointer(cell,"pointermove",100,200)
 pointer(viewport,"pointercancel",100,200)
 expect(onNext).not.toHaveBeenCalled()
 expect(onPrev).not.toHaveBeenCalled()
})
test("a second touch cancels the drag, and keyboard activation remains independent",()=>{
 const {viewport,cell,onNext,onDate}=setup()
 pointer(cell,"pointerdown",240,150)
 pointer(cell,"pointermove",215,150)
 pointer(cell,"pointerdown",200,175,2,false)
 pointer(viewport,"pointermove",100,150)
 pointer(viewport,"pointerup",90,150)
 expect(onNext).not.toHaveBeenCalled()
 fireEvent.click(cell,{detail:0})
 expect(onDate).toHaveBeenCalledTimes(1)
})
