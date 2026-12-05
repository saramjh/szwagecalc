import {privacyIssue,validateCommunityDraft} from "./communityPrivacy"
test.each(["sample@example.com","010-1234-5678","900101-1234567"])("blocks recognizable direct identifier %s",s=>expect(privacyIssue(s)).not.toBe(""))
test("ordinary wage and shift times remain allowed",()=>expect(privacyIssue("시급 12000원, 09:00~18:00 근무")).toBe(""))
test("confirmation and nonempty text required",()=>{expect(validateCommunityDraft({body:"질문",confirmed:false})).not.toBe("");expect(validateCommunityDraft({body:"",confirmed:true})).not.toBe("");expect(validateCommunityDraft({title:"휴게시간",body:"휴게시간에 일했어요.",confirmed:true,requireTitle:true})).toBe("")})
