import React,{useEffect,useRef,useState} from "react"
import {Search,Trash2,Eye,RotateCcw} from "lucide-react"
import {adminRequest} from "./communityAdminApi"
import {communityRequest} from "./communityServer"
const filters=[["all","전체 게시물"],["reports","신고·이의신청"],["hidden","숨긴 글"],["trash","휴지통"],["words","차단어"],["audit","관리 기록"]]
const kinds={question:"질문",answer:"답변",comment:"댓글"}
const statuses={visible:"게시됨",hidden:"숨김",pending:"이전 검토 대기",trash:"휴지통"}
const reasons={privacy:"개인정보",abuse:"비방·공격",spam:"도배",other:"기타"}
const auditLabels={author:"작성자 확인",trash:"휴지통 이동",restore:"복원",hide:"숨김",show:"다시 공개",purge:"영구삭제",resolve:"신고 종결",block_add:"차단어 추가",block_remove:"차단어 삭제"}
export default function CommunityAdmin({connection,navigate}){
 const [allowed,setAllowed]=useState(null),[tab,setTab]=useState("all"),[query,setQuery]=useState(""),[search,setSearch]=useState(""),[kind,setKind]=useState("all"),[offset,setOffset]=useState(0),[rev,setRev]=useState(0)
 const [snapshot,setSnapshot]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(""),[selected,setSelected]=useState([]),[busy,setBusy]=useState(false),[word,setWord]=useState(""),[why,setWhy]=useState(""),[hideReason,setHideReason]=useState("spam"),[author,setAuthor]=useState(null),[reveal,setReveal]=useState(null)
 const [purgeConfirm,setPurgeConfirm]=useState("")
 const live=useRef(true),running=useRef(false),scope=useRef(0)
 const {client,userId}=connection
 const dataKey=JSON.stringify([userId,tab,search,kind,offset,rev])
 const data=snapshot?.key===dataKey?snapshot.data:null
 useEffect(()=>{live.current=true;let active=true;setAllowed(null);communityRequest(client,userId,"capabilities").then(r=>{if(active)setAllowed(r.moderator)}).catch(()=>{if(active)setAllowed(false)});return()=>{active=false;live.current=false}},[client,userId])
 useEffect(()=>{const t=setTimeout(()=>{setSearch(query.trim());setOffset(0);setSelected([])},250);return()=>clearTimeout(t)},[query])
 useEffect(()=>{
  if(!allowed)return
  const id=++scope.current;let active=true;setLoading(true);setError("");setSnapshot(null);setSelected([]);setAuthor(null);setReveal(null);setWhy("");setPurgeConfirm("")
  const op=tab==="words"?"admin_words":tab==="audit"?"admin_audit":"admin_list"
  adminRequest({client,userId},op,op==="admin_list"?{filter:tab,query:search,kind,offset}:op==="admin_audit"?{offset}:{}).then(r=>{if(active&&scope.current===id&&live.current)setSnapshot({key:dataKey,data:r})}).catch(()=>{if(active&&scope.current===id&&live.current)setError("관리 정보를 불러오지 못했습니다.")}).finally(()=>{if(active&&scope.current===id&&live.current)setLoading(false)})
  return()=>{active=false}
 },[allowed,client,userId,tab,search,kind,offset,rev,dataKey])
 async function perform(op,args,after){
  if(running.current)return;running.current=true;setBusy(true);setError("")
  const id=scope.current
  try{const result=await adminRequest({client,userId},op,args);if(live.current&&scope.current===id){if(after)after(result);else setRev(v=>v+1)}}
  catch{if(live.current&&scope.current===id)setError("처리하지 못했습니다. 목록을 새로고침한 뒤 다시 확인해 주세요.")}
  finally{running.current=false;if(live.current)setBusy(false)}
 }
 const rows=data?.entries||[],chosen=rows.filter(r=>selected.includes(r.id))
 const changeTab=id=>{if(busy)return;setTab(id);setQuery("");setSearch("");setKind("all");setOffset(0);setSelected([]);setAuthor(null);setReveal(null);setPurgeConfirm("")}
 function batch(op,reason){
  if(!chosen.length||busy||!reason.trim())return
  if(!window.confirm(chosen.length+"개 게시물을 "+auditLabels[op.slice(6)]+" 처리하시겠습니까?"))return
  perform(op,{posts:chosen.map(r=>({id:r.id,revision:r.revision})),reason,...(op==="admin_purge"?{confirm:purgeConfirm}:{})})
 }
 if(allowed===null)return <p role="status">관리자 권한 확인 중…</p>
 if(!allowed)return <section className="rights-community"><p role="alert">관리자 전용 메뉴입니다.</p><button className="sigub-secondary" onClick={()=>navigate("community")}>커뮤니티로 돌아가기</button></section>
 return <section className="community-admin" aria-label="커뮤니티 백오피스">
  <header className="admin-heading"><div><small>운영자 전용</small><h2>커뮤니티 관리</h2><p>게시물과 신고, 차단어를 한곳에서 관리합니다.</p></div><button className="sigub-secondary" onClick={()=>navigate("community")}>커뮤니티</button></header>
  <nav className="admin-tabs" aria-label="관리 메뉴">{filters.map(([id,label])=><button key={id} type="button" disabled={busy} aria-pressed={tab===id} onClick={()=>changeTab(id)}>{label}</button>)}</nav>
  {error&&<p role="alert" className="rights-compose-error">{error} <button className="sigub-secondary" disabled={busy} onClick={()=>setRev(v=>v+1)}>다시 조회</button></p>}
  {tab==="words"?<section className="admin-section"><h3>차단어</h3><p>새 글의 제목과 본문에서 등록한 단어가 포함되면 게시를 막습니다. 기존 글은 자동 삭제되지 않습니다.</p><form className="admin-inline" onSubmit={e=>{e.preventDefault();perform("admin_block_add",{word,reason:"관리자 등록"},()=>{setWord("");setRev(v=>v+1)})}}><label>차단어<input value={word} minLength={2} maxLength={80} required disabled={busy} onChange={e=>setWord(e.target.value)}/></label><button className="sigub-primary" disabled={busy||word.trim().length<2}>추가</button></form>{data?.words?.length?data.words.map(w=><div className="admin-word" key={w}><span>{w}</span><button disabled={busy} className="rights-delete" onClick={()=>{if(window.confirm("이 차단어를 삭제하시겠습니까?"))perform("admin_block_remove",{word:w,reason:"관리자 해제"})}}>삭제</button></div>):!loading&&<p>등록된 차단어가 없습니다.</p>}</section>:
  tab==="audit"?<section className="admin-section"><h3>관리 기록</h3><p>작성자 조회 및 관리자 조치 이력입니다.</p>{rows.map(r=><article key={r.id} className="admin-audit"><strong>{auditLabels[r.action]}</strong><small>{r.date}</small><p>{r.reason}</p>{r.post_id&&<small className="admin-id">게시물 {r.post_id}</small>}</article>)}{!loading&&!rows.length&&<p>관리 기록이 없습니다.</p>}</section>:
  <><div className="admin-tools"><label className="rights-community-search"><Search size={16}/><span className="sr-only">게시물 검색</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} maxLength={150} placeholder="제목, 내용, 주제 검색" disabled={busy}/></label><label>유형 <select value={kind} disabled={busy} onChange={e=>{setKind(e.target.value);setOffset(0)}}><option value="all">전체</option>{Object.entries(kinds).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>
  <div className="admin-batch"><label className="admin-check"><input type="checkbox" checked={rows.length>0&&selected.length===rows.length} disabled={busy||!rows.length} onChange={e=>setSelected(e.target.checked?rows.map(r=>r.id):[])}/>현재 페이지 전체 선택</label><span>{selected.length}개 선택</span>
   <label>처리 사유<input value={why} maxLength={200} disabled={busy} onChange={e=>setWhy(e.target.value)} placeholder="관리 목적"/></label>
   <div className="admin-actions">{tab==="trash"?<><button className="sigub-primary" disabled={busy||!chosen.length||!why.trim()} onClick={()=>batch("admin_restore",why)}><RotateCcw size={16}/>선택 복원</button><label>영구삭제 확인<input value={purgeConfirm} placeholder="영구삭제" onChange={e=>setPurgeConfirm(e.target.value)} disabled={busy}/></label><button className="rights-delete" disabled={busy||!chosen.length||!why.trim()||purgeConfirm!=="영구삭제"} onClick={()=>batch("admin_purge",why)}>영구삭제</button></>:<><button className="sigub-secondary" disabled={busy||!chosen.length||!why.trim()} onClick={()=>batch("admin_trash",why)}><Trash2 size={16}/>휴지통 이동</button><select aria-label="숨김 사유" value={hideReason} disabled={busy} onChange={e=>setHideReason(e.target.value)}>{Object.entries(reasons).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><button className="sigub-secondary" disabled={busy||!chosen.length||chosen.some(r=>!["visible","pending"].includes(r.status))} onClick={()=>batch("admin_hide",hideReason)}>숨김</button>{tab==="hidden"&&<button className="sigub-primary" disabled={busy||!chosen.length||!why.trim()||chosen.some(r=>r.status!=="hidden")} onClick={()=>batch("admin_show",why)}>다시 공개</button>}{tab==="reports"&&<button className="sigub-primary" disabled={busy||!chosen.length||!why.trim()||chosen.some(r=>r.status!=="visible")} onClick={()=>batch("admin_resolve",why)}>신고 종결</button>}</>}</div>
  </div>
  {tab==="reports"&&<button className="sigub-secondary" onClick={()=>navigate("community/moderation/review")}>신고·이의신청 상세 처리</button>}
  {tab==="trash"&&<p className="rights-community-meta">휴지통의 글은 공개되지 않습니다. 복원하면 이전 상태로 돌아갑니다. 사용자가 직접 삭제했거나 영구삭제한 내용은 복원할 수 없습니다.</p>}
  {!loading&&!rows.length&&<p>조건에 맞는 게시물이 없습니다.</p>}
  {rows.map(r=><article className="admin-post" key={r.id}><div className="admin-post-top"><label className="admin-check"><input aria-label="게시물 선택" type="checkbox" checked={selected.includes(r.id)} disabled={busy} onChange={e=>setSelected(s=>e.target.checked?[...s,r.id]:s.filter(x=>x!==r.id))}/><strong>{kinds[r.kind]} · {statuses[r.status]}</strong></label><small>{r.date}</small></div><h3>{r.title||kinds[r.kind]}</h3><p className="admin-body">{r.body}</p><div className="admin-meta"><span>신고 {r.report_count}건 {Object.entries(r.report_reasons).map(([k,n])=>reasons[k]+" "+n+"건").join(" · ")}</span>{r.appeal_pending&&<span>이의신청 대기</span>}{r.hidden_reason&&<span>숨김: {reasons[r.hidden_reason]}</span>}</div>
  <button className="sigub-secondary" disabled={busy} onClick={()=>{setAuthor(null);setReveal({id:r.id,reason:""})}}><Eye size={16}/>작성자 확인</button>
  {reveal?.id===r.id&&<div className="admin-reveal"><label>조회 목적<input value={reveal.reason} maxLength={200} disabled={busy} onChange={e=>setReveal({...reveal,reason:e.target.value})}/></label><p>작성자 계정 조회는 관리 이력에 기록됩니다.</p><button className="sigub-primary" disabled={busy||!reveal.reason.trim()} onClick={()=>perform("admin_author",{post_id:r.id,reason:reveal.reason},result=>{setAuthor({id:r.id,...result});setReveal(null)})}>확인</button><button className="sigub-secondary" disabled={busy} onClick={()=>setReveal(null)}>취소</button></div>}
  {author?.id===r.id&&<div className="admin-reveal"><strong>작성 계정</strong><p>{author.email||"등록 이메일 없음"}</p><small className="admin-id">{author.account_id}</small><button className="sigub-secondary" onClick={()=>setAuthor(null)}>닫기</button></div>}
  </article>)}</>}
  {loading&&<p role="status">불러오는 중…</p>}
  {tab!=="words"&&<div className="admin-pagination"><button className="sigub-secondary" disabled={busy||loading||offset===0} onClick={()=>setOffset(o=>Math.max(0,o-30))}>이전</button><span>{Math.floor(offset/30)+1} 페이지</span><button className="sigub-secondary" disabled={busy||loading||!data?.hasMore} onClick={()=>setOffset(o=>o+30)}>다음</button></div>}
 </section>
}
