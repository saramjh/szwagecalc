// PostgREST has a server-side row limit. A successful response is not proof
// that the result was complete. Count + stable tie-breaker detect truncation.
export const RECORD_PAGE_SIZE=500
export async function readRecordPages(makeQuery){
 const rows=[],ids=new Set()
 let expected=null
 for(;;){
  const {data,error,count}=await makeQuery().range(rows.length,rows.length+RECORD_PAGE_SIZE-1)
  if(error)throw error
  if(!Array.isArray(data)||data.length>RECORD_PAGE_SIZE||!Number.isSafeInteger(count)||count<0)throw Error("Invalid paginated record response")
  if(expected!==null&&expected!==count)throw Error("Records changed during pagination; retry")
  expected=count
  for(const row of data){
   if(!row?.id||ids.has(row.id))throw Error("Records changed during pagination; retry")
   ids.add(row.id);rows.push(row)
  }
  if(rows.length===expected)return rows
  if(!data.length||rows.length>expected)throw Error("Incomplete record response; retry")
 }
}
