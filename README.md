# 시급이요 (Sigub)

**일한 시간은, 내가 기록합니다.**

여러 직업의 근무시간, 적용 시급과 일급, 휴게시간, 식대를 기록하고 월별 임금 및 근무 패턴을 확인하는 무료 웹 근무장부입니다.

[서비스 이용하기](https://sigub.kr/) · [피드백 및 문의](mailto:devtestudinidae@gmail.com) · [이슈 제보](https://github.com/saramjh/szwagecalc/issues)

## 릴리스 안내

| 구분 | 버전 | 상태 |
| --- | --- | --- |
| 운영 릴리스 | 0.2.8 | 계산기 → 근로장부 전환 · [릴리스 기록](docs/releases/v0.2.8.md) |
| 직전 정식 버전 | 0.2.7 | [월급 보고서 직업 필터](docs/releases/v0.2.7.md) |
| 정식 전환 기준 | 0.2.0 | [근무장부 개선](docs/releases/v0.2.0.md) |
| 이전 버전 | 0.1.0 계열 | 이전 운영 버전 |

아래 화면은 **2026년 12월 9일 v0.2.2 운영 사이트**에서 캡처했습니다. 로그인 화면은 격리된 가상 계정(`/demo/`)의 근무기록을 사용하며 개인 정보는 포함하지 않습니다. 공개 권리 가이드와 소개 화면은 실제 공개 페이지입니다.

[최신 릴리스 기록](docs/releases/v0.2.8.md) · [운영 배포 이력](https://github.com/saramjh/szwagecalc/actions/workflows/deploy.yml) · [현재 버전](https://sigub.kr/version.json)

## 최신 변경사항

- **v0.2.8 (2026-12-13)**: 계산기 입력값 전달, 신규 직업 시급 제안, 기록별 휴게시간 적용, 저장 후 월간 기록 임금 확인 및 전환 계측 개선. [릴리스 기록](docs/releases/v0.2.8.md).

- **v0.2.7 (2026-12-13)**: 월급 보고서에서 관련 기록이 없는 종료 직업을 숨깁니다. [릴리스 기록](docs/releases/v0.2.7.md).

- **v0.2.3 (2026-12-09)**: 작은 모바일 화면에서 근무일·직업 선택을 세로 배치하고 날짜/시간/선택 컨트롤의 공통 크기 제한을 적용했습니다. [릴리스 기록](docs/releases/v0.2.3.md).

- **v0.2.2 (2026-12-09)**: 데스크톱 그래프 기준선 정렬, 모바일 시간 입력 겹침 해결, 모바일 하단 메뉴 5개 및 프로필 메뉴 이동. [릴리스 기록](docs/releases/v0.2.2.md).

- **v0.2.1 (2026-12-09)**: 등록 시급·피드백 모달 중앙 정렬, 권리 가이드 본문 폭 통일, 브랜드 마침표, 근무 기록 공유 카드 및 통계 수치 시각화. [릴리스 기록](docs/releases/v0.2.1.md).

- **v0.2.0 (2026-12-09)**: 기존 개선 후보를 정식 버전으로 확정했습니다. 로그인 계산 도구, 150개 권리 가이드, 26개 뱃지, 커뮤니티 대댓글, 피드백 및 버전 확인 기능을 포함합니다. [전체 릴리스 기록](docs/releases/v0.2.0.md).

- **v0.2.0-rc.38**: 시급 계산기 기준의 제목·탭·입력 레이아웃으로 통일하고 등록 시급 선택을 별도 모달로 분리했습니다. [운영 검증](https://github.com/saramjh/szwagecalc/actions/runs/48270569221).

- **v0.2.0-rc.24**: 커뮤니티 답변과 권리 가이드 댓글에 대댓글을 작성할 수 있습니다. 답글 대상의 익명 번호, 한 단계 들여쓰기, 실제 수신자별 알림 및 해당 답글 이동을 지원합니다. 기존 익명 표시·개인정보 확인·신고·삭제·관리자 기능은 유지합니다. [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/48227049726).

- **v0.2.0-rc.23**: 첫 화면에 150개 권리 가이드의 세로 순환 목록(데스크톱 4개, 모바일 3개)을 추가했습니다. 로그인 없이 가이드를 읽고 검색할 수 있으며, 실제 근무장부 시뮬레이션과 기존 캘린더 권리 팁은 유지합니다. 커뮤니티 열람·참여는 현재 로그인 필요. [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/48217033381).

- **v0.2.0-rc.21**: 헤더 G 전용 버튼에서 외곽선을 제거하고 은은한 그림자로 입체감을 부여했습니다. 메인 Google 로그인 CTA는 내용 기반 폭으로 조정하고, 모바일에서는 계산기와 동일한 전체 폭으로 세로 배치합니다.
- **v0.2.0-rc.22**: Google OAuth 요청에 계정 선택 프롬프트를 추가해 여러 Google 계정이 로그인된 브라우저에서 계정을 선택할 수 있도록 했습니다.

## 화면

### 데스크톱 근무장부

![데스크톱 캘린더: 이달 기록 임금, 근무시간 및 날짜별 근무기록](docs/screenshots/desktop-calendar.png)

### 모바일

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/mobile-calendar.png" width="260" alt="모바일 캘린더" /><br/>캘린더</td>
    <td align="center"><img src="docs/screenshots/mobile-payroll.png" width="260" alt="모바일 월급 확인" /><br/>월급 확인</td>
    <td align="center"><img src="docs/screenshots/mobile-analytics.png" width="260" alt="모바일 통계 분석" /><br/>통계 분석</td>
  </tr>
</table>

### 계산 도구와 통계

![데스크톱 수입 분석: 정렬된 월별·요일별 그래프](docs/screenshots/desktop-analytics-income.png)

![데스크톱 근무 패턴: 동일한 그래프 기준선](docs/screenshots/desktop-analytics-pattern.png)

![로그인 계산 도구](docs/screenshots/desktop-calculator.png)

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/mobile-calculator-se2.png" width="260" alt="375px WebKit 모바일 계산기: 입력 필드 간격 및 하단 메뉴 5개" /><br/>375px 모바일 계산기</td>
    <td align="center"><img src="docs/screenshots/mobile-version.png" width="260" alt="모바일 프로필 메뉴: 뱃지, 계산 도구와 현재 앱 v0.2.2" /><br/>프로필 메뉴</td>
  </tr>
</table>

<details>
<summary>근무 기록 공유와 권리 가이드</summary>

![근무 기록 공유 카드 미리보기](docs/screenshots/desktop-share.png)

![권리 가이드 본문](docs/screenshots/desktop-rights.png)

</details>

### 다크 모드

![데스크톱 통계 분석 다크 모드](docs/screenshots/desktop-analytics-dark.png)

<details>
<summary>첫 화면</summary>

![로그인 전 서비스 소개 및 가상 데이터 데모](docs/screenshots/desktop-intro.png)

</details>

## 주요 기능

| 기능 | 설명 |
| --- | --- |
| 근무 캘린더 | 날짜별 출퇴근, 야간 근무, 식대, 메모와 기록 임금 확인 |
| 직업 관리 | 직업별 색상, 급여일, 휴게시간·주휴수당 정책 설정 |
| 시급 이력 | 적용일 기준 시급 관리, 과거 기록 임금 및 계산 근거 보존 |
| 월급 확인 | 월별 근무시간과 기록 임금, 주휴수당 예상액 확인 |
| 통계 분석 | 기간별 수입, 직업별 수입, 근무 패턴과 추이, 상세 수치 시각화 |
| 공유 카드 | 개인 식별 정보와 임금을 제외한 근무 집계 이미지 저장·지원 기기 공유 |
| 계산 도구 | 시급·근무시간·주휴수당, 등록 시급 불러오기, 명시적 확인 후 장부 연계 |
| 권리 가이드·커뮤니티 | 150개 권리 가이드, 익명 질문·답변 및 반응 알림 |
| CSV | 근무기록 및 통계 데이터 내보내기 |
| PWA | 홈 화면 설치, 캐시된 앱 화면, 사용자 선택에 따른 버전 업데이트 |
| 접근성·테마 | 모바일/데스크톱 대응, 라이트·다크 모드, 키보드 입력 |

이번 운영 릴리스에는 새 근무장부 디자인, 로그인 전 시급 계산기 및 체험 데모, 사용 가이드, 기록 활동 뱃지, 기존 기능의 안정성 개선이 포함됩니다. 권리 가이드, 자동 순환 권리 팁, 서버 연결 커뮤니티, 미확인 답변 알림, 성취 목록을 제공합니다. 커뮤니티 글 작성은 기존 로그인 사용자에게 제공되며, 신규 게시글은 즉시 공개되며 신고·사후 관리를 운영자가 담당합니다.

기록 임금과 주휴수당 예상액은 개인의 기록을 바탕으로 한 확인 자료입니다. 실제 지급액이나 법적 지급 요건을 확정하지 않습니다. PWA의 앱 화면 캐시는 오프라인 DB 동기화나 오프라인 저장을 보장하지 않습니다.

## 사용 방법

1. Google 계정으로 로그인합니다.
2. 직업 관리에서 직업을 등록합니다.
3. 시급 설정에서 시급과 적용 시작일을 입력합니다.
4. 캘린더에서 날짜를 선택해 출퇴근 시간과 식대 등을 기록합니다.
5. 월급 확인 및 통계 분석에서 기록을 확인하고 필요하면 CSV로 내려받습니다.

홈 화면 설치는 지원되는 브라우저의 설치 메뉴를 이용합니다. iOS Safari에서는 공유 메뉴의 홈 화면에 추가를 사용할 수 있습니다.

## 기술 구성

React 18 · JavaScript · Tailwind CSS · Day.js · Supabase (PostgreSQL, Auth) · Workbox PWA · GitHub Pages

### 소스 구조

```text
src/
  app/          실행 환경, 라우팅, 앱 버전
  components/   공통 UI 및 화면 조립
  features/
    account/    인증, 프로필, 직업 초기화
    calendar/   캘린더 데이터와 화면
    records/    근무기록 모델, 편집 및 저장
    jobs/       직업·시급 관리
    reports/    월급, 통계, CSV
    calculator/ 계산기 연계
    badges/     기록 활동 뱃지
    rights/     권리 가이드
    community/  커뮤니티
    guide/      사용 가이드
    public/     소개 및 체험
    pwa/        업데이트 알림
  styles/       공통 스타일 및 화면별 스타일
  testing/      가상 데이터 클라이언트
  utils/        시간, 임금, 휴게·수당 계산 등 공통 로직
```

화면, 상태 관리 훅, 계산 모델, 데이터 접근 모듈의 책임을 분리합니다. 계정·조회 범위가 변경되면 늦게 도착한 이전 응답을 폐기하도록 검증합니다. 가상 데이터 모드는 빌드 시점에 선택하며 운영 빌드의 URL 파라미터만으로 전환할 수 없습니다.

## 개발 및 테스트

Node.js 24.22.1 기준 (배포 워크플로와 동일).

```sh
git clone https://github.com/saramjh/szwagecalc.git
cd szwagecalc
npm ci
npm start
```

실제 Supabase 연결이 필요한 경우 프로젝트 루트의 로컬 `.env`에 자신의 개발용 공개 클라이언트 설정을 지정합니다.

```dotenv
REACT_APP_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
REACT_APP_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

서비스 역할 키 또는 관리자 키를 프론트엔드 환경 변수에 사용하지 마세요. 실제 연결에는 별도 DB 및 Google OAuth 설정이 필요합니다.

가상 데이터로 실행하고 검증할 수 있습니다. 운영 빌드에서는 가상 데이터 모드가 비활성화됩니다.

```sh
REACT_APP_SIGUB_FIXTURE=1 npm start
CI=true REACT_APP_SIGUB_FIXTURE=1 npm test -- --watchAll=false --runInBand
CI=true REACT_APP_SIGUB_FIXTURE=1 npm run build
```

릴리스 검증 및 제한 사항은 [v0.2.3 릴리스 기록](docs/releases/v0.2.3.md)을 참조하세요. README 스크린샷은 `design/seo/capture-readme.py`로 현재 운영 버전을 확인한 후 갱신합니다.

## 변경 이력

- **0.2.3 (2026-12-09)**: [모바일 입력 안정화](docs/releases/v0.2.3.md).

- **0.2.2 (2026-12-09)**: [반응형 UI 개선](docs/releases/v0.2.2.md).

- **0.2.1 (2026-12-09)**: [UX 개선](docs/releases/v0.2.1.md).

- **0.2.0 (2026-12-09)**: [정식 개선 릴리스](docs/releases/v0.2.0.md).

- **0.2.0-rc.12 (2026-12-05 운영 배포)**: 온라인 최신 HTML 우선 조회, 서버 장애 시 설치된 앱 셸 유지, 기존 설치의 업데이트 확인 개선 및 로그인 초기 확인 오류 처리. [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/47532662809).
- **0.2.0-rc.11 (2026-12-05 운영 배포)**: 커뮤니티 미확인 알림 조회를 이용 화면에 따라 1분/5분으로 조정. 비활성·오프라인 조회 중단, 같은 계정 탭의 조회 결과 공유(지원 브라우저), 중복 요청 방지 및 오류 재시도 지연. DB 스키마 변경 없음. [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/47530843804).
- **0.2.0-rc.10 (2026-12-05 운영 배포)**: 권리 가이드 150개(사례 포함 103개) 반영 및 신규 아티클 ID 92개 등록. [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/47528341545).
- **0.2.0-rc.9 (2026-12-05 운영 배포)**: 독립 판례·감독 사례 9개 추가, 기존 8개 사례 상세 보강, 일반 주제 검색 우선순위 개선. 전체 58개(사례 포함 34개). [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/47515391334).

- **0.2.0-rc.8 (2026-12-05 운영 배포)**: 오늘의 권리 대표 글을 한국시간 날짜 기준으로 순환하고, 실제 판례 4개를 추가해 전체 49개(사례 포함 25개)로 확장. [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/47513643218).
- **0.2.0-rc.7**: 판례 6개 및 근로감독 사례 7개 추가, 사례 검색 필터 도입(전체 45개).

- **0.2.0-rc.6 (2026-12-05 운영 배포)**: 커뮤니티 메뉴를 한 줄로 통합하고 모바일·데스크톱 버튼 영역 높이 및 알림 배치 안정화. [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/47510874437).

- **0.2.0-rc.5 (2026-12-05 운영 배포)**: 커뮤니티 운영 DB 연결, 내 소식·읽음·답변 이동, 권리 아티클 49개, 프로필 성취 뱃지 장식 및 대표 장착 제거. 기존 로그인 사용자의 익명 글 작성 활성화, 관리자 검토 후 공개. [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/47507231373).
- **0.2.0-rc.4**: 권리 팁 자동 순환 및 정지 제어.
- **0.2.0-rc.3**: 권리 가이드와 권리 팁 복구.

- **0.2.0-rc.2 (2026-12-05 운영 배포)**: 캘린더 하단의 중복 시급 설정 안내 제거, 직업 필터의 선택 전후 크기 고정, CSV 다운로드 버튼 간소화. [배포 검증 기록](https://github.com/saramjh/szwagecalc/actions/runs/47498488764).

- **0.2.0-rc.1 (2026-12-05 운영 배포)**: 근무장부 UI 재구성, 기존 근무기록 및 계산 근거 보존, 통계와 다운로드 개선, PWA 업데이트 창 통일, 기능별 구조 리팩토링, 앱 버전 표시.
- **0.1.0 (이전 운영 계열)**: 다중 직업·시급 이력·근무기록·월별 리포트·통계·PWA 기반 서비스.

## 개발 이야기

손으로 시급 다이어리를 작성하던 아내가 계산기로 근무 임금을 반복 계산하는 수고를 줄이기 위해 시작했습니다. 일한 시간과 받은 임금을 비교하고, 필요한 근무 기록을 쉽고 정확하게 남길 수 있는 도구를 목표로 합니다.
