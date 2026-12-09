import React from "react"
import {act,fireEvent,render,screen,waitFor} from "@testing-library/react"
import "@testing-library/jest-dom"
import CalculatorTools from "./CalculatorTools"
import {shift,holiday} from "./calculatorController"
import {validateCalculatorDraft} from "./calculatorDraft"
const mockRate=jest.fn()
jest.mock("../../supabaseClient",()=>({supabase:{}}))
jest.mock("../jobs/jobRepository",()=>({queryEffectiveRate:(...args)=>mockRate(...args)}))
const jobs=[{id:"job-a",job_name:"카페"}]
beforeEach(()=>{mockRate.mockReset();HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")};HTMLDialogElement.prototype.close=function(){this.removeAttribute("open")}})
test("same overnight and conditional holiday calculations",()=>{
 expect(shift("22:00","06:00",30)).toMatchObject({paid:450,overnight:true});expect(shift("22:00","22:00",0)).toBeNull()
 expect(holiday(10700,20,"yes").result).toBe("42,800원");expect(holiday(10700,14.75,"yes").valid).toBe(false);expect(holiday(10700,20.1,"yes").valid).toBe(false)
})
test("authenticated hourly calculator only creates an explicit valid draft",()=>{
 const carry=jest.fn(()=>true),navigate=jest.fn();render(<CalculatorTools route="tools" navigate={navigate} jobs={jobs} userId="owner" onCarry={carry}/>)
 fireEvent.input(screen.getByLabelText("시급"),{target:{value:"10700"}})
 fireEvent.input(screen.getByLabelText("출근"),{target:{value:"22:00"}});fireEvent.input(screen.getByLabelText("퇴근"),{target:{value:"06:00"}});fireEvent.input(screen.getByLabelText("무급 휴게"),{target:{value:"30"}})
 expect(screen.getByText("80,250원")).toBeInTheDocument();expect(carry).not.toHaveBeenCalled();expect(mockRate).not.toHaveBeenCalled()
 fireEvent.click(screen.getByRole("button",{name:"이 근무를 장부에 가져오기"}));expect(carry).toHaveBeenCalledTimes(1);expect(validateCalculatorDraft(carry.mock.calls[0][0])).toMatchObject({amount:80250,start:"22:00",end:"06:00"})
})
test("explicit registered rate lookup is date and owner scoped",async()=>{
 mockRate.mockResolvedValue({status:"ready",rate:13500});const carry=jest.fn();render(<CalculatorTools route="tools" navigate={jest.fn()} jobs={jobs} userId="owner" onCarry={carry}/>)
 fireEvent.click(screen.getByRole("button",{name:"등록 시급 사용"}));fireEvent.change(screen.getByLabelText("직업"),{target:{value:"job-a"}});fireEvent.change(screen.getByLabelText("시급 기준일"),{target:{value:"2026-12-09"}});expect(mockRate).not.toHaveBeenCalled()
 fireEvent.click(screen.getByRole("button",{name:"등록 시급 불러오기"}));await waitFor(()=>expect(screen.getByLabelText("시급")).toHaveValue(13500));expect(mockRate).toHaveBeenCalledWith(expect.anything(),"owner","job-a","2026-12-09");expect(carry).not.toHaveBeenCalled()
})
test("work-time continuation preserves input within the account workspace",()=>{
 const carry=jest.fn();function Harness(){const [route,setRoute]=React.useState("tools/work-time");return <CalculatorTools route={route} navigate={setRoute} jobs={jobs} userId="owner" onCarry={carry}/>};render(<Harness/>)
 fireEvent.input(screen.getByLabelText("출근"),{target:{value:"22:00"}});fireEvent.input(screen.getByLabelText("퇴근"),{target:{value:"06:00"}});fireEvent.input(screen.getByLabelText("무급 휴게시간(분)"),{target:{value:"30"}});expect(screen.getByText("7시간 30분")).toBeInTheDocument();fireEvent.click(screen.getByRole("link",{name:"시급·알바비 계산기로 이동"}));expect(screen.getByLabelText("출근")).toHaveValue("22:00");expect(screen.getByLabelText("퇴근")).toHaveValue("06:00");expect(screen.getByLabelText("무급 휴게")).toHaveValue(30);expect(carry).not.toHaveBeenCalled()
})
test("stale rate result cannot be applied after switching job or date",async()=>{
 let resolve;mockRate.mockReturnValue(new Promise(r=>resolve=r));render(<CalculatorTools route="tools" navigate={jest.fn()} jobs={jobs} userId="owner" onCarry={jest.fn()}/>);fireEvent.click(screen.getByRole("button",{name:"등록 시급 사용"}));fireEvent.change(screen.getByLabelText("직업"),{target:{value:"job-a"}});fireEvent.click(screen.getByRole("button",{name:"등록 시급 불러오기"}));fireEvent.change(screen.getByLabelText("시급 기준일"),{target:{value:"2026-01-01"}});await act(async()=>resolve({status:"ready",rate:99999}));expect(screen.getByLabelText("시급")).toHaveValue(12000)
})
