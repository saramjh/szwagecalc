import {communityRequest,decodeCommunityResponse,decodeCommunityEntry} from "./communityServer"
const user="00000000-0000-0000-0000-0000000000a1"
const entry={id:"10000000-0000-0000-0000-000000000001",thread_id:"20000000-0000-0000-0000-000000000001",kind:"question",title:"질문",topic:"기타",body:"합성 검증",status:"visible",alias_no:1,is_mine:false,is_author:true,date:"2026-12-05",article_id:null,answer_count:0,review_revision:0,hidden_reason:null,appeal_pending:false,appeal_used:false}
test("only audited thread alias projection is returned",()=>{const decoded=decodeCommunityEntry(entry);expect(decoded.aliasNo).toBe(1);expect(decoded.isMine).toBe(false);expect(decoded.ownerId).toBeUndefined();expect(decoded.authorKey).toBeUndefined()})
test.each(["user_id","owner_id","authorKey","email","created_at","request_id"])("rejects unexpected identity field %s",key=>expect(()=>decodeCommunityEntry({...entry,[key]:user})).toThrow())
test("foreign pending or hidden posts rejected outside moderator queue",()=>{for(const status of ["pending","hidden"])expect(()=>decodeCommunityResponse("list",{entries:[{...entry,status}],offset:0,limit:30})).toThrow()})
test("own pending post allowed, nonowner post result rejected",()=>{expect(decodeCommunityResponse("post",{entry:{...entry,is_mine:true,status:"pending"}}).entry.status).toBe("pending");expect(()=>decodeCommunityResponse("post",{entry})).toThrow()})
test("bounded page and own-content contract",()=>{expect(()=>decodeCommunityResponse("list",{entries:Array(31).fill(entry),offset:0,limit:30})).toThrow();expect(()=>decodeCommunityResponse("mine",{entries:[entry],offset:0,limit:30})).toThrow();expect(decodeCommunityResponse("list",{entries:[entry],offset:0,limit:30}).hasMore).toBe(false)})
test("expected account bound, no raw database error shown",async()=>{const rpc=jest.fn().mockResolvedValue({data:{entries:[entry],offset:0,limit:30}});await communityRequest({rpc},user,"list",{offset:0});expect(rpc).toHaveBeenCalledWith("community_action",{expected_user:user,action:"v2_list",args:{offset:0}});rpc.mockResolvedValue({error:{message:"private details"}});await expect(communityRequest({rpc},user,"list")).rejects.toThrow("커뮤니티 정보를 확인하지 못했습니다.")})

test("activity projections require ownership-safe shape and separate unread count",()=>{
 expect(decodeCommunityResponse("activity_count",{count:3})).toEqual({count:3})
 const item={thread_id:entry.thread_id,target_post_id:entry.id,title:"질문",excerpt:"답변",unread_count:3,date:"2026-12-05 14:30"}
 expect(decodeCommunityResponse("activity",{entries:[item],offset:0,limit:30}).entries[0]).toMatchObject({threadId:entry.thread_id,targetId:entry.id,unreadCount:3})
 expect(()=>decodeCommunityResponse("activity",{entries:[{...item,owner_id:user}],offset:0,limit:30})).toThrow()
 expect(decodeCommunityResponse("activity_read",{read:true})).toEqual({read:true})
 expect(decodeCommunityResponse("capabilities",{moderator:false,posting_open:false})).toEqual({moderator:false,postingOpen:false})
})
test("precise target must include owned visible root and foreign visible answer",()=>{
 const q={...entry,is_mine:true},a={...entry,id:"10000000-0000-0000-0000-000000000002",kind:"answer",is_author:false,is_unread:true}
 expect(decodeCommunityResponse("activity_target",{entries:[q,a],offset:0,limit:30}).entries[1].isUnread).toBe(true)
 expect(()=>decodeCommunityResponse("activity_target",{entries:[entry,a],offset:0,limit:30})).toThrow()
 expect(()=>decodeCommunityResponse("activity_target",{entries:[q,{...a,status:"hidden"}],offset:0,limit:30})).toThrow()
})

test("versioned reply projection permits only opaque parent id and visible alias",()=>{
 const child={...entry,id:"10000000-0000-0000-0000-000000000002",kind:"answer",parent_id:entry.id,parent_alias_no:1}
 expect(decodeCommunityEntry(child)).toMatchObject({parentId:entry.id,parentAliasNo:1})
 expect(decodeCommunityEntry({...child,parent_alias_no:null}).parentAliasNo).toBeNull()
 expect(()=>decodeCommunityEntry({...child,parent_id:child.id})).toThrow()
 expect(()=>decodeCommunityEntry({...child,parent_id:null})).toThrow()
 expect(()=>decodeCommunityEntry({...child,kind:"question"})).toThrow()
 expect(()=>decodeCommunityEntry({...child,parent_alias_no:0})).toThrow()
 expect(()=>decodeCommunityEntry({...child,parent_owner_id:user})).toThrow()
})
test.each(["answer","comment"])("activity target accepts exact owned parent of %s only",kind=>{
 const parent={...entry,kind,is_mine:true,parent_id:null,parent_alias_no:null}
 const reply={...entry,id:"10000000-0000-0000-0000-000000000002",kind,parent_id:parent.id,parent_alias_no:1,is_mine:false}
 const decode=(p,r)=>decodeCommunityResponse("activity_target",{entries:[p,r],offset:0,limit:30})
 expect(decode(parent,reply).entries[1].parentId).toBe(parent.id)
 expect(()=>decode({...parent,is_mine:false},reply)).toThrow()
 expect(()=>decode(parent,{...reply,parent_id:user})).toThrow()
 expect(()=>decode(parent,{...reply,is_mine:true})).toThrow()
})
