// Deliberately limited advisory detection. Not a complete anonymizer.
export function privacyIssue(text){
 const s=String(text||"").normalize("NFKC")
 if(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(s))return "이메일"
 if(/(?:^|[^\d])(?:\+82[-\s]?)?0?1[016789][-\s]?\d{3,4}[-\s]?\d{4}(?!\d)/.test(s))return "휴대전화 번호"
 if(/(?:^|[^\d])\d{6}[-\s]?[1-8]\d{6}(?!\d)/.test(s))return "주민등록번호로 보이는 정보"
 return ""
}
export function validateCommunityDraft({title="",body,confirmed,requireTitle=false}){
 if(requireTitle&&(!title.trim()||title.length>100))return "제목을 1~100자로 입력하세요."
 if(!body.trim()||body.length>3000)return "내용을 1~3,000자로 입력하세요."
 const issue=privacyIssue(title+"\n"+body)
 if(issue)return issue+" 정보를 지운 뒤 다시 확인하세요."
 if(!confirmed)return "개인이나 사업장을 알아볼 수 있는 정보를 지웠는지 확인하세요."
 return ""
}
