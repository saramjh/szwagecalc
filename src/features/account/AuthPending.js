import React from "react"
export default function AuthPending({oauthPending=false}){
 return <main className="sigub-auth-pending auth-brand-pending" role="status" aria-live="polite">
  <img src={(process.env.PUBLIC_URL||"")+"/auth-brand.svg"} width="96" height="96" alt="" aria-hidden="true"/>
  <strong className="auth-brand-name">시급이요</strong><p className="auth-brand-slogan">일한 시간은, 내가 기록합니다.</p><span className="auth-brand-progress" aria-hidden="true"><i/></span><p className="auth-brand-status">{oauthPending?"Google 로그인 연결 중…":"로그인 상태 확인 중…"}</p>
 </main>
}
