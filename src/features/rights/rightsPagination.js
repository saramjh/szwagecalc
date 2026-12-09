export const RIGHTS_PAGE_SIZE=12
export const rightsPagePath=page=>page===1?"/rights/":"/rights/page/"+page+"/"
export function rightsPageSlice(results,page){return results.slice((page-1)*RIGHTS_PAGE_SIZE,page*RIGHTS_PAGE_SIZE)}
export function rightsPageNumbers(page,total){const start=Math.max(1,Math.min(page-2,total-4));return Array.from({length:Math.min(5,total)},(_,i)=>start+i)}
