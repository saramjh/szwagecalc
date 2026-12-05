import {rightsTips,nextTip,reviewedAt} from "./rightsTips"
test("source-reviewed tips have unique IDs, conditions, actions and government links",()=>{
 expect(new Set(rightsTips.map(t=>t.id)).size).toBe(rightsTips.length)
 expect(reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
 for(const t of rightsTips){expect(t.condition.length).toBeGreaterThan(10);expect(t.action.length).toBeGreaterThan(10);expect(t.sources.length).toBeGreaterThan(0);for(const s of t.sources)expect(s.url).toMatch(/^https:\/\//)}
})
test("navigation wraps both directions",()=>{expect(nextTip(0,-1)).toBe(rightsTips.length-1);expect(nextTip(rightsTips.length-1)).toBe(0)})
test("expanded editorial corpus has unique compact headlines and searchable categories",()=>{
 expect(rightsTips.length).toBe(32)
 expect(new Set(rightsTips.map(t=>t.shortTitle)).size).toBe(rightsTips.length)
 for(const t of rightsTips){expect(t.shortTitle).toBeTruthy();expect(t.category).toBeTruthy()}
 expect(rightsTips.filter(t=>t.case).length).toBeGreaterThanOrEqual(7)
})

test("every editorial article has exactly one registered community target",()=>{
 const fs=require("fs")
 const path=require("path")
 const sql=fs.readFileSync(path.join(process.cwd(),"design/community-db-candidate/schema.sql"),"utf8")
 const seed=sql.match(/INSERT INTO sigub_private\.community_articles\(id\) VALUES\s*([\s\S]+?);/)[1]
 const registered=[...seed.matchAll(/\('([a-z0-9-]+)'\)/g)].map(m=>m[1])
 expect(registered.sort()).toEqual(rightsTips.map(t=>t.id).sort())
})
