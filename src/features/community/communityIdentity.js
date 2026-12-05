// Local synthetic participant key, never the SSO ID. A production service must
// allocate and persist this mapping server-side per thread with atomic uniqueness.
export const localParticipant="local-preview-participant"
export function participantNumber(thread,key){
 const keys=[...new Set([thread.authorKey,...(thread.participants||[]),...(thread.answers||[]).map(a=>a.authorKey)].filter(Boolean))]
 return keys.indexOf(key)+1
}
export function participantLabel(thread,key){
 const n=participantNumber(thread,key)
 return n>0?"익명 "+n:"익명"
}
export const isThreadAuthor=(thread,key)=>Boolean(thread.authorKey&&thread.authorKey===key)
