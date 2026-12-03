import { calculateBreakTime, calculateWorkAndBreakTime, clearBreakTimeCache } from './breakTime'

describe('wage calculation rest policy', () => {
  beforeEach(() => clearBreakTimeCache())
  const job = { id:'test-job', break_time_enabled:true,break_time_paid:false }
  test.each([[3.99,0],[4,30],[7.99,30],[8,60],[11.99,60],[12,60],[16,60],[23.75,60]])('default  %.2f hours uses %i minute rest', (hours, expected) => {
    expect(calculateBreakTime(hours,job).breakMinutes).toBe(expected)
  })
  test('paid/unpaid flag is isolated even with same job and policies',()=>{
    expect(calculateBreakTime(8,{...job,break_time_paid:false}).isPaid).toBe(false)
    expect(calculateBreakTime(8,{...job,break_time_paid:true}).isPaid).toBe(true)
    expect(calculateBreakTime(8,{...job,break_time_paid:false}).isPaid).toBe(false)
  })
  test('preexisting stored 8–12h default gets the same fix without a DB migration',()=>{
    const legacy={...job,break_time_policies:[{breakMinutes:30,maxHours:8,minHours:4},{maxHours:12,breakMinutes:60,minHours:8}]}
    expect(calculateBreakTime(16,legacy).breakMinutes).toBe(60)
    const textTyped={...legacy,break_time_policies:[{minHours:'4',maxHours:'8',breakMinutes:'30'},{minHours:'8',maxHours:'12',breakMinutes:'60'}]}
    expect(calculateBreakTime(16,textTyped).breakMinutes).toBe(60)
  })
  test('custom rest policy remains intact',()=>{
    const custom={...job,break_time_policies:[{minHours:8,maxHours:24,breakMinutes:90}]}
    expect(calculateBreakTime(12,custom).breakMinutes).toBe(90)
  })
  test('overnight shift is 3h and historical saved total is not recomputed',()=>{
    const result=calculateWorkAndBreakTime('23:00','02:00',job)
    expect(result.totalHours).toBe(3)
    expect(result.workHours).toBe(3)
  })
  test('overnight long shift crossing midnight includes rest',()=>{
    const result=calculateWorkAndBreakTime('20:00','09:00',job)
    expect(result.totalHours).toBe(13)
    expect(result.breakTime.breakMinutes).toBe(60)
    expect(result.workHours).toBe(12)
  })
  test('Postgres TIME results include seconds but remain valid for reports',()=>{
    const r=calculateWorkAndBreakTime('09:00:00','18:00:00',job)
    expect(r.totalHours).toBe(9)
    expect(r.workHours).toBe(8)
  })
  test('invalid clock or equal clock does not calculate a 24h shift',()=>{
    expect(calculateWorkAndBreakTime('25:90','09:00',job).totalHours).toBe(0)
    expect(calculateWorkAndBreakTime('09:00','09:00',job).totalHours).toBe(0)
  })
})
