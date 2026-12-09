import {orderThreadReplies} from "./threadedReplies"
test("groups children and deeper descendants under the exact parent without losing chronological siblings",()=>{
 const entries=[{id:"a"},{id:"b"},{id:"c",parentId:"a"},{id:"d",parentId:"b"},{id:"e",parentId:"c"},{id:"f",parentId:"a"}]
 expect(orderThreadReplies(entries).map(e=>e.id)).toEqual(["a","c","e","f","b","d"])
 expect(entries.map(e=>e.id)).toEqual(["a","b","c","d","e","f"])
})
test("keeps orphaned, hidden or paginated targets and defensively handles cycles",()=>{
 const entries=[{id:"a",parentId:"missing"},{id:"b",parentId:"c"},{id:"c",parentId:"b"},{id:"d",parentId:"d"}]
 expect(new Set(orderThreadReplies(entries).map(e=>e.id))).toEqual(new Set(["a","b","c","d"]))
 expect(orderThreadReplies(entries)).toHaveLength(4)
})
