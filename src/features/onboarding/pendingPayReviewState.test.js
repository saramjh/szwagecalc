import {derivePendingReview,initialPendingReview,pendingReviewReducer as reduce} from "./pendingPayReviewState"
const fixed=(id="a")=>({id,status:"ready",rate:null})
const hourly={id:"b",status:"ready",rate:{amount:12000}}
const edit=(s,id,value)=>reduce(s,{type:"edit",id,value})
test("one fixed row is selectable without a checkbox, but fairy waits for confirmation",()=>{
 let s=reduce(initialPendingReview(),{type:"open"})
 s=edit(s,"a",{kind:"fixed",amount:85000})
 expect(derivePendingReview(s,[fixed()])).toMatchObject({singleFixed:true,ready:["a"],guideStage:"fixed-amount"})
 s=reduce(s,{type:"confirm",id:"a",value:85000})
 expect(derivePendingReview(s,[fixed()]).guideStage).toBe("preview")
 s=edit(s,"a",{amount:90000})
 expect(derivePendingReview(s,[fixed()]).guideStage).toBe("fixed-amount")
})
test("multiple rows remain opt-in; changing a selected row invalidates receipt and confirmation",()=>{
 let s=reduce(initialPendingReview(),{type:"open"})
 s=edit(s,"a",{kind:"fixed",amount:85000})
 s=reduce(s,{type:"select",id:"a",checked:true})
 s=reduce(s,{type:"select",id:"a",checked:true})
 expect(derivePendingReview(s,[fixed(),hourly]).ready).toEqual(["a"])
 s=reduce(s,{type:"start"})
 const receipt={id:"unique",body:{rows:[fixed()]}}
 s=reduce(s,{type:"reviewed",review:receipt})
 expect(reduce(s,{type:"edit",id:"a",value:{amount:1}})).toBe(s)
 s=reduce(s,{type:"end"})
 s=edit(s,"a",{amount:95000})
 expect(s).toMatchObject({review:null,ids:[],confirmed:{a:undefined}})
})
test("uncertain save preserves original confirmation; stale rejection resets selection",()=>{
 const review={body:{rows:[]},id:"original"}
 let s={...initialPendingReview(),open:true,review,ids:["a"],busy:true}
 s=reduce(s,{type:"failed",notice:"retry"})
 expect(s.review).toBe(review)
 s=reduce(s,{type:"failed",notice:"stale",stale:true})
 expect(s).toMatchObject({review:null,ids:[],notice:"stale"})
 expect(reduce(s,{type:"committed"})).toEqual(initialPendingReview())
})
