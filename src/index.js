import React from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App';
import * as serviceWorkerRegistration from './serviceWorkerRegistration';
import { offerPwaUpdate } from './features/pwa/updatePrompt';

import './styles/tokens-and-base.css';
import './styles/workspace-foundation.css';
import './styles/workspace-refinements.css';
import './styles/workspace-inputs-reports.css';
import './styles/workspace-semantic-surfaces.css';
import './styles/workspace-public-entry.css';
import './styles/workspace-discovery.css';
import './styles/workspace-data-graphics.css';
import './styles/workspace-typography-editorial.css';
import './styles/ledger-surfaces.css';
import './styles/ledger-public-entry.css';
import './styles/ledger-dialog-shell.css';
import './styles/ledger-record-editor.css';
import './styles/ledger-choice-controls.css';
import './styles/ledger-period-editorial.css';
import './styles/ledger-day-review-feedback.css';
import './styles/editorial.css';
import './styles/product-art.css';
import './styles/art-job-identity-badges.css';
import './styles/art-seals-payroll.css';
import './styles/art-community-public.css';
import './styles/art-badges-discovery-charts.css';
import './styles/calculator-tools.css';
import './styles/native-form-controls.css';
import './styles/payroll-preview.css';
import './styles/calendar-cell-layout.css';
import {FIXTURE_BUILD,DEMO_FRAME_BUILD} from './app/runtime';
document.documentElement.dataset.fixtureClient=FIXTURE_BUILD?'true':'false';
document.documentElement.dataset.design='v02';
document.documentElement.dataset.refinement='v03';
if(DEMO_FRAME_BUILD||(FIXTURE_BUILD && new URLSearchParams(window.location.search).get("scenario")==="demo" && new URLSearchParams(window.location.search).get("demo")==="1"))document.documentElement.dataset.demo="true";
document.documentElement.dataset.jobDisplay=localStorage.getItem("sigub-job-display")==="text"?"text":"color";

// 🌙 저장된 테마 설정 복원 (사용자 선택 존중)
const savedTheme = localStorage.getItem("theme")
const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches

if (savedTheme === "dark" || (!savedTheme && systemPrefersDark)) {
	document.documentElement.classList.add("dark")
} else {
	document.documentElement.classList.remove("dark")
}

// React 17 스타일 렌더링으로 임시 변경
ReactDOM.render(<App />, document.getElementById('root'));
delete document.documentElement.dataset.sigubBoot;

// Preserve explicit activation and never offer an update inside an editor.
if (process.env.NODE_ENV === 'production' && !FIXTURE_BUILD) {
  if(process.env.REACT_APP_SIGUB_NOVICE_PREVIEW!=="1")serviceWorkerRegistration.register({onUpdate:offerPwaUpdate})
}
