import {decodeAdmin,adminRequest} from "./communityAdminApi"
const id="00000000-0000-0000-0000-000000000001"
const entry={id,thread_id:id,kind:"question",title:"test",body:"test",topic:"기타",status:"visible",date:"2026-12-06 10:00",revision:0,report_count:1,report_reasons:{spam:1},appeal_pending:false,hidden_reason:null}
const page=entries=>({entries,offset:0,limit:30})
test("admin list refuses account identity and unknown properties",()=>{
 expect(decodeAdmin("admin_list",page([entry])).entries).toEqual([entry])
 for(const field of ["owner_id","email","account_id"])expect(()=>decodeAdmin("admin_list",page([{...entry,[field]:id}]))).toThrow()
})
test("author response is explicit and minimal",()=>{
 expect(decodeAdmin("admin_author",{account_id:id,email:"a@example.invalid"})).toEqual({account_id:id,email:"a@example.invalid"})
 expect(()=>decodeAdmin("admin_author",{account_id:id,email:null,user_metadata:{}})).toThrow()
})
test("malformed admin data and oversized batch responses fail closed",()=>{
 expect(()=>decodeAdmin("admin_list",page([{...entry,report_reasons:{other:-1}}]))).toThrow()
 expect(()=>decodeAdmin("admin_purge",{changed:51})).toThrow()
 expect(decodeAdmin("admin_purge",{changed:2})).toEqual({changed:2})
})
test("RPC identity and action are bound explicitly",async()=>{
 const client={rpc:jest.fn().mockResolvedValue({data:{words:[]}})}
 await expect(adminRequest({client,userId:id},"admin_words")).resolves.toEqual({words:[]})
 expect(client.rpc).toHaveBeenCalledWith("community_action",{expected_user:id,action:"admin_words",args:{}})
 await expect(adminRequest({client,userId:id},"list")).rejects.toThrow()
})
