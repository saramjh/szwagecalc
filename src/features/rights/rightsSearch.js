import {rightsTips} from "./rightsTips"

// Search aliases describe the topic, not a finding about the reader's legal status.
// Add aliases alongside editorial review when the corpus grows.
const aliases={
 unemployment:["실업급여","구직급여"],
 severance:["퇴직금","퇴직급여"],
 "rest-time-001":["쉬는 시간","쉬는시간","쉬는시간 없이 일","휴게시간에 일","밥 먹는 시간","점심시간","대기시간","휴식시간","휴게시간 못 쉬어요"],
 contract:["근로계약서","근로계약서 안 써줌","계약서 안 받음","계약서 안 써줬어요","계약서 미작성","계약서 미교부","알바 계약서"],
 insurance:["4대보험","사대보험","4대 보험 안 들어줘요","보험 미가입","4대보험 미가입","4대보험 가입 안 됨"],
 withholding:["3.3%","3.3퍼센트","삼쩜삼","세금 안 떼요","세금 안 뗌","원천징수 안 함","사업소득 세금","종합소득세"],
 worker:["위장 프리랜서","가짜 프리랜서","프리랜서 근로자","프리랜서인데 출퇴근","근로자 판단"],
 statement:["급여명세서","월급명세서","급여명세서 안 줌","월급 명세서 못 받음","급여명세서 미교부"]
}
export const normalizeRightsText=value=>String(value??"").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"")
export function searchRightsArticles(query,articles=rightsTips){
 const raw=String(query??"").normalize("NFKC").trim()
 const phrase=normalizeRightsText(raw)
 if(!phrase)return raw?[]:[...articles]
 const terms=raw.split(/\s+/).map(normalizeRightsText).filter(Boolean)
 return articles.map((article,index)=>{
  const groups=[
   [article.topic,article.headline],
   [...(aliases[article.id]||[]),...(article.keywords||[])],
   [article.detail,article.condition,article.action,article.case?.title,article.case?.summary,article.case?.reference,article.case?.background,article.case?.issue,article.case?.limit,article.case?.type,...(article.sources||[]).map(s=>s.label)]
  ].map(group=>group.filter(Boolean).map(normalizeRightsText))
  const fields=groups.flat()
  const weights=[12,8,2]
  const whole=groups.reduce((n,group,i)=>n+(group.some(s=>s.includes(phrase))?weights[i]*3:0),0)
  const every=terms.every(t=>fields.some(s=>s.includes(t)))
  const termScore=every?terms.reduce((sum,t)=>sum+groups.reduce((n,g,i)=>n+(g.some(s=>s.includes(t))?weights[i]:0),0),0):0
  const exactTopicOrAlias=[article.topic,...(aliases[article.id]||[])].map(normalizeRightsText).includes(phrase)?100:0
  return {article,index,score:whole+termScore+exactTopicOrAlias}
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.index-b.index).map(x=>x.article)
}
