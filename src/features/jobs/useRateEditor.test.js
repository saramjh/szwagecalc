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
