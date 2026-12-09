// Preserve chronological sibling order, place replies below their parent.
// Missing/hidden/paginated parents retain their target id without inventing content.
export function orderThreadReplies(entries){
 const ids=new Set(entries.map(e=>e.id)),children=new Map(),roots=[]
 for(const entry of entries){
  if(entry.parentId&&entry.parentId!==entry.id&&ids.has(entry.parentId)){
   if(!children.has(entry.parentId))children.set(entry.parentId,[])
   children.get(entry.parentId).push(entry)
  }else roots.push(entry)
 }
 const visited=new Set(),result=[]
 const walk=root=>{
  const stack=[root]
  while(stack.length){
   const entry=stack.pop()
   if(visited.has(entry.id))continue
   visited.add(entry.id);result.push(entry)
   const next=children.get(entry.id)||[]
   for(let i=next.length-1;i>=0;i--)stack.push(next[i])
  }
 }
 roots.forEach(walk)
 entries.forEach(walk)
 return result
}
