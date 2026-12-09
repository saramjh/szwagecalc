import React from "react"
export default function AuthPending(){
 return <main className="sigub-auth-pending auth-brand-pending" role="status" aria-live="polite">
  <svg aria-hidden="true" focusable="false" viewBox="0 0 100 100" fill="none">
  <g className="auth-brand-bill" transform="rotate(-15 44 42)">
    <rect x="10" y="18" width="66" height="45" rx="5" fill="#37624e"/>
    <rect x="10" y="14" width="66" height="45" rx="5" fill="#83b09a"/>
    <path d="M35 14h16v45H35z" fill="#d9e5c7"/>
    <circle cx="43" cy="36" r="10" fill="#37624e"/>
  </g>
  <g className="auth-brand-calculator" transform="rotate(10 65 65)">
    <rect x="43" y="34" width="43" height="59" rx="8" fill="#38433e"/>
    <rect x="50" y="42" width="29" height="13" rx="3" fill="#b8d5c8"/>
    <path d="M52 60h7a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2Zm15 0h10a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H67a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2ZM52 69h7a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2Zm15 0h10a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H67a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2ZM52 78h7a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2Z" fill="#eee6d5"/>
    <rect className="auth-brand-key" x="65" y="78" width="14" height="6" rx="2" fill="#e5aa63"/>
  </g>
</svg>
  <strong className="auth-brand-name">시급이요</strong><p className="auth-brand-slogan">일한 시간은, 내가 기록합니다.</p><div className="auth-brand-progress" aria-hidden="true"><i/></div><p className="auth-brand-status">로그인 상태 확인 중…</p>
 </main>
}
