import {decodeBadgeState,syncBadgeState} from "./badgeServer"
const first={first_verified_at:"2026-12-03T17:00:00Z",rule_version:1}
const payload={earned:{first},equipped:"first",unseen:["first"],metrics:{records:1,days:1,weeks:1,months:1,clock:1,active_weeks:1,active_months:1,return_gap:0,care_all:0},progress_capped:true,new_awards:["first"]}
test("server snapshot normalizes date in KST and preserves authoritative unread",()=>{
 const s=decodeBadgeState(payload,"refresh")
 expect(s.receipt).toEqual({earned:{first:"2026-12-04"},activity:{},equipped:"first",unseen:["first"]})
 expect(s.newly.map(b=>b.id)).toEqual(["first"])
})
test("explicit unequip is not replaced with auto-equip",()=>{
 expect(decodeBadgeState({earned:{first},equipped:null,unseen:[]},"equip").receipt.equipped).toBeNull()
})
test.each([{equipped:"report"},{unseen:["unknown"]},{new_awards:["report"]},{metrics:{...payload.metrics,records:501}},{earned:{first:{...first,rule_version:99}}}])("invalid response rejected: %j",patch=>{
 expect(()=>decodeBadgeState({...payload,...patch},"refresh")).toThrow()
})
test("RPC sends expected account but no client counts or receipt data",async()=>{
 const rpc=jest.fn().mockResolvedValue({data:payload,error:null})
 await syncBadgeState({rpc},"expected-id")
 expect(rpc).toHaveBeenCalledWith("sync_badge_state_v2",{expected_user:"expected-id",action:"refresh",page_event:null,badge:null,seen_ids:[]})
})
test("RPC error cannot fabricate achievement",async()=>{
 await expect(syncBadgeState({rpc:jest.fn().mockResolvedValue({data:payload,error:{message:"failure"}})},"expected-id")).rejects.toThrow()
})

test("expanded receipts and capped metrics decode; legacy shape cannot masquerade as v2",()=>{
 const d={...payload,earned:{first,"records-50":first},unseen:["records-50"],new_awards:["records-50"],metrics:{...payload.metrics,records:50}}
 expect(decodeBadgeState(d,"refresh").newly.map(b=>b.id)).toEqual(["records-50"])
 expect(()=>decodeBadgeState({...d,metrics:{records:50,days:7,weeks:4,months:3,clock:10}},"refresh")).toThrow()
 expect(()=>decodeBadgeState({...d,earned:{...d.earned,unknown:first}},"refresh")).toThrow()
})
