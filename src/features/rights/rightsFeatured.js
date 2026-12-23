// Korea calendar day, not device timezone; deterministic, no random refresh churn.
// Re-evaluated on entering the guide. No timer that changes a card while reading.
export function dailyFeaturedArticle(articles,now=new Date()){
 const pool=articles.filter(t=>t.case?.url)
 if(!pool.length)return articles[0]||null
 const day=Math.floor((now.getTime()+9*60*60*1000)/86400000)
 const epoch=Math.floor(Date.UTC(2026,11,5)/86400000)
 return pool[((day-epoch)%pool.length+pool.length)%pool.length]
}
export function seasonalMinimumWageArticle(articles,now=new Date()){
 const day=new Date(now.getTime()+9*3600000).toISOString().slice(0,10)
 return day>="2026-12-01"&&day<="2027-02-28"?articles.find(t=>t.id==="minimum-wage")||null:null
}
export function featuredOrder(articles,featured){
 return featured?[featured,...articles.filter(t=>t.id!==featured.id)]:articles
}
