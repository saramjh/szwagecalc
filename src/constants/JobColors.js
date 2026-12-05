// 🎨 시급이요 브랜드 기반 직업 색상 시스템 (토스 스타일)

export const JOB_COLORS = [
  {
    id: 'brand-purple',
    name: '브랜드 퍼플',
    value: 'var(--accent-primary)',
    textLight: 'var(--accent-text)',
    textDark: 'var(--accent-text)',
    inactive: 'rgba(139, 92, 246, 0.25)', // --accent-primary 25%
  },
  {
    id: 'success-green', 
    name: '석세스 그린',
    value: 'var(--success-primary)',
    textLight: 'var(--text-inverse)',
    textDark: 'var(--text-inverse)', 
    inactive: 'rgba(34, 197, 94, 0.25)',
  },
  {
    id: 'warning-orange',
    name: '워닝 오렌지', 
    value: 'var(--warning-primary)',
    textLight: 'var(--text-inverse)',
    textDark: 'var(--text-inverse)',
    inactive: 'rgba(249, 115, 22, 0.25)',
  },
  {
    id: 'error-red',
    name: '에러 레드',
    value: 'var(--error-primary)',
    textLight: 'var(--text-inverse)',
    textDark: 'var(--text-inverse)',
    inactive: 'rgba(239, 68, 68, 0.25)',
  },
  // 추가 색상 3종 (헥스 사용)
  {
    id: 'blue',
    name: '블루',
    value: '#2563EB', // blue-600
    textLight: '#FFFFFF',
    textDark: '#FFFFFF',
    inactive: 'rgba(37, 99, 235, 0.25)',
  },
  {
    id: 'fuchsia',
    name: '퓨시아',
    value: '#C026D3', // fuchsia-600 (magenta)
    textLight: '#FFFFFF',
    textDark: '#FFFFFF',
    inactive: 'rgba(192, 38, 211, 0.25)',
  },
  {
    id: 'coffee-brown',
    name: '커피 브라운',
    value: '#8B5E3C',
    textLight: '#FFFFFF',
    textDark: '#FFFFFF',
    inactive: 'rgba(139, 94, 60, 0.25)',
  },
];

// Additional deliberately separated hues. Persist hex rather than theme roles.
const extraColors = [
  ["teal","청록","#087D61"],["slate","슬레이트","#64748B"],
  ["gold","황금","#A28149"],["indigo","인디고","#4F46E5"],
  ["rose","로즈","#BE185D"],["cyan","시안","#0891B2"],
  ["olive","올리브","#65801D"],["burgundy","버건디","#9F1239"],
  ["navy","네이비","#1E3A8A"],["plum","자두","#701A75"],
  ["rust","적갈색","#9A3412"],["charcoal","차콜","#374151"]
];
for (const [id,name,value] of extraColors) JOB_COLORS.push({
  id,name,value,textLight:"#FFFFFF",textDark:"#FFFFFF",inactive:value+"40"
});

// 기본 색상 (첫 번째 색상)
const DEFAULT_JOB_COLOR = JOB_COLORS[0];

// One stored color identity across calendar, selection and reports.
export const resolveJobColor = value => JOB_COLORS.some(c => c.value === value) ||
  (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value))
  ? value : DEFAULT_JOB_COLOR.value

// Legacy CSS aliases resolve to these actual root values. Treat aliases,
 // case variants and the implicit default as the same identity.
const legacyHex = {
  "var(--accent-primary)":"#8B5CF6",
  "var(--success-primary)":"#22C55E",
  "var(--warning-primary)":"#F97316",
  "var(--error-primary)":"#EF4444"
};
export const jobColorKey = value => {
  const color=resolveJobColor(value);
  return (legacyHex[color] || color).toUpperCase();
};
export const jobColorOwners = (jobs,value,excludeId=null) =>
  jobs.filter(j=>j.id!==excludeId && jobColorKey(j.color)===jobColorKey(value));
export const firstAvailableJobColor = (jobs,excludeId=null) =>
  JOB_COLORS.find(c=>!jobColorOwners(jobs,c.value,excludeId).length)?.value || "";
export const isValidJobColor = value => typeof value==="string" &&
  (JOB_COLORS.some(c=>c.value===value)||/^#[0-9a-f]{6}$/i.test(value));

// 색상 값으로 색상 객체 찾기
const getJobColorByValue = (colorValue) => {
  return JOB_COLORS.find(color => color.value === colorValue) || DEFAULT_JOB_COLOR;
};

// 라이트/다크 모드에 따른 텍스트 색상 계산
const getContrastingTextColor = (backgroundColor, isDarkMode = false) => {
  // CSS 변수 사용 시에는 토큰 매핑 우선
  const match = JOB_COLORS.find(c => c.value === backgroundColor);
  if (match) return isDarkMode ? match.textDark : match.textLight;

  // 기존 로직 (커스텀 hex 색상용)
  if (!backgroundColor) return isDarkMode ? '#FFFFFF' : '#1F2937';
  if (backgroundColor.startsWith('var(')) return isDarkMode ? 'var(--text-inverse)' : 'var(--text-inverse)';

  const hex = backgroundColor.replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16); 
  const b = parseInt(hex.substr(4, 2), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#1F2937' : '#FFFFFF';
};

// 칩 스타일 생성 (활성화/비활성화)
export const getJobChipStyle = (job, isActive = false, isDarkMode = false) => {
  const color = resolveJobColor(job.color);
  const jobColor = getJobColorByValue(color);
  
  if (typeof document !== 'undefined' && document.documentElement.dataset.design === 'v02') {
    return {backgroundColor:isActive?'var(--tint)':'var(--sheet)',color:isActive?'var(--accent)':'var(--ink)',border:'1px solid '+(isActive?'var(--accent)':'var(--line)'),boxShadow:'inset 3px 0 0 '+color}
  }
  if (isActive) {
    return {
      backgroundColor: color,
      color: getContrastingTextColor(color, isDarkMode),
      borderColor: color,
    };
  } else {
    return {
      backgroundColor: jobColor ? jobColor.inactive : 'rgba(0,0,0,0.1)',
      color: isDarkMode ? 'var(--text-secondary)' : 'var(--text-secondary)',
      borderColor: jobColor ? jobColor.inactive : 'rgba(0,0,0,0.1)',
    };
  }
};