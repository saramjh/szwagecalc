import {readRecordPages} from "./readRecordPages"
const entries=(n,start=0)=>Array.from({length:n},(_,i)=>({id:String(start+i)}))
test("reads beyond PostgREST limit; no redundant request at exact count",async()=>{
 const range=jest.fn()
 range.mockResolvedValueOnce({data:entries(500),count:1000}).mockResolvedValueOnce({data:entries(500,500),count:1000})
 const result=await readRecordPages(()=>({range}))
 expect(result).toHaveLength(1000);expect(range.mock.calls).toEqual([[0,499],[500,999]])
})
test("handles lower server cap using actual page length",async()=>{
 const range=jest.fn().mockResolvedValueOnce({data:entries(200),count:401}).mockResolvedValueOnce({data:entries(200,200),count:401}).mockResolvedValueOnce({data:entries(1,400),count:401})
 expect(await readRecordPages(()=>({range}))).toHaveLength(401)
 expect(range.mock.calls).toEqual([[0,499],[200,699],[400,899]])
})
test.each([
 [{data:[],count:5}],
 [{data:entries(1),count:null}],
 [{data:[{id:"a"},{id:"a"}],count:2}],
 [{data:entries(1),count:2},{data:entries(1,1),count:3}]
])("rejects incomplete or inconsistent pages (%j)",async(...pages)=>{
 const range=jest.fn();for(const page of pages)range.mockResolvedValueOnce(page)
 await expect(readRecordPages(()=>({range}))).rejects.toThrow()
})
