import {act,renderHook,waitFor} from "@testing-library/react"
import {useRateEditor} from "./useRateEditor"
const mockRate=jest.fn()
jest.mock("../../supabaseClient",()=>({supabase:{}}))
jest.mock("./jobRepository",()=>({queryLatestRate:(...a)=>mockRate(...a)}))
const jobs=[{id:"j"}],onClose=jest.fn(),onSaveHourlyRate=jest.fn()
const session=(id,token)=>({user:{id},access_token:token})
test("same-account token refresh does not refetch or overwrite unsaved rate",async()=>{
 mockRate.mockReset();mockRate.mockResolvedValue({hourly_rate:12000,effective_date:"2026-12-01"})
 const {result,rerender}=renderHook(({s})=>useRateEditor({isOpen:true,session:s,jobs,onClose,onSaveHourlyRate}),{initialProps:{s:session("a","old")}})
 await waitFor(()=>expect(result.current.rateLoading).toBe(false))
 expect(result.current.hourlyRate).toBe(12000)
 act(()=>result.current.setHourlyRate(15000))
 rerender({s:session("a","new")})
 expect(result.current.hourlyRate).toBe(15000)
 expect(mockRate).toHaveBeenCalledTimes(1)
})

test("only absent history receives calculator rate and date; no automatic save",async()=>{
 mockRate.mockReset();mockRate.mockResolvedValue(null);onSaveHourlyRate.mockReset()
 const {result}=renderHook(()=>useRateEditor({isOpen:true,session:session("a","token"),jobs,onClose,onSaveHourlyRate,prefill:{jobId:"j",rate:12500,date:"2026-12-05"}}))
 await waitFor(()=>expect(result.current.suggested).toBe(true))
 expect(result.current.hourlyRate).toBe(12500)
 expect(result.current.effectiveDate).toBe("2026-12-05")
 expect(onSaveHourlyRate).not.toHaveBeenCalled()
 // Another device writes a rate before the explicit save.
 mockRate.mockResolvedValue({hourly_rate:13000,effective_date:"2026-12-05"})
 await act(async()=>result.current.handleSave())
 expect(result.current.rateError).toBe(true)
 expect(onSaveHourlyRate).not.toHaveBeenCalled()
})
test("existing history is never replaced by the calculator suggestion",async()=>{
 mockRate.mockReset();mockRate.mockResolvedValue({hourly_rate:14000,effective_date:"2026-11-01"})
 const {result}=renderHook(()=>useRateEditor({isOpen:true,session:session("a","token"),jobs,onClose,onSaveHourlyRate,prefill:{jobId:"j",rate:12500,date:"2026-12-05"}}))
 await waitFor(()=>expect(result.current.hourlyRate).toBe(14000))
 expect(result.current.suggested).toBe(false)
 expect(result.current.effectiveDate).toBe("2026-11-01")
})
