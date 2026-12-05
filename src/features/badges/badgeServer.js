import {BADGES} from "./badges"

const known=new Set(BADGES.map(b=>b.id))
const caps={records:100,days:7,weeks:4,months:3,clock:10}
const invalid=()=>new Error("뱃지 정보를 확인하지 못했습니다.")
export function decodeBadgeState(data,action){
 if(!data||typeof data!=="object"||!data.earned||typeof data.earned!=="object"||Array.isArray(data.earned)||!Array.isArray(data.unseen))throw invalid()
 const earned={},activity={}
 for(const [id,value] of Object.entries(data.earned)){
  if(!known.has(id)||value?.rule_version!==1||typeof value.first_verified_at!=="string"||!Number.isFinite(Date.parse(value.first_verified_at)))throw invalid()
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(value.first_verified_at))
  const date=Object.fromEntries(parts.map(p=>[p.type,p.value]))
  earned[id]=date.year+"-"+date.month+"-"+date.day
  if(["report","analytics","rights"].includes(id))activity[id]=1
 }
 const owns=id=>Object.prototype.hasOwnProperty.call(earned,id)
 if(data.equipped!==null&&!owns(data.equipped))throw invalid()
 if(data.unseen.some(id=>!owns(id)))throw invalid()
 const receipt={earned,activity,equipped:data.equipped,unseen:[...new Set(data.unseen)]}
 if(action!=="refresh")return {receipt,metrics:null,newly:[]}
 if(data.progress_capped!==true||!data.metrics||!Array.isArray(data.new_awards)||data.new_awards.some(id=>!owns(id)))throw invalid()
 const metrics={}
 for(const [key,cap] of Object.entries(caps)){
  const value=data.metrics[key]
  if(!Number.isInteger(value)||value<0||value>cap)throw invalid()
  metrics[key]=value
 }
 return {receipt,metrics,newly:BADGES.filter(b=>data.new_awards.includes(b.id))}
}

export async function syncBadgeState(client,userId,{action="refresh",pageEvent=null,badge=null,seenIds=[]}={}){
 if(!userId)throw invalid()
 // expected_user is only a stale-account guard; SQL derives authority from auth.uid().
 const {data,error}=await client.rpc("sync_badge_state",{expected_user:userId,action,page_event:pageEvent,badge,seen_ids:seenIds})
 if(error)throw invalid()
 return decodeBadgeState(data,action)
}
