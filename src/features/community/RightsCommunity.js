import React,{useState,useRef,useEffect,useCallback,useId} from "react"
import CommunityAdmin from "./CommunityAdminPanel"
import {ChevronRight,MessageSquare,Plus,ArrowUpRight,Search,ShieldCheck,CornerDownRight} from "lucide-react"
import {validateCommunityDraft} from "./communityPrivacy"
import {rightsTips} from "../rights/rightsTips"
import {getCommunityConnection,useCommunityPage,activityChanged} from "./useCommunityServer"
import {communityRequest} from "./communityServer"
import {orderThreadReplies} from "./threadedReplies"
import {COMMUNITY_SQL_QA,SERVER_COMMUNITY_ENABLED} from "../../app/runtime"
import {localParticipant,participantLabel,isThreadAuthor} from "./communityIdentity"
const topics=["근로계약","임금·수당","근무시간·휴게","사회보험","세금","근로자성","기타"]
const makeId=()=>crypto.randomUUID()
const articleTopics={"휴게시간":"근무시간·휴게","임금명세서":"임금·수당","원천징수":"세금"}
export function CommunityComposer({kind,onSubmit,onCancel,initialTopic="",server=false,qa=false,replyTo}){
 const question=kind==="question"
 const [title,setTitle]=useState(""),[body,setBody]=useState(""),[topic,setTopic]=useState(topics.includes(initialTopic)?initialTopic:"기타"),[confirmed,setConfirmed]=useState(false),[error,setError]=useState("")
 const [busy,setBusy]=useState(false)
 const pending=useRef(null),submitting=useRef(false)
 const hintId=useId(),bodyInput=useRef(null)
 useEffect(()=>{if(replyTo)bodyInput.current?.focus({preventScroll:true})},[replyTo])
 const draftIssue=validateCommunityDraft({title,body,confirmed,requireTitle:question})
 async function submit(e){
  e.preventDefault()
  const issue=validateCommunityDraft({title,body,confirmed,requireTitle:question})
  setError(issue);if(issue)return
  if(submitting.current)return
  if(!server){onSubmit({title:title.trim(),body:body.trim(),topic});setBody("");setTitle("");setConfirmed(false);return}
  const payload={title:question?title.trim():"",body:body.trim(),topic:question?topic:"",confirmed:true}
  const signature=JSON.stringify(payload)
  if(pending.current?.signature!==signature)pending.current={signature,id:makeId()}
  submitting.current=true;setBusy(true)
  try{await onSubmit({...payload,request_id:pending.current.id});pending.current=null;setBody("");setTitle("");setConfirmed(false)}
  catch(e){setError(e?.code==="BLOCKWORD"?"등록할 수 없는 표현이 포함되어 있습니다. 내용을 수정해 주세요.":"저장 결과를 확인하지 못했습니다. 같은 내용으로 다시 시도하면 중복 저장을 방지합니다.")}
  finally{submitting.current=false;setBusy(false)}
 }
 return <form className="rights-compose ledger-section" aria-label="커뮤니티 글 작성" onSubmit={submit}>
  <h2>{replyTo?replyTo+"에게 답글 작성":question?"익명 질문 작성":kind==="answer"?"익명 답변 작성":"익명 댓글 작성"}</h2>
  <p className="rights-community-meta">{server?(qa?"로컬 검증 · 가상 계정 데이터만 저장합니다. 즉시 표시됩니다.":"등록하면 커뮤니티에 즉시 게시됩니다. 다른 이용자에게는 익명으로 표시되며, 신고·안전 관리를 위해 운영자가 작성 계정을 확인할 수 있습니다."):"가상 미리보기 · 입력 내용은 현재 장부 세션의 메모리에만 남으며, 새로고침하면 사라집니다. 실제 게시되지 않습니다."}</p>
  {question&&<><label>주제<select disabled={busy} value={topic} onChange={e=>{setTopic(e.target.value);setConfirmed(false);setError("")}}>{topics.map(t=><option key={t}>{t}</option>)}</select></label><label>제목<input disabled={busy} value={title} onChange={e=>{setTitle(e.target.value);setConfirmed(false);setError("")}} required maxLength={100} placeholder="어떤 점이 궁금한가요?"/></label></>}
  <label>{replyTo?"답글":question?"상황과 질문":kind==="answer"?"답변":"내용"}<textarea ref={bodyInput} disabled={busy} value={body} onChange={e=>{setBody(e.target.value);setConfirmed(false);setError("")}} rows={replyTo?3:5} required maxLength={3000} placeholder="개인이나 사업장을 특정하지 않고 상황을 설명해 주세요."/></label>
  <p className="rights-community-meta">실명, 회사·매장명, 주소, 연락처, 계정 정보, 특정 가능한 근무일정이나 계약서 사진을 올리지 마세요. 익명 표시만으로 신원 노출 위험이 사라지지는 않습니다.</p>
  <label className="rights-privacy-confirm"><input type="checkbox" required disabled={busy} checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setError("")}}/>개인 및 사업장을 식별할 수 있는 정보를 제거했습니다.</label>
  {draftIssue&&<p id={hintId} className="rights-community-meta">{draftIssue}</p>}
  {error&&<p className="rights-compose-error" role="alert">{error}</p>}
  <div className="rights-compose-actions">{onCancel&&<button type="button" disabled={busy} className="sigub-secondary" onClick={onCancel}>취소</button>}<button className="sigub-primary" type="submit" disabled={busy||Boolean(draftIssue)} aria-describedby={draftIssue?hintId:undefined}>{busy?"저장 중…":replyTo?(server?"답글 등록":"답글 등록 (미리보기)"):server?(question?"질문 등록":kind==="answer"?"답변 등록":"댓글 등록"):question?"질문 등록 (미리보기)":kind==="answer"?"답변 등록 (미리보기)":"댓글 등록 (미리보기)"}</button></div>
 </form>
}
function LocalReplies({entries,onAdd,onDelete,kind,thread}){
 const [replyId,setReplyId]=useState(null)
 const byId=new Map(entries.map(e=>[e.id,e]))
 const add=(r,parentId=null)=>{onAdd({...r,id:makeId(),authorKey:localParticipant,parentId});setReplyId(null)}
 return <section className="rights-discussion"><h2>{kind==="answer"?"답변":"경험과 질문"} <small>{entries.length}개</small></h2>
  {entries.length?orderThreadReplies(entries).map(r=><div className={"community-thread-entry"+(r.parentId?" community-thread-child":"")} key={r.id}>
   <div className="rights-reply">{r.parentId&&<p className="community-reply-to"><CornerDownRight size={14} aria-hidden="true"/>{byId.has(r.parentId)?participantLabel(thread,byId.get(r.parentId).authorKey)+"에게 답글":"원댓글을 확인할 수 없습니다."}</p>}
    <div className="ledger-value-row"><strong>{participantLabel(thread,r.authorKey)}{isThreadAuthor(thread,r.authorKey)&&<span className="rights-author-mark">작성자</span>}{r.authorKey===localParticipant&&<small> · 내 댓글</small>}</strong></div><p>{r.body}</p>
    <div className="rights-compose-actions"><button type="button" className="community-reply-action" aria-expanded={replyId===r.id} onClick={()=>setReplyId(v=>v===r.id?null:r.id)}>답글 달기</button><button className="rights-delete" onClick={()=>onDelete(r.id)}>삭제</button></div>
   </div>{replyId===r.id&&<CommunityComposer key={r.id} kind={kind} replyTo={participantLabel(thread,r.authorKey)} onCancel={()=>setReplyId(null)} onSubmit={d=>add(d,r.id)}/>}
  </div>):<p className="rights-community-meta">{kind==="answer"?"아직 답변이 없습니다.":"아직 댓글이 없습니다."}</p>}
  <CommunityComposer kind={kind} onSubmit={r=>add(r)}/>
 </section>
}
export function ArticleDiscussion({articleId,store,setStore,navigate,userId}){
 const connection=getCommunityConnection(userId)
 if(!connection&&(COMMUNITY_SQL_QA||SERVER_COMMUNITY_ENABLED))return <p role="alert">계정을 확인하지 못했습니다.</p>
 if(connection)return <ServerDiscussion key={connection.userId+articleId} connection={connection} articleId={articleId} navigate={navigate}/>;
 const entries=store.comments[articleId]||[]
 const update=fn=>setStore(s=>({...s,comments:{...s.comments,[articleId]:fn(s.comments[articleId]||[])}}))
 return <><LocalReplies kind="comment" thread={{participants:[localParticipant]}} entries={entries} onAdd={r=>update(a=>[...a,r])} onDelete={id=>update(a=>a.filter(r=>r.id!==id))}/><button className="rights-new-question sigub-secondary" onClick={()=>navigate("community/new/"+articleId)}>내 상황을 별도로 질문하기 <ChevronRight size={16}/></button></>
}
function CommunityContent({route,navigate,store,setStore}){
 const [,id,articleId]=route.split("/")
 const [query,setQuery]=useState(""),[topicFilter,setTopicFilter]=useState("전체")
 const question=store.questions.find(q=>q.id===id)
 const source=rightsTips.find(t=>t.id===articleId)
 const add=q=>{const next={...q,id:makeId(),articleId:source?.id||null,authorKey:localParticipant,participants:[localParticipant],answers:[]};setStore(s=>({...s,questions:[next,...s.questions]}));navigate("community/"+next.id)}
 if(id==="new")return <div className="rights-community"><CommunityComposer key={route} kind="question" initialTopic={articleTopics[source?.topic]||source?.topic} onSubmit={add} onCancel={()=>navigate("community")}/></div>
 if(id&&question)return <div className="rights-community"><button className="rights-new-question sigub-secondary" onClick={()=>navigate("community")}>질문 목록</button><section className="rights-question-detail"><p className="rights-community-meta">{question.topic} · {participantLabel(question,question.authorKey)} · 작성자 · 내 글</p><h2>{question.title}</h2><p className="rights-question-body">{question.body}</p>{question.articleId&&<button className="public-tool-link" onClick={()=>navigate("rights/"+question.articleId)}>관련 권리 가이드 <ChevronRight size={16}/></button>}<button className="rights-delete" onClick={()=>{setStore(s=>({...s,questions:s.questions.filter(q=>q.id!==id)}));navigate("community")}}>내 질문 삭제</button></section><p className="rights-community-meta">답변은 사용자 의견이며 검증된 편집 아티클이나 전문 법률 상담이 아닙니다.</p><LocalReplies kind="answer" thread={question} entries={question.answers} onAdd={r=>setStore(s=>({...s,questions:s.questions.map(q=>q.id===id?{...q,answers:[...q.answers,r]}:q)}))} onDelete={rid=>setStore(s=>({...s,questions:s.questions.map(q=>q.id===id?{...q,answers:q.answers.filter(r=>r.id!==rid)}:q)}))}/></div>
 if(id)return <div className="rights-community"><p>이 미리보기 세션에 해당 질문이 없습니다.</p><button className="sigub-secondary" onClick={()=>navigate("community")}>질문 목록</button></div>
 const results=store.questions.filter(q=>(topicFilter==="전체"||q.topic===topicFilter)&&[q.title,q.body,q.topic].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
 return <CommunityBoard {...{navigate,query,setQuery,topicFilter,setTopicFilter,results}}/>
}
function CommunityBoard({navigate,query,setQuery,topicFilter,setTopicFilter,results,server,page,moderator,unread,postingOpen=true}){ return <div className="rights-community community-board">
  <div className="community-main">
  <h2 className="sr-only">익명 질문</h2>
  <div className="community-toolbar" role="group" aria-label="커뮤니티 메뉴">
   <button type="button" className="sigub-primary community-create" disabled={!postingOpen} onClick={()=>navigate("community/new")}><Plus size={15} aria-hidden="true"/><span>질문하기</span></button>
   {server&&<div className="community-toolbar-actions">
    <button type="button" className="sigub-secondary community-activity-button" aria-label={unread>0?"내 소식 미확인 답글 "+unread+"개":"내 소식"} onClick={()=>navigate("community/activity")}><span>내 소식</span>{unread>0&&<span className="community-toolbar-badge" aria-hidden="true">{unread>99?"99+":unread}</span>}</button>
    <button type="button" className="sigub-secondary" onClick={()=>navigate("community/mine")}>내 글</button>
    {moderator&&<button type="button" className="sigub-secondary" onClick={()=>navigate("community/moderation")}>관리자</button>}
   </div>}
  </div>
  {server&&!postingOpen&&<p className="rights-community-meta" role="status">작성 가능 여부를 확인하는 중입니다. 잠시 후 다시 시도해 주세요.</p>}
  <label className="rights-community-search"><span className="sr-only">질문 검색</span><Search size={18} aria-hidden="true"/><input type="search" placeholder="제목, 상황, 주제 검색" value={query} maxLength={150} onChange={e=>setQuery(e.target.value)}/></label>
  <div className="community-filter-row"><label>주제 <select value={topicFilter} onChange={e=>setTopicFilter(e.target.value)}>{["전체",...topics].map(t=><option key={t}>{t}</option>)}</select></label><p className="rights-community-meta" role="status">{server&&page?.hasMore?"조회한 ":""}{results.length}개의 질문</p></div>
  {server&&page?.loading&&!results.length?<p role="status">불러오는 중…</p>:server&&page?.error&&!results.length?<p role="alert">{page.error} <button className="sigub-secondary" onClick={page.refresh}>다시 시도</button></p>:results.length?results.map(q=><button className="rights-question-row" key={q.id} onClick={()=>navigate("community/"+(server?q.threadId:q.id))}><div className="community-question-copy"><small>{q.topic}</small><strong>{q.title}</strong><span>{server?"익명 "+q.aliasNo:participantLabel(q,q.authorKey)}{(server?q.isMine:q.authorKey===localParticipant)?" · 내 글":""}{server&&q.status!=="visible"?" · "+statusText(q.status):""}</span></div><span className="community-answer-count"><MessageSquare size={16}/>{server?q.answerCount:q.answers.length}<small>답변</small></span></button>):<div className="rights-community-empty"><div className="community-empty-mark" aria-hidden="true"><MessageSquare size={28} strokeWidth={1.3}/><span/></div><h3>{query?"일치하는 질문이 없습니다.":"아직 등록된 질문이 없습니다."}</h3><p>{query||topicFilter!=="전체"?"다른 검색어 또는 주제를 선택해 보세요.":server?"질문을 작성해 보세요.":"미리보기에서 질문을 작성해 볼 수 있습니다."}</p></div>}
  {server&&<PageMore page={page}/>}
 </div>
 <aside className="community-safety">
  <div className="community-safety-title"><ShieldCheck size={20} strokeWidth={1.6}/><h3>안전한 질문을 위해</h3></div>
  <p>일하는 상황과 궁금한 점에 집중해 주세요.</p>
  <ul><li>실명·사업장명·연락처는 제외하기</li><li>개인을 특정할 수 있는 근무일정은 피하기</li><li>답변은 참고하되 공식 근거도 확인하기</li></ul>
  <button className="community-guide-link" onClick={()=>navigate("rights")}>권리 가이드 찾아보기 <ArrowUpRight size={16}/></button>
 </aside>
 </div>
}

export default function RightsCommunity(props){
 const connection=getCommunityConnection(props.userId)
 if(!connection&&(COMMUNITY_SQL_QA||SERVER_COMMUNITY_ENABLED))return <p role="alert">계정을 확인하지 못했습니다.</p>
 return <section className={"v03-route-page rights-article-page rights-community-page editorial-v2"+(props.route.includes("/")?" community-subpage":"")}>
 {!props.route.startsWith("community/moderation")&&<div className="editorial-masthead community-masthead"><div className="editorial-masthead-line"><span>시급이요 / 커뮤니티</span><small>{connection?(connection.qa?"로컬 저장 검증":"익명 질문"):"미리보기"}</small></div><h1 className="editorial-display">함께 묻는 권리<span className="editorial-period">.</span></h1><p className="editorial-deck">일하면서 궁금했던 것, 익명으로 묻고 경험을 나눠요.</p></div>}{connection?<ServerCommunity key={connection.userId+props.route} {...props} connection={connection}/>:<CommunityContent {...props}/>}</section>
}

const statusText=s=>({pending:"검토 대기",hidden:"숨김",visible:"게시됨",deleted:"삭제됨"}[s]||"")
function PageMore({page}){
 return <>{page.error&&page.entries.length>0&&<p role="alert">{page.error} <button className="sigub-secondary" onClick={page.refresh}>다시 시도</button></p>}{page.hasMore&&<button className="sigub-secondary" disabled={page.loading} onClick={page.more}>더 보기</button>}</>
}
const reasonText=s=>({privacy:"개인정보",abuse:"비방·공격",spam:"도배",other:"기타"}[s]||"")
function PostActions({entry,page,moderation=false,onReply,replyOpen=false}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[report,setReport]=useState(false),[reason,setReason]=useState("privacy"),[reported,setReported]=useState(false)
 const running=useRef(false)
 async function act(action,args){if(running.current)return;running.current=true;setBusy(true);setError("");try{await page.mutate(action,{post_id:entry.id,...(["appeal","moderate"].includes(action)?{review_revision:entry.reviewRevision}:{}),...args});if(action==="report"){setReport(false);setReported(true)}}catch{setError("처리하지 못했습니다. 다시 시도해 주세요.")}finally{running.current=false;setBusy(false)}}
 return <div className="rights-compose-actions">
  {onReply&&!moderation&&entry.status==="visible"&&<button type="button" className="community-reply-action" aria-expanded={replyOpen} onClick={onReply}>답글 달기</button>}
  {entry.isMine&&!moderation&&<button disabled={busy} className="rights-delete" onClick={()=>{if(window.confirm("이 글을 삭제하시겠습니까?"))act("delete")}}>삭제</button>}
  {!entry.isMine&&!moderation&&entry.status==="visible"&&!reported&&<button className="rights-delete" disabled={busy} onClick={()=>setReport(v=>!v)}>신고</button>}
  {reported&&<small role="status">신고 접수</small>}
  {entry.isMine&&!moderation&&entry.status==="hidden"&&<>{entry.appealPending?<small role="status">재검토 대기</small>:entry.appealUsed?<small>재검토 완료</small>:<button disabled={busy} className="sigub-secondary" onClick={()=>act("appeal")}>재검토 요청</button>}</>}
  {report&&<><label>신고 사유 <select value={reason} onChange={e=>setReason(e.target.value)}><option value="privacy">개인정보</option><option value="abuse">비방·공격</option><option value="spam">도배</option><option value="other">기타</option></select></label><button className="sigub-secondary" disabled={busy} onClick={()=>act("report",{reason})}>신고 제출</button></>}
  {moderation&&!entry.isMine&&<><button className="sigub-secondary" disabled={busy} onClick={()=>act("moderate",{status:"visible",reason:"reviewed"})}>{entry.status==="visible"?"신고 종결":entry.status==="hidden"?"게시 복원":"게시 승인"}</button><label>숨김 사유 <select value={reason} onChange={e=>setReason(e.target.value)}><option value="privacy">개인정보</option><option value="abuse">비방·공격</option><option value="spam">도배</option><option value="other">기타</option></select></label><button className="rights-delete" disabled={busy} onClick={()=>act("moderate",{status:"hidden",reason})}>숨김</button></>}
  {error&&<small role="alert">{error}</small>}
 </div>
}
function ServerPost({entry,page,moderation=false,heading=false,onReply,replyOpen=false}){
 return <div className={heading?"rights-question-detail":"rights-reply"}>{entry.parentId&&<p className="community-reply-to"><CornerDownRight size={14} aria-hidden="true"/>{entry.parentAliasNo!==null&&entry.parentAliasNo!==undefined?"익명 "+entry.parentAliasNo+"에게 답글":"원댓글을 확인할 수 없습니다."}</p>}<div className="ledger-value-row"><strong>익명 {entry.aliasNo}{entry.isAuthor&&<span className="rights-author-mark">작성자</span>}{entry.isMine&&<small> · 내 글</small>}</strong><small>{entry.date} · {statusText(entry.status)}</small></div>
 {entry.title&&<h2>{entry.title}</h2>}<p className="rights-question-body">{entry.body}</p>{entry.hiddenReason&&(entry.isMine||moderation)&&<p className="rights-community-meta">숨김 사유: {reasonText(entry.hiddenReason)}{entry.appealPending?" · 재검토 대기":""}</p>}{moderation&&<small>신고 {entry.reportCount||0}건 {Object.entries(entry.reportReasons||{}).map(([k,n])=>reasonText(k)+" "+n+"건").join(" · ")}</small>}
 <PostActions entry={entry} page={page} moderation={moderation} onReply={onReply} replyOpen={replyOpen}/></div>
}
function ServerDiscussion({connection,articleId,navigate}){
 const page=useCommunityPage(connection,"article",{article_id:articleId})
 const {postingOpen}=usePostingCapabilities(connection)
 return <><section className="rights-discussion"><h2>경험과 질문</h2>{page.loading&&!page.entries.length?<p role="status">불러오는 중…</p>:page.error&&!page.entries.length?<p role="alert">{page.error} <button className="sigub-secondary" onClick={page.refresh}>다시 시도</button></p>:page.entries.length?<ThreadedReplies entries={page.entries} page={page} connection={connection} postingOpen={postingOpen}/>:<p>아직 댓글이 없습니다.</p>}
 <PageMore page={page}/>{postingOpen?<CommunityComposer kind="comment" server qa={connection.qa} onSubmit={d=>page.mutate("post",{...d,kind:"comment",article_id:articleId})}/>:<p className="rights-community-meta">댓글 작성 가능 여부를 확인하는 중입니다.</p>}</section>{postingOpen&&<button className="rights-new-question sigub-secondary" onClick={()=>navigate("community/new/"+articleId)}>내 상황을 별도로 질문하기 <ChevronRight size={16}/></button>}</>
}
function usePostingCapabilities(connection){
 const [cap,setCap]=useState({moderator:false,postingOpen:false})
 const {client,userId}=connection
 useEffect(()=>{let active=true;communityRequest(client,userId,"capabilities").then(r=>{if(active)setCap(r)}).catch(()=>{if(active)setCap({moderator:false,postingOpen:false})});return()=>{active=false}},[client,userId])
 return cap
}
function ServerList({connection,navigate,unread}){
 const [query,setQuery]=useState(""),[topicFilter,setTopicFilter]=useState("전체")
 const [search,setSearch]=useState("")
 useEffect(()=>{const t=setTimeout(()=>setSearch(query.trim()),250);return()=>clearTimeout(t)},[query])
 const {moderator,postingOpen}=usePostingCapabilities(connection)
 const page=useCommunityPage(connection,"list",{query:search,topic:topicFilter})
 return <CommunityBoard {...{navigate,query,setQuery,topicFilter,setTopicFilter,results:page.entries,server:true,page,moderator,unread,postingOpen}}/>
}
function ServerNew({connection,navigate,articleId}){
 const source=rightsTips.find(t=>t.id===articleId)
 const {postingOpen}=usePostingCapabilities(connection)
 const active=useRef(true)
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[])
 if(!postingOpen)return <div className="rights-community"><p role="status">작성 가능 여부를 확인하는 중입니다. 잠시 후 다시 시도해 주세요.</p><button className="sigub-secondary" onClick={()=>navigate("community")}>질문 목록</button></div>
 return <div className="rights-community"><CommunityComposer kind="question" server qa={connection.qa} initialTopic={articleTopics[source?.topic]||source?.topic} onCancel={()=>navigate("community")} onSubmit={async d=>{
  const result=await communityRequest(connection.client,connection.userId,"post",{...d,kind:"question",article_id:source?.id||null})
  if(active.current)navigate("community/"+result.entry.threadId)
 }}/></div>
}
function UnreadReply({entry,page,connection,highlight=false,onReply,replyOpen=false}){
 const ref=useRef(null),busy=useRef(false)
 const [read,setRead]=useState(false),[error,setError]=useState(false)
 const acknowledge=useCallback(async()=>{
  if(busy.current||read||!entry.isUnread||document.hidden)return
  busy.current=true
  try{await communityRequest(connection.client,connection.userId,"activity_read",{post_id:entry.id});setRead(true);setError(false);activityChanged()}
  catch{setError(true)}
  finally{busy.current=false}
 },[read,entry.isUnread,entry.id,connection.client,connection.userId])
 useEffect(()=>{
  if(!entry.isUnread||read||!ref.current||typeof IntersectionObserver==="undefined")return
  const observer=new IntersectionObserver(([e])=>{if(e.isIntersecting&&!document.hidden)acknowledge()},{threshold:.25})
  observer.observe(ref.current);return()=>observer.disconnect()
 },[entry.id,entry.isUnread,read,acknowledge])
 useEffect(()=>{
  if(highlight&&ref.current){const t=requestAnimationFrame(()=>ref.current?.focus({preventScroll:false}));return()=>cancelAnimationFrame(t)}
 },[highlight,entry.id])
 return <div ref={ref} tabIndex={highlight?-1:undefined} className={highlight?"community-reply-highlight":undefined}>
  {((entry.isUnread&&!read)||highlight)&&<small className="community-new-reply">{read?"확인한 답글":"새 답글"}</small>}
  <ServerPost entry={entry} page={page} onReply={onReply} replyOpen={replyOpen}/>
  {entry.isUnread&&!read&&<button className="sigub-secondary" onClick={acknowledge}>{error?"읽음 처리 다시 시도":"읽음 처리"}</button>}
 </div>
}
// Reuse the same composer and mutation contract for questions and article comments.
export function ThreadedReplies({entries,page,connection,postingOpen,highlight=false}){
 const [replyId,setReplyId]=useState(null),[notice,setNotice]=useState("")
 const toggle=id=>{setNotice("");setReplyId(v=>v===id?null:id)}
 return <>{orderThreadReplies(entries).map(entry=>{
  const canReply=postingOpen&&entry.status==="visible"&&["answer","comment"].includes(entry.kind)
  const open=canReply&&replyId===entry.id
  return <div className={"community-thread-entry"+(entry.parentId?" community-thread-child":"")} key={entry.id} data-post-id={entry.id}>
   <UnreadReply entry={entry} page={page} connection={connection} highlight={highlight} onReply={canReply?()=>toggle(entry.id):undefined} replyOpen={open}/>
   {open&&<CommunityComposer key={entry.id} kind={entry.kind} replyTo={"익명 "+entry.aliasNo} server qa={connection.qa} onCancel={()=>setReplyId(null)}
    onSubmit={async draft=>{
     await page.mutate("post",{...draft,kind:entry.kind,parent_id:entry.id,...(entry.kind==="comment"?{article_id:entry.articleId}:{thread_id:entry.threadId})})
     setReplyId(null);setNotice("답글을 등록했습니다.")
    }}/>}
  </div>
 })}{notice&&<p role="status" className="rights-community-meta">{notice}</p>}</>
}
function ServerActivity({connection,navigate}){
 const page=useCommunityPage(connection,"activity",{})
 return <div className="rights-community"><button className="sigub-secondary" onClick={()=>navigate("community")}>질문 목록</button><h2>내 소식</h2>
 {page.loading&&!page.entries.length?<p role="status">불러오는 중…</p>:page.error&&!page.entries.length?<p role="alert">{page.error}<button className="sigub-secondary" onClick={page.refresh}>다시 시도</button></p>:!page.entries.length?<p>아직 확인하지 않은 새 답글이 없습니다.</p>:page.entries.map(item=><button key={item.id} className="rights-question-row" onClick={()=>navigate("community/"+item.threadId+"/"+item.targetId)}><div className="community-question-copy"><small>새 답글 {item.unreadCount}개</small><strong>{item.title}</strong><span>{item.excerpt}</span><small>{item.date}</small></div><ChevronRight size={16}/></button>)}
 <PageMore page={page}/></div>
}
function ServerActivityTarget({connection,navigate,threadId,targetId}){
 const page=useCommunityPage(connection,"activity_target",{thread_id:threadId,post_id:targetId})
 const parent=page.entries[0],answer=page.entries[1]
 const {postingOpen}=usePostingCapabilities(connection)
 return <div className="rights-community"><button className="sigub-secondary" onClick={()=>navigate("community/activity")}>내 소식</button>
 {page.loading&&!answer?<p role="status">불러오는 중…</p>:page.error||!answer?<p role="status">해당 답글을 확인할 수 없습니다.</p>:<>
 <ServerPost entry={parent} page={page} heading={parent.kind==="question"}/><ThreadedReplies entries={[answer]} page={page} connection={connection} postingOpen={postingOpen} highlight/>
 <button className="sigub-secondary" onClick={()=>navigate(answer.kind==="comment"?"rights/"+answer.articleId:"community/"+threadId)}>{answer.kind==="comment"?"전체 댓글 보기":"전체 답변 보기"}</button></>}
 </div>
}
function ServerThread({connection,navigate,threadId}){
 const page=useCommunityPage(connection,"detail",{thread_id:threadId})
 const {postingOpen}=usePostingCapabilities(connection)
 const question=page.entries.find(e=>e.kind==="question")
 const entries=page.entries.filter(e=>e.kind==="answer")
 return <div className="rights-community"><button className="rights-new-question sigub-secondary" onClick={()=>navigate("community")}>질문 목록</button>{page.loading&&!question?<p role="status">불러오는 중…</p>:page.error&&!question?<p role="alert">{page.error} <button className="sigub-secondary" onClick={page.refresh}>다시 시도</button></p>:question?<><ServerPost entry={question} page={page} heading/>{question.articleId&&<button className="public-tool-link" onClick={()=>navigate("rights/"+question.articleId)}>관련 권리 가이드 <ChevronRight size={16}/></button>}<p className="rights-community-meta">답변은 사용자 의견이며 검증된 편집 아티클이나 전문 법률 상담이 아닙니다.</p><section className="rights-discussion"><h2>답변</h2><ThreadedReplies entries={entries} page={page} connection={connection} postingOpen={postingOpen&&question.status==="visible"}/>{!entries.length&&<p>아직 답변이 없습니다.</p>}<PageMore page={page}/>{question.status==="visible"&&postingOpen?<CommunityComposer kind="answer" server qa={connection.qa} onSubmit={d=>page.mutate("post",{...d,kind:"answer",thread_id:threadId})}/>:<p role="status">질문이 게시된 뒤 답변할 수 있습니다.</p>}</section></>:<p>해당 질문을 확인할 수 없습니다.</p>}</div>
}
function ServerManagement({connection,navigate,moderation}){
 const page=useCommunityPage(connection,moderation?"queue":"mine",{})
 return <div className="rights-community"><button className="sigub-secondary" onClick={()=>navigate("community")}>질문 목록</button><h2>{moderation?"신고·재검토 관리":"내 글"}</h2>{page.loading&&!page.entries.length?<p role="status">불러오는 중…</p>:page.error&&!page.entries.length?<p role="alert">{page.error} <button className="sigub-secondary" onClick={page.refresh}>다시 시도</button></p>:!page.entries.length?<p>{moderation?"검토할 글이 없습니다.":"등록한 글이 없습니다."}</p>:page.entries.map(entry=><div key={entry.id}><ServerPost entry={entry} page={page} moderation={moderation}/>{!moderation&&entry.kind==="question"&&<button className="sigub-secondary" onClick={()=>navigate("community/"+entry.threadId)}>질문 보기{entry.unreadCount>0?" · 새 답글 "+entry.unreadCount+"개":""}</button>}</div>)}<PageMore page={page}/></div>
}
function ServerCommunity({connection,route,navigate,unread}){
 const [,id,articleId]=route.split("/")
 if(id==="new")return <ServerNew {...{connection,navigate,articleId}}/>
 if(id==="activity")return <ServerActivity {...{connection,navigate}}/>
 if(id==="moderation"&&articleId==="review")return <><button className="sigub-secondary" onClick={()=>navigate("community/moderation")}>관리 화면</button><ServerManagement {...{connection,navigate}} moderation/></>
 if(id==="moderation")return <CommunityAdmin {...{connection,navigate}}/>
 if(id==="mine")return <ServerManagement {...{connection,navigate}} moderation={false}/>
 if(id&&articleId)return <ServerActivityTarget {...{connection,navigate}} threadId={id} targetId={articleId}/>
 if(id)return <ServerThread {...{connection,navigate}} threadId={id}/>
 return <ServerList {...{connection,navigate,unread}}/>
}
