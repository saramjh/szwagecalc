import {normalizeBadgeReceipt,addBadgeAwards,setRepresentativeBadge} from "./badgeReceipt"
const first={"first":"2026-12-04"}
test("old receipt migrates to a default representative without false unread",()=>{
 const r=normalizeBadgeReceipt({earned:first})
 expect(r.equipped).toBe("first")
 expect(r.unseen).toEqual([])
})
test("new awards are unique, persistent and default to first seal",()=>{
 let {receipt,newly}=addBadgeAwards(normalizeBadgeReceipt({}),first)
 expect(newly.map(b=>b.id)).toEqual(["first"])
 expect(receipt.equipped).toBe("first")
 expect(receipt.unseen).toEqual(["first"])
 const again=addBadgeAwards(receipt,first)
 expect(again.newly).toEqual([])
 expect(again.receipt.unseen).toEqual(["first"])
})
test("unearned representative and corrupt unread IDs cannot be restored",()=>{
 const r=normalizeBadgeReceipt({earned:first,equipped:"records-100",unseen:["first","first","records-100"]})
 expect(r.equipped).toBe("first")
 expect(r.unseen).toEqual(["first"])
 expect(setRepresentativeBadge(r,"records-100")).toBe(r)
})
test("explicit unequip remains respected on next award and reload",()=>{
 const r=setRepresentativeBadge(normalizeBadgeReceipt({earned:first}),null)
 const next=addBadgeAwards(r,{...first,report:"2026-12-04"}).receipt
 expect(normalizeBadgeReceipt(JSON.parse(JSON.stringify(next))).equipped).toBeNull()
 expect(next.unseen).toEqual(["report"])
 expect(setRepresentativeBadge(next,"report").equipped).toBe("report")
})
