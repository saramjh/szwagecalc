// Compile-time client separation; a URL parameter never selects a mock client.
export const FIXTURE_BUILD=process.env.REACT_APP_SIGUB_FIXTURE==="1";
export const ACQUISITION_PREVIEW=FIXTURE_BUILD&&process.env.REACT_APP_SIGUB_ACQUISITION_PREVIEW==="1";
export const DEMO_FRAME_BUILD=FIXTURE_BUILD&&process.env.REACT_APP_SIGUB_DEMO_FRAME==="1";
export const NOVICE_DEMO_FRAME=DEMO_FRAME_BUILD&&new URLSearchParams(window.location.search).get("novice")==="1";
export const QA_LOCAL=process.env.REACT_APP_SIGUB_QA_LOCAL==="1"&&["127.0.0.1","localhost"].includes(window.location.hostname);
// Test bridge is compiled into a dedicated fixture build only; never accepts real identities.
export const COMMUNITY_SQL_QA=FIXTURE_BUILD&&!DEMO_FRAME_BUILD&&process.env.REACT_APP_SIGUB_COMMUNITY_QA==="1"&&["127.0.0.1","localhost"].includes(window.location.hostname);
export const SERVER_COMMUNITY_ENABLED=!FIXTURE_BUILD&&process.env.REACT_APP_SIGUB_SERVER_COMMUNITY==="1";
export const COMMUNITY_ENABLED=FIXTURE_BUILD||QA_LOCAL||SERVER_COMMUNITY_ENABLED;
export const RIGHTS_PUBLIC_ENABLED=ACQUISITION_PREVIEW||(!FIXTURE_BUILD&&process.env.REACT_APP_SIGUB_RIGHTS_PUBLIC==="1");
export const RIGHTS_ENABLED=FIXTURE_BUILD||QA_LOCAL||RIGHTS_PUBLIC_ENABLED;
export const SERVER_BADGES_ENABLED=!FIXTURE_BUILD&&process.env.REACT_APP_SIGUB_SERVER_BADGES==="1";
export const BADGES_ENABLED=FIXTURE_BUILD||SERVER_BADGES_ENABLED;
export const DEMO_ENABLED=!DEMO_FRAME_BUILD&&(FIXTURE_BUILD||process.env.REACT_APP_SIGUB_PUBLIC_DEMO==="1");
