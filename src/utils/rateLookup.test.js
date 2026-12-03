import { matchHourlyRates, fetchHourlyRateMap } from "./rateLookup"
const rows=[{id:"a",job_id:"j",wage_type:"hourly",date:"2026-06-30"},{id:"b",job_id:"j",wage_type:"hourly",date:"2026-07-01"},{id:"c",job_id:"k",wage_type:"daily",date:"2026-07-01"}]
const rates=[{job_id:"j",effective_date:"2026-01-01",end_date:"2026-06-30",hourly_rate:"10320"},{job_id:"j",effective_date:"2026-07-01",end_date:null,hourly_rate:11000}]
test("inclusive period end and next effective day",()=>{
 expect([...matchHourlyRates(rows,rates)]).toEqual([["a",10320],["b",11000]])
})
test("overlap does not guess an hourly rate",()=>{
 expect([...matchHourlyRates(rows,[...rates,{job_id:"j",effective_date:"2026-07-01",end_date:null,hourly_rate:12000}])]).toEqual([["a",10320]])
})
test("multiple records share one network query",async()=>{
 const query={select:jest.fn().mockReturnThis(),eq:jest.fn().mockReturnThis(),in:jest.fn().mockReturnThis(),lte:jest.fn().mockReturnThis(),or:jest.fn().mockReturnThis(),order:jest.fn().mockReturnThis(),range:jest.fn().mockResolvedValue({data:rates,error:null})}
 const client={from:jest.fn().mockReturnValue(query)}
 expect([...await fetchHourlyRateMap(client,"u",rows)]).toEqual([["a",10320],["b",11000]])
 expect(client.from).toHaveBeenCalledTimes(1)
})
