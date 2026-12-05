import {participantLabel,isThreadAuthor} from "./communityIdentity"
const thread={authorKey:"a",participants:["a","b","c"],answers:[{authorKey:"b"},{authorKey:"a"}]}
test("same participant stable and original author distinguished",()=>{expect(participantLabel(thread,"a")).toBe("익명 1");expect(participantLabel(thread,"b")).toBe("익명 2");expect(isThreadAuthor(thread,"a")).toBe(true);expect(isThreadAuthor(thread,"b")).toBe(false)})
test("deleting a reply does not renumber persisted participants",()=>expect(participantLabel({...thread,answers:[]},"c")).toBe("익명 3"))
test("different threads allocate aliases independently",()=>expect(participantLabel({authorKey:"b",participants:["b","a"]},"a")).toBe("익명 2"))
