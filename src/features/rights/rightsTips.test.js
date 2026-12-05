import {rightsTips,nextTip,reviewedAt} from "./rightsTips"
test("source-reviewed tips have unique IDs, conditions, actions and government links",()=>{
 expect(new Set(rightsTips.map(t=>t.id)).size).toBe(rightsTips.length)
 expect(reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
 for(const t of rightsTips){expect(t.condition.length).toBeGreaterThan(10);expect(t.action.length).toBeGreaterThan(10);expect(t.sources.length).toBeGreaterThan(0);for(const s of t.sources)expect(s.url).toMatch(/^https:\/\//)}
})
test("navigation wraps both directions",()=>{expect(nextTip(0,-1)).toBe(rightsTips.length-1);expect(nextTip(rightsTips.length-1)).toBe(0)})
test("expanded editorial corpus has unique compact headlines and searchable categories",()=>{
 expect(rightsTips.length).toBe(150)
 expect(new Set(rightsTips.map(t=>t.shortTitle)).size).toBe(rightsTips.length)
 for(const t of rightsTips){expect(t.shortTitle).toBeTruthy();expect(t.category).toBeTruthy()}
 expect(rightsTips.filter(t=>t.case).length).toBe(103)
})

test("every editorial article has exactly one registered community target",()=>{
 const fs=require("fs")
 const path=require("path")
 const sql=fs.readFileSync(path.join(process.cwd(),"design/community-db-candidate/schema.sql"),"utf8")
 const seed=sql.match(/INSERT INTO sigub_private\.community_articles\(id\) VALUES\s*([\s\S]+?);/)[1]
 const registered=[...seed.matchAll(/\('([a-z0-9-]+)'\)/g)].map(m=>m[1])
 expect(registered.sort()).toEqual(rightsTips.map(t=>t.id).sort())
})

test("R68 case records distinguish source kind and have factual background, issue, scope and official references",()=>{
 const {evidenceRightsTips}=require("./rightsEvidenceCases")
 expect(evidenceRightsTips).toHaveLength(13)
 for(const t of evidenceRightsTips){
  expect(["판례","근로감독"]).toContain(t.case.type)
  for(const k of ["background","issue","summary","limit","date","reference","url"])expect(t.case[k].length).toBeGreaterThan(5)
  expect(t.case.url).toMatch(/^https:\/\/(www\.)?(law\.go\.kr|scourt\.go\.kr|moel\.go\.kr)\//)
 }
})

test("R70 independent case references and structured original judgments",()=>{
 const {evidenceBatch3}=require("./rightsEvidenceBatch3")
 expect(evidenceBatch3).toHaveLength(9)
 for(const t of evidenceBatch3){
  for(const k of ["background","issue","summary","limit","reference","date","url"])expect(t.case[k]).toBeTruthy()
  expect(rightsTips.filter(x=>x.case?.url===t.case.url)).toHaveLength(1)
 }
 for(const id of ["rest-time-001","worker","severance","small-workplace","annual-leave","dismissal-notice","penalty-contract","wage-arrears"]){
  const t=rightsTips.find(x=>x.id===id)
  expect(t.case.background).toBeTruthy()
  expect(t.case.issue).toBeTruthy()
  expect(t.case.limit).toBeTruthy()
 }
})

test("R71 sources are independent, structured and scoped",()=>{
 const {evidenceBatch4}=require("./rightsEvidenceBatch4")
 expect(evidenceBatch4).toHaveLength(4)
 for(const t of evidenceBatch4){
  for(const k of ["background","issue","summary","limit","reference","date","url"])expect(t.case[k]).toBeTruthy()
  expect(rightsTips.filter(x=>x.case?.url===t.case.url)).toHaveLength(1)
  expect(t.sources[0].url).toBe(t.case.url)
 }
})

test("R72 inspections use distinct official reports and explicit limits",()=>{
 const {evidenceBatch5}=require("./rightsEvidenceBatch5")
 expect(evidenceBatch5).toHaveLength(9)
 for(const t of evidenceBatch5){
  expect(t.case.type).toBe("근로감독")
  for(const k of ["background","issue","summary","limit","reference","date","url"])expect(t.case[k]).toBeTruthy()
  expect(rightsTips.filter(x=>x.case?.url===t.case.url)).toHaveLength(1)
  expect(t.sources[0].url).toBe(t.case.url)
 }
})

test("R73 judgments are independently sourced and limits explicit",()=>{
 const {evidenceBatch6}=require("./rightsEvidenceBatch6")
 expect(evidenceBatch6).toHaveLength(10)
 for(const t of evidenceBatch6){
  expect(t.case.type).toBe("판례")
  for(const k of ["background","issue","summary","limit","reference","date","url"])expect(t.case[k]).toBeTruthy()
  expect(rightsTips.filter(x=>x.case?.url===t.case.url)).toHaveLength(1)
  expect(t.sources[0].url).toBe(t.case.url)
 }
})

test("R74 independent judgments include scope and primary source",()=>{
 const {evidenceBatch7}=require("./rightsEvidenceBatch7")
 expect(evidenceBatch7).toHaveLength(8)
 for(const t of evidenceBatch7){
  for(const k of ["background","issue","summary","limit","reference","date","url"])expect(t.case[k]).toBeTruthy()
  expect(rightsTips.filter(x=>x.case?.url===t.case.url)).toHaveLength(1)
  expect(t.sources[0].url).toBe(t.case.url)
 }
})

test("R75 case references are independent with factual limits",()=>{
 const {evidenceBatch8}=require("./rightsEvidenceBatch8")
 expect(evidenceBatch8).toHaveLength(28)
 for(const t of evidenceBatch8){
  for(const k of ["background","issue","summary","limit","reference","date","url"])expect(t.case[k]).toBeTruthy()
  expect(rightsTips.filter(x=>x.case?.url===t.case.url)).toHaveLength(1)
  expect(t.sources[0].url).toBe(t.case.url)
 }
})

test("R76 distinguishes 10 independent cases from 23 statutory guides",()=>{
 const {evidenceBatch9}=require("./rightsEvidenceBatch9")
 expect(evidenceBatch9).toHaveLength(33)
 expect(evidenceBatch9.filter(t=>t.case)).toHaveLength(10)
 for(const t of evidenceBatch9.filter(t=>t.case)){
  for(const k of ["background","issue","summary","limit","reference","date","url"])expect(t.case[k]).toBeTruthy()
  expect(rightsTips.filter(x=>x.case?.url===t.case.url)).toHaveLength(1)
  expect(t.sources[0].url).toBe(t.case.url)
 }
})
