import {dailyFeaturedArticle,featuredOrder} from "./rightsFeatured"
import {rightsTips} from "./rightsTips"
const pool=rightsTips.filter(t=>t.case)
test("KST day boundary, same day stable and all case articles rotate without repetition",()=>{
 const start=Date.parse("2026-12-05T00:00:00+09:00")
 const ids=pool.map((_,i)=>dailyFeaturedArticle(rightsTips,new Date(start+i*86400000)).id)
 expect(new Set(ids).size).toBe(pool.length)
 expect(dailyFeaturedArticle(rightsTips,new Date(start+86399999)).id).toBe(ids[0])
 expect(dailyFeaturedArticle(rightsTips,new Date(start+86400000)).id).toBe(ids[1])
 expect(dailyFeaturedArticle(rightsTips,new Date(start+pool.length*86400000)).id).toBe(ids[0])
 expect(dailyFeaturedArticle([],new Date(start))).toBeNull()
})
test("promote without duplicating or omitting anything",()=>{
 const selected=pool[5],ordered=featuredOrder(rightsTips,selected)
 expect(ordered[0]).toBe(selected)
 expect(ordered.slice(1)).toEqual(rightsTips.filter(t=>t.id!==selected.id))
})

test("fresh winter rights-tip priority follows the Korea date and ends after February",()=>{
 const {seasonalMinimumWageArticle}=require("./rightsFeatured")
 expect(seasonalMinimumWageArticle(rightsTips,new Date("2026-11-30T14:59:59Z"))).toBeNull()
 expect(seasonalMinimumWageArticle(rightsTips,new Date("2026-11-30T15:00:00Z")).id).toBe("minimum-wage")
 expect(seasonalMinimumWageArticle(rightsTips,new Date("2027-02-28T15:00:00Z"))).toBeNull()
})
