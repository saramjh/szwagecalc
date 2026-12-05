import {BADGES} from "./badges"
export function normalizeBadgeReceipt(data={}){
 const earned={},activity={}
 for(const b of BADGES)if(typeof data?.earned?.[b.id]==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(data.earned[b.id]))earned[b.id]=data.earned[b.id]
 for(const k of ["report","analytics","rights"])if(data?.activity?.[k]===1)activity[k]=1
 const unseen=Array.isArray(data?.unseen)?[...new Set(data.unseen.filter(id=>Object.prototype.hasOwnProperty.call(earned,id)))]:[]
 const equipped=data?.equipped===null?null:Object.prototype.hasOwnProperty.call(earned,data?.equipped)?data.equipped:undefined
 return {earned,activity,unseen,equipped:equipped===undefined?BADGES.find(b=>earned[b.id])?.id:equipped}
}
export function addBadgeAwards(current,earned){
 const newly=BADGES.filter(b=>!current.earned[b.id]&&earned[b.id])
 return {newly,receipt:{...current,earned,unseen:[...new Set([...current.unseen,...newly.map(b=>b.id)])],equipped:current.equipped===undefined?newly[0]?.id:current.equipped}}
}
export function setRepresentativeBadge(current,id){
 if(id!==null&&!Object.prototype.hasOwnProperty.call(current.earned,id))return current
 return {...current,equipped:id}
}
