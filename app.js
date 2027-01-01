import {createDesktopSettings} from './desktop-settings.js';
import {normalizeAssistantHistory, normalizeNav, NAV_PAGES, DEFAULT_NAV, buildSmartChanges} from './smart-input.js';
import {mountAssistant} from './assistant-ui.js?v=9';
import { createDraftStore } from './draft-recovery.js';
import { buildGpaPlans } from './gpa-planner.js';
import { SHARE_ID, SHARE_COLLECTION, SHARE_LIFETIME_MS, createGradeShareId, normalizeGradeReport } from './grade-share.js';
import { buildCoachContext } from './ai-context.js';
import { createAiHistoryEntry, normalizeAiHistory, addAiHistoryEntry, createAiHistoryStore } from './ai-history.js?v=2';
import { collectCalendarEvents, buildCalendarIcs, isCalendarDate } from './calendar-export.js?v=3';
import { normalizeRegSync, applyRegUpdate } from './buu-sync.js?v=2';
import { normalizeCalendar, upcomingCalendar, calendarEventContainsDay } from './buu-calendar.js';
import { mergeBuuTerms } from './buu-import.js?v=2';

let auth, db, userId;
let signInWithCustomToken, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut;
let doc, setDoc, onSnapshot, runTransaction, getDocFromServer, deleteDoc, serverTimestamp;
let firebaseLoad;
let firebaseLoadCount = 0;

const loadFirebase = () => {
  if (auth) return Promise.resolve(true);
  if (firebaseLoad) return firebaseLoad;
  const sdkUrl = new URL('./vendor/firebase-11.6.1.js', import.meta.url);
  if (firebaseLoadCount++) sdkUrl.searchParams.set('retry', String(firebaseLoadCount));
  firebaseLoad = import(sdkUrl.href).then(sdk => {
    const config = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {
      apiKey: "AIzaSyC_UFiaMTcZIIjdy1Iyy9z1Qk03Q7a4ix4",
      authDomain: "unigpa.pages.dev",
      projectId: "ude-63c04"
    };
    const app = sdk.initializeApp(config);
    const nextAuth = sdk.getAuth(app);
    const nextDb = sdk.getFirestore(app);
    ({signInWithCustomToken, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut,
      doc, setDoc, onSnapshot, runTransaction, getDocFromServer, deleteDoc, serverTimestamp} = sdk);
    auth = nextAuth;
    db = nextDb;
    return true;
  }).catch(() => false).finally(() => { firebaseLoad = null; });
  return firebaseLoad;
};
await loadFirebase();

const externalLibraryPromises = new Map();
const loadExternalLibrary = (name, src, globalName, integrity) => {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  if (externalLibraryPromises.has(name)) return externalLibraryPromises.get(name);
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.crossOrigin = 'anonymous';
    script.integrity = integrity;
    script.onload = () => window[globalName] ? resolve(window[globalName]) : reject(new Error(`${name} unavailable`));
    script.onerror = () => reject(new Error(`โหลด ${name} ไม่สำเร็จ`));
    document.head.appendChild(script);
  }).catch(error => { externalLibraryPromises.delete(name); throw error; });
  externalLibraryPromises.set(name, promise);
  return promise;
};
const FEATURE_LIBRARIES = {
  lzString: () => loadExternalLibrary('LZString','https://cdnjs.cloudflare.com/ajax/libs/lz-string/1.5.0/lz-string.min.js','LZString','sha384-0d+Gr7vM4Drod8E3hXKgciWJSWbjD/opKLLygI9ktiWbuvlDwQLzU46wJ9s5gsp7'),
  sortable: () => loadExternalLibrary('Sortable', 'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.0/Sortable.min.js', 'Sortable', 'sha384-eeLEhtwdMwD3X9y+8P3Cn7Idl/M+w8H4uZqkgD/2eJVkWIN1yKzEj6XegJ9dL3q0'),
  html2pdf: () => loadExternalLibrary('html2pdf', 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js', 'html2pdf', 'sha384-Yv5O+t3uE3hunW8uyrbpPW3iw6/5/Y7HitWJBLgqfMoA36NogMmy+8wWZMpn3HWc'),
};

// Chart.js renders on canvas, so it needs explicit typography settings.
const applyChartTheme = () => {
  if (!window.Chart) return;
  Chart.defaults.font.family = '"Plus Jakarta Sans", "Noto Sans Thai", system-ui, -apple-system, sans-serif';
  Chart.defaults.color = getComputedStyle(document.documentElement).getPropertyValue('--ink2').trim() || '#4b5563';
};
applyChartTheme();
document.fonts?.ready?.then(() => {
  applyChartTheme();
  if (window.Chart) {
    Object.values(chartInstances).forEach(chart => {
      try { chart?.update('none'); } catch {}
    });
  }
});

const GP = { 'A':4.0, 'B+':3.5, 'B':3.0, 'C+':2.5, 'C':2.0, 'D+':1.5, 'D':1.0, 'F':0.0, 'W':null, 'S':null, 'U':null };
const DEFAULT_BOUNDARY = { 'A':80, 'B+':75, 'B':70, 'C+':65, 'C':60, 'D+':55, 'D':50, 'F':0 };
const GRADES = ['A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F'];
const PASS_FAIL = { S:'ผ่าน', U:'ไม่ผ่าน' };
const ENTRY_GRADES = [...GRADES, ...Object.keys(PASS_FAIL)];
const gradeLabel = letter => PASS_FAIL[letter] ? letter + ' · ' + PASS_FAIL[letter] : letter;
const GRADE_COLORS = {'A':'var(--green)','B+':'#34c759','B':'var(--accent)','C+':'#5ac8fa','C':'var(--orange)','D+':'#ffcc00','D':'#ff3b30','F':'var(--red)','S':'var(--green)','U':'var(--red)','W':'var(--ink3)'};
const UI_ICONS = {
  book: '<svg class="ui-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v13m0-13c-2-2-5-2-9-1v13c4-1 7-1 9 1 2-2 5-2 9-1V6c-4-1-7-1-9 1Z"/></svg>',
  check: '<svg class="ui-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
  calendar: '<svg class="ui-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18"/></svg>',
  chevron: '<svg class="ui-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
  plus: '<svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  sync: '<svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7a8 8 0 0 0-14-1L3 9m0-5v5h5m-4 8a8 8 0 0 0 14 1l3-3m0 5v-5h-5"/></svg>',
  arrowUpRight: '<svg class="ui-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>',
  close: '<svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  moreVertical: '<svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>'
};

// Settings is authored near the modal markup but behaves as a regular app page.
const mainWrap = document.getElementById('main-wrap');
mainWrap?.appendChild(document.getElementById('view-settings'));
const appCopyright = mainWrap?.querySelector('.app-copyright');
if (appCopyright) mainWrap.appendChild(appCopyright);

// Helper for dynamic boundaries
const getBoundaries = (s) => (s && s.customBoundaries) ? s.customBoundaries : DEFAULT_BOUNDARY;

const appId = typeof __app_id !== 'undefined' ? __app_id : 'unigrade-app-dock';

let appData = {
  terms: [{ id: 1, name: 'เทอม 1', subjects: [] }], currentTermId: 1, userProfilePic: null, gpaTarget: 3.0
};
let currentTermId = 1, currentSubjId = null, currentView = 'dashboard', subjectDraft = null;
let syncTimer = null, chartInstances = {};
// Refresh canvas text after the app font finishes loading.
document.fonts.ready.then(() => {
  Object.values(chartInstances).forEach(chart => {
    if (chart && typeof chart.update === 'function') chart.update('none');
  });
});
let selectedFinalTarget = null, unsubSnapshot = null;
window.prevView = 'dashboard'; 
let hasAppInitialized = false;
let isAppStarted = false; // Flag to prevent multiple welcome screens

// UI States

let lastGeneratedId = 0;
const generateId = () => (lastGeneratedId = Math.max(Date.now() * 1000, lastGeneratedId + 1));
const getTerm = () => appData.terms.find(t => t.id === currentTermId) || appData.terms[0];
const getSubjects = () => getTerm()?.subjects || [];
const getSubject = () => (subjectDraft && subjectDraft.id === currentSubjId) ? subjectDraft : getSubjects().find(s => s.id === currentSubjId);
const isDraftSubject = () => !!subjectDraft && subjectDraft.id === currentSubjId;
const safeText = (value, max = 120) => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
const escapeHTML = (value) => String(value ?? '').replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const safeNumber = (value, min = 0, max = 100) => Math.min(max, Math.max(min, Number.isFinite(Number(value)) ? Number(value) : min));
const validBoundaries = value => {
  if (!value || GRADES.some(g => !Number.isFinite(Number(value[g])) || Number(value[g]) < 0 || Number(value[g]) > 100)) return null;
  const result = Object.fromEntries(GRADES.map(g => [g, Number(value[g])]));
  return GRADES.every((g, i) => i === 0 || result[GRADES[i-1]] > result[g]) && result.F === 0 ? result : null;
};
const normalizeSubject = (subject = {}, ids = new Set(), { strictDeadlines = false } = {}) => {
  if (!subject || typeof subject !== 'object' || Array.isArray(subject)) throw new Error('รูปแบบรายวิชาไม่ถูกต้อง');
  const takeId = value => { let id = Number(value); if (!Number.isSafeInteger(id) || id <= 0 || ids.has(id)) { do { id = generateId(); } while(ids.has(id)); } ids.add(id); return id; };
  if(Array.isArray(subject.categories)&&subject.categories.length>12)throw new Error('หมวดคะแนนเกิน 12 หมวด');
  const boundaries = validBoundaries(subject.customBoundaries);
  if(subject.customBoundaries&&!boundaries)throw new Error('เกณฑ์ตัดเกรดไม่ถูกต้อง');
  return {
    id: takeId(subject.id), name: safeText(subject.name || 'ยังไม่ตั้งชื่อวิชา', 120),
    credits: safeNumber(subject.credits, 0, 20), note: safeText(subject.note, 2000),
    ...(GRADES.includes(subject.goalGrade) ? {goalGrade:subject.goalGrade} : {}),
    quickMode: !!subject.quickMode, quickGrade: [...ENTRY_GRADES, 'W', 'I', 'P', 'NP', 'AU', 'IP', 'V', 'T'].includes(subject.quickGrade) ? subject.quickGrade : null,
    regCode: /^\d{6,12}$/.test(subject.regCode || '') ? subject.regCode : '', regStatus: ['pending','hidden','published'].includes(subject.regStatus) ? subject.regStatus : '',
    ...(boundaries ? { customBoundaries: boundaries } : {}),
    categories: Array.isArray(subject.categories) ? subject.categories.map(category => {
      if (!category || !Array.isArray(category.items)) throw new Error('รูปแบบหมวดคะแนนไม่ถูกต้อง');
      if (category.items.length > 100) throw new Error('หมวดคะแนนเกิน 100 รายการ');
      return { id:takeId(category.id), type:['assignment','midterm','final'].includes(category.type) ? category.type : 'assignment', name:safeText(category.name,80),
        items: category.items.map(item => {
          if (!item || typeof item !== 'object') throw new Error('รูปแบบคะแนนไม่ถูกต้อง');
          const maxScore = safeNumber(item.maxScore ?? 100, .01, 100000);
          const deadline = isCalendarDate(item.deadline) ? item.deadline : '';
          if (strictDeadlines && item.deadline != null && item.deadline !== '' && !deadline) {
            throw Object.assign(new Error('พบวันกำหนดส่งที่ไม่ถูกต้องในไฟล์สำรอง ข้อมูลเดิมไม่เปลี่ยนแปลง'), { code:'INVALID_DEADLINE' });
          }
          return { id:takeId(item.id), name:safeText(item.name,120), score:item.score === '' || item.score == null ? '' : safeNumber(item.score,0,maxScore), maxScore,
            weight:safeNumber(item.weight,0,100), locked:!!item.locked, deadline, ...(item.completed === true ? {completed:true} : {}) };
        }) };
    }) : []
  };
};
const normalizeAppData = (data, { strictDeadlines = false } = {}) => {
  if (!data || !Array.isArray(data.terms) || data.terms.length > 50) throw new Error('รูปแบบเทอมหรือจำนวนเทอมไม่ถูกต้อง');
  const ids = new Set();
  const terms = data.terms.map(term => {
    if (!term || !Array.isArray(term.subjects) || term.subjects.length > 500) throw new Error('รูปแบบเทอมหรือจำนวนวิชาไม่ถูกต้อง');
    let id = Number(term.id); if (!Number.isSafeInteger(id) || id <= 0 || ids.has(id)) {do{id=generateId();}while(ids.has(id));} ids.add(id);
    const subjects = term.subjects.map(subject => normalizeSubject(subject, ids, { strictDeadlines }));
    const originalIdCounts = new Map();
    for(const original of term.subjects) originalIdCounts.set(Number(original.id),(originalIdCounts.get(Number(original.id))||0)+1);
    const forecasts = Object.fromEntries(subjects.flatMap((subject,index)=>{
      const oldId=Number(term.subjects[index].id), grade=term.forecastGrades?.[oldId];
      return originalIdCounts.get(oldId)===1 && GRADES.includes(grade) ? [[subject.id,grade]] : [];
    }));
    return {...(term.gpaTarget != null && Number.isFinite(Number(term.gpaTarget)) ? {gpaTarget:safeNumber(term.gpaTarget,0,4)} : {}),
      ...(Object.keys(forecasts).length ? {forecastGrades:forecasts} : {}), id, name:safeText(term.name || 'เทอม',80), regTermKey:/^\d+\/\d{4}$/.test(term.regTermKey || '') ? term.regTermKey : '', regAccountKey:/^[a-f0-9]{64}$/.test(term.regAccountKey || '') ? term.regAccountKey : '', subjects};
  });
  if (!terms.length) terms.push({id:generateId(),name:'เทอม 1',subjects:[]});
  return { schemaVersion:2, regSync:normalizeRegSync(data.regSync), calendar:normalizeCalendar(data.calendar), terms, currentTermId:terms.some(t=>t.id===Number(data.currentTermId)) ? Number(data.currentTermId) : terms[0].id,
    profileName: safeText(data.profileName || '',80),
    userProfilePic:typeof data.userProfilePic === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(data.userProfilePic) && data.userProfilePic.length <= 160000 ? data.userProfilePic : null,
    gpaTarget:safeNumber(data.gpaTarget ?? 3,0,4), gpaxTarget:safeNumber(data.gpaxTarget ?? data.gpaTarget ?? 3,0,4), assistantHistory:normalizeAssistantHistory(data.assistantHistory), mobileNav:normalizeNav(data.mobileNav) };
};
const termGoal = term => term?.gpaTarget ?? appData.gpaTarget ?? 3;
const emptyAppData = () => ({schemaVersion:2,terms:[{id:1,name:'เทอม 1',subjects:[]}],currentTermId:1,userProfilePic:null,gpaTarget:3,gpaxTarget:3,assistantHistory:[],mobileNav:[...DEFAULT_NAV]});
const isFinalized = s => {
  if (s.quickMode) return Number.isFinite(GP[s.quickGrade]);
  const items = (s.categories || []).flatMap(c=>c.items || []).filter(i=>Number(i.weight)>0);
  return items.length > 0 && Math.abs(items.reduce((sum,i)=>sum+Number(i.weight),0)-100)<.01 && items.every(i=>i.locked && i.score !== '' && i.score != null);
};

const courseResultStatusHtml = (subject, score, prefix = '') => {
  if (isFinalized(subject)) return `${prefix}ผลจริง`;
  if (subject.quickMode && subject.quickGrade) {
    const status = { W:'ถอนรายวิชา', ...PASS_FAIL }[subject.quickGrade] || 'มีผลการเรียน';
    return `<span class="grade-letter">${prefix}${status}</span>`;
  }
  return score !== null ? `${prefix}รอคะแนนครบ` : '';
};

// ─── UI Component helpers ───
// Reusable stat mini-card (used in analytics grid)
const statMiniCard = (colorKey, label, value, sub, extraContent = '') => `
  <div class="stat-mini stat-mini-${colorKey}">
    <div class="stat-mini-label stat-mini-label-${colorKey}">${label}</div>
    <div class="grade-letter mono-stat mono-stat-32" style="color:var(--${colorKey})">${value}</div>
    <div class="stat-sub-sm">${sub}</div>
    ${extraContent}
  </div>`;

// SVG icon map for empty states and categories
const EMPTY_ICONS = {
  book:    `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  target:  `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
  chart:   `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  check:   `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
};

// Reusable empty state block
const emptyStateHTML = (iconKey, title, desc, ctaHTML = '') => `
  <div class="empty-state">
    <div class="empty-state-icon" style="color:var(--ink3);">${EMPTY_ICONS[iconKey] || EMPTY_ICONS.book}</div>
    <div class="empty-state-title">${title}</div>
    <div class="empty-state-desc">${desc}</div>
    ${ctaHTML}
  </div>`;

// Reusable Chart.js tooltip config
const chartTooltip = (isDark) => ({
  backgroundColor: chartCssColor('--paper', isDark?'#192941':'#ffffff'),
  titleColor: chartCssColor('--ink', '#172b4d'),
  bodyColor: chartCssColor('--ink2', '#52627b'),
  borderColor: chartCssColor('--border', '#dce4f1'),
  borderWidth: 1,
  padding: 12,
  cornerRadius: 9,
  caretPadding: 8,
  boxPadding: 5,
  titleFont: { family: 'Plus Jakarta Sans, Noto Sans Thai, system-ui, sans-serif', weight: '700' },
  bodyFont: { family: 'Plus Jakarta Sans, Noto Sans Thai, system-ui, sans-serif', weight: '500' }
});

// Reusable chart text color
const chartTextColor = (isDark) => isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)';
const chartCssColor = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const renderChartEmptyState = (canvas, message = null) => {
  if (!canvas) return;
  let empty = canvas.parentElement?.querySelector(':scope > .chart-empty-state');
  canvas.hidden = !!message;
  if (!message) { empty?.remove(); return; }
  if (!empty) { empty = document.createElement('p'); empty.className = 'dashboard-empty chart-empty-state'; canvas.insertAdjacentElement('afterend', empty); }
  empty.textContent = message;
};

let toastTimer, toastExitTimer;
window.toast = (msg, isErr = false, type = 'default') => {
  const container = document.getElementById('toast-container');
  if (!container) return;
  clearTimeout(toastTimer);
  clearTimeout(toastExitTimer);
  const key = JSON.stringify([String(msg), !!isErr, type]);
  const prior = container.firstElementChild;
  const same = prior?.dataset.key === key;
  const t = same ? prior : document.createElement('div');
  t.className = isErr ? 'toast toast-error' : 'toast';
  t.dataset.key = key;
  const SVG_ICONS = {
    default: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    error:   `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    celebrate:`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    perfect: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>`,
    upgrade: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 11 12 6 7 11"/><polyline points="17 18 12 13 7 18"/></svg>`
  };
  const icon = isErr ? SVG_ICONS.error : (SVG_ICONS[type] || SVG_ICONS.default);
  const iconWrap = document.createElement('span');
  iconWrap.style.cssText = 'display:flex;align-items:center;flex-shrink:0';
  iconWrap.innerHTML = icon;
  const message = document.createElement('span');
  message.textContent = String(msg);
  iconWrap.setAttribute('aria-hidden', 'true');
  if (!same) t.append(iconWrap, message);
  if (type === 'celebrate' || type === 'upgrade' || type === 'perfect') {
    t.style.background = 'var(--green-light)';
    t.style.borderColor = 'rgba(52,199,89,0.3)';
    t.style.color = 'var(--green)';
  }
  if (!same) container.replaceChildren(t);
  toastTimer = setTimeout(() => {
    t.classList.add('toast-leaving');
    toastExitTimer = setTimeout(() => t.remove(), 180);
  }, isErr ? 4800 : 2100);
};

// Motion is non-blocking: no timeout controls focus, navigation, or saving.
const uiMotion = new WeakMap();
const playUiMotion = (element, variant = 'surface') => {
  if (!element?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  uiMotion.get(element)?.cancel();
  const distance = variant === 'update' ? 5 : 10;
  const animation = element.animate(
    [{opacity:variant === 'update' ? .84 : .72, translate:`0 ${distance}px`}, {opacity:1, translate:'0 0'}],
    {duration: variant === 'update' ? 180 : 240, easing:'cubic-bezier(.18,.8,.22,1)'}
  );
  uiMotion.set(element, animation);
};
let activeModal = null;
let desktopSettings;
let modalReturnFocus = null;
const modalStack = [];
const modalDockMedia = matchMedia('(max-width: 900px)');
const dockContainer = document.querySelector('.dock-container');
const canUseModalDock = () => modalDockMedia.matches && !!activeModal?.classList.contains('detail-with-dock');
const syncModalInteraction = () => {
  const main = document.getElementById('main-app');
  const hasModal = !!activeModal;
  const dockAvailable = canUseModalDock();
  for (const child of main.children) child.inert = hasModal && (!dockAvailable || child !== dockContainer);
  document.getElementById('login-view').inert = hasModal;
  activeModal?.querySelector('[role="dialog"], [role="alertdialog"]')?.setAttribute('aria-modal', String(!dockAvailable));
};
modalDockMedia.addEventListener?.('change', () => {
  syncModalInteraction();
  if (activeModal && document.activeElement === document.body) allowModalFocus(activeModal)[0]?.focus();
});
const allowModalFocus = modal => [...modal.querySelectorAll(focusableSelector)].filter(el => {
  if (el.hidden || !el.getClientRects().length || el.closest('[inert]')) return false;
  const folded = el.closest('details:not([open])');
  return (!folded || folded.querySelector('summary')?.contains(el)) && getComputedStyle(el).visibility === 'visible';
});
const focusableSelector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
window.openModal = (id) => {
  const modal = document.getElementById(id);
  if (!modal || activeModal === modal || modalStack.some(entry => entry.modal === modal)) return;
  const trigger = document.activeElement;
  if (['pdf-export-modal','share-modal','backup-export-modal'].includes(id)) {
    const back = modal.querySelector('.screen-back');
    if (back) back.innerHTML = UI_ICONS.chevron.replace('class="ui-icon"','class="ui-icon back-chevron"')+((activeModal?.id==='settings-data-page'||desktopSettings?.current==='settings-data-page') ? ' ข้อมูลการเรียน' : ' กลับ');
  }
  if (id === 'settings-gemini-history') {
    document.getElementById('gemini-history-back').textContent = currentView==='assistant'?'บลูด้า':'ช่วยเหลือ';
    renderGeminiLogs();
  }
  if (id === 'pwa-install-modal') {
    installStatus.textContent = '';
    refreshInstallState();
  }
  if (id === 'settings-data-page') {
    const key = dataKey();
    const available = !!(key && storageGet(key + ':recovery'));
    document.getElementById('btn-recovery').disabled = !available;
    document.getElementById('settings-recovery-detail').textContent = available
      ? 'ดาวน์โหลดจุดกู้คืนก่อนหน้า' : 'ยังไม่มีจุดกู้คืนในเครื่องนี้';
  }
  if (!activeModal && desktopSettings?.open(modal)) return;
  if (activeModal) {
    modalStack.push({ modal:activeModal, focus:modalReturnFocus, trigger });
    if (activeModal.contains(document.activeElement)) document.activeElement.blur();
    activeModal.inert = true;
    activeModal.setAttribute('aria-hidden', 'true');
    activeModal.hidden = true;
  }
  modalReturnFocus = trigger;
  activeModal = modal;
  modal.hidden = false;
  modal.inert = false;
  modal.setAttribute('aria-hidden', 'false');
  syncModalInteraction();
  requestAnimationFrame(() => {
    if (activeModal !== modal) return;
    modal.classList.add('open');
    playUiMotion(modal.querySelector('.modal-box'));
    modal.querySelector('.modal-box')?.scrollTo(0, 0);
    const initial = modal.querySelector('.pin-panel, [autofocus], [data-initial-focus]') || [...modal.querySelectorAll('input:not([type=hidden],[type=file],[type=checkbox]),textarea,select')].find(el=>!el.disabled&&!el.readOnly&&el.getClientRects().length);
    (initial?.getClientRects().length ? initial : allowModalFocus(modal)[0])?.focus({preventScroll:true});
  });
};
window.closeModal = (id) => {
  if(desktopSettings?.close(id))return;
  const modal = document.getElementById(id);
  if (!modal) return;
  if (id === 'pdf-export-modal') { previewVersion++; previewPages = []; pdfPreview.replaceChildren(); }
  if (id === 'buu-modal') resetBuuImport();

  if (modal.contains(document.activeElement)) document.activeElement.blur();
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  modal.inert = true;
  modal.hidden = true;
  if (activeModal !== modal) return;
  const parent = modalStack.pop();
  activeModal = parent?.modal || null;
  if (parent) {
    activeModal.hidden = false;
    activeModal.inert = false;
    activeModal.setAttribute('aria-hidden', 'false');
    activeModal.classList.add('open');
    syncModalInteraction();
    (parent.trigger?.getClientRects().length ? parent.trigger : allowModalFocus(activeModal)[0])?.focus({preventScroll:true});
    modalReturnFocus = parent.focus;
  } else {
    syncModalInteraction();
    if (modalReturnFocus?.getClientRects().length) modalReturnFocus.focus({preventScroll:true});
    modalReturnFocus = null;
  }
  if (id === 'settings-pin-setup') pinSetup.clear();
  if (id === 'settings-pin-verify') {
    pendingPinAction = null;
    pinVerify.clear();
  }
};
document.querySelectorAll('.modal-overlay').forEach(modal => { modal.hidden = true; modal.inert = true; modal.setAttribute('aria-hidden', 'true'); });
document.addEventListener('keydown', event => {
  if (typeof finder !== 'undefined' && finder?.open && event.key === 'Escape') {
    event.preventDefault();
    finder.close();
    return;
  }
  if (!activeModal) { if(event.key==='Escape' && desktopSettings?.current) {event.preventDefault();document.querySelector('#desktop-settings-nav [data-settings-back]')?.click();} return; }
  if (event.key === 'Escape') { event.preventDefault(); activeModal.id === 'onboarding-overlay' ? dismissOnboard() : activeModal.id==='subject-score-editor' && window.cancelScoreEditor ? window.cancelScoreEditor() : ['subject-edit-modal','subject-note-editor'].includes(activeModal.id) ? window.cancelEditingModal(activeModal.id) : closeModal(activeModal.id); return; }
  if (event.key === 'Enter' && event.target.id === 'cm-input' && !event.isComposing) {
    event.preventDefault();
    document.getElementById('cm-confirm').click();
    return;
  }
  if (event.key !== 'Tab') return;
  const controls = canUseModalDock() ? [...allowModalFocus(dockContainer), ...allowModalFocus(activeModal)] : allowModalFocus(activeModal);
  if (!controls.length) { event.preventDefault(); return; }
  const first = controls[0], last = controls[controls.length - 1];
  if (!controls.includes(document.activeElement)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});

// ─── Delight helpers ───
const GRADE_ORDER = ['F', 'D', 'D+', 'C', 'C+', 'B', 'B+', 'A'];
const gradeRank = g => GRADE_ORDER.indexOf(g);
const prevGrades = {};

const spawnConfetti = (count = 18) => {
  const colors = ['var(--green)', 'var(--accent)', 'var(--orange)', 'var(--purple)', '#ffd60a'];
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('div');
    const size = 6 + Math.random() * 6;
    dot.style.cssText = `position:fixed;pointer-events:none;z-index:9998;width:${size}px;height:${size}px;border-radius:${Math.random()>0.5?'50%':'2px'};background:${colors[Math.floor(Math.random()*colors.length)]};left:${25+Math.random()*50}vw;top:${15+Math.random()*35}vh;animation:confettiFall ${0.8+Math.random()*0.7}s ease-out ${Math.random()*0.4}s forwards;`;
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 1600);
  }
};

const checkGradeDelight = (subjectId, newGrade, oldGrade) => {
  if (document.documentElement.classList.contains('hide-grades') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!oldGrade || oldGrade === newGrade || newGrade === 'W' || newGrade === '-') return;
  if (newGrade === 'A') { spawnConfetti(28); toast('เกรด A! ยอดเยี่ยมมาก', false, 'celebrate'); }
  else if (gradeRank(newGrade) > gradeRank(oldGrade)) { spawnConfetti(12); toast(`เกรดขึ้นเป็น ${newGrade}!`, false, 'upgrade'); }
};

const checkPerfectScore = (score, maxScore) => {
  if (parseFloat(score) > 0 && parseFloat(score) >= parseFloat(maxScore)) toast('คะแนนเต็ม!', false, 'perfect');
};

// Console easter egg
console.log('%c Unigrade', 'font-size:24px;font-weight:800;color:#5856d6;');
console.log('%cสร้างด้วยความรักเพื่อนิสิตไทย', 'font-size:13px;color:#636366;');

// SVG icon presets for modals
const MODAL_ICONS = {
  warn:   { bg: 'var(--orange-light)', svg: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--orange)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>` },
  delete: { bg: 'var(--red-light)',    svg: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--red)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>` },
  edit:   { bg: 'var(--accent-light)', svg: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>` },
  add:    { bg: 'var(--green-light)',  svg: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--green)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>` },
  lock:   { bg: 'var(--accent-light)', svg: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>` },
  unlock: { bg: 'var(--orange-light)', svg: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--orange)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>` },
};
const setModalIcon = (key) => {
  const el = document.getElementById('cm-icon');
  const preset = MODAL_ICONS[key] || MODAL_ICONS.warn;
  el.style.background = preset.bg;
  el.innerHTML = preset.svg;
};

window.showConfirm = (title, text, iconKey, callback, options = {}) => {
  document.getElementById('cm-title').textContent = title;
  document.getElementById('cm-text').textContent = text;
  setModalIcon(iconKey || 'warn');
  document.getElementById('cm-input').style.display = 'none';
  if(document.getElementById('cm-error'))document.getElementById('cm-error').hidden=true;
  const destructive = iconKey === 'delete' || options.destructive;
  const dialog = document.querySelector('#custom-modal [role="dialog"], #custom-modal [role="alertdialog"]');
  dialog.setAttribute('role', destructive ? 'alertdialog' : 'dialog');
  const cancel = document.getElementById('cm-cancel');
  cancel.textContent = options.cancelLabel || (destructive ? 'เก็บไว้' : 'ยกเลิก');
  
  const btnConfirm = document.getElementById('cm-confirm');
  const newConfirm = btnConfirm.cloneNode(true);
  const labels = {'พบข้อมูลต่างเวอร์ชัน':'ใช้ข้อมูลล่าสุด', 'ยังมีข้อมูลที่ไม่ซิงก์':'ออกจากระบบ', 'ออกจากระบบ / เปลี่ยนบัญชี':'ออกจากระบบ', 'ยกเลิกลิงก์แชร์':'ยกเลิกลิงก์'};
  newConfirm.textContent = options.confirmLabel || labels[title] || (iconKey === 'delete' ? title : iconKey === 'add' ? 'นำเข้า' : title);
  newConfirm.classList.toggle('confirm-danger', !!destructive);
  btnConfirm.parentNode.replaceChild(newConfirm, btnConfirm);
  
  newConfirm.onclick = () => { closeModal('custom-modal'); callback(); };
  cancel.onclick = () => closeModal('custom-modal');
  openModal('custom-modal');
  requestAnimationFrame(() => { if (activeModal?.id === 'custom-modal') cancel.focus({preventScroll:true}); });
};

window.showPrompt = (title, text, iconKey, defaultValue, callback, inputType = 'text') => {
  document.querySelector('#custom-modal [role="dialog"], #custom-modal [role="alertdialog"]').setAttribute('role', 'dialog');
  document.getElementById('cm-cancel').textContent = 'ยกเลิก';
  document.getElementById('cm-title').textContent = title;
  document.getElementById('cm-text').textContent = text;
  setModalIcon(iconKey || 'edit');
  const inp = document.getElementById('cm-input');
  inp.style.display = 'block'; 
  inp.type = inputType;
  inp.value = defaultValue || '';
  inp.removeAttribute('aria-invalid');
  const error=document.getElementById('cm-error');error.hidden=true;
  inp.oninput=()=>{error.hidden=true;inp.removeAttribute('aria-invalid');};
  openModal('custom-modal');
  
  const btnConfirm = document.getElementById('cm-confirm');
  const newConfirm = btnConfirm.cloneNode(true);
  newConfirm.textContent = 'บันทึก';
  newConfirm.classList.remove('confirm-danger');
  btnConfirm.parentNode.replaceChild(newConfirm, btnConfirm);
  
  newConfirm.onclick = () => { const value=inp.value.trim(); if(!value || !inp.checkValidity()){error.hidden=false;inp.setAttribute('aria-invalid','true');inp.focus();return;} closeModal('custom-modal'); callback(value); };
  requestAnimationFrame(()=>{if(activeModal?.id==='custom-modal'){inp.focus();inp.select();}});
  document.getElementById('cm-cancel').onclick = () => closeModal('custom-modal');
};

const setSyncStatus = (state, text) => {
  const badge = document.getElementById('sync-badge'); const textEl = document.getElementById('sync-text');
  if (badge && textEl) { badge.className = 'sync-badge ' + state; textEl.textContent = text; }
  document.getElementById('settings-sync-summary').textContent = text;
  document.getElementById('settings-account-status').textContent = text;
};

let storageWarningShown = false;
const storageGet = key => { try { return localStorage.getItem(key); } catch { return null; } };
const storageSet = (key,value) => {
  try { localStorage.setItem(key,value); return true; }
  catch { if(!storageWarningShown){storageWarningShown=true;setTimeout(()=>toast('บันทึกในเครื่องไม่ได้ กรุณาส่งออกไฟล์สำรองก่อนปิดแอป',true),0);} return false; }
};
const storageRemove = key => { try { localStorage.removeItem(key); } catch {} };
const legacyWasGuest = storageGet('guest_mode') === 'true';
const deviceTheme = window.matchMedia?.('(prefers-color-scheme: dark)');
let themeChoice = ['light','dark'].includes(storageGet('st_theme')) ? storageGet('st_theme') : 'system';
const applyTheme = () => {
  document.documentElement.setAttribute('data-theme', themeChoice === 'system' ? (deviceTheme?.matches ? 'dark' : 'light') : themeChoice);
  document.querySelector?.('meta[name=theme-color]')?.setAttribute('content', document.documentElement.getAttribute('data-theme')==='dark'?'#101419':'#f5f6f8');
};
applyTheme();
deviceTheme?.addEventListener('change', () => {
  if (themeChoice === 'system') { applyTheme(); updateThemeShortcut(); renderApp(); }
});
let authTransition = false, dataOwner = null, remotePayload, localDirty = false, writingPayload = null, syncConflict = false, syncGeneration = 0, syncInFlight = null;
const dataKey = () => storageGet('guest_mode') === 'true' ? 'st_data:guest' : userId ? 'st_data:user:'+userId : null;
const getDocRef = () => (!db || !userId || storageGet('guest_mode') === 'true') ? null : doc(db,'artifacts',appId,'users',userId,'data','appState');
const downloadFile = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
const fileDate = () => new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'});
const downloadBackup = (data = appData, prefix = 'UniGrade_Backup') =>
  downloadFile(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}), `${prefix}_${fileDate()}.json`);
const setLocalPending = value => { const key=dataKey();if(key)storageSet(key+':pending',value?'true':'false'); };
const stopSync = () => { clearTimeout(syncTimer);syncTimer=null;syncGeneration++;if(unsubSnapshot){unsubSnapshot();unsubSnapshot=null;} remotePayload=undefined;writingPayload=null;syncConflict=false;conflictRemote=null;conflictOwner=null;tabConflictKey=null;const button=document.getElementById('btn-resolve-sync');if(button)button.hidden=true; };
const applyData = data => {
  const draftOpen = isDraftSubject();
  appData = normalizeAppData(data);
  currentTermId = draftOpen && appData.terms.some(term => term.id === subjectDraft.termId)
    ? subjectDraft.termId : appData.currentTermId;
  if (!draftOpen && currentSubjId && !getSubjects().some(subject => subject.id === currentSubjId)) {
    currentSubjId = null;
    if (currentView === 'subject') currentView = 'dashboard';
  }
  bustCache();
};
const syncSizeOK = payload => new TextEncoder().encode(payload).byteLength < 900000;
let conflictRemote = null, conflictOwner = null, tabConflictKey = null;
const describeConflict = (local,remote) => {
  const summarize=data=>({terms:data.terms.length,courses:data.terms.reduce((n,t)=>n+t.subjects.length,0)});
  const a=summarize(local),b=summarize(remote);
  const other=new Map(remote.terms.map(t=>[t.id,t]));
  const changed=local.terms.filter(t=>!other.has(t.id)||JSON.stringify(t)!==JSON.stringify(other.get(t.id))).length+
    remote.terms.filter(t=>!local.terms.some(x=>x.id===t.id)).length;
  return {a,b,changed};
};
const showSyncConflict = () => {
  if(tabConflictKey && tabConflictKey===dataKey()){
    const key=tabConflictKey;
    showConfirm('มีข้อมูลจากอีกแท็บ','เก็บสำเนาของแท็บนี้ก่อนโหลดข้อมูลที่บันทึกล่าสุดจากอีกแท็บ เลือกยกเลิกเพื่อกลับไปตรวจข้อมูล','warn',()=>confirmWorkspaceLeave(()=>{
      if(key!==dataKey()||!storageSet(key+':recovery',JSON.stringify(appData))){toast('เก็บสำเนาไม่ได้ กรุณาส่งออกไฟล์ก่อน',true);return;}
      location.reload();
    }),{confirmLabel:'สำรองและโหลดใหม่',cancelLabel:'กลับ'});
    return;
  }
  if(!conflictRemote||conflictOwner!==dataKey())return;
  const {a,b,changed}=describeConflict(appData,conflictRemote);
  document.getElementById('sync-local-summary').textContent=a.terms+' เทอม · '+a.courses+' วิชา';
  document.getElementById('sync-remote-summary').textContent=b.terms+' เทอม · '+b.courses+' วิชา';
  document.getElementById('sync-difference').textContent='เทอมที่ต่างกัน '+changed+' รายการ (รวมเทอมที่มีเพียงฝั่งเดียว)';
  openModal('sync-choice-modal');
};
const resolveSyncConflict = choice => {
  if(!['local','remote'].includes(choice)||!conflictRemote||conflictOwner!==dataKey())return;
  const key=dataKey(), remote=conflictRemote, generation=syncGeneration, base=remotePayload;
  closeModal('sync-choice-modal');
  showConfirm(choice==='local'?'ใช้ข้อมูลในเครื่อง?':'ใช้ข้อมูลบนคลาวด์?',
    'เก็บไฟล์กู้คืนของอีกฝั่งก่อนเปลี่ยนข้อมูลทั้งหมด ไม่มีการรวมเกรดอัตโนมัติ','warn',()=>{
    const proceed=()=>{
      if(key!==dataKey()||generation!==syncGeneration||conflictRemote!==remote||remotePayload!==base){toast('ข้อมูลเปลี่ยนแล้ว กรุณาตรวจใหม่',true);return;}
      const chosen=choice==='local'?appData:remote;
      const other=choice==='local'?remote:appData;
      if(!storageSet(key+':recovery',JSON.stringify(other))||!storageSet(key,JSON.stringify(chosen))){
        toast('เก็บข้อมูลกู้คืนหรือบันทึกไม่ได้ ยังไม่เปลี่ยนข้อมูล',true);return;
      }
      if(choice==='remote')applyData(chosen);
      syncConflict=false;conflictRemote=null;conflictOwner=null;
      localDirty=choice==='local';setLocalPending(localDirty);
      if(base!==null && base!==undefined)storageSet(key+':base',base);
      document.getElementById('btn-resolve-sync').hidden=true;
      renderApp();
      if(localDirty){setSyncStatus('syncing','รอซิงก์');flushSync();}else{setSyncStatus('synced','ซิงก์แล้ว');loadData();}
    };
    if(typeof confirmWorkspaceLeave==='function')confirmWorkspaceLeave(proceed);else proceed();
  },{confirmLabel:'ใช้ชุดนี้',cancelLabel:'กลับ',destructive:true});
};
const flagConflict = remote => {
  syncConflict=true;conflictRemote=remote;conflictOwner=dataKey();setSyncStatus('error','ข้อมูลขัดแย้ง');
  const button=document.getElementById('btn-resolve-sync');if(button)button.hidden=false;
  document.getElementById('settings-conflict-action').hidden = false;
};
const flushSync = async () => {
  clearTimeout(syncTimer);syncTimer=null;
  if(syncInFlight){await syncInFlight;if(localDirty && !syncConflict)return flushSync();return !localDirty;}
  const ref=getDocRef(), owner=userId, generation=syncGeneration, base=remotePayload;
  if(!localDirty || !ref)return true;
  if(base===undefined || syncConflict || tabConflictKey===dataKey())return false;
  const payload=JSON.stringify(appData);
  if(!syncSizeOK(payload)){setSyncStatus('error','ข้อมูลมีขนาดใหญ่');toast('ข้อมูลเกินขนาดซิงก์ กรุณาส่งออกสำรองและลดข้อมูลก่อนลองใหม่',true);return false;}
  writingPayload=payload;setSyncStatus('syncing','กำลังซิงก์');
  syncInFlight=(async()=>{
    try {
      await runTransaction(db,async tx=>{
        const snap=await tx.get(ref), latest=snap.exists()?snap.data().payload??null:null;
        if(latest!==base && latest!==payload)throw Object.assign(new Error('conflict'),{code:'app/conflict'});
        if(generation!==syncGeneration || userId!==owner || tabConflictKey===dataKey())throw new Error('session changed');
        tx.set(ref,{payload,updatedAt:Date.now(),schemaVersion:2},{merge:true});
      });
      if(generation!==syncGeneration)return false;
      remotePayload=payload;const key=dataKey();if(key)storageSet(key+':base',payload);localDirty=JSON.stringify(appData)!==payload;setLocalPending(localDirty);
      if(tabConflictKey===dataKey()){setSyncStatus('error','ข้อมูลเปลี่ยนจากอีกแท็บ');return false;}
      setSyncStatus(localDirty?'syncing':'synced',localDirty?'รอซิงก์':'ซิงก์แล้ว');return !localDirty;
    } catch(e) {
      if(generation!==syncGeneration)return false;
      if(e.code==='app/conflict'){syncConflict=true;setSyncStatus('error','ข้อมูลขัดแย้ง');loadData();}
      else setSyncStatus('error','ซิงก์ไม่ได้ · เก็บในเครื่อง');
      return false;
    } finally {if(generation===syncGeneration)writingPayload=null;syncInFlight=null;}
  })();
  const ok=await syncInFlight;
  if(localDirty && !syncConflict && ok)syncTimer=setTimeout(flushSync,300);
  return ok;
};
const saveData = ({ requireLocal = false, data = appData, selectedTermId = currentTermId } = {}) => {
  bustCache();data.currentTermId=selectedTermId;
  const key=dataKey(), payload=JSON.stringify(data);
  if(!key){setSyncStatus('error','ยังไม่ได้เลือกบัญชี');return false;}
  if(tabConflictKey===key){toast('ข้อมูลจากอีกแท็บเปลี่ยนแล้ว กรุณาตรวจและโหลดใหม่',true);return false;}
  const saved=storageSet(key,payload);
  if (requireLocal && !saved) return false;
  window.unsavedLocal=!saved;
  if(storageGet('guest_mode')==='true'){setSyncStatus(saved?'synced':'error',saved?'เก็บในเครื่อง':'บันทึกไม่ได้');return saved;}
  localDirty=true;setLocalPending(true);clearTimeout(syncTimer);if(syncConflict){setSyncStatus('error','ข้อมูลขัดแย้ง · เก็บในเครื่อง');return saved;}setSyncStatus('syncing','รอซิงก์');syncTimer=setTimeout(flushSync,700);return saved;
};
const loadData = async () => {
  const key=dataKey();if(!key)return;
  if(dataOwner!==key){
    desktopSettings?.close();desktopSettings?.sync('dashboard');
    stopSync();dataOwner=key;currentSubjId=null;subjectDraft=null;currentView='dashboard';applyData(emptyAppData());localDirty=storageGet(key+':pending')==='true';remotePayload=storageGet(key+':base');
    const local=storageGet(key);
    if(local){try{applyData(JSON.parse(local));}catch{toast('ข้อมูลในเครื่องอ่านไม่ได้ กรุณากู้คืนจากไฟล์สำรอง',true);}}
  }
  // Migrate only data explicitly stored in Guest mode. Never assign unknown legacy data to another account.
  const legacy=storageGet('st_data');
  if(legacy){
    if(legacyWasGuest && storageGet('guest_mode')==='true' && !storageGet('st_data:legacy-quarantined') && !storageGet(key)){
      try{applyData(JSON.parse(legacy));if(storageSet(key,JSON.stringify(appData)))storageRemove('st_data');}catch{toast('ข้อมูลรุ่นเก่าอ่านไม่ได้ กรุณาสำรองก่อนนำเข้าใหม่',true);}
    } else if(storageSet('st_data:legacy-recovery',legacy)){storageSet('st_data:legacy-quarantined','true');storageRemove('st_data');}
  }
  if(storageGet('guest_mode')==='true'){setSyncStatus('synced','เก็บในเครื่อง');if(isAppStarted)renderApp();return;}
  const ref=getDocRef();if(!ref)return;
  if(unsubSnapshot)unsubSnapshot();const generation=syncGeneration,owner=userId;
  setSyncStatus('syncing','กำลังโหลด');
  unsubSnapshot=onSnapshot(ref,snap=>{
    if(owner!==userId || generation!==syncGeneration)return;
    if(snap.metadata.hasPendingWrites || tabConflictKey===key)return;
    try{
      const payload=snap.exists()?snap.data().payload??null:null;
      const next=payload?normalizeAppData(JSON.parse(payload)):emptyAppData();
      const previousBase=remotePayload;remotePayload=payload;
      if(isAppStarted && typeof hasWorkspaceDraft==='function' && hasWorkspaceDraft()){
        if(payload!==JSON.stringify(appData) && payload!==previousBase && payload!==writingPayload)flagConflict(next);
        return; // Even equivalent snapshots must not rebuild an open editor.
      }
      if(syncConflict){if(!conflictRemote || payload!==previousBase)flagConflict(next);return;}
      if(localDirty && payload!==JSON.stringify(appData) && payload!==writingPayload){
        // Existing cloud data wins only after an explicit recovery choice.
        if(payload!==previousBase && (payload!==null || previousBase!==undefined)){flagConflict(next);return;}
      }
      if(!localDirty){applyData(next);storageSet(key,JSON.stringify(appData));if(payload!==null)storageSet(key+':base',payload);}
      if(payload===writingPayload && JSON.stringify(appData)===payload){localDirty=false;setLocalPending(false);}
      if(localDirty){syncConflict=false;syncTimer=setTimeout(flushSync,0);}else setSyncStatus('synced','ซิงก์แล้ว');
      if(isAppStarted && !isDraftSubject())switchView(currentView);renderProfile(auth?.currentUser);
    }catch{setSyncStatus('error','ข้อมูลบนคลาวด์อ่านไม่ได้');toast('โหลดข้อมูลไม่สำเร็จ เก็บข้อมูลในเครื่องไว้แล้ว',true);}
  },()=>{setSyncStatus('error','ออฟไลน์ · เก็บในเครื่อง');if(isAppStarted)renderApp();});
};
window.addEventListener('online',()=>{if(localDirty&&!syncConflict)flushSync();});
window.addEventListener('storage',event=>{
  const key=dataKey();
  if(!key||event.key!==key||event.newValue===JSON.stringify(appData))return;
  tabConflictKey=key;clearTimeout(syncTimer);syncTimer=null;
  setSyncStatus('error','ข้อมูลเปลี่ยนจากอีกแท็บ');
  document.getElementById('btn-resolve-sync').hidden=false;
  document.getElementById('settings-conflict-action').hidden=false;
  toast('ข้อมูลเปลี่ยนจากอีกแท็บ กรุณาตรวจข้อมูลก่อนบันทึกต่อ',true);
});
window.addEventListener('pagehide',()=>{const key=dataKey();if(key&&localDirty&&tabConflictKey!==key)storageSet(key,JSON.stringify(appData));});
window.addEventListener('beforeunload',event=>{if(localDirty||window.unsavedLocal||(isAppStarted&&hasWorkspaceDraft())){event.preventDefault();event.returnValue='';}});

document.getElementById('btn-resolve-sync')?.addEventListener('click',showSyncConflict);
document.getElementById('sync-use-local')?.addEventListener('click',()=>resolveSyncConflict('local'));
document.getElementById('sync-use-remote')?.addEventListener('click',()=>resolveSyncConflict('remote'));
document.getElementById('settings-conflict-action').addEventListener('click',showSyncConflict);
document.getElementById('btn-sync-retry')?.addEventListener('click',()=>{if(syncConflict||tabConflictKey===dataKey())showSyncConflict();else if(localDirty)flushSync();else toast('ไม่มีข้อมูลที่รอซิงก์');});
// ─── AUTHENTICATION & APP FLOW ───
const launchScreen = document.getElementById('launch-screen');
const finishLaunch = () => {
  if (launchScreen.hidden) return;
  if (launchScreen.classList.contains('launch-error') || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    launchScreen.hidden = true;
    return;
  }
  if (launchScreen.classList.contains('launch-leaving')) return;
  document.getElementById('launch-status').textContent = 'พร้อมใช้งาน';
  launchScreen.classList.add('launch-leaving');
  setTimeout(() => { launchScreen.hidden = true; }, 360);
};
function showLaunchRecovery() {
  if (isAppStarted) return;
  document.getElementById('launch-status').classList.remove('sr-only');
  document.getElementById('launch-status').textContent = 'เชื่อมต่อเพื่อตรวจสอบบัญชีไม่ได้';
  document.getElementById('launch-actions').hidden = false;
  launchScreen.classList.add('launch-error');
}
const showLoginView = () => {
  document.getElementById('login-view').hidden = false;
  document.getElementById('main-app').style.display = 'none';
  document.getElementById('pin-entry-view').style.display = 'none';
  finishLaunch();
};
document.getElementById('launch-retry').addEventListener('click', () => location.reload());
document.getElementById('launch-login').addEventListener('click', showLoginView);

const triggerWelcomeAndStart = () => {
  document.getElementById('login-view').hidden = true;
  document.getElementById('pin-entry-view').style.display = 'none';
  hasAppInitialized = true;
  placeTermSelector();
  switchView.owner = dataKey();
  switchView.lastTerm = currentTermId;
  switchView.positions = new Map();
  loadHideGradesSetting();
  document.getElementById('main-app').style.display = 'flex';
  renderApp();
  if (location.hash) restoreRoute();
  else rememberRoute('#' + new URLSearchParams({view:'dashboard', term:String(currentTermId)}));
  finishLaunch();
  if (loginRegPending) {
    loginRegPending = false;
    window.openBuuImport();
  }
};

const checkPinAndStart = () => {
  if (!storageGet(PIN_KEY) && !storageGet('app_pin')) {
    triggerWelcomeAndStart();
    return;
  }
  document.getElementById('login-view').hidden = true;
  document.getElementById('main-app').style.display = 'none';
  document.getElementById('pin-entry-view').style.display = 'flex';
  pinEntry.clear();
  finishLaunch();
  pinEntry.focus();
};

const handleAuthUser = user => {
  if(authTransition)return;
  const isGuest=storageGet('guest_mode')==='true';
  if(isGuest){userId=null;loadData();renderProfile(null);if(!isAppStarted){isAppStarted=true;checkPinAndStart();}return;}
  if(user && (!user.isAnonymous || isGuest)){
    userId=user.uid;loadData();renderProfile(user);
    if(!isAppStarted){isAppStarted=true;checkPinAndStart();}
  }else{userId=null;isAppStarted=false;showLoginView();}
};
const restoreAppSession = () => {
  const isGuest = storageGet('guest_mode') === 'true';
  if (isGuest) handleAuthUser(null);
  if (!auth) {
    if (!isGuest) showLaunchRecovery();
    return;
  }
  const bootTimer = setTimeout(showLaunchRecovery, 10000);
  let initial = true;
  onAuthStateChanged(auth, async user => {
    const hasInjectedToken = initial && !isGuest && !user &&
      typeof __initial_auth_token !== 'undefined' && __initial_auth_token;
    initial = false;
    if (hasInjectedToken) {
      try {
        const credential = await signInWithCustomToken(auth, __initial_auth_token);
        clearTimeout(bootTimer);
        handleAuthUser(credential.user);
      } catch {
        clearTimeout(bootTimer);
        showLaunchRecovery();
      }
      return;
    }
    clearTimeout(bootTimer);
    handleAuthUser(user);
  }, () => {
    clearTimeout(bootTimer);
    showLaunchRecovery();
  });
};

const getAuthErrorMessage = (error, fallback = 'เข้าสู่ระบบล้มเหลว กรุณาลองใหม่') => ({
  'auth/popup-blocked': 'เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบ กรุณาอนุญาตป๊อปอัปแล้วลองใหม่',
  'auth/popup-closed-by-user': 'ยกเลิกการเข้าสู่ระบบแล้ว',
  'auth/unauthorized-domain': 'โดเมนนี้ยังไม่ได้รับอนุญาตให้เข้าสู่ระบบ',
  'auth/operation-not-allowed': 'ยังไม่ได้เปิดใช้งาน Google Sign-In',
  'auth/network-request-failed': 'เชื่อมต่อ Google ไม่สำเร็จ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่',
  'auth/web-storage-unsupported': 'เบราว์เซอร์นี้ปิดการจัดเก็บข้อมูลที่จำเป็นสำหรับการเข้าสู่ระบบ'
})[error?.code] || fallback;

// Authentication behavior stays unchanged; expose its asynchronous state in the access screen.
const loginFeedback = (message = '', error = false) => {
  const panel = document.getElementById('login-view');
  if (panel.hidden) { if (message) toast(message, error); return; }
  const status = document.getElementById('login-feedback');
  status.textContent = message;
  status.hidden = !message;
  status.toggleAttribute('data-error', error);
};
const refreshAuthButtons = () => {
  const offline = !navigator.onLine;
  if (offline) document.getElementById('access-other-methods').open = true;
  for (const id of ['btn-login-google', 'btn-login-reg', 'btn-sync-google']) document.getElementById(id).disabled = offline || authTransition;
  document.getElementById('btn-login-guest').disabled = authTransition;
  document.getElementById('btn-login-google').setAttribute('aria-busy', String(authTransition));
  document.getElementById('login-google-label').textContent = authTransition ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบด้วย Google';
};
const signInGoogle = async () => {
  if (!navigator.onLine) { loginFeedback('เชื่อมต่ออินเทอร์เน็ตก่อนเข้าสู่ระบบ Google', true); return; }
  if (authTransition) return;
  authTransition = true;
  refreshAuthButtons();
  try {
    if (!auth) {
      loginFeedback('กำลังเตรียมการเข้าสู่ระบบ…');
      const ready = await loadFirebase();
      if (!ready) { loginFeedback('โหลดระบบเข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง', true); return; }
      // A second tap preserves browser user activation for the popup.
      authTransition = false;
      restoreAppSession();
      loginFeedback('พร้อมแล้ว แตะเข้าสู่ระบบด้วย Google อีกครั้ง');
      return;
    }
    loginFeedback('กำลังรอการยืนยันบัญชี Google…');
    const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
    const result=await signInWithPopup(auth,provider);
    stopSync();dataOwner=null;localDirty=false;storageSet('guest_mode','false');userId=result.user.uid;
    applyData(emptyAppData());
    if (activeModal?.id === 'settings-account-page') closeModal(activeModal.id);
    loginFeedback();
    authTransition=false;handleAuthUser(result.user);
    toast('ข้อมูลผู้เยี่ยมชม ยังคงเก็บแยกไว้ เลือกนำเข้าได้จากหน้าตั้งค่า');
  } catch(e) {
    loginFeedback(getAuthErrorMessage(e),true);
  } finally {
    authTransition=false;
    refreshAuthButtons();
    if (!document.getElementById('login-view').hidden && !document.getElementById('btn-login-google').disabled) document.getElementById('btn-login-google').focus({preventScroll:true});
  }
};
document.getElementById('btn-login-google')?.addEventListener('click',signInGoogle);
document.getElementById('btn-sync-google')?.addEventListener('click',signInGoogle);
let loginRegPending = false;
const startGuest = (openReg = false) => {
  if (authTransition || isAppStarted) return;
  if (openReg && !navigator.onLine) { toast('เชื่อมต่ออินเทอร์เน็ตก่อนนำเข้าจาก BUU REG', true); return; }
  loginFeedback();
  loginRegPending = openReg;
  stopSync();dataOwner=null;localDirty=false;storageSet('guest_mode','true');userId=null;loadData();renderProfile(null);
  isAppStarted=true;
  checkPinAndStart();
};
document.getElementById('btn-login-guest')?.addEventListener('click', () => startGuest());
document.getElementById('btn-login-reg')?.addEventListener('click', () => startGuest(true));

const doLogout = async () => {
  if(localDirty && !await flushSync()){
    showConfirm('ยังมีข้อมูลที่ไม่ซิงก์','ข้อมูลเก็บแยกไว้ในเครื่องแล้ว ต้องการออกจากระบบตอนนี้หรือไม่?','warn',()=>finishLogout());return;
  }
  await finishLogout();
};
const finishLogout = async () => {
  if (activeModal?.id === 'settings-account-page') closeModal(activeModal.id);
  await forgetRegAccount(false);
  stopSync();authTransition=true;dataOwner=null;localDirty=false;syncConflict=false;applyData(emptyAppData());
  pinEntry.clear();
  storageRemove('guest_mode');storageRemove('app_pin');storageRemove('app_pin_v2');clearPinFailures();
  userId=null;hasAppInitialized=false;isAppStarted=false;
  if(auth){try{await signOut(auth);}catch{toast('ออกจากบัญชี Google ไม่สำเร็จ กรุณาลองใหม่',true);authTransition=false;handleAuthUser(auth.currentUser);return;}}
  authTransition=false;refreshAuthButtons();showLoginView();
};
document.getElementById('btn-logout')?.addEventListener('click', () => {
  confirmWorkspaceLeave(()=>showConfirm('ออกจากระบบ / เปลี่ยนบัญชี', 'ข้อมูลการเรียนในเครื่องจะยังอยู่ ต้องการออกจากระบบหรือไม่?', 'warn', doLogout));
});

const renderProfile = (user) => {
  const isGuest = storageGet('guest_mode') === 'true';
  if (isGuest) user = null;
  const pic = appData.userProfilePic || user?.photoURL || "assets/profile-placeholder.svg";
  const displayName = appData.profileName || user?.displayName || '';
  const name = displayName || 'ผู้ใช้งาน';
  const email = (user && !user.isAnonymous) ? user.email : 'เก็บข้อมูลในเครื่อง';

  
  // Update Top Bar
  document.getElementById('profile-img').src = pic;
  document.getElementById('profile-name').textContent = name;
  document.getElementById('profile-email').textContent = email;
  
  // Update Control Center
  document.getElementById('modal-profile-img').src = pic;
  document.getElementById('modal-profile-name').textContent = displayName || 'โปรไฟล์นิสิต';
  document.getElementById('modal-profile-email').textContent = email;
  document.getElementById('student-profile-preview').src = appData.userProfilePic || user?.photoURL || 'assets/profile-placeholder.svg';
  const guestImport=document.getElementById('btn-import-guest');if(guestImport)guestImport.hidden=isGuest;
  const syncSection = document.getElementById('local-sync-section');
  if (syncSection) syncSection.style.display = isGuest ? 'block' : 'none';
  document.getElementById('btn-sync-retry').hidden = isGuest;
  document.getElementById('settings-account-name').textContent = isGuest ? 'ใช้งานแบบผู้เยี่ยมชม' : (user?.email || name);

  updatePinUI();
};

const PIN_KEY = 'app_pin_v2';
const PIN_ATTEMPT_KEY = 'pin_attempt_state';
// Remove local templates saved by the retired camera feature.
storageRemove('unigrade:pin-face:v1');
storageRemove('unigrade:face-demo:descriptor:v1');
const bytesToBase64 = bytes => btoa(String.fromCharCode(...bytes));
const hashPin = async (pin, salt) => {
  const input = new TextEncoder().encode(`${pin}:${salt}`);
  return bytesToBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', input)));
};
const createPinRecord = async pin => {
  const salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
  return { version: 2, salt, hash: await hashPin(pin, salt), length: pin.length };
};
const getPinRecord = () => { try { return JSON.parse(storageGet(PIN_KEY)); } catch { return null; } };
const validPinLength = length => [4, 5, 6].includes(length);
const storedPinLength = () => {
  const record = getPinRecord();
  if (record?.salt && record?.hash) return validPinLength(record.length) ? record.length : 0;
  const legacy = storageGet('app_pin') || '';
  return /^[0-9]{4,6}$/.test(legacy) ? legacy.length : 0;
};
const verifyStoredPin = async pin => {
  const record = getPinRecord();
  if (record?.salt && record?.hash) return (await hashPin(pin, record.salt)) === record.hash;
  const legacy = storageGet('app_pin');
  if (legacy && pin === legacy) {
    if (storageSet(PIN_KEY, JSON.stringify(await createPinRecord(pin)))) storageRemove('app_pin');
    return true;
  }
  return false;
};
const emptyPinAttempts = () => ({attempts:0, blockedUntil:0});
let pinAttempts = emptyPinAttempts();
try {
  const saved = JSON.parse(sessionStorage.getItem(PIN_ATTEMPT_KEY));
  if (Number.isSafeInteger(saved?.attempts) && saved.attempts >= 0 && Number.isFinite(saved.blockedUntil)) pinAttempts = saved;
} catch {}
const getPinDelay = () => Math.max(0, pinAttempts.blockedUntil - Date.now());
const recordPinFailure = () => {
  pinAttempts.attempts = Math.min(8, pinAttempts.attempts + 1);
  const delay = pinAttempts.attempts < 3 ? 0 : Math.min(30000, 1000 * 2 ** (pinAttempts.attempts - 3));
  pinAttempts.blockedUntil = Date.now() + delay;
  try { sessionStorage.setItem(PIN_ATTEMPT_KEY, JSON.stringify(pinAttempts)); } catch {}
  return delay;
};
const clearPinFailures = () => {
  pinAttempts = emptyPinAttempts();
  try { sessionStorage.removeItem(PIN_ATTEMPT_KEY); } catch {}
};

const updatePinUI = () => {
    const hasPin = !!(storageGet(PIN_KEY) || storageGet('app_pin'));
    // Update SVG icon: locked vs unlocked
    const iconWrap = document.getElementById('pin-icon-wrap');
    const iconSvg = document.getElementById('pin-icon-svg');
    if (iconSvg) {
      iconSvg.innerHTML = hasPin
        ? '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>'
        : '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>';
    }
    if (iconWrap) iconWrap.className = `settings-row-icon ${hasPin ? 'icon-orange' : 'icon-neutral'}`;
    document.getElementById('pin-text').textContent = hasPin ? 'ยกเลิกตัวล็อกหน้าจอ' : 'ตัวล็อกหน้าจอด้วย PIN';
};

function bindPinPad(id, onConfirm) {
  const form = document.getElementById(id);
  const keys = form.querySelector('.pin-keypad');
  const confirm = form.querySelector('[type="submit"]');
  const feedback = form.querySelector('.pin-feedback');
  const dots = form.querySelector('.pin-dots');
  const count = form.querySelector('.pin-count');
  const autoUnlock = id === 'pin-entry-form';
  const entryHint = autoUnlock ? document.getElementById('pin-entry-hint') : null;
  const requiresStoredPin = id !== 'pin-setup-form';
  let waitTimer;
  let autoSubmitTimer;
  let generation = 0;
  keys.innerHTML = '123456789'.split('').map(number =>
    `<button type="button" data-pin-key="${number}">${number}</button>`).join('') +
    '<span aria-hidden="true"></span><button type="button" data-pin-key="0">0</button><button type="button" data-pin-key="Backspace" aria-label="ลบตัวเลขล่าสุด"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><line x1="18" y1="9" x2="12" y2="15"/><line x1="12" y1="9" x2="18" y2="15"/></svg></button>';
  const buttons = [...keys.querySelectorAll('button')];
  let pin = '';
  let expectedLength = 0;
  let busy = false;
  const render = () => {
    clearTimeout(waitTimer);
    const delay = requiresStoredPin ? getPinDelay() : 0;
    const ready = expectedLength ? pin.length === expectedLength : pin.length >= 4;
    confirm.disabled = busy || !ready || delay > 0;
    buttons.forEach(button => { button.disabled = busy || delay > 0; });
    if (delay > 0 && form.getClientRects().length) {
      feedback.textContent = `ลองอีกครั้งใน ${Math.ceil(delay / 1000)} วินาที`;
      waitTimer = setTimeout(() => { feedback.textContent = ''; render(); }, Math.min(delay, 1000));
    }
    const progress = expectedLength ? `${pin.length} จาก ${expectedLength}` : pin.length;
    const message = pin.length ? `กรอกแล้ว ${progress} หลัก` : '';
    if (count.textContent !== message) count.textContent = message;
    const visibleSlots = expectedLength || (requiresStoredPin ? pin.length : 6);
    dots.innerHTML = Array.from({length:visibleSlots}, (_, index) =>
      `<span class="${index < pin.length ? 'filled' : ''}${!requiresStoredPin && !expectedLength && index >= 4 ? ' optional' : ''}"></span>`).join('');
  };
  const edit = key => {
    if (busy || (requiresStoredPin && getPinDelay() > 0)) return;
    clearTimeout(autoSubmitTimer);
    const deleting = key === 'Backspace';
    pin = deleting ? pin.slice(0, -1) : (pin + key).slice(0, expectedLength || 6);
    feedback.textContent = '';
    render();
    if (!autoUnlock || deleting || confirm.disabled) return;

    // Give a longer PIN time to arrive when an older record has no saved length.
    if (expectedLength || pin.length === 6) form.requestSubmit();
    else autoSubmitTimer = setTimeout(() => form.requestSubmit(), 240);
  };
  keys.addEventListener('click', event => {
    const key = event.target.closest('[data-pin-key]')?.dataset.pinKey;
    if (key) edit(key);
  });
  form.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.key.replace(/[๐-๙]/, digit => String(digit.charCodeAt(0) - 0x0E50));
    if (/^[0-9]$/.test(key) || key === 'Backspace') { event.preventDefault(); edit(key); }
    else if (key === 'Enter' && event.target === form) { event.preventDefault(); form.requestSubmit(); }
  });
  form.addEventListener('focus', render);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    clearTimeout(autoSubmitTimer);
    if (confirm.disabled) return;
    const attempt = generation;
    const isCurrent = () => attempt === generation;
    busy = true;
    render();
    try {
      if (await onConfirm(pin, isCurrent) === false && isCurrent()) {
        feedback.textContent = 'กรอกหลักที่เหลือ หรือกดลบเพื่อลองใหม่';
        form.focus({preventScroll:true});
      }
    } catch (error) {
      if (!isCurrent()) return;
      pin = '';
      feedback.textContent = error.message || 'ดำเนินการไม่สำเร็จ กรุณาลองใหม่';
      form.focus({preventScroll:true});
    } finally {
      busy = false;
      render();
    }
  });
  render();
  return {
    clear: () => {
      generation++;
      clearTimeout(autoSubmitTimer);
      pin = '';
      feedback.textContent = '';
      expectedLength = requiresStoredPin ? storedPinLength() : 0;
      if (entryHint) {
        entryHint.textContent = expectedLength
          ? `กรอก PIN ${expectedLength} หลักเพื่อปลดล็อกอัตโนมัติ`
          : 'กรอก PIN เพื่อปลดล็อกอัตโนมัติ';
      }
      render();
    },
    focus: () => form.focus({preventScroll:true})
  };
}

const confirmStoredPin = async (pin, isCurrent, allowMoreDigits = false) => {
  const remaining = getPinDelay();
  if (remaining > 0) throw new Error(`ลองใหม่ใน ${Math.ceil(remaining / 1000)} วินาที`);
  const matched = await verifyStoredPin(pin);
  if (!isCurrent()) return;
  if (!matched) {
    const delay = recordPinFailure();
    if (allowMoreDigits) return false;
    throw new Error(delay ? `PIN ไม่ถูกต้อง ลองใหม่ใน ${Math.ceil(delay / 1000)} วินาที` : 'PIN ไม่ถูกต้อง');
  }
  const record = getPinRecord();
  if (record?.salt && record.hash && !validPinLength(record.length)) {
    storageSet(PIN_KEY, JSON.stringify({ ...record, length: pin.length }));
  }
  clearPinFailures();
};
let pendingPinAction = null;
function askForPin(title, detail, action) {
  pendingPinAction = action;
  document.getElementById('pin-verify-title').textContent = title;
  document.getElementById('pin-verify-subtitle').textContent = detail;
  pinVerify.clear();
  openModal('settings-pin-verify');
}
const pinEntry = bindPinPad('pin-entry-form', async (pin, isCurrent) => {
  const allowMoreDigits = pin.length < 6 && !storedPinLength();
  if (await confirmStoredPin(pin, isCurrent, allowMoreDigits) === false) return false;
  if (!isCurrent() || document.getElementById('pin-entry-view').style.display === 'none') return;
  pinEntry.clear();
  triggerWelcomeAndStart();
});
const pinVerify = bindPinPad('pin-verify-form', async (pin, isCurrent) => {
  const action = pendingPinAction;
  await confirmStoredPin(pin, isCurrent);
  if (!isCurrent() || activeModal?.id !== 'settings-pin-verify' || action !== pendingPinAction) return;
  closeModal('settings-pin-verify');
  await action?.();
});
const pinSetup = bindPinPad('pin-setup-form', async (pin, isCurrent) => {
  const owner = dataKey();
  const record = await createPinRecord(pin);
  if (!isCurrent() || !owner || dataKey() !== owner || activeModal?.id !== 'settings-pin-setup') return;
  if (!storageSet(PIN_KEY, JSON.stringify(record))) throw new Error('บันทึก PIN บนอุปกรณ์นี้ไม่ได้');
  storageRemove('app_pin');
  clearPinFailures();
  updatePinUI();
  closeModal('settings-pin-setup');
  toast('ตั้งตัวล็อกหน้าจอสำเร็จ');
});
document.getElementById('btn-pin-toggle').addEventListener('click', () => {
  if (storageGet(PIN_KEY) || storageGet('app_pin')) {
    askForPin('ยกเลิกตัวล็อกหน้าจอ', 'ยืนยัน PIN เดิมเพื่อปิดตัวล็อกบนอุปกรณ์นี้', () => {
      [PIN_KEY, 'app_pin'].forEach(storageRemove);
      clearPinFailures();
      updatePinUI();
      toast('ยกเลิกตัวล็อกหน้าจอแล้ว');
    });
  } else {
    pinSetup.clear();
    openModal('settings-pin-setup');
  }
});

// ─── CUSTOM GRADE SCALE LOGIC ───
document.getElementById('btn-edit-scale').addEventListener('click', () => {
  const subject = currentCourse(courseEditing);
  if (!subject) return;
  const boundaries = getBoundaries(subject);
  document.getElementById('grade-scale-inputs').innerHTML = GRADES.filter(grade => grade !== 'F').map(grade =>
    `<label class="scale-row"><strong>${grade}</strong><span>คะแนนขั้นต่ำ</span>
      <input class="w-input" aria-label="คะแนนขั้นต่ำเกรด ${grade}" data-scale-grade="${grade}" type="number" min="0" max="100" step="any" inputmode="decimal" value="${boundaries[grade]}">
    </label>`
  ).join('');
  openModal('grade-scale-modal');
});

function setSubjectScale(subject, boundaries) {
  const previous = subject.customBoundaries;
  if (boundaries) subject.customBoundaries = boundaries;
  else delete subject.customBoundaries;
  if (!saveData({requireLocal:true})) {
    if (previous) subject.customBoundaries = previous;
    else delete subject.customBoundaries;
    toast('บันทึกเกณฑ์ไม่ได้ กรุณาลองอีกครั้ง', true);
    return;
  }
  document.getElementById('subject-edit-scale-status').textContent = boundaries ? 'ใช้เกณฑ์ของวิชานี้' : 'ใช้เกณฑ์มาตรฐาน';
  renderSubjectDetail();
  closeModal('grade-scale-modal');
  toast(boundaries ? 'บันทึกเกณฑ์ตัดเกรดแล้ว' : 'คืนเกณฑ์ตัดเกรดมาตรฐานแล้ว');
}
document.getElementById('btn-save-scale').addEventListener('click', () => {
  const subject = currentCourse(courseEditing);
  if (!subject) return;
  const next = {F:0};
  for (const input of document.querySelectorAll('[data-scale-grade]')) next[input.dataset.scaleGrade] = input.valueAsNumber;
  const boundaries = validBoundaries(next);
  if (!boundaries) { toast('เกณฑ์ต้องอยู่ระหว่าง 0–100 และเรียงจากมากไปน้อย', true); return; }
  setSubjectScale(subject, boundaries);
});
document.getElementById('btn-reset-scale').addEventListener('click', () => {
  const subject = currentCourse(courseEditing);
  if (subject) setSubjectScale(subject, null);
});

// ─── CALCULATIONS ───

// Lightweight per-render cache — busted on every saveData()
let _calcCache = new WeakMap();
const bustCache = () => { _calcCache = new WeakMap(); };

const calcSubject = s => {
  if (!s) return { score: null, raw: null, status: 'ungraded' };
  if (_calcCache.has(s)) return _calcCache.get(s);
  let result;
  if (s.quickMode && s.quickGrade === 'W') { result = { score: null, raw: null, isW: true, status: 'withdrawn' }; }
  else if (s.quickMode && s.quickGrade && !Number.isFinite(GP[s.quickGrade])) { result = { score: null, raw: null, status: 'non-gpa' }; }
  else if (s.quickMode && s.quickGrade) { const m = getBoundaries(s)[s.quickGrade] ?? 0; result = { score: m, raw: m, status: 'graded' }; }
  else if (s.quickMode) { result = { score: null, raw: null, status: 'ungraded' }; }
  else {
    let earned = 0, assessedItems = 0;
    (s.categories || []).forEach(c => {
      (c.items || []).forEach(i => {
        if (i.locked && i.score !== '' && i.score != null) {
          assessedItems += 1;
          earned += (parseFloat(i.score) || 0) / (parseFloat(i.maxScore) || 100) * (parseFloat(i.weight) || 0);
        }
      });
    });
    result = assessedItems ? { score: earned, raw: earned, status: 'estimated', assessedItems } : { score: null, raw: null, status: 'ungraded', assessedItems: 0 };
  }
  _calcCache.set(s,result); return result;
};

const scoreToGrade = (score, s) => {
  if (s?.quickMode && s.quickGrade === 'W') return { letter: 'W', gp: null };
  if (s?.quickMode && s.quickGrade) return { letter: s.quickGrade, gp: GP[s.quickGrade] ?? null };
  if (s?.quickMode) return { letter: '-', gp: null };
  if (score === null || score === undefined || !Number.isFinite(Number(score))) return { letter: '-', gp: null };
  
  const b = getBoundaries(s);
  for (const k of GRADES) if (score >= b[k]) return { letter: k, gp: GP[k] };
  return { letter: 'F', gp: 0 };
};

// An earned subtotal is not a prediction of the final letter grade.
const resultGrade = (score, subject) => scoreToGrade(
  subject.quickMode || isFinalized(subject) ? score : null, subject
);

const scoreProgress = (subject, except = null) => {
  let assessed = 0, pending = 0, excluded = 0;
  for (const category of subject.categories || []) {
    for (const item of category.items) {
      if (item === except) continue;
      const weight = Number(item.weight) || 0;
      if (!item.locked) excluded += weight;
      else if (item.score === '' || item.score == null) pending += weight;
      else assessed += weight;
    }
  }
  const allocated = assessed + pending + excluded;
  return {assessed, pending, excluded, allocated, remaining:Math.max(0,100-allocated)};
};

const calcTermGPA = term => {
  if (_calcCache.has(term)) return _calcCache.get(term);
  let cr = 0, gp = 0;
  (term.subjects || []).filter(isFinalized).forEach(s => {
    const r = calcSubject(s), g = scoreToGrade(r.score, s);
    if (g.gp !== null && g.gp !== undefined) { const c = parseFloat(s.credits) || 0; cr += c; gp += g.gp * c; }
  });
  const result = { gpa: cr ? gp / cr : null, credits: cr }; _calcCache.set(term,result); return result;
};

const calcCumGPA = () => {
  let cr = 0, gp = 0;
  appData.terms.forEach(t => {
    const r = calcTermGPA(t);
    if (r.gpa !== null) { cr += r.credits; gp += r.gpa * r.credits; }
  });
  return { gpa: cr ? gp / cr : null, credits: cr };
};

// ─── SWIPE TO GO BACK ───
let touchstartX = 0;
let touchstartY = 0;
document.addEventListener('touchstart', e => {
    if (activeModal || e.target.closest('dialog, .dock-container, input, textarea, select')) { touchstartX = Infinity; return; }
    touchstartX = e.changedTouches[0].screenX;
    touchstartY = e.changedTouches[0].screenY;
}, {passive: true});

document.addEventListener('touchend', e => {
    const touchendX = e.changedTouches[0].screenX;
    const touchendY = e.changedTouches[0].screenY;
    const deltaX = touchendX - touchstartX;
    const deltaY = Math.abs(touchendY - touchstartY);
    
    // Swipe right detected
    if (touchstartX < 60 && deltaX > 70 && deltaY < 60) {
        if (currentView === 'subject') {
            switchView(window.prevView || 'subjects');
        }
    }
}, {passive: true});

// ─── SCROLL TOP BAR EFFECT (throttled) ───
let _scrollRaf = null;
document.getElementById('main-wrap').addEventListener('scroll', function() {
  if (_scrollRaf) return;
  _scrollRaf = requestAnimationFrame(() => {
    _scrollRaf = null;
    const topNav = document.getElementById('top-nav');
    if (this.scrollTop > 10) { topNav.classList.add('scrolled'); }
    else { topNav.classList.remove('scrolled'); }
  });
}, { passive: true });

// ─── NAVIGATION ───
const confirmDiscardSubject = proceed => {
  if (!isDraftSubject()) { proceed(); return; }
  showConfirm('ยกเลิกการเพิ่มวิชา', 'ข้อมูลในแบบร่างนี้ยังไม่ได้บันทึก ต้องการออกโดยไม่บันทึกหรือไม่?', 'warn', () => {
    if (scoreEditorVisible()) closeScoreEditor();
    subjectDraft = null;
    currentSubjId = null;
    proceed();
  }, {confirmLabel:'ทิ้งแบบร่าง', cancelLabel:'แก้ไขต่อ', destructive:true});
  modalReturnFocus = draftName;
};
// The form lives in the workspace (not a data record) until Save succeeds.
const draftFormState = form => JSON.stringify([...form.elements].filter(e=>e.name && !['button','submit'].includes(e.type)).map(e=>[e.name,e.value,!!e.validity?.badInput]));
const openWorkspaceForm = () => currentView === 'calendar' ? document.querySelector('#calendar-planner form:not([hidden])') :
  currentView === 'dashboard' ? document.querySelector('#fast-course:not([hidden])') :
  currentView === 'subjects' ? document.querySelector('#directory-course-form:not([hidden])') :
  currentView === 'targets' ? document.querySelector('#target-exact-form') : null;
const workspaceFormDirty = form => !!form && !!form.dataset.baseline && draftFormState(form) !== form.dataset.baseline;
const modalIsOpen = id => activeModal?.id===id || modalStack.some(entry=>entry.modal.id===id);
const metadataDraftDirty = () => modalIsOpen('subject-edit-modal') && !!courseEditing &&
  (courseEditName.value !== courseEditing.baseline.name || courseEditCode.value !== courseEditing.baseline.regCode ||
   courseEditCredits.valueAsNumber !== courseEditing.baseline.credits);
const noteDraftDirty = () => modalIsOpen('subject-note-editor') && !!noteEditing && noteInput.value!==noteEditing.baseline;
const hasWorkspaceDraft = () => isDraftSubject() || scoreDraftDirty() || workspaceFormDirty(openWorkspaceForm()) || metadataDraftDirty() || noteDraftDirty();
window.cancelEditingModal = id => {
  const dirty = id==='subject-edit-modal' ? metadataDraftDirty() : noteDraftDirty();
  if (!dirty) { closeModal(id); return; }
  showConfirm('ทิ้งแบบร่างหรือไม่?', 'ข้อมูลที่แก้ไขยังไม่ได้บันทึก','warn',()=>closeModal(id),
    {destructive:true,confirmLabel:'ทิ้งแบบร่าง',cancelLabel:'แก้ไขต่อ'});
};
const discardWorkspaceForm = form => { if (!form) return; form.reset(); form.dataset.baseline=draftFormState(form); if(form.id!=='target-exact-form')form.hidden=true; };
const confirmWorkspaceLeave = proceed => {
  if (isDraftSubject()) { confirmDiscardSubject(proceed); return; }
  if (scoreEditorVisible()) { confirmDiscardScore(() => confirmWorkspaceLeave(proceed)); return; }
  if (metadataDraftDirty() || noteDraftDirty()) {
    const id = metadataDraftDirty() ? 'subject-edit-modal' : 'subject-note-editor';
    showConfirm('ทิ้งแบบร่างหรือไม่?', 'ข้อมูลที่แก้ไขยังไม่ได้บันทึก','warn',() => {
      while (activeModal && activeModal.id!==id) closeModal(activeModal.id);
      closeModal(id); confirmWorkspaceLeave(proceed);
    },{destructive:true,confirmLabel:'ทิ้งแบบร่าง',cancelLabel:'แก้ไขต่อ'}); return;
  }
  const form = openWorkspaceForm();
  if (!workspaceFormDirty(form)) { proceed(); return; }
  showConfirm('ทิ้งแบบร่างหรือไม่?', 'ข้อมูลที่กรอกยังไม่ได้บันทึก', 'warn',
    () => { discardWorkspaceForm(form); proceed(); },
    {destructive:true,confirmLabel:'ทิ้งแบบร่าง',cancelLabel:'กรอกต่อ'});
};
const compactTermLayout = matchMedia('(max-width: 900px)');
const termSelect = document.getElementById('term-select');
const pageHeading = document.querySelector('#main-wrap .page-heading');
const placeDashboardActions = () => {
  const dashboard = document.getElementById('view-dashboard');
  const anchor = dashboard?.querySelector('.dashboard-actions-anchor');
  const actions = pageHeading.querySelector('.dashboard-actions') || dashboard?.querySelector('.dashboard-actions');
  if (!anchor || !actions) return;
  const showInHeading = currentView === 'dashboard' && !compactTermLayout.matches;
  const slot = dashboard.querySelector('.mobile-reg-slot');
  const welcome = dashboard.querySelector('.welcome-actions');
  if (welcome) welcome.prepend(actions);
  else if (compactTermLayout.matches && slot) slot.append(actions);
  else if (showInHeading) pageHeading.append(actions);
  else anchor.after(actions);
};
let dashboardRailSchedules = [];
let dashboardRailSyncFrame = 0;
const syncDashboardRail = () => {
  const dashboard = document.getElementById('view-dashboard');
  if (!dashboard || currentView !== 'dashboard' || dashboard.hidden || dashboard.getAttribute('aria-hidden') === 'true') return;
  const ledger = dashboard.querySelector('.ledger-main');
  const rail = dashboard.querySelector('.dash-rail');
  const agenda = rail?.querySelector('.ledger-agenda');
  const list = agenda?.querySelector('.reg-agenda-list');
  if (!ledger || !rail || !agenda || !list || rail.hidden) return;
  const history = rail.querySelector('.ledger-history');
  const historyChart = history?.querySelector('.history-chart');
  const advisor = rail.querySelector('.reg-advisor');
  const hasHistory = !!(history && !history.hidden);
  const hasAdvisor = !!(advisor && !advisor.hidden);
  const schedules = dashboardRailSchedules;

  agenda.style.flex = '';
  agenda.style.minHeight = '';
  if (history) history.style.flex = '';
  if (historyChart) historyChart.style.height = '';
  if (advisor) {
    advisor.style.flex = '';
    advisor.style.minHeight = '';
  }

  if (!window.matchMedia('(min-width: 901px)').matches) {
    list.innerHTML = schedules.length
      ? schedules.slice(0, 3).map(renderSchedule).join('')
      : '<p class="ledger-none">ยังไม่มีกำหนดการเร็ว ๆ นี้</p>';
    if (hasHistory) chartInstances.dashTrend?.resize();
    return;
  }

  ledger.style.alignSelf = 'start';
  rail.style.alignSelf = 'start';
  const targetH = Math.ceil(ledger.getBoundingClientRect().height);
  const historyNaturalH = hasHistory ? Math.ceil(history.getBoundingClientRect().height) : 0;
  const chartNaturalH = hasHistory && historyChart ? Math.ceil(historyChart.getBoundingClientRect().height) : 0;
  const advisorNaturalH = hasAdvisor ? Math.ceil(advisor.getBoundingClientRect().height) : 0;
  const gap = parseFloat(getComputedStyle(rail).rowGap || getComputedStyle(rail).gap) || 16;
  const visibleCards = 1 + (hasHistory ? 1 : 0) + (hasAdvisor ? 1 : 0);
  const totalGaps = Math.max(0, visibleCards - 1) * gap;
  const agendaBudget = targetH - historyNaturalH - advisorNaturalH - totalGaps;

  if (schedules.length) {
    const maxCandidates = Math.min(schedules.length, 12);
    list.innerHTML = schedules.slice(0, maxCandidates).map(renderSchedule).join('');
    const children = [...list.children];
    const agendaChromeH = agenda.getBoundingClientRect().height - list.getBoundingClientRect().height;
    let acc = agendaChromeH;
    let keep = 0;
    for (const child of children) {
      const itemH = child.getBoundingClientRect().height;
      if (keep === 0 || acc + itemH <= agendaBudget + 4) {
        acc += itemH;
        keep++;
      } else {
        break;
      }
    }
    for (let i = keep; i < children.length; i++) children[i].remove();
  } else {
    list.innerHTML = '<p class="ledger-none">ยังไม่มีกำหนดการเร็ว ๆ นี้</p>';
  }

  const agendaNaturalH = Math.ceil(agenda.getBoundingClientRect().height);
  const railNaturalH = agendaNaturalH + historyNaturalH + advisorNaturalH + totalGaps;
  const deficit = targetH - railNaturalH;

  ledger.style.alignSelf = '';
  rail.style.alignSelf = '';

  if (deficit > 2) {
    const shownCount = schedules.length ? list.children.length : 0;
    const AGENDA_MAX_EXTRA = shownCount === 0 ? 24 : shownCount === 1 ? 44 : Math.min(120, shownCount * 28);
    const HISTORY_MAX_EXTRA = 140;
    const ADVISOR_MAX_EXTRA = 56;
    let remaining = deficit;

    const agendaExtra = (hasHistory || hasAdvisor) ? Math.min(remaining, AGENDA_MAX_EXTRA) : remaining;
    remaining -= agendaExtra;

    let historyExtra = 0;
    if (remaining > 0 && hasHistory && historyChart) {
      historyExtra = hasAdvisor ? Math.min(remaining, HISTORY_MAX_EXTRA) : remaining;
      remaining -= historyExtra;
    }

    let advisorExtra = 0;
    if (remaining > 0 && hasAdvisor) {
      advisorExtra = Math.min(remaining, ADVISOR_MAX_EXTRA);
      remaining -= advisorExtra;
    }

    agenda.style.flex = '1 0 auto';
    if (historyExtra > 0 && historyChart) {
      historyChart.style.height = `${chartNaturalH + historyExtra}px`;
    }
    if (advisorExtra > 0 && advisor) {
      advisor.style.minHeight = `${advisorNaturalH + advisorExtra}px`;
    }
  }

  if (hasHistory) chartInstances.dashTrend?.resize();
};
const scheduleDashboardRailSync = () => {
  if (dashboardRailSyncFrame) cancelAnimationFrame(dashboardRailSyncFrame);
  dashboardRailSyncFrame = requestAnimationFrame(() => {
    dashboardRailSyncFrame = 0;
    syncDashboardRail();
  });
};
window.addEventListener('resize', scheduleDashboardRailSync);
const mobileTitles = {assistant:'บลูด้า',dashboard:'UniGrade', subjects:'รายวิชา', targets:'เป้าหมาย', analytics:'วิเคราะห์', calendar:'ปฏิทิน', settings:'ตั้งค่า', subject:'รายละเอียดวิชา'};
const placeTermSelector = () => {
  const nav = document.getElementById('top-nav');
  nav.dataset.screen = currentView;
  nav.querySelector('.mobile-app-brand strong').textContent =
    currentView === 'subject' && subjectDraft ? 'เพิ่มวิชา' : mobileTitles[currentView];
};
termSelect.addEventListener('change', () => {
  const id = Number(termSelect.value);
  termSelect.value = String(currentTermId);
  if (id === currentTermId || !appData.terms.some(term => term.id === id)) return;
  confirmWorkspaceLeave(() => changeTermSelection(id));
});
compactTermLayout.addEventListener('change', placeTermSelector);
compactTermLayout.addEventListener('change', placeDashboardActions);

let committedRoute = null;
let historyReturn = null;
let acceptedHistoryIndex = null;
const rememberRoute = (hash, push = false) => {
  const index = push ? (committedRoute?.index ?? Number(history.state?.unigradeIndex || 0))+1 :
    Number.isInteger(history.state?.unigradeIndex) ? history.state.unigradeIndex : (committedRoute?.index ?? 0);
  const state = {...history.state,unigradeIndex:index};
  if (push) history.pushState(state,'',hash);
  else history.replaceState(state,'',hash);
  committedRoute = {hash,index};
};
const switchView = (view, subjId = null, fromHistory = false) => {
  if (isDraftSubject() && (view !== 'subject' || (subjId !== null && subjId !== currentSubjId))) {
    confirmDiscardSubject(() => switchView(view, subjId, fromHistory));
    return;
  }
  const previousView={view:currentView,subject:currentSubjId,owner:dataKey()};
  if (['assistant','settings'].includes(view) && !['assistant','settings'].includes(currentView)) switchView.mobileReturn = {...previousView,term:currentTermId};
  const changedView = currentView !== view || (view === 'subject' && subjId !== null && currentSubjId !== subjId);
  if (changedView && (scoreEditorVisible() || workspaceFormDirty(openWorkspaceForm()))) {
    confirmWorkspaceLeave(() => switchView(view,subjId,fromHistory)); return;
  }
  const mobile = matchMedia('(max-width:900px)').matches;
  const wrap = document.getElementById('main-wrap');
  const positions = switchView.positions ||= new Map();
  const owner = mobile ? dataKey() : null;
  if (switchView.owner !== owner) {
    positions.clear();
    switchView.owner = owner;
    switchView.lastTerm = null;
  }
  if (mobile && currentView !== 'subject' && switchView.lastTerm === currentTermId) {
    positions.set(currentView, wrap.scrollTop);
  }
  if (switchView.lastTerm !== currentTermId) positions.clear();
  switchView.lastTerm = currentTermId;
  const restoreY = mobile && currentView !== view ? positions.get(view) || 0 : 0;
  if (view === 'subject' && (currentView !== 'subject' || currentSubjId !== subjId)) {
    selectedFinalTarget = null;
    if (currentView !== 'subject') window.prevView = currentView;
  }
  
  if (subjId !== null) currentSubjId = subjId;
  currentView = view;
  document.getElementById('main-wrap').dataset.currentView = view;
  placeTermSelector();
  const pageCopy = {
    assistant: ['บลูด้า', 'ถามและจัดการการเรียนผ่านแชต'],
    dashboard: ['ภาพรวมการเรียน', ''],
    subjects: ['รายวิชา', ''],
    calendar: ['ปฏิทินการเรียน', new Intl.DateTimeFormat('th-TH', {month:'long', year:'numeric', timeZone:'Asia/Bangkok'}).format()],
    subject: [subjectDraft ? 'เพิ่มรายวิชา' : 'รายละเอียดวิชา', subjectDraft ? 'บันทึกได้ทั้งเกรดรวมและคะแนนย่อย' : ''],
    targets: ['เป้าหมาย GPA', 'วางแผนเกรดของเทอมที่เลือก'],
    analytics: ['วิเคราะห์ผลการเรียน', 'เปรียบเทียบผลการเรียนระหว่างเทอม'],
    settings: ['ตั้งค่า', 'บัญชี ข้อมูลการเรียน และการใช้งานแอป']
  }[view];
  if (pageCopy) {
    document.getElementById('page-title').textContent = pageCopy[0];
    document.getElementById('page-description').textContent = pageCopy[1];
  }

  const targetId = view === 'subject' ? 'view-subject' : `view-${view}`;
  ['view-dashboard', 'view-subjects', 'view-subject', 'view-targets', 'view-analytics', 'view-settings', 'view-calendar', 'view-assistant'].forEach(id => {
    const el = document.getElementById(id);
    if (el && id !== targetId) {
      if (el.contains(document.activeElement)) {
        if (activeModal) document.activeElement.blur();
        else document.getElementById('page-title').focus({preventScroll:true});
      }
      el.setAttribute('aria-hidden', 'true'); el.style.display = 'none';
    }
  });
  
  const targetEl = document.getElementById(targetId);
  if (targetEl) {
    targetEl.style.display = 'grid';
    targetEl.setAttribute('aria-hidden', 'false');

  }
  
  document.querySelectorAll('.dock-item[data-view]').forEach(btn => {
    const isMatch = btn.dataset.view === view || (view === 'subject' && btn.dataset.view === 'subjects');
    btn.classList.toggle('active', isMatch);
    if (isMatch) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  
  const enteredSettings=desktopSettings?.sync(view,previousView);
  renderApp();
  if (changedView && view === 'assistant') assistantUI.startNew();
  if(enteredSettings)window.openStudentProfile();
  wrap.scrollTop = restoreY;
  // Keep the optical dock independent: animate only the first visible content
  // region on mobile rather than the full scrolling page.
  if (changedView) {
    const compactRoute = mobile && document.querySelector('#zaki-mobile-dock[data-ready]');
    const region = compactRoute ? [...(targetEl?.children || [])].find(node =>
      !node.hidden && node.matches('section,article,.bento-card,.settings-panel,.analytics-content,.calendar-toolbar,.subject-identity,.dashboard-hero,.record-sheet,.settings-list') &&
      node.getClientRects().length && getComputedStyle(node).visibility === 'visible') : targetEl;
    playUiMotion(region || (compactRoute ? document.getElementById('page-title') : targetEl), 'route');
  }
  if(!fromHistory && !subjectDraft && !location.hash.startsWith('#s=')){
    const route=new URLSearchParams({view,term:String(currentTermId)});if(view==='subject'&&currentSubjId)route.set('subject',String(currentSubjId));
    const hash='#'+route.toString(); rememberRoute(hash,location.hash!==hash);
  }
};
window.switchView = switchView;
window.returnToWorkspace = () => {
  const previous = switchView.mobileReturn;
  const valid = previous?.owner===dataKey() && previous.term===currentTermId && !['assistant','settings'].includes(previous.view);
  if(valid && previous.view==='subject' && !getSubjects().some(s=>s.id===previous.subject)) return switchView('subjects');
  switchView(valid?previous.view:'dashboard',valid&&previous.view==='subject'?previous.subject:null);
};
const restoreRoute = () => {
  if(!isAppStarted||location.hash.startsWith('#s='))return;
  const route=new URLSearchParams(location.hash.slice(1));
  const view=route.get('view') || 'dashboard';if(!['dashboard','subjects','subject','targets','analytics','settings','calendar','assistant'].includes(view))return;
  const term = Number(route.get('term'));
  const subject = Number(route.get('subject'));
  if (appData.terms.some(entry => entry.id === term)) currentTermId = term;
  if (view === 'subject' && !getSubjects().some(entry => entry.id === subject)) {
    currentSubjId=null; switchView('subjects',null,true);
    rememberRoute('#'+new URLSearchParams({view:'subjects',term:String(currentTermId)}));
    return;
  }
  switchView(view, view === 'subject' ? subject : null, true);
  rememberRoute(location.hash);
};
window.addEventListener('popstate', event => {
  if (!isAppStarted) return;
  const target = {hash:location.hash,index:event.state?.unigradeIndex};
  const proceed = () => {
    const finderDialog = document.getElementById('finder');
    if (finderDialog?.open) finderDialog.close();
    while (activeModal) closeModal(activeModal.id);
    restoreRoute();
  };
  if (historyReturn && target.index === historyReturn.from.index) {
    const pending = historyReturn; historyReturn = null;
    confirmWorkspaceLeave(() => {
      acceptedHistoryIndex = pending.to.index;
      history.go(pending.to.index-pending.from.index);
    });
    return;
  }
  if (acceptedHistoryIndex !== null && target.index === acceptedHistoryIndex) {
    acceptedHistoryIndex = null; proceed(); return;
  }
  if (hasWorkspaceDraft() && committedRoute) {
    if (Number.isInteger(target.index) && target.index!==committedRoute.index) {
      historyReturn={from:committedRoute,to:target};
      history.go(committedRoute.index-target.index);
    } else {
      // Legacy history entries lack an index. Keep the current route while asking.
      history.replaceState({unigradeIndex:committedRoute.index},'',committedRoute.hash);
      confirmWorkspaceLeave(() => { history.replaceState({unigradeIndex:committedRoute.index},'',target.hash); proceed(); });
    }
    return;
  }
  // A clean score editor should close before changing its course context.
  if (scoreEditorVisible()) closeScoreEditor();
  proceed();
});


document.querySelectorAll('.dock-item[data-view]').forEach(button => {
  button.addEventListener('click', () => {
    if (activeModal && !canUseModalDock()) return;
    while (activeModal) closeModal(activeModal.id);
    if (compactTermLayout.matches && currentView === button.dataset.view) {
      document.getElementById('main-wrap').scrollTo({top:0, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
      return;
    }
    switchView(button.dataset.view);
    if (!activeModal&&button.getClientRects().length) button.focus({preventScroll:true});
  });
});

const sidebarToggle = document.getElementById('sidebar-toggle');
const mainApp = document.getElementById('main-app');
const updateSidebarToggle = (collapsed, persist = false) => {
  mainApp.classList.toggle('sidebar-collapsed', collapsed);
  sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
  sidebarToggle.setAttribute('aria-label', collapsed ? 'ขยายแถบนำทาง' : 'ย่อแถบนำทาง');
  sidebarToggle.title = collapsed ? 'ขยายแถบนำทาง' : 'ย่อแถบนำทาง';
  const showTooltips = collapsed && !compactTermLayout.matches;
  document.querySelectorAll('.apple-dock .dock-item[data-tooltip]').forEach(button => {
    button.title = showTooltips ? button.dataset.tooltip : '';
  });
  const regButton = document.querySelector('.sidebar-reg');
  if (regButton) regButton.title = showTooltips ? 'อัปเดตข้อมูลจาก BUU REG' : '';
  if (persist) storageSet('st_sidebar_collapsed', String(collapsed));
  scheduleDashboardRailSync();
};
updateSidebarToggle(storageGet('st_sidebar_collapsed') === 'true');
desktopSettings=createDesktopSettings({
 root:mainApp,content:document.getElementById('desktop-settings-content'),nav:document.getElementById('desktop-settings-nav'),media:matchMedia('(min-width:901px)'),
 onMode:enabled=>{
   updateSidebarToggle(enabled?false:storageGet('st_sidebar_collapsed')==='true');

 },
 onBack:previous=>{
   const valid=previous&&previous.owner===dataKey()&&previous.view!=='settings';
   const view=valid?previous.view:'dashboard';
   if(view==='subject'&&!getSubjects().some(s=>s.id===previous.subject)){switchView('subjects');return;}
   switchView(view,view==='subject'?previous.subject:null);
   document.querySelector('.dock-item.active')?.focus({preventScroll:true});
 },
 activate:id=>{
   if(activeModal)return;
   if(id==='assistant')window.openAssistant();
   else if(id==='settings-profile-page')window.openStudentProfile();
   else if(id==='settings-theme')document.getElementById('btn-theme-toggle-modal').click();
   else if(id==='settings-nav-page')window.openNavSettings();
   else if(id==='settings-hide-grades')document.getElementById('btn-hide-grades-settings').click();
   else if(id==='pwa-install-modal')document.getElementById('btn-pwa-install').click();
   else if(id==='pin')document.getElementById('btn-pin-toggle').click();
   else openModal(id);
 }
});
sidebarToggle.addEventListener('click', () => {
  updateSidebarToggle(!mainApp.classList.contains('sidebar-collapsed'), true);
});
compactTermLayout.addEventListener('change', () => {
  const entered=desktopSettings.sync(currentView,{view:'dashboard',owner:dataKey()});
  updateSidebarToggle(desktopSettings.enabled?false:storageGet('st_sidebar_collapsed')==='true');
  if(entered)window.openStudentProfile();
});

const themeOptions = document.querySelectorAll('[data-theme-choice]');
const mobileThemeToggle = document.getElementById('mobile-theme-toggle');
const updateThemeOptions = () => {
  for (const option of themeOptions) {
    option.setAttribute('aria-pressed', String(option.dataset.themeChoice === themeChoice));
  }
  document.getElementById('settings-theme-summary').textContent =
    {system:'ตามระบบ', light:'โหมดสว่าง', dark:'โหมดมืด'}[themeChoice];
};
const updateThemeShortcut = () => {
  const isDark = document.documentElement.dataset.theme === 'dark';
  const nextTheme = isDark ? 'สว่าง' : 'มืด';
  const desktop=matchMedia('(min-width:901px)').matches;
  mobileThemeToggle.setAttribute('aria-label', `เปลี่ยนเป็นธีม${nextTheme}`);
  mobileThemeToggle.title = desktop?'เลือกธีม สว่าง มืด หรือตามระบบ':`เปลี่ยนเป็นธีม${nextTheme}`;
  if(desktop)mobileThemeToggle.setAttribute('aria-label',mobileThemeToggle.title);
  mobileThemeToggle.querySelector('[data-theme-icon="dark"]').hidden = isDark;
  mobileThemeToggle.querySelector('[data-theme-icon="light"]').hidden = !isDark;
};
const setThemeChoice = choice => {
  themeChoice = choice;
  storageSet('st_theme', choice);
  applyTheme();
  updateThemeOptions();
  updateThemeShortcut();
  renderApp();
};
updateThemeOptions();
updateThemeShortcut();
document.getElementById('btn-theme-toggle-modal').addEventListener('click', () => {
  updateThemeOptions();
  openModal('settings-theme');
});
themeOptions.forEach(option => option.addEventListener('click', () => setThemeChoice(option.dataset.themeChoice)));
mobileThemeToggle.addEventListener('click', () => {
  setThemeChoice(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});
window.openInfoTab = (tab = 'guide') => {
  const modal = document.getElementById('info-modal');
  const titles = {guide:'วิธีใช้ UniGrade', privacy:'ความเป็นส่วนตัว', terms:'ข้อกำหนดการใช้งาน'};
  const selected = Object.hasOwn(titles, tab) ? tab : 'guide';
  document.getElementById('info-modal-title').textContent = titles[selected];
  for (const section of modal.querySelectorAll('[data-info-tab]')) section.hidden = section.dataset.infoTab !== selected;
  for (const button of modal.querySelectorAll('[data-info-select]')) {
    button.setAttribute('aria-pressed', String(button.dataset.infoSelect === selected));
  }
  if (activeModal !== modal) openModal('info-modal');
  else modal.querySelector('.modal-box').scrollTop = 0;
};
document.getElementById('btn-info-center')?.addEventListener('click', () => window.openInfoTab());

const hideGradeControl = document.getElementById('hide-grade-switch');
const updateGradePrivacyPreview = () => {
  const isHidden = document.documentElement.classList.contains('hide-grades');
  hideGradeControl.checked = isHidden;
  const value = calcTermGPA(getTerm()).gpa;
  document.getElementById('privacy-gpa-value').textContent = isHidden ? '••••' : value === null ? '–' : value.toFixed(2);
};
document.getElementById('btn-hide-grades-settings').addEventListener('click', () => {
  updateGradePrivacyPreview();
  openModal('settings-hide-grades');
});
hideGradeControl.addEventListener('change', () => {
  document.documentElement.classList.toggle('hide-grades', hideGradeControl.checked);
  storageSet('hide_grades', String(hideGradeControl.checked));
  updateHideGradesUI();
  updateGradePrivacyPreview();
  if (currentView === 'analytics') renderAnalytics();
  if (currentView === 'dashboard') renderDashboard();
  if (currentView === 'targets') renderTargetView();
  if (currentView === 'assistant') assistantUI.refresh();
});

const updateHideGradesUI = () => {
  const isHidden = document.documentElement.classList.contains('hide-grades');
  const settingsBtn = document.getElementById('btn-hide-grades-settings');
  const indicator = document.getElementById('hide-grades-indicator');
  
  if (settingsBtn) {
    const icon = settingsBtn.querySelector('.settings-row-icon');
    const detail = settingsBtn.querySelector('.settings-row-label small');
    if (icon) {
      // SVG eye / eye-off icons
      icon.innerHTML = isHidden
        ? `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
        : `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    }
    if (detail) detail.textContent = isHidden ? 'กำลังซ่อนเกรดและ GPA' : 'ปิดตัวเลขเกรดเวลาคนอื่นมองเห็น';
  }
  
  if (indicator) {
    indicator.style.display = isHidden ? 'flex' : 'none';
  }
};

// Load hide grades setting on init
const loadHideGradesSetting = () => {
  document.documentElement.classList.toggle('hide-grades', storageGet('hide_grades') === 'true');
  updateHideGradesUI();
};

const playTermChangeAnimation = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const main = document.getElementById('main-wrap');
  const selector = document.getElementById('term-select');
  main?.classList.remove('term-changing');
  selector?.classList.remove('term-changing');
  if (main) void main.offsetWidth;
  main?.classList.add('term-changing');
  selector?.classList.add('term-changing');
  window.setTimeout(() => {
    main?.classList.remove('term-changing');
    selector?.classList.remove('term-changing');
  }, 520);
};

const regTermKey = term => {
  if (!term) return '';
  const numeric = term.name.match(/(?:^|\s)([123]\s*\/\s*\d{4})(?:$|\s)/)?.[1];
  const labeled = term.name.match(/ภาคเรียนที่\s*([123]).*?ปีการศึกษา\s*(\d{4})/);
  return term.regTermKey || numeric?.replace(/\s/g, '') || (labeled ? `${labeled[1]}/${labeled[2]}` : '');
};
const chronologicalTerms = terms => {
  const dated = terms.map(term => {
    const [period, year] = regTermKey(term).split('/').map(Number);
    if (Number.isFinite(year * 10 + period)) return {term, date: year * 10 + period};
    const yearTerm = term.name?.match(/ปี\s*(\d+)\s*เทอม\s*([123])/);
    if (yearTerm) return {term, date: Number(yearTerm[1]) * 10 + Number(yearTerm[2])};
    return {term, date: NaN};
  });
  const sorted = dated.filter(entry => Number.isFinite(entry.date)).sort((a, b) => a.date - b.date);
  let index = 0;
  return dated.map(entry => Number.isFinite(entry.date) ? sorted[index++].term : entry.term);
};
const termDescription = term => {
  const regKey = regTermKey(term);
  if (!regKey) return term?.name || 'เลือกเทอม';
  const [period, year] = regKey.split('/');
  return period === '3' ? `ภาคฤดูร้อน · ปีการศึกษา ${year}` : `ภาคเรียนที่ ${period} · ปีการศึกษา ${year}`;
};
const courseIcon = tone => `<span class="subject-list-icon subject-tone-${tone % 5}" aria-hidden="true">${UI_ICONS.book}</span>`;
const renderApp = () => {
  if(!hasAppInitialized) return;
  const failure = document.getElementById('workspace-render-error');
  try {
  
    const term = getTerm();
    termSelect.title = termDescription(term);
    const description = document.getElementById('page-description');
    if (currentView === 'dashboard') description.textContent = termDescription(term);
    if (currentView === 'subjects') {
      const credits = term.subjects.reduce((total, subject) => total + Number(subject.credits || 0), 0);
      description.textContent = `${termDescription(term)} · ${term.subjects.length} วิชา · ${credits} หน่วยกิต`;
    }
    if (currentView === 'analytics') description.textContent = 'เปรียบเทียบผลการเรียนระหว่างเทอม';
    if (currentView === 'settings') description.textContent = 'บัญชี ข้อมูลการเรียน และการใช้งานแอป';
  
    // Update hide grades UI
    updateHideGradesUI();
  
    // Render Term List — skip if content unchanged
    const termSig = JSON.stringify(appData.terms.map(term => [term.id, term.name, regTermKey(term)]));
    if (renderApp._lastTermSig !== termSig) {
      const options = document.createDocumentFragment();
      appData.terms.forEach(term => {
        const option = document.createElement('option');
        option.value = String(term.id);
        option.textContent = regTermKey(term).replace('/', ' / ') || term.name;
        option.title = termDescription(term);
        options.append(option);
      });
      termSelect.replaceChildren(options);
      renderApp._lastTermSig = termSig;
    }
    termSelect.value = String(currentTermId);

    applyMobileNav();
    assistantUI.refreshIfOwnerChanged();
    if (currentView === 'assistant') assistantUI.refresh();
    if (currentView === 'dashboard') renderDashboard();
    else if (currentView === 'subjects') renderSubjectsList();
    else if (currentView === 'subject') renderSubjectDetail();
    else if (currentView === 'targets') renderTargetView();
    else if (currentView === 'analytics') renderAnalytics();
    else if (currentView === 'calendar') renderStudyCalendar();
    else if (currentView === 'settings' && settingsSearch.value) updateSettingsSearch();
    renderRegSyncStatus();
    document.getElementById('settings-conflict-action').hidden = !syncConflict && tabConflictKey!==dataKey();
    renderSettingsTerms();
    placeDashboardActions();
    refreshDraftRecoveryBanner();
    if(failure) failure.hidden=true;
  } catch (error) {
    console.error('UniGrade workspace rendering failed', error);
    if(failure) failure.hidden=false;
  }
};
document.getElementById('workspace-retry').addEventListener('click',()=>renderApp());

const dateLabel = (value, includeYear = false) => new Date(value).toLocaleDateString('th-TH', {
  timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: includeYear ? 'numeric' : undefined
});
const timeLabel = value => value.includes('T00:00:00') ? '' : new Date(value).toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'}) + ' น.';
const getStudySchedule = () => {
  const now = new Date();
  const deadlines = getAllDeadlines().map(d=>({...d,sortAt:Date.parse(d.dl+'T23:59:59+07:00'),source:'course'})).filter(d=>!d.completed && d.sortAt>=now.getTime());
  return [...deadlines, ...upcomingCalendar(appData.calendar, now)].sort((a, b) => a.sortAt - b.sortAt);
};
const dateBadge = value => {
  const [day, ...month] = new Date(value).toLocaleDateString('th-TH', {timeZone:'Asia/Bangkok', day:'2-digit', month:'short'}).split(' ');
  return `<time class="deadline-date" datetime="${value.slice(0, 10)}"><strong>${day}</strong> <small>${month.join(' ')}</small></time>`;
};

const regScheduleLabel = ({start, end}) => {
  const startTime = timeLabel(start);
  const endTime = timeLabel(end);
  if (start.slice(0, 10) === end.slice(0, 10)) {
    const sameDayTime = startTime && endTime && startTime !== endTime
      ? `${startTime} – ${endTime}`
      : startTime || (endTime && `ถึง ${endTime}`);
    return ['BUU REG', sameDayTime].filter(Boolean).join(' · ');
  }
  const acrossYears = start.slice(0, 4) !== end.slice(0, 4);
  const startDetail = [acrossYears && dateLabel(start, true), startTime].filter(Boolean).join(' ');
  const endDetail = [dateLabel(end, acrossYears), endTime].filter(Boolean).join(' ');
  return ['BUU REG', startDetail && `เริ่ม ${startDetail}`, `ถึง ${endDetail}`].filter(Boolean).join(' · ');
};

const renderSchedule = d => {
  if (d.source === 'reg') {
    return `<a class="dashboard-deadline" href="${escapeHTML(appData.calendar.sourceUrl)}" target="_blank" rel="noopener noreferrer">${dateBadge(d.start)}<span class="deadline-detail"><strong>${escapeHTML(d.title)}</strong><small>${escapeHTML(regScheduleLabel(d))}</small></span>${UI_ICONS.chevron}</a>`;
  }
  const date = d.dl + 'T00:00:00+07:00';
  return `<div class="entry-row"><button class="dashboard-deadline" type="button" onclick="window.switchView('subject', ${Number(d.sId)})">${dateBadge(date)}<span class="deadline-detail"><strong>${escapeHTML(d.item)}</strong><small>${escapeHTML(d.subj)}</small></span><span class="deadline-desktop-date">${dateLabel(date)}</span></button>
    <button type="button" class="entry-action" data-entry-subject="${Number(d.sId)}" data-category="${Number(d.categoryId)}" data-item="${Number(d.itemId)}" aria-label="แก้ไข ${escapeHTML(d.item)} วิชา ${escapeHTML(d.subj)}">แก้ไข</button></div>`;
};

const useWideWorkspace = document.documentElement.classList.contains('wide-device');
let bookOwner;
const scoreInput = (subject, category, item) => `
  <span class="inline-score" data-grade-sensitive>
    <input type="number" inputmode="decimal" step="any" min="0" max="${item.maxScore}"
      value="${item.score}" placeholder="รอผล" data-inline-score="${subject.id}-${category.id}-${item.id}"
      aria-label="คะแนน ${escapeHTML(item.name)} วิชา ${escapeHTML(subject.name)} เต็ม ${item.maxScore}">
    <span>/ ${item.maxScore}</span>
  </span>`;

const privacyNotice = `<div class="privacy-note"><strong>ซ่อนผลการเรียนอยู่</strong>
  <button class="text-link" type="button" onclick="document.getElementById('btn-hide-grades-settings').click()">จัดการการแสดงเกรด</button></div>`;
let lastGradeChange, lastScoreCourse;
// The same form and save transaction are used in both course entry surfaces.
const courseCreateForm = (id,open,gradesHidden,code='')=>`<form id="${id}" ${open?'':'hidden'} class="reg-quick-add course-create-form" aria-label="เพิ่มรายวิชา" novalidate>
  <label><span class="field-name">ชื่อรายวิชา</span><input name="course" autocomplete="off" maxlength="120" placeholder="เช่น แคลคูลัส" required></label>
  <label><span class="field-name">หน่วยกิต</span><input name="credits" type="number" inputmode="decimal" min="0" max="20" step="any" required value="3"></label>
  <label class="fast-mode"><span class="field-name">การประเมิน</span><select name="mode"><option value="">คะแนนย่อย</option><option value="pending">รอเกรด</option>${gradesHidden?'':ENTRY_GRADES.map(g=>`<option value="${g}">${g}</option>`).join('')}</select></label>
  <details class="quick-course-optional" ${code?'open':''}><summary>รหัสวิชา (ถ้ามี)</summary><label><span class="sr-only">รหัสวิชา</span><input name="regCode" inputmode="numeric" pattern="[0-9]{6,12}" maxlength="12" placeholder="กรอกรหัสวิชา"></label></details>
  <button type="button" class="text-link assistant-entry" onclick="openAssistant()">เพิ่มหลายวิชาด้วยบลูด้า</button>
  <p class="course-create-feedback" role="status"></p>
  <div class="course-create-actions">
    <div class="course-primary-actions"><button type="button" class="btn btn-outline" data-course-cancel>ยกเลิก</button><button type="submit" class="btn btn-accent">บันทึกวิชา</button></div>
    <div class="course-secondary-actions"><button type="submit" class="text-link" data-add-next>บันทึกและเพิ่มต่อ</button><button type="button" class="text-link" data-course-advanced>ตั้งค่าคะแนนก่อนบันทึก</button></div>
  </div>
</form>`;
const courseCodeExists=(term,code)=>!!code&&term.subjects.some(s=>s.regCode===code);
const bindCourseCreate = ({form,toggle,view,term,owner,values={},baseline,onSaved})=>{
  const f=form.elements, feedback=form.querySelector('.course-create-feedback');
  const active=()=>currentView===view&&dataKey()===owner&&getTerm()===term&&form.isConnected;
  const setOpen=(open,focus=true)=>{
    form.hidden=!open;
    if(toggle){toggle.setAttribute('aria-controls',form.id);toggle.setAttribute('aria-expanded',String(open));toggle.innerHTML=open?'ปิดฟอร์ม':UI_ICONS.plus+' เพิ่มวิชา';}
    if(focus)(open?f.course:toggle)?.focus({preventScroll:true});
  };
  for(const key of ['course','credits','mode','regCode'])if(values[key]!=null)f[key].value=values[key];
  form.dataset.baseline=baseline||draftFormState(form);
  setOpen(!form.hidden,false);
  const close=()=>{
    const finish=()=>{discardWorkspaceForm(form);setOpen(false);};
    if(workspaceFormDirty(form))showConfirm('ทิ้งแบบร่างรายวิชา?', 'ข้อมูลที่กรอกยังไม่ได้บันทึก','warn',finish,{destructive:true,confirmLabel:'ทิ้งแบบร่าง',cancelLabel:'กรอกต่อ'});else finish();
  };
  if(toggle)toggle.onclick=()=>{if(form.hidden){setOpen(true);form.scrollIntoView?.({block:"nearest"});}else close();};
  form.querySelector('[data-course-cancel]').onclick=close;
  form.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();close();}};
  const read=(allowEmptyName=false)=>{
    if(!active())return null;
    const name=safeText(f.course.value),code=f.regCode.value.trim(),mode=f.mode.value;
    feedback.textContent='';
    if(!allowEmptyName&&!name){feedback.textContent='กรุณากรอกชื่อรายวิชา';f.course.focus();return null;}
    const credits=f.credits.valueAsNumber;
    if(!Number.isFinite(credits)||credits<0||credits>20){feedback.textContent='หน่วยกิตต้องอยู่ระหว่าง 0 ถึง 20';f.credits.focus();return null;}
    if(code&&!/^[0-9]{6,12}$/.test(code)){feedback.textContent='รหัสวิชาต้องเป็นตัวเลข 6–12 หลัก';f.regCode.closest('details').open=true;f.regCode.focus();return null;}
    if(courseCodeExists(term,code)){feedback.textContent='รหัสวิชานี้มีอยู่ในเทอมแล้ว';f.regCode.closest('details').open=true;f.regCode.focus();return null;}
    if(term.subjects.length>=500){feedback.textContent='เทอมหนึ่งรองรับไม่เกิน 500 วิชา';return null;}
    if(ENTRY_GRADES.includes(mode)&&document.documentElement.classList.contains('hide-grades'))return null;
    return {name,regCode:code,credits,quickMode:!!mode,quickGrade:ENTRY_GRADES.includes(mode)?mode:null};
  };
  form.querySelector('[data-course-advanced]').onclick=()=>{
    const seed=read(true);if(!seed)return;
    discardWorkspaceForm(form);window.startSubjectDraft(seed);
  };
  form.onsubmit=event=>{
    event.preventDefault();const seed=read();if(!seed)return;
    const subject=normalizeSubject({...seed,categories:newCourseCategories()});
    term.subjects.push(subject);
    if(!saveData({requireLocal:true})){term.subjects.pop();bustCache();feedback.textContent='บันทึกไม่ได้ ข้อมูลยังอยู่ในฟอร์ม';return;}
    const again=event.submitter?.hasAttribute('data-add-next');
    discardWorkspaceForm(form);
    onSaved?.();
    renderApp();
    if(again){const next=document.getElementById(form.id);const nextToggle=view==='dashboard'?document.getElementById('toggle-course'):document.getElementById('btn-add-subject');if(next?.hidden&&nextToggle)nextToggle.click();next?.elements.course.focus();}
    else document.getElementById(view==='dashboard'?'toggle-course':'btn-add-subject')?.focus({preventScroll:true});
    toast('เพิ่มรายวิชาแล้ว');
  };
};
const renderDashboard = () => {
  const subjects = getSubjects(), termR = calcTermGPA(getTerm()), cum = calcCumGPA();
  const priorHowTo = document.getElementById('howto-details');
  const howToExpanded = priorHowTo ? priorHowTo.open : false;
  const goal = termGoal(getTerm());

  // Match the existing target planner's locked-score and remaining-credit rules.
  let completedCredits = 0, completedPoints = 0, remainingCredits = 0, remainingCount = 0, remainingMaxPoints = 0;
  subjects.forEach(s => {
    const result = calcSubject(s), grade = scoreToGrade(result.score, s), credits = parseFloat(s.credits) || 0;
    if (s.quickMode && s.quickGrade && !Number.isFinite(GP[s.quickGrade]) && !['I','IP'].includes(s.quickGrade)) return;
    const assessed = isFinalized(s);
    if (assessed && grade.gp !== null && grade.gp !== undefined) {
      completedCredits += credits;
      completedPoints += grade.gp * credits;
    } else if (credits > 0) {
      remainingCredits += credits;
      remainingMaxPoints += Math.max(0,...availableScenarioGrades(s).map(g=>GP[g]))*credits;
      remainingCount++;
    }
  });
  const required = remainingCredits ? Math.max(0, (goal * (completedCredits + remainingCredits) - completedPoints) / remainingCredits) : null;
  const maxGpa = completedCredits+remainingCredits ? (completedPoints+remainingMaxPoints)/(completedCredits+remainingCredits) : null;
  const isReachable = maxGpa===null || maxGpa>=goal-1e-9;
  const current = completedCredits ? completedPoints / completedCredits : null;
  const goalMessage = !subjects.length
    ? 'เพิ่มวิชาแรกเพื่อเริ่มวางแผนเกรดเป้าหมาย'
    : required === null
      ? (current !== null && current >= goal ? 'ถึงเป้าหมายแล้วในเทอมนี้' : 'ประเมินครบทุกวิชาแล้ว')
      : isReachable
        ? `ต้องทำ GP เฉลี่ย ${required.toFixed(2)} ใน ${remainingCount} วิชาที่เหลือ`
        : 'สูงสุดจากผลและคะแนนที่บันทึกได้ '+maxGpa.toFixed(2)+' · ยังไม่ถึงเป้า';

  const dashboard = document.getElementById('view-dashboard');
  const term = getTerm();
  const gradesHidden = document.documentElement.classList.contains('hide-grades');
  const gradeOptions = ENTRY_GRADES.map(letter => `<option>${letter}</option>`).join('');

  const hasRegCodes = subjects.some(s => !!s.regCode);
  const courseRows = subjects.map((s) => {
    const r = calcSubject(s), grade = resultGrade(r.score, s);
    const label = escapeHTML(s.name);
    const code = s.regCode ? escapeHTML(s.regCode) : '—';
    const directGrade = s.quickMode || !s.categories.length;
    const items = s.categories.flatMap(c => c.items).filter(i=>i.locked && i.weight > 0);
    const counted = items.filter(i => i.score !== '').length;
    const statusText = directGrade ? (s.quickGrade ? 'บันทึกเกรดแล้ว' : 'รอผลเกรด') : (items.length ? `คะแนน ${counted}/${items.length} รายการ` : 'ยังไม่บันทึกคะแนน');
    return `<div class="reg-row ledger-row" role="row" data-course="${s.id}" data-pending="${awaitingResult(s)}">
      <span class="reg-code" role="cell">${code}</span>
      <span class="reg-title-cell" role="cell"><button class="reg-title ledger-title" type="button" onclick="switchView('subject',${s.id})" aria-label="เปิดวิชา ${label}">
        <span class="course-spine" aria-hidden="true"></span><strong>${label}</strong>
        <small>${gradesHidden ? "ซ่อนผลการเรียน" : statusText}<span class="mobile-meta"> · ${s.credits} นก.${s.regCode ? ' · ' + code : ''}</span></small>
      </button></span>
      <span class="reg-credits" role="cell">${s.credits}</span>
      <span class="reg-grade-cell" role="cell">
        ${directGrade && !gradesHidden ? `<select class="ledger-grade" aria-label="เลือกเกรด ${label}" data-grade-for="${s.id}">
          <option value="">รอผล</option>
          ${s.quickGrade && !ENTRY_GRADES.includes(s.quickGrade) ? '<option selected disabled>'+escapeHTML(s.quickGrade)+'</option>' : ''}${gradeOptions}
        </select>` : gradesHidden ? '<span class="hidden-grade-dots" aria-label="ซ่อนเกรด">••</span>' : `<strong class="grade-letter tag ${escapeHTML(grade.letter)}">${grade.letter}</strong>`}
      </span>
      <span class="reg-action-cell" role="cell">
        <button type="button" class="entry-action" ${gradesHidden ? 'disabled title="เปิดการแสดงเกรดในการตั้งค่าเพื่อแก้ไข"' : ''} data-entry-subject="${s.id}" aria-label="${directGrade ? 'แก้ไขเกรด' : 'เพิ่มคะแนน'} วิชา ${label}">${directGrade ? 'แก้ไข' : 'เพิ่มคะแนน'}</button>
      </span>
    </div>`;
  }).join('');
  const schedules = getStudySchedule();
  const overdueCount=getAllDeadlines().filter(e=>!e.completed && Date.parse(e.dl+'T23:59:59+07:00')<Date.now()).length;
  const showTrend = appData.terms.filter(t => calcTermGPA(t).gpa !== null).length > 1;
  const pct = termR.gpa === null || !goal ? 0 : Math.min(100, termR.gpa / goal * 100);
  const creditTotal = subjects.reduce((sum,s) => sum + Number(s.credits),0);
  if (currentView === 'dashboard') {
    document.getElementById('page-title').textContent = 'ภาพรวมการเรียน';
    document.getElementById('page-description').textContent = termDescription(term);
  }
  const owner = dataKey();
  const isCurrent = () => currentView === 'dashboard' && dataKey() === owner && getTerm() === term;
  const resumeCourse=!gradesHidden&&lastScoreCourse?.owner===owner&&lastScoreCourse.termId===term.id?subjects.find(s=>s.id===lastScoreCourse.subjectId&&!s.quickMode&&s.categories.some(c=>c.items.length<100)):null;
  const sameTerm = dashboard.dataset.term === String(term.id) && bookOwner === owner;
  const oldForm = sameTerm ? dashboard.querySelector('#fast-course') : null;
  const adding = !!(oldForm && !oldForm.hidden);
  const undo = lastGradeChange;
  const canUndo = !gradesHidden && undo && undo.owner === owner && undo.term === term &&
    subjects.includes(undo.subject) && undo.subject.quickMode && undo.subject.quickGrade === undo.after;
  const pendingOnly = !gradesHidden && sameTerm && dashboard.querySelector('#pending-courses')?.getAttribute('aria-pressed') === 'true';
  const previousFormBaseline = oldForm && oldForm.dataset.baseline;
  const keepName = oldForm ? oldForm.elements.course.value : '';
  const keepCredits = oldForm ? oldForm.elements.credits.value : '3';
  const keepMode = oldForm ? oldForm.elements.mode.value : '';
  const keepCode = oldForm?.elements?.regCode?.value || '';
  const filter = sameTerm ? dashboard.querySelector('#find-course')?.value || '' : '';
  dashboard.dataset.term = term.id;
  dashboard.dataset.empty = String(!subjects.length);
  bookOwner = owner;
  pageHeading.querySelector('.dashboard-actions')?.remove();
  dashboard.innerHTML = `
    <span class="dashboard-actions-anchor" hidden></span>
    <div class="dashboard-actions no-print">
      <button class="btn btn-outline" type="button" onclick="updateRegNow()" data-reg-update aria-label="${appData.regSync ? 'อัปเดตข้อมูล REG' : 'นำเข้าจาก BUU REG'}">${UI_ICONS.sync} <span class="reg-short">REG</span><span class="reg-long">${appData.regSync ? 'อัปเดตข้อมูล REG' : 'นำเข้าจาก BUU REG'}</span></button>
    </div>

    <section class="record-sheet" aria-label="สรุปผลการเรียน">
      ${!subjects.length ? `<div class="term-welcome workspace-start">
        <span class="workspace-start-icon" aria-hidden="true">${UI_ICONS.book}</span>
        <div class="workspace-start-copy"><h2>เพิ่มรายวิชาเทอมนี้</h2><p>เริ่มบันทึกคะแนนและวางแผนเกรดด้วยรายวิชาแรก</p>
        <div class="workspace-start-actions"><button class="btn btn-accent" id="toggle-course" type="button" aria-controls="fast-course" aria-expanded="${adding}">เพิ่มวิชา</button><button class="btn btn-outline" type="button" onclick="updateRegNow()" data-reg-update>นำเข้าจาก BUU REG</button></div>
        <small class="welcome-offline" ${navigator.onLine ? 'hidden' : ''}>ออฟไลน์อยู่ กรอกวิชาเองได้ทันที</small></div>
      </div>` : gradesHidden ? privacyNotice : `<div class="record-cell record-primary">
        <span class="record-label">GPA เทอมนี้</span>
        <strong class="record-value grade-letter">${termR.gpa === null ? '–' : termR.gpa.toFixed(2)}</strong>
        ${termR.gpa !== null && goal > 0 ? `<div class="record-bar" aria-hidden="true"><span style="width:${pct.toFixed(1)}%"></span></div><small class="record-sub">${termR.gpa >= goal ? (remainingCount ? "ถึงเป้าตอนนี้" : "ถึงเป้าหมายแล้ว") : "อีก " + (goal - termR.gpa).toFixed(2) + " ถึงเป้า"}</small>` : `<small class="record-sub">${subjects.length ? 'ยังไม่มีเกรด' : 'ยังไม่มีรายวิชาในภาคเรียนนี้'}</small>`}
      </div>
      <div class="record-cell">
        <span class="record-label">GPA สะสม</span>
        <strong class="record-value grade-letter">${cum.gpa === null ? '–' : cum.gpa.toFixed(2)}</strong>
      </div>
      <div class="record-cell">
        <span class="record-label">หน่วยกิต<span class="credit-detail">ลงทะเบียน</span></span>
        <strong class="record-value grade-letter">${creditTotal}</strong>
        <small class="record-sub">ประเมินแล้ว ${completedCredits} / ${completedCredits + remainingCredits} หน่วยกิต</small>
      </div>
      <div class="record-cell record-target">
        <div class="record-target-head">
          <span class="record-label">เป้าหมาย GPA</span>
          <strong class="record-target-val grade-letter">${goal.toFixed(2)}</strong>
        </div>
        <p class="record-target-msg grade-letter">${goalMessage}</p>
        <button class="record-plan-btn" type="button" onclick="switchView('targets')">วางแผนเกรด ${UI_ICONS.arrowUpRight}</button>
      </div>`}
    </section>

    <section class="reg-panel ledger-main" aria-label="ตารางรายวิชาเทอมปัจจุบัน">
      ${overdueCount ? `<button type="button" class="next-deadline is-overdue" id="next-deadline"><span>เลยกำหนด</span><strong>มีงานค้าง ${overdueCount} รายการ</strong>${UI_ICONS.chevron}</button>` : schedules.length ? `<button type="button" class="next-deadline" id="next-deadline">
        <span>ใกล้ถึง · ${dateLabel(schedules[0].dl ? schedules[0].dl+'T00:00:00+07:00' : schedules[0].start)}</span>
        <strong>${escapeHTML(schedules[0].item || schedules[0].title)}</strong>${UI_ICONS.chevron}
      </button>` : ''}
      <div class="reg-panel-head">
        <div class="reg-panel-title">
          <h2>${subjects.length ? 'รายวิชา (' + subjects.length + ')' : 'เพิ่มวิชาแรก'}</h2>
        </div>
        <div class="reg-panel-tools"><span class="mobile-reg-slot"></span>

          ${subjects.length ? `<button type="button" class="text-link" onclick="switchView('subjects')">จัดการ</button>
          <button type="button" id="toggle-course" class="btn btn-accent" aria-controls="fast-course" aria-expanded="${!!adding}">${adding ? 'ปิดฟอร์ม' : UI_ICONS.plus + ' เพิ่มวิชา'}</button>` : ''}
        </div>
      </div>

      ${courseCreateForm('fast-course',adding,gradesHidden,keepCode)}

      ${subjects.length ? `
      <div class="ledger-shortcuts">
        <div class="grade-status" role="status">${gradesHidden ? '' : canUndo ?
        `<span title="${escapeHTML(undo.subject.name)}">บันทึกแล้ว · ${escapeHTML(undo.subject.name)}</span><button type="button" class="text-link" id="undo-grade">ย้อนกลับ</button>` :
        subjects.some(s=>s.quickMode || !s.categories.length) ? 'เลือกเกรดแล้วบันทึกทันที' : ''}</div>
        ${resumeCourse ? `<button type="button" class="resume-score-card" data-entry-subject="${resumeCourse.id}" aria-label="เพิ่มคะแนนต่อ วิชา ${escapeHTML(resumeCourse.name)}"><span class="resume-score-icon" aria-hidden="true">${UI_ICONS.plus}</span><span class="resume-score-copy"><strong>เพิ่มคะแนนต่อ</strong><small>${escapeHTML(resumeCourse.name)}</small></span><span class="resume-score-chevron" aria-hidden="true">${UI_ICONS.chevron}</span></button>` : ''}
      </div>
      <div class="course-filters">
        <input type="search" id="find-course" aria-label="ค้นหารายวิชา" placeholder="ค้นหาชื่อหรือรหัสวิชา">
        <button id="pending-courses" ${gradesHidden ? 'hidden' : ''} type="button" aria-pressed="${!!pendingOnly}">รอผล (${gradesHidden ? 0 : subjects.filter(awaitingResult).length})</button>
      </div>
      <div class="reg-table${hasRegCodes ? '' : ' no-reg-codes'}" role="table" aria-label="รายการรายวิชา">
        <div class="reg-table-head" role="row">
          <span role="columnheader">รหัสวิชา</span>
          <span role="columnheader">ชื่อรายวิชา / สถานะ</span>
          <span role="columnheader" class="col-center">นก.</span>
          <span role="columnheader" class="col-center">เกรด</span>
          <span role="columnheader" class="col-right">ดำเนินการ</span>
        </div>
        <div class="reg-table-body" role="rowgroup">${courseRows}</div>
      </div>
      <p class="ledger-none" role="status" hidden>ไม่พบวิชาที่ตรงกับตัวกรอง <button type="button" class="text-link" id="clear-course-filter">แสดงทุกวิชา</button></p>` : ''}


    </section>

    <aside class="dash-rail" aria-label="กำหนดการและสถิติ" ${!subjects.length&&!schedules.length&&!showTrend?'hidden':''}>
      <section class="reg-panel ledger-agenda ${schedules.length ? "" : "agenda-clear"}">
        <div class="reg-panel-head">
          <h2>กำหนดการสำคัญ</h2>
          <div class="agenda-head-actions">${subjects.length ? `<button type="button" class="text-link" id="plan-from-dashboard">${UI_ICONS.plus} เพิ่มงาน</button>` : ''}<button type="button" class="text-link" id="btn-open-study-calendar" onclick="switchView('calendar')">ทั้งหมด ${UI_ICONS.chevron}</button></div>
        </div>
        <div class="reg-agenda-body">
          ${overdueCount ? `<button class="btn btn-outline" type="button" id="show-overdue">มีงานเลยกำหนด ${overdueCount} รายการ ${UI_ICONS.chevron}</button>` : ''}
          <div class="reg-agenda-list">${schedules.length ? schedules.slice(0,3).map(renderSchedule).join('') : '<p class="ledger-none">ยังไม่มีกำหนดการเร็ว ๆ นี้</p>'}</div>
        </div>
        <div class="reg-panel-foot">
          <button class="text-link agenda-export" type="button" onclick="openCalendarExport()">ส่งออกไฟล์ปฏิทิน (.ics) ${UI_ICONS.arrowUpRight}</button>
        </div>
      </section>

      <section class="reg-panel dashboard-history ledger-history" ${showTrend ? "" : "hidden"} aria-label="แนวโน้ม GPA">
        <div class="reg-panel-head">
          <h2>แนวโน้ม GPA</h2>
          <button class="text-link" type="button" onclick="switchView('analytics')">รายงานผล ${UI_ICONS.chevron}</button>
        </div>
        <div class="history-chart">${gradesHidden ? '<p class="dashboard-empty">ซ่อนกราฟแนวโน้ม GPA อยู่</p>' : '<canvas id="chart-dashboard-trend" role="img" aria-label="แนวโน้ม GPA รายเทอม"></canvas>'}</div>
        <details class="workspace-trend-values grade-letter"><summary>ตารางตัวเลข GPA รายเทอม</summary><table><thead><tr><th scope="col">เทอม</th><th scope="col">GPA</th></tr></thead><tbody></tbody></table></details>
      </section>

      <button type="button" class="reg-advisor study-link" onclick="openGeminiCoach('term')" ${!subjects.length?'hidden':''}>
        <span class="reg-advisor-icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></svg></span>
        <span><strong>วางแผนกับบลูด้า</strong><small>ประเมินจุดแข็งและจัดตารางทบทวนตามเวลาที่มี</small></span>
        ${UI_ICONS.chevron}
      </button>
    </aside>

    <details class="dashboard-howto ani" id="howto-details" ${howToExpanded ? 'open' : ''}>
      <summary aria-controls="howto-content">
        <div class="howto-head">
          <span class="howto-icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.3-3 4"/><path d="M12 17h.01"/></svg></span>
          <h2>วิธีใช้งาน</h2>
        </div>
        <span class="howto-chevron" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></span>
      </summary>
      <div class="howto-body" id="howto-content">
        <div class="howto-steps">
          <button type="button" class="howto-step" onclick="openBuuImport()" data-reg-update><span class="howto-step-icon">${UI_ICONS.sync}</span><span><strong>นำเข้าจาก BUU REG</strong><small>ดึงรายวิชา เกรด และปฏิทินการศึกษา</small></span>${UI_ICONS.chevron}</button>
          <button type="button" class="howto-step" onclick="openCourseCreate()"><span class="howto-step-icon">${UI_ICONS.book}</span><span><strong>เพิ่มวิชาและบันทึกคะแนน</strong><small>รองรับทั้งเกรดรวบยอดและคะแนนย่อย</small></span>${UI_ICONS.chevron}</button>
          <button type="button" class="howto-step" onclick="switchView('targets')"><span class="howto-step-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg></span><span><strong>จำลองเป้าหมาย GPA</strong><small>คำนวณเกรดขั้นต่ำในวิชาที่เหลือ</small></span>${UI_ICONS.chevron}</button>
          <button type="button" class="howto-step" onclick="switchView('calendar')"><span class="howto-step-icon">${UI_ICONS.calendar}</span><span><strong>ปฏิทินการศึกษา</strong><small>ตรวจกำหนดส่งงาน สอบ และปฏิทิน REG</small></span>${UI_ICONS.chevron}</button>
        </div>
        <div class="howto-bottom">
          <button type="button" class="btn btn-outline" onclick="openModal('pwa-install-modal')">ติดตั้งเว็บแอป</button>
          <button type="button" class="btn btn-accent" onclick="openInfoTab('guide')">เปิดคู่มือฉบับเต็ม ${UI_ICONS.chevron}</button>
        </div>
      </div>
    </details>
  `;

  const form = dashboard.querySelector('#fast-course');
  dashboard.querySelector('#show-overdue')?.addEventListener('click',()=>confirmWorkspaceLeave(()=>{
    document.getElementById('study-month').dataset.day='';
    document.getElementById('calendar-task-status').value='overdue';
    document.querySelectorAll('[data-calendar-source]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.calendarSource==='course')));
    switchView('calendar');
  }));
  dashboard.querySelector('#next-deadline')?.addEventListener('click', () => {
    if(overdueCount){dashboard.querySelector('#show-overdue')?.click();return;}
    const entry = schedules[0];
    if(!entry)return;
    document.getElementById('calendar-task-status').value='pending';
    const board = document.getElementById('study-month');
    board.dataset.day = entry.dl || new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(new Date(entry.start));
    board.dataset.month = board.dataset.day.slice(0,7);
    document.querySelectorAll('[data-calendar-source]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.calendarSource==='all')));
    switchView('calendar');
    document.getElementById('study-calendar-feed').scrollIntoView({block:'nearest'});
  });
  dashboard.querySelector('#plan-from-dashboard')?.addEventListener('click', () => {
    confirmWorkspaceLeave(() => { switchView('calendar'); document.querySelector('#calendar-planner [data-plan="assignment"]')?.click(); });
  });
  bindCourseCreate({form,toggle:dashboard.querySelector('#toggle-course'),view:'dashboard',term,owner,
    values:{course:keepName,credits:keepCredits,mode:gradesHidden?'':keepMode,regCode:keepCode},baseline:previousFormBaseline,
    onSaved:()=>{const search=dashboard.querySelector('#find-course');if(search)search.value='';dashboard.querySelector('#pending-courses')?.setAttribute('aria-pressed','false');}
  });
  const search = dashboard.querySelector('#find-course');
  if (search) {
    const pending = dashboard.querySelector('#pending-courses');
    const rows = [...dashboard.querySelectorAll('.ledger-row')];
    const applyFilter = () => {
      const query = search.value.trim().toLowerCase();
      rows.forEach((row,i) => {
        const subject = subjects[i];
        row.hidden = (pending.getAttribute('aria-pressed') === 'true' && row.dataset.pending !== 'true') || ![subject.name,subject.regCode].some(text => (text || '').toLowerCase().includes(query));
      });
      dashboard.querySelector('.ledger-none').hidden = rows.some(row => !row.hidden);
      scheduleDashboardRailSync();
    };
    search.value = filter;
    search.oninput = applyFilter;
    dashboard.querySelector('#clear-course-filter').onclick = () => {
      search.value = '';
      pending.setAttribute('aria-pressed', 'false');
      applyFilter();
      search.focus();
    };
    pending.onclick = () => {
      pending.setAttribute('aria-pressed', String(pending.getAttribute('aria-pressed') !== 'true'));
      applyFilter();
    };
    applyFilter();
  }
  const writeGrade = (subject, change, reverting = false) => {
    if (!isCurrent() || !subjects.includes(subject) || document.documentElement.classList.contains('hide-grades')) return;
    const before = {quickMode:subject.quickMode, quickGrade:subject.quickGrade};
    Object.assign(subject, change);
    if (!saveData({requireLocal:true})) {
      Object.assign(subject, before);
      bustCache();
      toast('บันทึกไม่ได้ กรุณาลองอีกครั้ง', true);
    } else {
      lastGradeChange = reverting ? null : {subject, before, after:subject.quickGrade, owner, term};
    }
    renderApp();
    const saved = dashboard.querySelector('[data-grade-for="'+subject.id+'"]');
    (saved?.closest('[hidden]') ? dashboard.querySelector('#pending-courses') : saved)?.focus({preventScroll:true});
  };
  dashboard.querySelector('#undo-grade')?.addEventListener('click', () => {
    if (canUndo && lastGradeChange === undo && undo.subject.quickGrade === undo.after && undo.subject.quickMode)
      writeGrade(undo.subject, undo.before, true);
  });
  dashboard.querySelectorAll('[data-grade-for]').forEach(select => {
    const subject = subjects.find(s => s.id === Number(select.dataset.gradeFor));
    select.value = select.dataset.grade = subject.quickGrade || '';
    select.onchange = () => {
      if (select.value && !ENTRY_GRADES.includes(select.value)) return;
      writeGrade(subject, {quickMode:true, quickGrade:select.value || null});
    };
  });
  dashboardRailSchedules = schedules;
  dashboard.querySelector('#toggle-course')?.addEventListener('click', scheduleDashboardRailSync);
  dashboard.querySelector('.workspace-trend-values')?.addEventListener('toggle', scheduleDashboardRailSync);
  if (showTrend) renderGpaTrend('chart-dashboard-trend', 'dashTrend');
  else { chartInstances.dashTrend?.destroy(); delete chartInstances.dashTrend; }
  placeDashboardActions();
  syncDashboardRail();
};


const settingsSearch = document.getElementById('settings-search');
const settingsIcons=['M3 20v-1a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v1 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0','M4 11a8 8 0 0 1 14-4l2 3m0-5v5h-5M20 13a8 8 0 0 1-14 4l-2-3m0 5v-5h5','M2 8l10-5 10 5-10 5zM6 10v6q6 5 12 0v-6M22 8v7','M4 5h16v16H4zM4 10h16M8 3v4m8-4v4','M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z','M7 3h10v18H7zM11 18h2','M3 3l18 18M10 5q7-1 12 7l-3 4M6 6l-4 6q6 9 14 6','M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3','M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5','M3 6h7l2 2h9v12H3z','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3l-1 2m0 3h.01'];
const settingsIconById=Object.fromEntries(['settings-profile-page','settings-account-page','settings-reg-page','settings-term-page','settings-theme','settings-nav-page','settings-hide-grades','pin','pwa-install-modal','settings-data-page','settings-help-page'].map((id,i)=>[id,settingsIcons[i]]));
settingsIconById.assistant='M4 4h16v13H9l-5 4zM8 9h8M8 13h5';
document.querySelectorAll('#desktop-settings-nav [data-settings-target]').forEach(button=>{
  const icon=settingsIconById[button.dataset.settingsTarget];if(icon)button.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icon+'"/></svg>');
});
const matchesSetting = (label, keywords, query) => {
  const search = (label+' '+keywords).normalize().toLowerCase().replace(/\s+/g,'');
  return query.normalize().trim().toLowerCase().split(/\s+/).every(word=>search.includes(word));
};
const updateSettingsSearch = () => {
  const query = settingsSearch.value.trim();
  const profile = document.querySelector('#view-settings .settings-profile');
  const profileMatch = matchesSetting(profile.textContent, 'โปรไฟล์นิสิต ชื่อ รูป profile', query);
  profile.classList.toggle('search-miss', !profileMatch);
  let matches = profileMatch && profile.getClientRects().length ? 1 : 0;
  for (const section of document.querySelectorAll('#view-settings .settings-directory')) {
    section.classList.remove('search-miss');
    let count = 0;
    for (const row of section.querySelectorAll('.settings-row')) {
      const found = row.classList.contains('settings-profile-desktop') ? profileMatch :
        matchesSetting(row.textContent, row.dataset.keywords || '', query);
      row.classList.toggle('search-miss', !found);
      if (found && row.getClientRects().length) count++;
    }
    matches += count;
    section.classList.toggle('search-miss', !!query && !count);
  }
  const status = document.getElementById('settings-none');
  status.parentElement.hidden = !query;
  status.textContent = matches ? 'พบ ' + matches + ' รายการ' : 'ไม่พบการตั้งค่านี้';
};
settingsSearch.addEventListener('input', updateSettingsSearch);
document.getElementById('settings-clear').onclick = () => {
  settingsSearch.value = '';
  updateSettingsSearch();
  settingsSearch.focus();
};
compactTermLayout.addEventListener('change', () => {
  if (currentView === 'settings' && settingsSearch.value) updateSettingsSearch();
});

let plannerTerm, plannerOwner;
const renderStudyCalendar = () => {
  const filters = document.getElementById('study-calendar-filters');
  const feed = document.getElementById('study-calendar-feed');
  const board = document.getElementById('study-month');
  const schedules = (appData.calendar?.events||[]).map(e=>({...e,source:'reg'}));
  const owner = dataKey(), term = getTerm();
  const planner = document.getElementById('calendar-planner');
  const courses = getSubjects();
  const dateKey = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'});
  const today = dateKey.format(new Date());
  if(plannerTerm!==undefined && (plannerTerm!==term.id || plannerOwner!==owner)){delete board.dataset.day;delete board.dataset.month;document.getElementById('calendar-task-status').value='pending';}
  let month = board.dataset.month || today.slice(0,7);
  let day = board.dataset.day || '';
  let source = filters.querySelector('[aria-pressed="true"]')?.dataset.calendarSource || 'all';
  const statusControl=document.getElementById('calendar-task-status');
  const monthToggle=document.getElementById('calendar-month-toggle');
  monthToggle.onclick=()=>{board.hidden=!board.hidden;monthToggle.setAttribute('aria-expanded',String(!board.hidden));monthToggle.textContent=board.hidden?'แสดงปฏิทินเดือน':'ซ่อนปฏิทินเดือน';if(board.hidden){day='';render();}};
  const courseEvents=()=>getAllDeadlines().map(e=>({...e,source:'course'}));
  const findTask=id=>{for(const subject of courses)for(const category of subject.categories) {
    const item=category.items.find(item=>item.id===Number(id));if(item)return {subject,category,item};
  }};
  const saveTaskChange=(item, patch)=>{
    const previous={...item};Object.assign(item,patch);
    if(saveData({requireLocal:true}))return true;
    for(const key of Object.keys(item))if(!(key in previous))delete item[key];
    Object.assign(item,previous);bustCache();toast('บันทึกไม่ได้ กรุณาลองอีกครั้ง',true);return false;
  };
  const render = () => {
    const dayChanged = day !== board.dataset.day;
    board.dataset.month = month;
    board.dataset.day = day;
    const status=statusControl.value;
    const events = [...courseEvents(),...schedules].filter(e => (source === 'all' || e.source === source) &&
      (status==='all' || (status==='overdue' ? e.source==='course' && !e.completed && e.dl<today : status==='done' ? e.source==='course' && e.completed : e.source==='reg' || !e.completed)));
    events.sort((a,b)=>(a.dl||a.start).localeCompare(b.dl||b.start));
    const key = e => e.dl || dateKey.format(new Date(e.start));
    const onDay=(e,d)=>e.source==='reg'?calendarEventContainsDay(e,d):e.dl===d;
    const selectedEvents = day ? events.filter(e=>onDay(e,day)) : [];
    const [year,m] = month.split('-').map(Number);
    const first = new Date(year,m-1,1);
    const label = first.toLocaleDateString('th-TH',{month:'long',year:'numeric'});
    const monthDates=Array.from({length:new Date(year,m,0).getDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0'));
    const eventDates=new Map(events.map(e=>[e,monthDates.filter(d=>onDay(e,d))]));
    const spans=new Set(events.filter(e=>e.source==='reg'&&(
      eventDates.get(e).length>1||
      (eventDates.get(e).length===1&&Math.abs(Date.parse(e.end)-Date.parse(e.start))>86400000)
    )));
    const offset=first.getDay();
    const lanes=[];
    const bars=[];
    for(const e of spans){
      const eStart=e.start.slice(0,10), eEnd=e.end.slice(0,10);
      let segment=null;
      for(const d of eventDates.get(e)){
        const slot=offset+Number(d.slice(-2))-1;
        const week=Math.floor(slot/7),column=slot%7+1;
        if(segment&&segment.week===week&&segment.end===column-1){segment.end=column;segment.endDate=d;continue;}
        segment={week,start:column,end:column,date:d,endDate:d,title:e.title,eStart,eEnd};bars.push(segment);
      }
    }
    bars.sort((a,b)=>a.week-b.week||a.start-b.start||b.end-a.end);
    for(const bar of bars){
      const row=lanes[bar.week]??=[];
      let lane=row.findIndex(end=>end<bar.start);
      if(lane<0)lane=row.length;
      row[lane]=bar.end;bar.lane=lane;
    }
    const days=monthDates.map((d,i)=>{
      const dayEvents=events.filter(e=>eventDates.get(e).includes(d));
      const singles=dayEvents.filter(e=>!spans.has(e));
      const week=Math.floor((i+offset)/7),n=lanes[week]?.length||0;
      const previews=singles.slice(0,2).map(e=>'<span class="month-event">'+escapeHTML(e.source==='reg'?e.title:e.item)+'</span>').join('');
      const column=(i+offset)%7+1;
      const hidden=Math.max(0,singles.length-2)+bars.filter(bar=>bar.week===week&&bar.lane>=3&&bar.start<=column&&bar.end>=column).length;
      const extra=hidden>0?'<span class="month-event-extra">+'+hidden+'</span>':'';
      return `<button type="button" data-date="${d}" style="--month-lanes:${Math.min(n,3)}" aria-label="${i+1} ${label}${dayEvents.length?' มีรายการ':''}" aria-pressed="${day===d}" class="${dayEvents.length?'has-event':''}" ${d===today?'aria-current="date"':''}><span class="month-date-number">${i+1}</span>${previews}${extra}</button>`;
    });
    const spanMarkup=bars.filter(bar=>bar.lane<3).map(bar=>{
      const contStart=bar.date>bar.eStart;
      const contEnd=bar.endDate<bar.eEnd;
      const cls='month-span'+(contStart?' is-cont-start':'')+(contEnd?' is-cont-end':'');
      return `<button type="button" class="${cls}" data-date="${bar.date}" title="${escapeHTML(bar.title)}" style="grid-row:${bar.week+2};grid-column:${bar.start}/${bar.end+1};--month-lane:${bar.lane}">${escapeHTML(bar.title)}</button>`;
    }).join('');
    board.innerHTML = `<div class="month-bar"><button type="button" data-step="-1" aria-label="เดือนก่อน"><svg class="audit-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button><strong>${label}</strong><button type="button" data-step="1" aria-label="เดือนถัดไป"><svg class="audit-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg></button></div>
      <div class="month-days">${['อา','จ','อ','พ','พฤ','ศ','ส'].map(n=>'<span>'+n+'</span>').join('')}${'<i></i>'.repeat(first.getDay())}${days.join('')}${spanMarkup}</div>
      <div class="calendar-date-tools">
        <button type="button" class="text-link" data-reset>วันนี้</button>
        <label for="calendar-jump-date" class="calendar-jump-label">ไปวันที่ <input type="date" id="calendar-jump-date" min="1900-01-01" max="9999-12-31" value="${day || ''}" aria-label="เลือกวันที่โดยตรง"></label>
      </div>
      <div class="calendar-day-status" aria-live="polite">${day ? `<span>${dateLabel(day+'T00:00:00+07:00',true)} · ${selectedEvents.length} รายการ</span><button type="button" class="text-link" data-clear-day>ดูทั้งหมด</button>` : '<span>แสดงรายการตามตัวกรอง</span>'}</div>`;
    filters.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.calendarSource===source)));
    const visible = events.filter(e => day ? onDay(e,day) : (e.source==='course'||e.end.slice(0,10)>=today||status==='all'));
    const selected = day || (month===today.slice(0,7) ? today : month+'-01');
    const previousForm = planner.querySelector('form:not([hidden])');
    const draft = previousForm && plannerTerm === term.id && plannerOwner===owner ?
      Object.fromEntries(new FormData(previousForm)) : null;
    const priorBaseline = draft && previousForm.dataset.baseline;
    plannerTerm = term.id; plannerOwner = owner;
    planner.innerHTML = courses.length ? `
      <div class="planner-actions">
        <button class="btn btn-accent" type="button" data-plan="assignment">${UI_ICONS.plus} เพิ่มงาน</button>
        <button class="btn btn-outline" type="button" data-plan="midterm">${UI_ICONS.plus} เพิ่มวันสอบ</button>
      </div>
      <form hidden>
        <input type="hidden" name="editing" value="">
        <h2 data-task-form-title>เพิ่มกำหนดการ</h2>
        <label>รายวิชา<select required name="course">${courses.map(s=>`<option value="${s.id}">${escapeHTML(s.name)}</option>`).join('')}</select></label>
        <label>ประเภท<select name="kind"><option value="assignment">งาน</option><option value="midterm">สอบกลางภาค</option><option value="final">สอบปลายภาค</option></select></label>
        <label>ชื่อรายการ<input name="title" required maxlength="120" placeholder="เช่น ส่งรายงาน"></label>
        <label>วันที่<input type="date" required name="date" min="1900-01-01" max="9999-12-31" value="${selected}"></label>
        <small data-task-form-help>เพิ่มเป็นรายการรอคะแนน น้ำหนัก 0% แก้ไขภายหลังได้</small>
        <div class="planner-actions"><button class="btn btn-outline" type="button" data-cancel>ยกเลิก</button><button class="btn btn-accent" type="submit">บันทึก</button></div>
      </form>` : '<div class="calendar-start-action"><button class="btn btn-accent" type="button" onclick="openCourseCreate()">เพิ่มวิชาแรก</button><small>เพื่อบันทึกงานและวันสอบ</small></div>';
    const form = planner.querySelector('form');
    if (form) {
      const fields = form.elements;
      if (draft) {
        form.hidden = false;
        for (const key of ['course','title','kind','date','editing']) fields[key].value = draft[key] || '';
        if (day && dayChanged && !fields.editing.value) fields.date.value = day;
      }
      const updateFormMode=()=>{
        const editing=!!fields.editing.value;
        fields.course.closest('label').hidden=editing;fields.kind.closest('label').hidden=editing;
        form.querySelector('[data-task-form-title]').textContent=editing?'แก้กำหนดการ':'เพิ่มกำหนดการ';
        form.querySelector('[data-task-form-help]').textContent=editing?'แก้ชื่อและวันที่เท่านั้น คะแนนเดิมไม่เปลี่ยน':'เพิ่มเป็นรายการรอคะแนน น้ำหนัก 0% แก้ไขภายหลังได้';
      };
      updateFormMode();
      form.dataset.baseline = priorBaseline || draftFormState(form);
      form.restoreCalendarDraft = (values,baseline)=>{
        const editing=values.editing?findTask(values.editing):null;
        if(values.editing&&(!editing||JSON.stringify(editing.item)!==baseline))return false;
        if(!courses.some(course=>String(course.id)===String(values.course)))return false;
        form.reset();form.hidden=false;
        if(editing){fields.editing.value=String(editing.item.id);fields.course.value=String(editing.subject.id);fields.kind.value=editing.category.type;fields.title.value=editing.item.name;fields.date.value=editing.item.deadline;}
        else fields.kind.value=values.kind;
        updateFormMode();form.dataset.baseline=draftFormState(form);
        for(const name of ['course','title','kind','date','editing'])fields[name].value=String(values[name]??'');
        fields.title.focus();return true;
      };
      feed.onclick=event=>{
        const action=event.target.closest('[data-task-action]');if(!action)return;
        const record=findTask(action.dataset.taskId);
        if(!record||owner!==dataKey()||term!==getTerm())return;
        const {item,subject,category}=record;
        if(action.dataset.taskAction==='toggle'){
          if(saveTaskChange(item,{completed:!item.completed})){render();(feed.querySelector('[data-task-id="'+item.id+'"]')||statusControl).focus({preventScroll:true});}
        }else if(action.dataset.taskAction==='remove'){
          showConfirm('นำออกจากปฏิทิน?', 'กำหนดส่งจะถูกลบ แต่รายการคะแนนและคะแนนเดิมยังอยู่','warn',()=>{
            if(owner!==dataKey()||term!==getTerm())return;
            if(saveTaskChange(item,{deadline:'',completed:false})){if(fields.editing.value===String(item.id))discardWorkspaceForm(form);render();statusControl.focus({preventScroll:true});}
          },{destructive:true,confirmLabel:'นำออก',cancelLabel:'ยกเลิก'});
        }else{
          const begin=()=>{
            form.reset();form.hidden=false;fields.editing.value=String(item.id);fields.course.value=String(subject.id);
            fields.kind.value=category.type;fields.title.value=item.name;fields.date.value=item.deadline;
            updateFormMode();form.dataset.baseline=draftFormState(form);fields.title.focus();
          };
          if(workspaceFormDirty(form))showConfirm('ทิ้งแบบร่างกำหนดการ?', 'ข้อมูลที่กรอกยังไม่ได้บันทึก','warn',begin,{destructive:true,confirmLabel:'ทิ้งแบบร่าง',cancelLabel:'กรอกต่อ'});else begin();
        }
      };
      planner.querySelectorAll('[data-plan]').forEach(button => button.onclick = () => {
        if(fields.editing.value && !form.hidden){
          const begin=()=>{discardWorkspaceForm(form);fields.editing.value='';updateFormMode();button.click();};
          if(workspaceFormDirty(form))showConfirm('ทิ้งแบบร่างกำหนดการ?', 'ข้อมูลที่กรอกยังไม่ได้บันทึก','warn',begin,{destructive:true,confirmLabel:'ทิ้งแบบร่าง',cancelLabel:'กรอกต่อ'});else begin();return;
        }
        const wasHidden = form.hidden;
        form.hidden = false;
        fields.kind.value = button.dataset.plan;
        if (wasHidden) form.dataset.baseline=draftFormState(form);
        fields.title.placeholder = fields.kind.value==='assignment' ? 'เช่น ส่งรายงาน' : 'เช่น สอบกลางภาค';
        fields.title.focus();
      });
      form.querySelector('[data-cancel]').onclick = () => {
        const cancel = () => { discardWorkspaceForm(form); planner.querySelector('button').focus(); };
        if (!workspaceFormDirty(form)) { cancel(); return; }
        showConfirm('ทิ้งแบบร่างกำหนดการ?', 'ข้อมูลที่กรอกยังไม่ได้บันทึก','warn',cancel,
          {destructive:true,confirmLabel:'ทิ้งแบบร่าง',cancelLabel:'กรอกต่อ'});
      };
      form.onsubmit = event => {
        event.preventDefault();
        if (owner!==dataKey() || term!==getTerm() || currentView!=='calendar' || !form.isConnected) return;
        const subject = courses.find(s=>s.id===Number(fields.course.value));
        const name = fields.title.value.trim(), deadline = fields.date.value;
        if (!name) { fields.title.focus(); return; }
        if (!subject || !isCalendarDate(deadline)) return;
        if(fields.editing.value){
          const record=findTask(fields.editing.value);
          if(!record||!saveTaskChange(record.item,{name,deadline}))return;
          form.hidden=true;board.dataset.day=deadline;board.dataset.month=deadline.slice(0,7);
          renderStudyCalendar();toast('แก้กำหนดการแล้ว');return;
        }
        const type = fields.kind.value;
        const existing = subject.categories.find(c=>c.type===type);
        const category = existing || {id:generateId(),type,name:fields.kind.selectedOptions[0].text,items:[]};
        if (category.items.length>=100 || (!existing && subject.categories.length>=12)) {
          toast('รายการในวิชานี้เต็มแล้ว',true); return;
        }
        const wasQuick = subject.quickMode;
        if (!subject.categories.length) subject.quickMode = true;
        if (!existing) subject.categories.push(category);
        category.items.push({id:generateId(),name,deadline,score:'',maxScore:100,weight:0,locked:true});
        if (!saveData({requireLocal:true})) {
          subject.quickMode = wasQuick;
          category.items.pop();
          if (!existing) subject.categories.pop();
          bustCache();
          toast('บันทึกไม่ได้ กรุณาลองอีกครั้ง',true);
          return;
        }
        form.hidden = true;
        statusControl.value='pending';
        board.dataset.day = deadline;
        board.dataset.month = deadline.slice(0,7);
        filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.calendarSource==='all')));
        renderStudyCalendar();
        feed.scrollIntoView({block:'nearest'});
        const confirmation = document.createElement('p');
        confirmation.className = 'calendar-confirmation';
        confirmation.setAttribute('role','status');
        confirmation.textContent = '✓ เพิ่มกำหนดการแล้ว';
        feed.prepend(confirmation);
        planner.querySelector('button')?.focus({preventScroll:true});
      };
    }
    const taskRow=e=>e.source==='reg'?renderSchedule(e):`<article class="calendar-task">
      <div class="calendar-task-summary"><button class="calendar-complete" type="button" data-task-action="toggle" data-task-id="${e.itemId}" aria-pressed="${e.completed}" aria-label="${e.completed?'ยกเลิกเสร็จแล้ว':'ทำเสร็จ'} ${escapeHTML(e.item)}">${e.completed?'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>':'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>'}</button>
      <button type="button" class="calendar-task-title" data-task-action="edit" data-task-id="${e.itemId}"><strong>${escapeHTML(e.item)}</strong><small>${escapeHTML(e.subj)} · ${dateLabel(e.dl+'T00:00:00+07:00')} · ${e.completed?'เสร็จแล้ว':e.dl<today?'เลยกำหนด':e.dl===today?'วันนี้':'รอทำ'}</small></button>
      <details class="calendar-task-menu"><summary aria-label="คำสั่งเพิ่มเติมสำหรับ ${escapeHTML(e.item)}">⋯</summary><div class="calendar-task-actions">
      <button class="entry-action" type="button" ${document.documentElement.classList.contains('hide-grades')?'disabled':''} data-entry-subject="${e.sId}" data-category="${e.categoryId}" data-item="${e.itemId}">แก้คะแนน</button>
      <button class="entry-action is-danger" type="button" data-task-action="remove" data-task-id="${e.itemId}" aria-label="นำ ${escapeHTML(e.item)} ออกจากปฏิทิน">นำออกจากปฏิทิน</button></div></details></div></article>`;
    feed.innerHTML = '<h2>'+(day ? dateLabel(day+'T00:00:00+07:00',true) : status==='done'?'เสร็จแล้ว':'กำหนดการ')+'</h2>' +
      (visible.length ? day ? visible.map(taskRow).join('') : [
        ['เลยกำหนด',visible.filter(e=>e.source==='course'&&!e.completed&&e.dl<today)],
        ['วันนี้',visible.filter(e=>e.source==='course'&&!e.completed&&e.dl===today||e.source==='reg'&&onDay(e,today))],
        ['เร็ว ๆ นี้',visible.filter(e=>e.source==='course'&&!e.completed&&e.dl>today||e.source==='reg'&&e.start.slice(0,10)>today)],
        ['ที่ผ่านมา',visible.filter(e=>e.source==='reg'&&e.end.slice(0,10)<today)],
        ['เสร็จแล้ว',visible.filter(e=>e.source==='course'&&e.completed)]
      ].filter(([,items])=>items.length).map(([title,items])=>`<section class="calendar-task-group"><h3>${title}</h3>${items.map(taskRow).join('')}</section>`).join('') : !courses.length&&!schedules.length ? '<div class="calendar-empty-copy"><strong>ยังไม่มีกำหนดการ</strong><p>เพิ่มวิชาหรือนำเข้าปฏิทิน REG เพื่อเริ่มต้น</p></div>' : '<p class="dashboard-empty">ไม่มีรายการที่ตรงกับตัวกรอง</p>');
  };
  board.onclick = event => {
    const b = event.target.closest('button');
    if (!b) return;
    const {date,step} = b.dataset;
    if (step) {
      const [y,m] = month.split('-').map(Number);
      month = new Date(Date.UTC(y,m-1+Number(step),1)).toISOString().slice(0,7);
      day = '';
    } else if (date) day = date===day ? '' : date;
    else if (b.hasAttribute('data-clear-day')) day = '';
    else { day=today; month=today.slice(0,7); }
    render();
    board.querySelector(step ? '[data-step="'+step+'"]' : date ? '[data-date="'+date+'"]' : '[data-reset]')?.focus({preventScroll:true});
  };
  board.onchange = event => {
    if (event.target.id !== 'calendar-jump-date' || !isCalendarDate(event.target.value)) return;
    day = event.target.value;
    month = day.slice(0,7);
    render();
    board.querySelector('#calendar-jump-date')?.focus({preventScroll:true});
  };
  filters.onclick = event => {
    const b = event.target.closest('[data-calendar-source]');
    if (b) { source=b.dataset.calendarSource; render(); }
  };
  statusControl.onchange=()=>render();
  render();
};

const renderGpaTrend = (id, chartKey, {tooltip, spanGaps = true, xTick, emptyMessage = 'เมื่อมีผลการเรียน กราฟจะแสดงแนวโน้มที่นี่'} = {}) => {
  const canvas = document.getElementById(id);
  chartInstances[chartKey]?.destroy();
  delete chartInstances[chartKey];
  const terms = chronologicalTerms(appData.terms).filter(term=>term.subjects.length);
  const labels = terms.map(term => regTermKey(term) || term.name);
  const data = terms.map(term => calcTermGPA(term).gpa);
  const values = data.filter(value => value !== null);
  const trendDetails = canvas?.closest('.dashboard-history')?.querySelector('.workspace-trend-values');
  if (trendDetails) {
    trendDetails.hidden = !values.length;
    trendDetails.querySelector('tbody').innerHTML = data.map((value, index) => value === null ? '' :
      `<tr><th scope="row">${escapeHTML(labels[index])}</th><td>${value.toFixed(2)}</td></tr>`).join('');
  }
  if (values.length === 1) {
    renderChartEmptyState(canvas, 'มีผลการเรียน 1 เทอม · เปรียบเทียบแนวโน้มได้เมื่อมี GPA อย่างน้อย 2 เทอม');
    return;
  }
  if (!values.length || typeof Chart !== 'function') {
    renderChartEmptyState(canvas, values.length ? 'โหลดกราฟไม่สำเร็จ' : emptyMessage);
    return;
  }
  renderChartEmptyState(canvas);
  applyChartTheme();
  const min = Math.max(0, Math.min(2.5, Math.floor((Math.min(...values) - .25) * 2) / 2));
  const color = chartCssColor('--chart-accent', '#c29224');
  const textColor = chartCssColor('--ink3', '#656f7b');
  chartInstances[chartKey] = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets: [{ label: 'GPA', data, borderColor: color, pointBackgroundColor: color,
      pointBorderWidth: 0, pointRadius: 4, pointHoverRadius: 6, borderWidth: 2.5, spanGaps, clip: false }] },
    options: { responsive: true, maintainAspectRatio: false,
      layout: { padding: { top: 10, right: 12, bottom: 2, left: 4 } },
      ...(useWideWorkspace && {animation: false}),
      scales: {
        y: { min, max: 4, border: {display:false}, grid: { color: chartCssColor('--chart-grid', '#d6ddce') },
          ticks: { color:textColor, stepSize: .5, maxTicksLimit: 7, callback: value => Number(value).toFixed(1) } },
        x: { border: {display:false}, grid: {display:false}, ticks: { color:textColor, maxRotation:0, ...(xTick ? {callback:xTick} : {}) } }
      },
      plugins: { legend: {display:false}, tooltip: tooltip || chartTooltip(document.documentElement.dataset.theme === 'dark') }
    }
  });
};

const subjectNameCollator = new Intl.Collator('th', { numeric: true, sensitivity: 'base' });
const subjectSortKeys = {
  name: ({ subject }) => subject.name,
  code: ({ subject }) => subject.regCode ? Number(subject.regCode) : null,
  grade: ({ grade }) => grade.gp,
  credits: ({ subject }) => subject.credits
};

const orderSubjectRows = (subjects, order) => {
  const rows = subjects.map(subject => {
    const result = calcSubject(subject);
    return { subject, result, grade: resultGrade(result.score, subject) };
  });
  const [field, direction] = order.split('-');
  if (!Object.hasOwn(subjectSortKeys, field)) return rows;

  const getKey = subjectSortKeys[field];
  const sign = direction === 'desc' ? -1 : 1;
  return rows.sort((a, b) => {
    const first = getKey(a);
    const second = getKey(b);
    // Uncoded courses and results outside the GPA scale stay last in either direction.
    if (first === null || second === null) return Number(first === null) - Number(second === null);
    return sign * (field === 'name' ? subjectNameCollator.compare(first, second) : first - second);
  });
};

const awaitingResult = s => s.quickMode ? !s.quickGrade || ['I','IP'].includes(s.quickGrade) : !isFinalized(s);
const directoryMatches = (subject, query, filter, deadlines) => {
  const text = query.trim().normalize().toLowerCase();
  if (![subject.name, subject.regCode || ''].some(v => v.normalize().toLowerCase().includes(text))) return false;
  if (filter === 'pending') return awaitingResult(subject);
  if (filter === 'due') return deadlines.has(subject.id);
  return true;
};

const subjectSortSelect = document.getElementById('subject-sort');
let subjectSort = storageGet('st_subject_sort') || 'manual';
const setSubjectSort = order => {
  subjectSort = order;
  storageSet('st_subject_sort', order);
};

const directorySearch = document.getElementById('directory-search');
const directoryFilters = document.getElementById('directory-filters');
const directoryEmpty = document.getElementById('directory-empty');
let directoryTerm, reorderError = false, directorySize = 0, directoryFilter = 'all',directoryFormOwner, directoryFormTerm;

const renderSubjectsList = () => {
  const term = getTerm();
  if (directoryTerm !== term || term.subjects.length > directorySize) {
    directoryTerm = term;
    directoryFilter = 'all';
    directorySearch.value = '';
    window.subjectsReorderMode = false;
  }
  const subjects = getSubjects();
  directorySize = subjects.length;
  const isReorderMode = window.subjectsReorderMode || false;
  const gradesHidden = document.documentElement.classList.contains('hide-grades');
  const mount=document.getElementById('directory-create-mount'),owner=dataKey();
  const oldForm=directoryFormOwner===owner&&directoryFormTerm===term.id?mount.querySelector('form'):null;
  const values=oldForm?Object.fromEntries(new FormData(oldForm)):{};
  mount.innerHTML=courseCreateForm('directory-course-form',!isReorderMode&&!!oldForm&&!oldForm.hidden,gradesHidden,values.regCode);
  directoryFormOwner=owner;directoryFormTerm=term.id;
  bindCourseCreate({form:mount.querySelector('form'),toggle:document.getElementById('btn-add-subject'),view:'subjects',term,owner,
    values:{...values,mode:gradesHidden?'':values.mode},baseline:oldForm?.dataset.baseline,onSaved:()=>{directoryFilter='all';directorySearch.value='';}});
  for (const option of subjectSortSelect.querySelectorAll('[data-grade-sort]')) {
    option.disabled = gradesHidden;
    option.hidden = gradesHidden;
  }
  subjectSortSelect.value = isReorderMode || (gradesHidden && subjectSort.startsWith('grade-')) ? 'manual' : subjectSort;
  if (!subjectSortSelect.value) subjectSortSelect.value = 'manual';
  subjectSortSelect.disabled = isReorderMode || subjects.length < 2;

  const grid = document.getElementById('subjects-grid');
  grid.dataset.empty = String(!subjects.length);
  const deadlines = new Map();
  for (const entry of getAllDeadlines().filter(e=>!e.completed)) {
    if (!deadlines.has(entry.sId)) deadlines.set(entry.sId, entry);
  }
  const rows = orderSubjectRows(subjects, subjectSortSelect.value);
  directorySearch.closest('.directory-tools').hidden = directoryFilters.hidden = isReorderMode || !subjects.length;
  if (gradesHidden && directoryFilter === 'pending') directoryFilter = 'all';
  const filterButtons = [...directoryFilters.querySelectorAll('button')];
  for (const b of filterButtons) {
    b.hidden = gradesHidden && b.dataset.filter === 'pending';
    b.onclick = () => { directoryFilter = b.dataset.filter; applyFilters(); };
  }
  const applyFilters = () => {
    const cards = grid.querySelectorAll('.subject-card');
    let count = 0, credits = 0;
    cards.forEach((card,i) => {
      const {subject} = rows[i];
      card.hidden = !isReorderMode && !directoryMatches(subject, directorySearch.value, directoryFilter, deadlines);
      if (!card.hidden) { count++; credits += Number(subject.credits); }
    });
    filterButtons.forEach(b=>b.setAttribute('aria-pressed', String(directoryFilter === b.dataset.filter)));
    directoryEmpty.hidden = !subjects.length || count > 0;
    document.getElementById('directory-count').textContent = isReorderMode ?
      (reorderError ? 'บันทึกลำดับไม่ได้ คืนลำดับเดิมแล้ว' : 'ใช้ลูกศรเลื่อนวิชา · บันทึกทันที') : !subjects.length ? '' :
      (count === subjects.length ? count : count + ' จาก ' + subjects.length) +
      ' วิชา · ' + Number(credits.toFixed(2)) + ' หน่วยกิต';
  };
  directorySearch.oninput = applyFilters;
  directoryEmpty.querySelector('button').onclick = () => {
    directoryFilter = 'all';
    directorySearch.value = '';
    applyFilters();
    directorySearch.focus();
  };
  grid.innerHTML = rows.map(({ subject: s, result: r, grade: g }, idx) => {
    const dragHandle = isReorderMode ? `<span class="course-reorder">
      <button type="button" data-move="-1" aria-label="เลื่อน ${escapeHTML(s.name)} ขึ้น" ${idx === 0 ? 'disabled' : ''}><svg class="audit-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></button>
      <button type="button" data-move="1" aria-label="เลื่อน ${escapeHTML(s.name)} ลง" ${idx === subjects.length - 1 ? 'disabled' : ''}><svg class="audit-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14m-6-6 6 6 6-6"/></svg></button>
    </span>` : '';
    const reorderClass = isReorderMode ? (typeof Sortable==='function'?' is-reordering can-drag':' is-reordering') : '';
    const cardTag = isReorderMode ? 'div' : 'button';
    const clickHandler = isReorderMode ? '' : `type="button" onclick="window.switchView('subject', ${s.id})"`;
    const next = deadlines.get(s.id);
    const hint = next && !isReorderMode ? `<span class="directory-next${next.dl<new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(new Date())?' is-overdue':''}">${next.dl<new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(new Date())?'เลยกำหนด · ':''}${dateLabel(next.dl+'T00:00:00+07:00')} · ${escapeHTML(next.item)}</span>` : '';
    const gradeClass = gradesHidden ? '' : `subject-card-${g.letter.replace('+', 'plus')}`;
    const meta = `${s.regCode ? escapeHTML(s.regCode) + ' · ' : ''}${s.credits} หน่วยกิต${gradesHidden ? '' : courseResultStatusHtml(s, r.score, ' · ') || ' · ยังไม่มีเกรด'}`;
    return `
      <${cardTag} class="bento-card col-4 hoverable subject-card ${gradeClass}${reorderClass}" data-id="${s.id}" style="animation-delay: ${Math.min(idx,5)*0.025}s;" ${clickHandler}>
        ${courseIcon(idx)}
        <span class="subject-list-copy">
          <span class="title-md subject-card-name">${escapeHTML(s.name)}</span>
          <span class="subject-list-meta">${meta}</span>${hint}
        </span>
        <span class="subject-list-meta subject-list-meta-desktop">${meta}</span>
        ${gradesHidden || isReorderMode ? '<span aria-hidden="true"></span>' : `<span class="tag grade-letter ${g.letter}">${g.letter}</span>`}
        ${isReorderMode ? dragHandle : `<span class="course-arrow" aria-hidden="true">${UI_ICONS.chevron}</span>`}
      </${cardTag}>
    `;
  }).join('') || `<div class="workspace-start directory-start"><span class="workspace-start-icon" aria-hidden="true">${UI_ICONS.book}</span><div class="workspace-start-copy"><h2>ยังไม่มีรายวิชา</h2><p>เพิ่มวิชาเองหรือนำเข้าจากระบบทะเบียนเพื่อเริ่มต้น</p><button type="button" class="btn btn-accent" onclick="document.getElementById('btn-add-subject').click()">เพิ่มรายวิชา</button></div></div>`;
  
  applyFilters();
  const saveOrder = next => {
    if (getTerm() !== term || next.length !== subjects.length || new Set(next).size !== subjects.length ||
        next.some(subject=>!subjects.includes(subject))) return false;
    term.subjects = next;
    reorderError = !saveData({requireLocal:true});
    if (!reorderError) return true;
    term.subjects = subjects;
    bustCache();
    return false;
  };

  // จัดการ Sortable
  if (window.sortableInstance) { window.sortableInstance.destroy(); window.sortableInstance = null; }
  
  if (isReorderMode) {
    grid.querySelectorAll('[data-move]').forEach(button => button.onclick = () => {
      const id = Number(button.closest('[data-id]').dataset.id);
      const from = subjects.findIndex(subject => subject.id === id);
      const to = from + Number(button.dataset.move);
      if (from < 0 || to < 0 || to >= subjects.length) return;
      const next = [...subjects];
      [next[from], next[to]] = [next[to], next[from]];
      saveOrder(next);
      renderSubjectsList();
      const buttons = [...grid.querySelectorAll(`[data-id="${id}"] [data-move]:not(:disabled)`)];
      (buttons.find(next => next.dataset.move === button.dataset.move) || buttons[0])?.focus();
    });
  }
  if (isReorderMode && typeof Sortable === 'function') {
    window.sortableInstance = new Sortable(grid, {
      animation: 250, 
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", 
      handle: '.subject-card',
      filter:'button',
      ghostClass: 'sortable-ghost',
      chosenClass: 'sortable-chosen',
      dragClass: 'sortable-drag',
      onEnd: () => {
        const orderIds = [...grid.querySelectorAll('.bento-card[data-id]')].map(el => parseInt(el.dataset.id));
        const byId = new Map(subjects.map(s=>[s.id,s]));
        saveOrder(orderIds.map(id => byId.get(id)));
        renderSubjectsList();
      }
    });
  }
  
  // อัพเดทปุ่ม
  const btnToggle = document.getElementById('btn-toggle-reorder');
  const btnReorder = document.getElementById('btn-reorder-subjects');
  
  if (btnToggle && btnReorder) {
    btnToggle.disabled = subjects.length < 2;
    if (isReorderMode) {
      btnToggle.style.display = 'none';
      btnReorder.style.display = 'inline-flex';
    } else {
      btnToggle.style.display = 'inline-flex';
      btnReorder.style.display = 'none';
    }
  }
};

window.updateCredit = val => { const n=Number(val), s=getSubject(); if(!s)return; if(!Number.isFinite(n)||n<0||n>20){toast('หน่วยกิตต้องอยู่ระหว่าง 0–20',true);renderSubjectDetail();return;} s.credits=n; if(!isDraftSubject())saveData();renderSubjectDetail(); };

const gradeReactions = {
  A: ['a', 'ระดับดีเยี่ยม', 'ผลการเรียนอยู่ในระดับสูงสุด รักษามาตรฐานนี้ไว้'],
  'B+': ['b-plus', 'ระดับดีมาก', 'ใกล้ถึงระดับ A สามารถต่อยอดเพิ่มเติมได้'],
  B: ['b', 'ระดับดี', 'ผลการเรียนมั่นคงในเกณฑ์ที่น่าพอใจ'],
  'C+': ['c-plus', 'ระดับค่อนข้างดี', 'ควรทบทวนหัวข้อสำคัญเพื่อยกระดับคะแนน'],
  C: ['c', 'ระดับพอใช้', 'แนะนำให้เริ่มทบทวนเนื้อหาในส่วนที่ยังไม่มั่นใจ'],
  'D+': ['d-plus', 'ระดับอ่อน', 'วางเป้าหมายย่อยและเพิ่มเวลาทบทวนอย่างสม่ำเสมอ'],
  D: ['d', 'ระดับควรปรับปรุง', 'จัดตารางทบทวนและติดตามงานเก็บคะแนนให้ครบถ้วน'],
  F: ['f', 'ต่ำกว่าเกณฑ์', 'ควรปรึกษาอาจารย์ผู้สอนเพื่อวางแผนปรับปรุงผลการเรียน']
};
const gradeReactionCard = (letter, label, showMessage = false) => {
  const [pose, caption, message] = gradeReactions[letter];
  return `<div class="reaction-inner reaction-${pose}"><div class="reaction-copy"><small>${label}</small><strong>${letter}</strong><span>${caption}</span>${showMessage ? `<p>${message}</p>` : ''}</div><div class="grade-emblem grade-emblem-${pose}" aria-hidden="true"><span class="grade-letter">${letter}</span></div></div>`;
};
const renderGradeReaction = (subject, letter) => {
  const panel = document.getElementById('grade-reaction');
  const hidden = document.documentElement.classList.contains('hide-grades');
  const reaction = isFinalized(subject) && !hidden ? gradeReactions[letter] : null;
  if (!reaction) {
    panel.hidden = true;
    delete panel.dataset.result;
    panel.replaceChildren();
    return;
  }
  panel.hidden = false;
  const key = `${subject.id}:${letter}`;
  if (panel.dataset.result === key) return;
  panel.dataset.result = key;
  panel.innerHTML = gradeReactionCard(letter, isDraftSubject() ? 'ตัวอย่างก่อนบันทึก' : 'เกรดที่บันทึก', true);
};

const showSavedGrade = (subject, letter) => {
  document.getElementById('grade-saved-subtitle').textContent = `${subject.name} · ${termDescription(getTerm())}`;
  document.getElementById('grade-saved-reaction').innerHTML = gradeReactionCard(letter, 'เกรดจริง · บันทึกแล้ว');
  document.getElementById('grade-saved-message').textContent = gradeReactions[letter][2];
  openModal('grade-saved-modal');
};

const renderSubjectDetail = () => {
  const s = getSubject(); if (!s) return;
  
  if (!s.categories || s.categories.length === 0 || !s.categories[0].type) {
    s.categories = [
      { id: generateId(), type: 'assignment', name: 'คะแนนเก็บ', items: [] },
      { id: generateId(), type: 'midterm', name: 'สอบกลางภาค', items: [] },
      { id: generateId(), type: 'final', name: 'สอบปลายภาค', items: [] }
    ];
    if (!isDraftSubject()) saveData();
  }

  document.getElementById('subj-name-input').value = s.name;
  document.getElementById('subj-code-input').value = s.regCode || '';
  const draftMode = isDraftSubject();
  const view = document.getElementById('view-subject');
  view.classList.toggle('subject-is-draft', draftMode);
  view.classList.toggle('subject-draft-open', !draftMode || !!s.entrySelected);
  view.querySelectorAll('[data-entry-mode]').forEach(button => {
    button.setAttribute('aria-pressed', String(!!s.entrySelected && (button.dataset.entryMode === 'grade') === !!s.quickMode));
  });
  document.getElementById('btn-save-subject').style.display = draftMode ? 'inline-flex' : 'none';
  document.getElementById('btn-cancel-subject').hidden = !draftMode;
  document.getElementById('subj-name-input').placeholder = draftMode ? 'เช่น Database Systems' : 'ชื่อวิชา';
  
  const returnView = window.prevView || 'subjects';
  document.getElementById('subject-back-label').textContent =
    {dashboard:'ภาพรวม', subjects:'รายวิชา', targets:'เป้าหมาย', analytics:'วิเคราะห์', calendar:'ปฏิทิน'}[returnView] || 'กลับ';
  document.getElementById('btn-back-subject').onclick = () => window.switchView(returnView);

  const creditChoices = [1, 2, 3, 4];
  document.getElementById('subj-credits-container').innerHTML = `<div class="credit-options">${creditChoices.map(credits =>
    `<button type="button" class="btn btn-outline" aria-pressed="${s.credits === credits}" onclick="updateCredit(${credits})">${credits}</button>`
  ).join('')}<button type="button" class="btn btn-outline" aria-haspopup="dialog" onclick="openCustomCredit()">กำหนดเอง${creditChoices.includes(s.credits) ? '' : ` · ${s.credits}`}</button></div>`;

  const r = calcSubject(s), g = resultGrade(r.score, s);
  const progress = scoreProgress(s);
  const breakdown = document.getElementById('weight-breakdown');
  breakdown.hidden = s.quickMode || document.documentElement.classList.contains('hide-grades');
  breakdown.innerHTML = breakdown.hidden ? '' : weightBreakdown(progress);
  document.getElementById('subject-result-name').textContent = s.name;
  document.getElementById('subject-result-score').textContent = s.quickMode ? 'เกรดรวบยอด' : !progress.assessed ? 'ยังไม่มีคะแนนที่นับ' :
    `ได้ ${scoreLabel(r.score ?? 0)} จาก ${scoreLabel(progress.assessed)} คะแนนที่ประเมินแล้ว`;
  document.getElementById('subject-result-grade').textContent = g.gp == null ? (s.quickMode ? gradeLabel(s.quickGrade) || 'รอผลเกรด' : 'รอคะแนนครบ 100%') :
    `${s.quickMode ? 'เกรดที่บันทึก' : 'เกรดตามเกณฑ์'} ${g.letter}`;
  if (!draftMode) {
    document.getElementById('page-description').textContent = [s.regCode, `${s.credits} หน่วยกิต`, getTerm()?.regTermKey || getTerm()?.name].filter(Boolean).join(' · ');
  }
  renderGradeReaction(s, g.letter);

  const gradeButton = document.getElementById('btn-open-grade');
  gradeButton.textContent = s.quickMode ? 'แก้ไขเกรดรวบยอด' : 'เกรดรวบยอด';
  const addScore = document.getElementById('btn-add-score-direct');
  addScore.hidden = (draftMode && !s.entrySelected) || s.quickMode || document.documentElement.classList.contains('hide-grades');
  addScore.disabled = !s.categories.some(c => c.items.length < 100);
  const categories = document.getElementById('categories-container');
  categories.hidden = !!s.quickMode;
  if (!s.quickMode) renderCategories();
  view.classList.toggle('subject-is-quick', !!s.quickMode);
  const entryCategory = !s.quickMode && s.categories.find(category => category.items.length < 100);
  if (s.quickMode || (!entryCategory && !scoreEditing?.itemId) || currentCourse(scoreEditing) !== s || document.documentElement.classList.contains('hide-grades')) {
    inlineEditor.hidden = true;
  }

  const targetButtons = document.getElementById('final-target-btns');
  if (!targetButtons.childElementCount) {
    targetButtons.innerHTML = GRADES.filter(grade=>grade!=='F').map(grade =>
      `<button type="button" class="btn btn-outline" data-tg="${grade}">${grade}</button>`
    ).join('');
    targetButtons.addEventListener('click', event => {
      const button = event.target.closest('[data-tg]');
      if (!button) return;
      if (document.documentElement.classList.contains('hide-grades')) {
        toast('เปิดการแสดงเกรดในการตั้งค่าก่อนดูเป้าหมายคะแนน', true);
        return;
      }
      setCourseGoal(button.dataset.tg);
      view.querySelector('.subject-exam-card').scrollIntoView({block:'nearest'});
    });
    document.getElementById('plan-final-exam').onclick = () => {
      const subject = getSubject();
      const final = subject?.categories.find(c=>c.type==='final' && c.items.length<100);
      if (!final || subject.quickMode || document.documentElement.classList.contains('hide-grades')) return;
      openScoreEditor(final.id);
      inlineEditor.scrollIntoView({block:'center'});
    };
  }
  updateFinalCalc();
};

window.renderSubjectDetail = renderSubjectDetail;

const scoreLabel = value => Number(value.toFixed(2)).toString();
function finalGoalFor(subject, grade) {
  const earned = calcSubject(subject).score;
  if (subject.quickMode) return {value:'–', label:'คะแนนปลายภาคขั้นต่ำ', note:'เปลี่ยนเป็นโหมดคะแนนย่อยเพื่อคำนวณ'};
  const cutoff = getBoundaries(subject)[grade];
  const needed = Math.max(0, cutoff - (earned ?? 0));
  const finals = subject.categories.filter(category => category.type === 'final')
    .flatMap(category => category.items).filter(item => item.locked && item.score === '' && Number(item.weight) > 0);
  const weight = finals.reduce((sum, item) => sum + Number(item.weight), 0);
  const max = finals.reduce((sum, item) => sum + Number(item.maxScore), 0);
  const context = earned === null ? 'ยังไม่มีคะแนนที่ประกาศและบันทึกไว้' : `มีคะแนนสะสม ${scoreLabel(earned)} คะแนนสุทธิ`;
  const label = 'คะแนนปลายภาคขั้นต่ำ';
  if (needed <= 1e-9) return {value:'0', label, note:`ถึงเกณฑ์เกรด ${grade} แล้ว · ${context}`};
  if (!weight) return {value:'–', label, note:'เพิ่มรายการปลายภาคและเว้นช่องคะแนนไว้เพื่อคำนวณ'};
  if (needed - weight > 1e-9) return {value:'เกินน้ำหนักปลายภาค', label:`เป้าหมายเกรด ${grade}`, note:`ยังขาด ${scoreLabel(needed)} คะแนนสุทธิ · ปลายภาคมีน้ำหนัก ${scoreLabel(weight)}%`};
  const ratio = needed / weight;
  const sameScale = finals.every(item => Math.abs(Number(item.weight) / Number(item.maxScore) - weight / max) < 1e-9);
  const roundedUp = value => scoreLabel(Math.ceil((value - 1e-9) * 100) / 100);
  const value = sameScale ? `${roundedUp(ratio * max)} / ${scoreLabel(max)}` : `${roundedUp(ratio * 100)}%`;
  return {value, label, note:sameScale ? context : `ทำคะแนนราว ${roundedUp(ratio * 100)}% ในแต่ละรายการ · ${context}`,
    headline:sameScale ? `ต้องทำอีก ${roundedUp(ratio * max)} จาก ${scoreLabel(max)} คะแนนปลายภาค` : `ตั้งเป้า ${roundedUp(ratio * 100)}% ในแต่ละรายการปลายภาค`};
}

function setCourseGoal(grade) {
  const subject = getSubject();
  if (!subject || subject.quickMode || isDraftSubject() || document.documentElement.classList.contains('hide-grades')) return;
  const before = subject.goalGrade;
  if(grade==='F' && subject.goalGrade!=='F')return;
  if (grade) subject.goalGrade = grade;
  else delete subject.goalGrade;
  if (!saveData({requireLocal:true})) {
    if (before) subject.goalGrade = before;
    else delete subject.goalGrade;
    toast('บันทึกเป้าหมายไม่ได้ กรุณาลองอีกครั้ง',true);
    return;
  }
  selectedFinalTarget = null;
  updateFinalCalc();
}
function updateFinalCalc() {
  const subject = getSubject();
  if (!subject) return;
  const target = selectedFinalTarget || subject.goalGrade;
  const boundaries = getBoundaries(subject);
  const picker = document.getElementById('final-target-btns');
  for (const button of picker.querySelectorAll('[data-tg]')) {
    button.setAttribute('aria-pressed', String(button.dataset.tg === target));
    button.setAttribute('aria-label',button.dataset.tg + ' ขั้นต่ำ ' + boundaries[button.dataset.tg] + ' คะแนน');
  }
  const goal = target ? finalGoalFor(subject,target) : null;
  const result = document.querySelector('.subject-exam-card');
  const earned = calcSubject(subject).score ?? 0;
  const cutoff = target ? boundaries[target] : 0;
  const gap = Math.max(0,cutoff-earned);
  const preview = selectedFinalTarget && selectedFinalTarget !== subject.goalGrade;
  const clear = document.getElementById('clear-course-goal');
  clear.hidden = !target;
  clear.textContent = preview ? 'ใช้เป็นเป้าหมาย' : 'ล้างเป้าหมาย';
  clear.onclick = () => setCourseGoal(preview ? target : null);
  result.classList.toggle('has-target',!!target);
  document.getElementById('course-goal-progress').textContent = target
    ? (gap > 1e-9 ? 'อีก ' + scoreLabel(Math.ceil((gap-1e-9)*100)/100) + ' คะแนนถึง ' + target : 'ถึงเกณฑ์ ' + target + ' แล้ว')
    : 'อยากได้เกรดเท่าไหร่ในวิชานี้';
  document.getElementById('course-goal-cutoff').textContent = target ? scoreLabel(earned) + ' / ' + cutoff : '';
  result.querySelector('.course-goal-meter span').style.width = (cutoff ? Math.min(100,100*earned/cutoff) : 100) + '%';
  const pending = c => c.items.some(i=>i.locked && i.score==='' && Number(i.weight)>0);
  const pendingFinal = subject.categories.some(c=>c.type==='final' && pending(c));
  const add = document.getElementById('plan-final-exam');
  add.hidden = !target || gap<=1e-9 || pendingFinal || isFinalized(subject) || subject.quickMode || !subject.categories.some(c=>c.type==='final' && c.items.length<100);
  let headline = 'เลือกเกรดด้านบนเพื่อดูคะแนนที่ต้องทำ';
  if (goal) {
    if (gap<=1e-9) headline = 'คะแนนสะสมถึงเกณฑ์ขั้นต่ำแล้ว';
    else if (goal.headline) headline = 'ปลายภาคต้องได้อย่างน้อย ' + goal.value;
    else if (isFinalized(subject)) headline = 'คะแนนครบแล้วและยังไม่ถึงเกณฑ์';
    else headline = goal.note;
  }
  document.getElementById('final-exam-score').textContent = headline;
  document.getElementById('final-exam-info').textContent = [
    goal?.headline && goal.value.endsWith('%') ? 'คิดจากสัดส่วนเดียวกันในแต่ละรายการปลายภาค' : '',
    target && gap>0 && subject.categories.some(c=>c.type!=='final' && pending(c)) ? 'ยังไม่รวมคะแนนย่อยที่รอผล' : '',
    preview ? 'กำลังจำลองเกรดจากแผน GPA' : ''
  ].filter(Boolean).join(' · ');
}

function showFinalGoal(subject, grade) {
  if (!subject || !GRADES.includes(grade)) return;
  if (document.documentElement.classList.contains('hide-grades')) {
    toast('เปิดการแสดงเกรดในการตั้งค่าก่อนดูเป้าหมายคะแนน', true);
    return;
  }
  const goal = finalGoalFor(subject, grade);
  document.getElementById('score-goal-subtitle').textContent = `${subject.name} · เป้าหมาย ${grade}`;
  document.getElementById('score-goal-label').textContent = goal.label;
  document.getElementById('score-goal-value').textContent = goal.value;
  document.getElementById('score-goal-note').textContent = goal.note;
  document.getElementById('score-goal-course').onclick = () => {
    closeModal('score-goal-modal');
    switchView('subject', subject.id);
    selectedFinalTarget = grade;
    updateFinalCalc();
  };
  openModal('score-goal-modal');
}
window.openTargetCourse = (id, grade) => {
  const subject = getSubjects().find(course => course.id === id);
  if (GRADES.includes(grade)) showFinalGoal(subject, grade);
  else if (subject) switchView('subject', id);
};

const weightBreakdown = ({assessed, pending, excluded, allocated, remaining}) => {
  const parts = [
    ['นับแล้ว', assessed, 'scored'], ['รอคะแนน', pending, 'waiting'],
    ['ไม่นับ', excluded, 'excluded'], ['ยังไม่กำหนด', remaining, 'unused']
  ].filter(([,value,key]) => key !== 'excluded' || value > 0);
  return `<div class="weight-total"><strong>น้ำหนักคะแนน</strong><span>กำหนดแล้ว ${scoreLabel(allocated)}%</span></div>
    <div class="weight-track" aria-hidden="true">${parts.map(([,value,key]) =>
      `<span class="weight-${key}" style="width:${Math.min(100,value)}%"></span>`).join('')}</div>
    <div class="weight-key">${parts.map(([label,value,key]) =>
      `<span><i class="weight-${key}" aria-hidden="true"></i>${label} ${scoreLabel(value)}%</span>`).join('')}</div>`;
};

const categoryPoints = category => {
  const {assessed,allocated} = scoreProgress({categories:[category]});
  if (!allocated) return 'ยังไม่กำหนดน้ำหนัก';
  if (!assessed) return 'น้ำหนัก ' + scoreLabel(allocated) + '%';
  const earned = category.items.reduce((sum,item) =>
    item.locked && item.score !== '' ? sum + Number(item.score) / (Number(item.maxScore) || 100) * Number(item.weight || 0) : sum, 0);
  return `ได้ ${scoreLabel(earned ?? 0)} จาก ${scoreLabel(assessed)} คะแนน`;
};

const SCORE_ICONS = {
  assignment: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 16 11-11 4 4L8 20H4zM14 6l4 4"/></svg>',
  midterm: UI_ICONS.book,
  final: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 4h4"/></svg>'
};
const renderCategories = () => {
  const subject = getSubject();
  const container = document.getElementById('categories-container');
  if (container.contains(inlineEditor)) container.before(inlineEditor);
  const expanded = new Map([...container.querySelectorAll('details')].map(section => [section.dataset.cid, section.open]));
  container.innerHTML = subject.categories.map(category => `
    <details class="cat-box" data-cid="${category.id}" data-type="${category.type}"${(expanded.has(String(category.id)) ? expanded.get(String(category.id)) : category.items.length > 0) ? ' open' : ''}>
      <summary class="cat-header">
        <span class="subject-list-icon">${SCORE_ICONS[category.type] || SCORE_ICONS.assignment}</span>
        <span class="cat-title"><strong>${escapeHTML(category.name)}</strong><small><span class="cat-stat-val grade-letter">${categoryPoints(category)}</span> · ${category.items.length} รายการ</small></span>
        ${UI_ICONS.chevron}
      </summary>
      <div class="score-item-list">
        ${category.items.map(item => `<div class="score-item">
          <button type="button" data-score-id="${item.id}">
          <span><strong>${escapeHTML(item.name || 'รายการคะแนน')}</strong>
          <small>${item.deadline ? dateLabel(item.deadline + 'T00:00:00+07:00') : 'ยังไม่มีกำหนดส่ง'} · ${item.locked ? 'น้ำหนัก ' + scoreLabel(Number(item.weight))+'%' : 'ไม่นับคะแนน'}</small></span>
          ${UI_ICONS.chevron}</button>
          ${scoreInput(subject, category, item)}
        </div>`).join('')}
        ${!category.items.length ? '<p class="score-category-empty">ยังไม่มีรายการคะแนน</p>' : ''}
      </div>
    </details>`).join('');
  if (!inlineEditor.hidden && currentCourse(scoreEditing) === subject) placeScoreEditor();
};
document.getElementById('categories-container').addEventListener('click', event => {
  const button = event.target.closest('[data-score-id]');
  if (button) openScoreEditor(Number(button.closest('.cat-box').dataset.cid), Number(button.dataset.scoreId) || null);
});

const scoreForm = document.getElementById('score-editor-form');
const scoreFeedback = document.getElementById('score-editor-feedback');
const scoreDelete = document.getElementById('score-item-delete');
const scoreFields = {
  name:document.getElementById('score-item-name'),
  score:document.getElementById('score-item-earned'),
  maxScore:document.getElementById('score-item-max'),
  weight:document.getElementById('score-item-weight'),
  deadline:document.getElementById('score-item-deadline'),
  locked:document.getElementById('score-item-locked')
};
const courseTermId = () => isDraftSubject() ? subjectDraft.termId : currentTermId;
const captureCourse = (subject = getSubject(), origin = null) => ({
  owner:dataKey(), termId:courseTermId(), subjectId:subject?.id, origin
});
const currentCourse = context => {
  if (!context || dataKey() !== context.owner || courseTermId() !== context.termId) return null;
  if (context.origin) return currentView === context.origin ? getSubjects().find(s => s.id === context.subjectId) : null;
  return getSubject()?.id === context.subjectId ? getSubject() : null;
};
const refreshEntryList = (context, updated = null) => {
  if (context.origin === 'calendar') {
    const board = document.getElementById('study-month');
    if (board.dataset.day && updated?.deadline && isCalendarDate(updated.deadline)) {
      board.dataset.day = updated.deadline; board.dataset.month = updated.deadline.slice(0,7);
    }
    renderStudyCalendar();
  } else renderDashboard();
  const key = context.itemId ? '[data-item="' + context.itemId + '"]' : ':not([data-item])';
  const action = document.querySelector('#view-' + context.origin + ' [data-entry-subject="' + context.subjectId + '"]' + key);
  (action || document.getElementById('page-title')).focus({preventScroll:true});
};
document.addEventListener('keydown', event => {
  if (!event.target.matches('[data-inline-score]')) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    event.target.blur();
  }
  if (event.key === 'Tab') {
    const fields = [...document.querySelectorAll('[data-inline-score]')].filter(field => field.getClientRects().length);
    const next = fields[fields.indexOf(event.target) + (event.shiftKey ? -1 : 1)];
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }
});
document.addEventListener('change', event => {
  const input = event.target;
  if (!input.matches('[data-inline-score]')) return;
  const [subjectId, categoryId, itemId] = input.dataset.inlineScore.split('-').map(Number);
  const subject = currentView === 'subject' ? getSubject() : getSubjects().find(s => s.id === subjectId);
  const item = subject?.categories.find(c => c.id === categoryId)?.items.find(i => i.id === itemId);
  if (!item || subject.id !== subjectId || document.documentElement.classList.contains('hide-grades')) return;
  const previous = item.score;
  const score = input.value === '' ? '' : input.valueAsNumber;
  if (!input.validity.valid) {
    input.value = previous;
    toast('กรอกคะแนนระหว่าง 0 ถึง ' + item.maxScore, true);
    return;
  }
  if (score === previous) return;
  item.score = score;
  bustCache();
  if (!isDraftSubject() && !saveData({requireLocal:true})) {
    item.score = previous;
    bustCache();
    input.value = previous;
    toast('บันทึกไม่ได้ กรุณาลองอีกครั้ง', true);
    return;
  }
  if (!isDraftSubject()) toast(score === '' ? 'บันทึกสถานะรอคะแนนแล้ว' : 'บันทึกคะแนนแล้ว');
  // Let the next control receive focus before replacing the score rows.
  setTimeout(() => {
    if (!input.isConnected || activeModal) return;
    const next = document.activeElement?.dataset.inlineScore;
    renderApp();
    if (next) document.getElementById('categories-container').querySelector('[data-inline-score="' + next + '"]')?.focus({preventScroll:true});
  }, 0);
});

const saveCourseChange = () => {
  bustCache();
  if (isDraftSubject()) return true;
  return saveData();
};
const refreshSubject = (selector) => {
  renderSubjectDetail();
  if (selector) document.querySelector(selector)?.focus({preventScroll:true});
};
const inlineEditor = document.getElementById('inline-score-editor');
const modalScoreBody = scoreForm.parentElement;
const scoreOptions = scoreForm.querySelector('.score-more-options');
let scoreEditing;
const scoreCategory = document.getElementById('score-editor-categories');
const scoreFillWeight = document.getElementById('score-fill-weight');
const scoreDraftState = () => JSON.stringify([scoreCategory.value,...Object.entries(scoreFields).map(([key,input])=>key==='locked'?input.checked:[input.value,input.validity.badInput])]);
let scoreDraftBaseline = null;
const scoreEditorVisible = () => !!scoreEditing && (!inlineEditor.hidden || !document.getElementById('subject-score-editor').hidden || modalStack.some(entry=>entry.modal.id==='subject-score-editor'));
const scoreDraftDirty = () => scoreEditorVisible() && scoreDraftBaseline !== null && scoreDraftState() !== scoreDraftBaseline;
const closeScoreEditor = () => {
  if (!scoreEditing) return;
  scoreDraftBaseline = null;
  if (scoreEditing.origin) closeModal('subject-score-editor');
  else inlineEditor.hidden = true;
};
const confirmDiscardScore = proceed => {
  if (!scoreEditorVisible()) { proceed(); return; }
  if (!scoreDraftDirty()) { closeScoreEditor(); proceed(); return; }
  showConfirm('ทิ้งแบบร่างคะแนน?', 'คะแนนที่แก้ไขยังไม่ได้บันทึก ต้องการทำต่อหรือทิ้งแบบร่างนี้?', 'warn', () => {
    closeScoreEditor(); proceed();
  }, {destructive:true,confirmLabel:'ทิ้งแบบร่าง',cancelLabel:'กรอกต่อ'});
};
window.cancelScoreEditor = () => {
  const trigger = scoreEditing?.trigger;
  confirmDiscardScore(() => {
    if (trigger?.getClientRects().length) trigger.focus({preventScroll:true});
  });
};
document.getElementById('cancel-inline-score').onclick = window.cancelScoreEditor;
const placeScoreEditor = () => {
  const section = document.querySelector(`#categories-container [data-cid="${scoreEditing.categoryId}"]`);
  if (!section) return;
  section.open = true;
  if (!scoreEditing.itemId) {
    document.getElementById('weight-breakdown').before(inlineEditor);
    return;
  }
  const row = section.querySelector(`[data-score-id="${scoreEditing.itemId}"]`)?.closest('.score-item');
  if (row) row.after(inlineEditor);
  else document.getElementById('weight-breakdown').before(inlineEditor);
};
// Keep blank scores pending. Reserve suffixes only within the chosen category.
const automaticScoreName = (category, editingId) => {
  const prefix = safeText(category.name, 115).trim() || 'รายการ';
  const used = new Set(category.items.filter(entry => entry.id !== editingId).map(entry => entry.name.trim()));
  let number = 1;
  while (used.has(prefix + ' ' + number)) number++;
  return prefix + ' ' + number;
};
const previewScoreName = () => {
  const subject = currentCourse(scoreEditing);
  const category = subject?.categories.find(entry => entry.id === Number(scoreForm.elements.category.value));
  if (category) scoreFields.name.placeholder = automaticScoreName(category, scoreEditing.itemId);
};
scoreForm.addEventListener('change', event => {
  if (event.target.name === 'category') { previewScoreName(); updateScorePreview(); }
});
const updateScorePreview = () => {
  const subject = currentCourse(scoreEditing);
  if (!subject) return;
  const {score, maxScore, weight, locked} = scoreFields;
  const editing = subject.categories.find(c=>c.id===scoreEditing.categoryId)?.items.find(i=>i.id===scoreEditing.itemId);
  const {remaining,allocated} = scoreProgress(subject,editing);
  const amount = weight.valueAsNumber;
  const available = Math.max(0,Number(remaining.toFixed(6)));
  scoreFillWeight.textContent = 'ใช้ที่เหลือ ' + scoreLabel(available) + '%';
  scoreFillWeight.disabled = available <= 0 || Math.abs(amount - available) < 1e-6;
  document.getElementById('score-options-status').textContent = [scoreFields.deadline.value ? dateLabel(scoreFields.deadline.value+'T00:00:00+07:00',true) : '', locked.checked ? '' : 'ไม่นับคะแนน'].filter(Boolean).join(' · ');
  const help = document.getElementById('weight-help');
  const tooHeavy = amount + allocated > 100.001;
  const tooHigh = score.valueAsNumber > maxScore.valueAsNumber;
  const invalid = tooHeavy || tooHigh || !weight.validity.valid || !maxScore.validity.valid || !score.validity.valid;
  help.classList.toggle('invalid-score',invalid);
  weight.setAttribute('aria-invalid', String(tooHeavy || !weight.validity.valid));
  score.setAttribute('aria-invalid', String(tooHigh || !score.validity.valid));
  maxScore.setAttribute('aria-invalid', String(!maxScore.validity.valid));
  let message;
  if (!maxScore.validity.valid) message = 'กรอกคะแนนเต็มตั้งแต่ 0.01 ถึง 100,000';
  else if (tooHigh || !score.validity.valid) message = 'กรอกคะแนนตั้งแต่ 0 ถึง ' + maxScore.value;
  else if (tooHeavy || !weight.validity.valid) message = 'กำหนดน้ำหนักรายการนี้ได้ 0–' + scoreLabel(remaining) + '%';
  else if (subject.quickMode) message = 'ใช้เกรดที่บันทึกไว้ · คะแนนย่อยยังไม่เปลี่ยนเกรด';
  else if (!amount) message = 'น้ำหนัก 0% · ไม่มีผลต่อคะแนนรวม';
  else if (!locked.checked) message = 'ไม่นับคะแนน · ยังจองน้ำหนัก ' + scoreLabel(amount) + '%';
  else if (score.value === '') message = 'เว้นว่างเพื่อรอคะแนน · ยังไม่นับเป็นศูนย์';
  else message = `คิดเป็น ${scoreLabel(score.valueAsNumber / maxScore.valueAsNumber * amount)} จาก ${scoreLabel(amount)} คะแนนของวิชา`;
  help.textContent = message;
  if (!invalid) {
    const rest = document.createElement('small');
    rest.textContent = 'หลังบันทึก เหลือน้ำหนักให้กำหนด ' + scoreLabel(Math.max(0,remaining-amount)) + '%';
    help.append(rest);
  }
};
scoreForm.addEventListener('input', () => {
  scoreFeedback.textContent = '';
  updateScorePreview();
});
const openScoreEditor = (categoryId, itemId = null, subject = getSubject(), origin = null, repeat = null) => {
  if (document.documentElement.classList.contains('hide-grades')) {
    toast('เปิดการแสดงเกรดในการตั้งค่าก่อนแก้ไขคะแนน', true);
    return;
  }
  const category = subject?.categories.find(entry => entry.id === categoryId);
  const item = category?.items.find(entry => entry.id === itemId);
  if (!category || (itemId && !item) || (!item && category.items.length>=100)) return;
  if (scoreEditorVisible()) {
    if (currentCourse(scoreEditing)===subject && scoreEditing.categoryId===categoryId && scoreEditing.itemId===itemId && scoreEditing.origin===origin) {
      scoreFields.score.focus({preventScroll:true}); return;
    }
    const trigger = document.activeElement;
    confirmDiscardScore(() => {
      if (trigger?.getClientRects().length) trigger.focus({preventScroll:true});
      openScoreEditor(categoryId,itemId,subject,origin);
    });
    return;
  }
  scoreEditing = { ...captureCourse(subject, origin), categoryId, itemId, baseline:item && JSON.stringify(item), trigger:document.activeElement };
  const {remaining} = scoreProgress(subject);
  const values = item || { name:'', score:'', maxScore:repeat?.maxScore ?? 100, weight:Math.min(repeat?.weight ?? 10,Number(remaining.toFixed(6))), deadline:'', locked:true };
  document.getElementById('score-repeat-option').hidden=!!item;
  document.getElementById('score-repeat-values').checked=!!repeat;
  for (const [key, input] of Object.entries(scoreFields)) {
    if (key === 'locked') input.checked = values[key];
    else input.value = values[key];
  }
  document.getElementById('subject-score-editor-subtitle').textContent = [subject.name || 'รายวิชาใหม่', subject.regCode].filter(Boolean).join(' · ');
  scoreCategory.innerHTML = subject.categories.map(entry =>
    `<option value="${entry.id}"${entry.id === categoryId ? ' selected' : ''}${entry.items.length >= 100 && !(item && entry.id===categoryId) ? ' disabled' : ''}>${escapeHTML(entry.name)}${entry.items.length>=100?' (เต็ม)':''}</option>`
  ).join('');
  document.getElementById('subject-score-editor-title').textContent = item ? 'แก้ไขคะแนน' : 'เพิ่มคะแนน';
  document.getElementById('score-inline-heading').textContent = item ? 'แก้ไขคะแนน' : 'เพิ่มคะแนน';
  previewScoreName();
  scoreOptions.open = !!item?.deadline || item?.locked===false || origin==='calendar';
  scoreDelete.hidden = !item;
  document.getElementById('score-save-next').hidden = !!item;
  scoreFeedback.textContent = '';
  updateScorePreview();
  scoreDraftBaseline = scoreDraftState();
  scoreFields.score.toggleAttribute('data-initial-focus', !item);
  if (origin) {
    inlineEditor.hidden = true;
    modalScoreBody.append(scoreForm);
    openModal('subject-score-editor');
    return;
  }
  inlineEditor.append(scoreForm);
  placeScoreEditor();
  inlineEditor.hidden = false;
  inlineEditor.classList.toggle('adding-score', !item);
  inlineEditor.scrollIntoView({block:'start',behavior:'instant'});
  scoreFields.score.focus({preventScroll:true});
  scoreFields.score.select();
};
scoreFillWeight.addEventListener('click', () => {
  const subject = currentCourse(scoreEditing);
  if (!subject) return;
  const item = subject.categories.find(c=>c.id===scoreEditing.categoryId)?.items.find(i=>i.id===scoreEditing.itemId);
  scoreFields.weight.value = String(Math.max(0, Number(scoreProgress(subject,item).remaining.toFixed(6))));
  scoreFields.weight.dispatchEvent(new Event('input',{bubbles:true}));
  scoreFields.weight.focus({preventScroll:true});
});
scoreForm.addEventListener('submit', event => {
  event.preventDefault();
  const subject = currentCourse(scoreEditing);
  if (!subject) { scoreFeedback.textContent = 'รายวิชาเปลี่ยนไป กรุณาเปิดแบบฟอร์มใหม่'; return; }
  const origin = subject.categories.find(category => category.id === scoreEditing.categoryId);
  const item = origin?.items.find(entry => entry.id === scoreEditing.itemId);
  if (scoreEditing.itemId && (!item || JSON.stringify(item) !== scoreEditing.baseline)) {
    scoreFeedback.textContent = 'รายการมีการเปลี่ยนแปลง กรุณาเปิดแก้ไขใหม่';
    return;
  }
  const destination = subject.categories.find(category => category.id === Number(scoreForm.elements.category.value));
  if (!destination) { scoreFeedback.textContent = 'เลือกหมวดคะแนนก่อนบันทึก'; return; }
  if ((!item || destination !== origin) && destination.items.length >= 100) {
    scoreFeedback.textContent = 'หมวดหนึ่งรองรับไม่เกิน 100 รายการ';
    return;
  }
  const name = safeText(scoreFields.name.value,120).trim();
  const score = scoreFields.score.value === '' ? '' : scoreFields.score.valueAsNumber;
  const maxScore = scoreFields.maxScore.valueAsNumber;
  const weight = scoreFields.weight.valueAsNumber;
  const {allocated:rest} = scoreProgress(subject,item);
  if (score !== '' && score > maxScore) { scoreFeedback.textContent = 'คะแนนที่ได้ต้องไม่เกินคะแนนเต็ม'; scoreFields.score.focus(); return; }
  if (rest + weight > 100.001) { scoreFeedback.textContent = 'น้ำหนักคะแนนรวมต้องไม่เกิน 100%'; scoreFields.weight.focus(); return; }
  const previousItems = subject.categories.map(c=>c.items.slice());
  const previousItem = item && {...item};
  const updated = {id:item?.id || generateId(), name: name || automaticScoreName(destination, item?.id), score, maxScore, weight, locked:scoreFields.locked.checked, deadline:scoreFields.deadline.value, ...(item?.completed===true ? {completed:true} : {})};
  if (item && origin === destination) Object.assign(item, updated);
  else {
    if (item) origin.items = origin.items.filter(entry => entry !== item);
    destination.items.push(updated);
  }
  if (isDraftSubject()) {
    subject.entrySelected = true;
    subject.quickMode = false;
  }
  const saved = isDraftSubject() ? saveCourseChange() : saveData({requireLocal:true});
  if (!saved) {
    if (item) Object.assign(item, previousItem);
    subject.categories.forEach((c,i)=>{ c.items = previousItems[i]; });
    bustCache();
    scoreFeedback.textContent = 'บันทึกไม่ได้ ข้อมูลยังอยู่ในฟอร์ม กรุณาลองอีกครั้ง';
    return;
  }
  if(!isDraftSubject())lastScoreCourse={owner:dataKey(),termId:currentTermId,subjectId:subject.id};
  const addNext = !item && event.submitter?.id === 'score-save-next';
  const repeat=addNext && document.getElementById('score-repeat-values').checked ? {maxScore,weight} : null;
  const nextOrigin = scoreEditing.origin;
  const saveMessage = score === '' ? 'บันทึก ' + updated.name + ' ไว้รอคะแนนแล้ว' : 'บันทึกคะแนนแล้ว';
  closeScoreEditor();
  if (scoreEditing.origin) {
    refreshEntryList(scoreEditing, updated);
    if (saved) toast(saveMessage);
    if (addNext) {
      const nextCategory = destination.items.length<100 ? destination : subject.categories.find(c=>c.items.length<100);
      if (nextCategory) openScoreEditor(nextCategory.id,null,subject,nextOrigin,repeat);
    }
    return;
  }
  renderSubjectDetail();
  const section = document.querySelector(`#categories-container [data-cid="${destination.id}"]`);
  if (section) {
    section.open = true;
    section.querySelector(`[data-score-id="${updated.id}"]`)?.focus({preventScroll:true});
  }
  if (isDraftSubject()) updateDraftFeedback('เพิ่มคะแนนในแบบร่างแล้ว กดบันทึกรายวิชาเพื่อเก็บข้อมูล');
  else if (saved) toast(saveMessage);
  if (addNext) {
    const nextCategory = destination.items.length<100 ? destination : subject.categories.find(c=>c.items.length<100);
    if (nextCategory) openScoreEditor(nextCategory.id,null,subject,null,repeat);
  }
});
scoreDelete.addEventListener('click', () => {
  const editing = scoreEditing;
  showConfirm('ลบรายการคะแนน', 'ต้องการลบรายการนี้ออกจากวิชาหรือไม่?', 'delete', () => {
    const subject = currentCourse(editing);
    const category = subject?.categories.find(entry => entry.id === editing.categoryId);
    const index = category?.items.findIndex(item => item.id === editing.itemId) ?? -1;
    if (index < 0 || JSON.stringify(category.items[index]) !== editing.baseline) {
      scoreFeedback.textContent = 'รายการมีการเปลี่ยนแปลง กรุณาเปิดแก้ไขใหม่';
      return;
    }
    const [removed] = category.items.splice(index,1);
    if (!isDraftSubject() && !saveData({requireLocal:true})) {
      category.items.splice(index,0,removed);
      bustCache();
      scoreFeedback.textContent = 'ลบไม่ได้ รายการเดิมยังอยู่ กรุณาลองใหม่';
      toast(scoreFeedback.textContent,true);
      return;
    }
    bustCache();
    closeScoreEditor();
    if (editing.origin) return refreshEntryList(editing);
    refreshSubject(`#categories-container [data-cid="${category.id}"] summary`);
  });
});

const gradeEditor = document.getElementById('subject-grade-editor');
const gradeCommit = document.getElementById('btn-commit-grade');
const gradeMode = document.getElementById('quick-toggle');
let gradeEditing;
let selectedGrade;
const renderGradeEditor = () => {
  gradeEditor.querySelectorAll('[data-grade]').forEach(button => {
    const selected = gradeMode.checked && button.dataset.grade === selectedGrade;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  const canSave = gradeMode.checked ? !!selectedGrade : true;
  const preview = document.getElementById('grade-editor-reaction');
  preview.hidden = false;
  preview.textContent = !gradeMode.checked ? 'กลับไปใช้คะแนนย่อยที่บันทึกไว้'
    : !selectedGrade ? 'เลือกเกรดที่ประกาศแล้ว'
    : selectedGrade === 'W' ? 'ถอนรายวิชา · ไม่นำมาคิด GPA'
    : Number.isFinite(GP[selectedGrade]) ? gradeReactions[selectedGrade][1] + ' · GP ' + GP[selectedGrade].toFixed(2)
    : gradeLabel(selectedGrade) + ' · ไม่นำมาคิด GPA';
  gradeCommit.disabled = !canSave;
  gradeCommit.textContent = gradeMode.checked ? `บันทึกเกรด${selectedGrade ? ' ' + selectedGrade : ''}` : 'ใช้คะแนนย่อย';
};
const openGradeEditor = (subject = getSubject(), origin = null) => {
  if (!subject) return;
  if (document.documentElement.classList.contains('hide-grades')) { toast('เปิดการแสดงเกรดในการตั้งค่าก่อนแก้ไข', true); return; }
  gradeEditing = captureCourse(subject, origin);
  selectedGrade = subject.quickMode ? subject.quickGrade : null;
  gradeMode.checked = true;
  document.getElementById('subject-grade-editor-subtitle').textContent = subject.name || 'รายวิชาใหม่';
  gradeEditor.querySelector('details').open = selectedGrade === 'W';
  document.getElementById('qg-btns-container').innerHTML = ENTRY_GRADES.map(letter =>
    `<button type="button" class="qg-btn" data-grade="${letter}" aria-pressed="false">${gradeLabel(letter)}</button>`).join('');
  renderGradeEditor();
  openModal('subject-grade-editor');
};
gradeEditor.addEventListener('click', event => {
  const button = event.target.closest('button[data-grade]');
  if (!button) return;
  gradeMode.checked = true;
  selectedGrade = button.dataset.grade;
  renderGradeEditor();
});
gradeMode.addEventListener('change', renderGradeEditor);
gradeCommit.addEventListener('click', () => {
  const subject = currentCourse(gradeEditing);
  if (!subject) { toast('รายวิชาเปลี่ยนไป กรุณาเปิดแบบฟอร์มใหม่',true); return; }
  if (document.documentElement.classList.contains('hide-grades')) { closeModal('subject-grade-editor'); return; }
  if (gradeMode.checked && !selectedGrade) return;
  const previous = {quickMode:subject.quickMode,quickGrade:subject.quickGrade};
  subject.quickMode = gradeMode.checked;
  if (gradeMode.checked) subject.quickGrade = selectedGrade;
  if (isDraftSubject()) subject.entrySelected = true;
  bustCache();
  const saved = isDraftSubject() || saveData({requireLocal:true});
  if (!saved) {
    Object.assign(subject,previous);
    bustCache();
    toast('บันทึกเกรดไม่ได้ กรุณาลองอีกครั้ง',true);
    return;
  }
  closeModal('subject-grade-editor');
  if (gradeEditing.origin) {
    refreshEntryList(gradeEditing);
    if (saved) toast(subject.quickMode ? 'บันทึกเกรดแล้ว' : 'เปลี่ยนเป็นโหมดคะแนนย่อยแล้ว');
    return;
  }
  refreshSubject('#btn-open-grade');
  if (isDraftSubject()) updateDraftFeedback(subject.quickMode
    ? `เลือกเกรด ${selectedGrade} แล้ว กดบันทึกรายวิชาเพื่อเก็บข้อมูล`
    : 'เลือกใช้คะแนนย่อยแล้ว');
  if (!isDraftSubject() && saved) {
    if (subject.quickMode && gradeReactions[selectedGrade]) showSavedGrade(subject, selectedGrade);
    else toast(subject.quickMode ? 'บันทึกเกรดแล้ว' : 'เปลี่ยนเป็นโหมดคะแนนย่อยแล้ว');
  }
});
document.getElementById('btn-open-grade').addEventListener('click', () => openGradeEditor());
document.getElementById('btn-add-score-direct').addEventListener('click', () => {
  const subject = getSubject();
  const category = !subject?.quickMode && subject?.categories.find(c => c.items.length < 100);
  if (category) openScoreEditor(category.id);
});
document.getElementById('main-wrap').addEventListener('click', event => {
  const action = event.target.closest('[data-entry-subject]');
  if (!action || !['dashboard','calendar'].includes(currentView)) return;
  const subject = getSubjects().find(s => s.id === Number(action.dataset.entrySubject));
  if (!subject) return;
  if (action.dataset.item) {
    openScoreEditor(Number(action.dataset.category), Number(action.dataset.item), subject, currentView);
  } else if (subject.quickMode || !subject.categories.length) {
    openGradeEditor(subject, currentView);
  } else {
    const category = subject.categories.find(entry=>entry.items.length<100);
    if (category) openScoreEditor(category.id, null, subject, currentView);
    else toast('หมวดคะแนนในวิชานี้เต็มแล้ว',true);
  }
});
document.getElementById('btn-revise-saved-grade').addEventListener('click', () => {
  closeModal('grade-saved-modal');
  openGradeEditor();
});

const noteInput = document.getElementById('subj-note');
const creditInput = document.getElementById('credit-editor-value');
let noteEditing, creditEditing;
document.getElementById('btn-subject-note').addEventListener('click', () => {
  const subject = getSubject();
  if (!subject) return;
  noteEditing = {...captureCourse(),baseline:subject.note || ''};
  noteInput.value = noteEditing.baseline;
  document.getElementById('subject-note-editor-subtitle').textContent = subject.name || 'รายวิชาใหม่';
  openModal('subject-note-editor');
});
document.getElementById('note-editor-form').addEventListener('submit', event => {
  event.preventDefault();
  const subject = currentCourse(noteEditing);
  if (!subject || (subject.note||'') !== noteEditing.baseline) { toast('ข้อมูลโน้ตเปลี่ยนไป กรุณาคัดลอกข้อความก่อนเปิดใหม่',true); return; }
  const previous = subject.note;
  subject.note = safeText(noteInput.value,2000);
  const saved = isDraftSubject() ? saveCourseChange() : saveData({requireLocal:true});
  if (!saved) { subject.note = previous; bustCache(); toast('บันทึกโน้ตไม่ได้ กรุณาลองใหม่',true); return; }
  closeModal('subject-note-editor');
  if (saved && !isDraftSubject()) toast('บันทึกโน้ตแล้ว');
});
window.openCustomCredit = () => {
  const subject = getSubject();
  if (!subject) return;
  creditEditing = captureCourse();
  creditInput.value = subject.credits;
  openModal('subject-credit-editor');
};
document.getElementById('credit-editor-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!currentCourse(creditEditing)) { toast('รายวิชาเปลี่ยนไป กรุณาเปิดแบบฟอร์มใหม่',true); return; }
  closeModal('subject-credit-editor');
  window.updateCredit(creditInput.valueAsNumber);
});

const courseEditForm = document.getElementById('subject-edit-form');
const courseEditName = document.getElementById('subject-edit-name');
const courseEditCode = document.getElementById('subject-edit-code');
const courseEditCredits = document.getElementById('subject-edit-credits');
const courseEditFeedback = document.getElementById('subject-edit-feedback');
const courseMetadata = ({ name, regCode, credits }) => ({name, regCode:regCode || '', credits});
let courseEditing;

document.getElementById('btn-edit-subject').addEventListener('click', () => {
  const subject = getSubject();
  if (!subject || isDraftSubject()) return;
  const baseline = courseMetadata(subject);
  courseEditing = {...captureCourse(), baseline};
  courseEditName.value = baseline.name;
  courseEditCode.value = baseline.regCode;
  courseEditCredits.value = baseline.credits;
  courseEditFeedback.textContent = '';
  document.getElementById('subject-edit-term').textContent = termDescription(getTerm());
  document.getElementById('subject-edit-scale-status').textContent = subject.customBoundaries ? 'ใช้เกณฑ์ของวิชานี้' : 'ใช้เกณฑ์มาตรฐาน';
  openModal('subject-edit-modal');
});
courseEditForm.addEventListener('submit', event => {
  event.preventDefault();
  const subject = currentCourse(courseEditing);
  if (!subject || JSON.stringify(courseMetadata(subject)) !== JSON.stringify(courseEditing.baseline)) {
    courseEditFeedback.textContent = 'ข้อมูลวิชานี้เปลี่ยนระหว่างแก้ไข กรุณากลับไปเปิดฟอร์มใหม่';
    return;
  }
  const name = safeText(courseEditName.value, 120);
  if (!name) {
    courseEditFeedback.textContent = 'กรุณากรอกชื่อวิชา';
    courseEditName.focus();
    return;
  }
  Object.assign(subject, {name, regCode:courseEditCode.value, credits:courseEditCredits.valueAsNumber});
  if (!saveData({requireLocal:true})) {
    Object.assign(subject, courseEditing.baseline); bustCache();
    courseEditFeedback.textContent = 'บันทึกข้อมูลไม่ได้ กรุณาลองอีกครั้ง';
    return;
  }
  closeModal('subject-edit-modal');
  renderSubjectDetail();
  toast('บันทึกข้อมูลรายวิชาแล้ว');
});
for (const field of [courseEditCode, document.getElementById('subj-code-input')]) {
  field.addEventListener('input', () => {
    field.value = field.value.replace(/[^0-9]/g, '').slice(0, 12);
    if (field.id === 'subj-code-input' && isDraftSubject()) subjectDraft.regCode = field.value;
  });
}
document.getElementById('subj-name-input').addEventListener('input', event => {
  if (isDraftSubject()) subjectDraft.name = safeText(event.target.value, 120);
});
const draftFeedback = document.getElementById('subject-draft-feedback');
function updateDraftFeedback(message = '', error = false) {
  draftFeedback.textContent = message;
  draftFeedback.classList.toggle('draft-error', error);
}
document.querySelectorAll('[data-entry-mode]').forEach(button => button.addEventListener('click', () => {
  if (!isDraftSubject()) return;
  if (button.dataset.entryMode === 'grade') { openGradeEditor(); return; }
  subjectDraft.entrySelected = true;
  subjectDraft.quickMode = false;
  renderSubjectDetail();
  openScoreEditor(subjectDraft.categories[0].id);
}));

const saveSubjectButton = document.getElementById('btn-save-subject');
const draftName = document.getElementById('subj-name-input');
const draftCode = document.getElementById('subj-code-input');
for (const field of [draftName, draftCode]) {
  field.addEventListener('input', () => {
    field.removeAttribute('aria-invalid');
    if (draftFeedback.classList.contains('draft-error')) updateDraftFeedback();
  });
  field.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !isDraftSubject()) return;
    event.preventDefault();
    saveSubjectButton.click();
  });
}
saveSubjectButton.addEventListener('click', () => {
  if (!isDraftSubject()) return;
  if (scoreDraftDirty()) {
    updateDraftFeedback('บันทึกหรือยกเลิกรายการคะแนนที่กำลังกรอกก่อน',true);
    inlineEditor.scrollIntoView({block:'start',behavior:'instant'});
    scoreForm.querySelector('.score-commit').focus({preventScroll:true});
    return;
  }
  if (scoreEditorVisible()) closeScoreEditor();
  const name = safeText(draftName.value, 120);
  const invalidField = !name ? draftName : draftCode.value && !/^\d{6,12}$/.test(draftCode.value) ? draftCode : null;
  if (invalidField) {
    updateDraftFeedback(invalidField === draftName ? 'กรุณากรอกชื่อวิชา' : 'รหัสวิชาต้องมีตัวเลข 6–12 หลัก', true);
    invalidField.setAttribute('aria-invalid', 'true');
    invalidField.focus();
    return;
  }
  const term = appData.terms.find(entry => entry.id === subjectDraft.termId);
  if (!term || term.subjects.length >= 500) {
    updateDraftFeedback(term ? 'เทอมหนึ่งรองรับไม่เกิน 500 วิชา' : 'เทอมของแบบร่างถูกลบแล้ว กรุณาคัดลอกข้อมูลก่อนออกจากหน้านี้', true);
    return;
  }
  if(courseCodeExists(term,draftCode.value)){updateDraftFeedback('รหัสวิชานี้มีอยู่ในเทอมแล้ว',true);draftCode.focus();return;}
  const saved = normalizeSubject({...subjectDraft, name, regCode:draftCode.value});
  const priorTerm = currentTermId;
  const priorSelection = appData.currentTermId;
  currentTermId = term.id;
  term.subjects.push(saved);
  if (!saveData({requireLocal:true})) {
    term.subjects.pop();
    currentTermId = priorTerm;
    appData.currentTermId = priorSelection;
    updateDraftFeedback('บันทึกในเครื่องไม่สำเร็จ แบบร่างยังอยู่ในหน้านี้ กรุณาลองอีกครั้ง', true);
    return;
  }
  subjectDraft = null;
  switchView('subject', saved.id);
  const letter = scoreToGrade(calcSubject(saved).score, saved).letter;
  if (isFinalized(saved) && gradeReactions[letter] && !document.documentElement.classList.contains('hide-grades')) showSavedGrade(saved, letter);
  else toast('บันทึกวิชาแล้ว');
});

document.getElementById('btn-cancel-subject')?.addEventListener('click', () => window.switchView(window.prevView || 'subjects'));

document.getElementById('btn-del-subject')?.addEventListener('click', () => {
  const subject = currentCourse(courseEditing);
  if (!subject) return;
  showConfirm('ลบวิชา', `ลบวิชา "${subject.name}" หรือไม่?`, 'delete', () => {
    if (!currentCourse(courseEditing)) return;
    const term = getTerm(), previous = term.subjects;
    term.subjects = previous.filter(s => s.id !== subject.id);
    if (!saveData({requireLocal:true})) {
      term.subjects = previous; bustCache();
      toast('ลบไม่ได้ รายวิชาเดิมยังอยู่ กรุณาลองใหม่',true); return;
    }
    currentSubjId = null;
    closeModal('subject-edit-modal');
    switchView('subjects');
    toast('ลบวิชาเรียบร้อย');
  });
});
document.getElementById('btn-dup-subject')?.addEventListener('click', () => {
  const s = currentCourse(courseEditing); if(!s) return;
  if (getSubjects().length >= 500) { toast('เทอมหนึ่งรองรับไม่เกิน 500 วิชา', true); return; }
  const copy = JSON.parse(JSON.stringify(s));
  copy.id = generateId(); copy.name = safeText(s.name + ' (สำเนา)',120); copy.quickGrade = null; copy.regCode = ''; copy.regStatus = '';
  copy.categories.forEach(c => { c.id = generateId(); c.items.forEach(i => { i.id = generateId(); i.score = ''; delete i.completed; }); });
  const subjects = getSubjects();
  subjects.push(copy);
  if (!saveData({requireLocal:true})) { subjects.pop(); bustCache(); toast('คัดลอกไม่ได้ กรุณาลองใหม่',true); return; }
  closeModal('subject-edit-modal'); switchView('subject',copy.id); toast('คัดลอกวิชาเรียบร้อย');
});
const newCourseCategories = () => [{ id: generateId(), type: 'assignment', name: 'คะแนนเก็บ', items: [] }, { id: generateId(), type: 'midterm', name: 'สอบกลางภาค', items: [] }, { id: generateId(), type: 'final', name: 'สอบปลายภาค', items: [] }];
window.startSubjectDraft = (seed = {}) => {
  if (subjectDraft) return;
  if (scoreEditorVisible() || workspaceFormDirty(openWorkspaceForm())) { confirmWorkspaceLeave(()=>window.startSubjectDraft(seed)); return; }
  const id = generateId();
  updateDraftFeedback();
  draftName.removeAttribute('aria-invalid');
  draftCode.removeAttribute('aria-invalid');
  subjectDraft = { id, termId: getTerm().id, name: '', credits: 3, status: 'draft', categories: newCourseCategories(), note: '', quickMode: false, quickGrade: null,...seed,entrySelected:!!seed.quickMode };
  switchView('subject', id);
  requestAnimationFrame(() => { if (subjectDraft?.id === id && currentView === 'subject') draftName.focus(); });
};
window.openCourseCreate = () => {
  const proceed=()=>{
    if(currentView!=='dashboard'&&currentView!=='subjects')switchView('subjects');
    const form=document.getElementById(currentView==='dashboard'?'fast-course':'directory-course-form');
    if(form?.hidden)document.getElementById(currentView==='dashboard'?'toggle-course':'btn-add-subject')?.click();
    form?.elements.course.focus();
  };
  if(['dashboard','subjects'].includes(currentView)&&openWorkspaceForm()?.classList.contains('course-create-form')){openWorkspaceForm().elements.course.focus();return;}
  if(hasWorkspaceDraft())confirmWorkspaceLeave(proceed);else proceed();
};

subjectSortSelect.addEventListener('change', () => {
  setSubjectSort(subjectSortSelect.value);
  renderSubjectsList();
});

document.getElementById('btn-toggle-reorder')?.addEventListener('click', () => confirmWorkspaceLeave(async () => {
  setSubjectSort('manual');
  reorderError = false;
  window.subjectsReorderMode = true;
  renderSubjectsList();
  document.getElementById('btn-reorder-subjects').focus();
  try {
    await FEATURE_LIBRARIES.sortable();
    if (currentView === 'subjects' && window.subjectsReorderMode) renderSubjectsList();
  } catch {
    // The up/down controls remain available offline and with a keyboard.
  }
}));

document.getElementById('btn-reorder-subjects')?.addEventListener('click', () => {
  window.subjectsReorderMode = false;
  renderSubjectsList();
  document.getElementById('btn-toggle-reorder').focus();

});

let targetRangeOwner = null, targetRangeTerm = null;
const mapGPtoLetter = gp => [...GRADES].reverse().find(g => GP[g] + 1e-9 >= gp) || 'A';
// Forecast locks persist with their term, separate from actual grades.
let goalScope = 'term', goalOwner = null;

const excludedFromGpa = s => s.quickMode && s.quickGrade && !Number.isFinite(GP[s.quickGrade]) && !['I','IP'].includes(s.quickGrade);
const availableScenarioGrades = s => {
  if (s.quickMode) return GRADES;
  const progress=scoreProgress(s);
  if (progress.allocated > 100.01) return GRADES; // malformed allocations cannot reliably constrain a scenario
  const earned=calcSubject(s).score ?? 0;
  const low=scoreToGrade(earned,s).gp, high=scoreToGrade(Math.min(100,earned+100-progress.assessed),s).gp;
  return GRADES.filter(g=>GP[g]>=low && GP[g]<=high);
};
// Shared planning calculation for Goals and the read-only Assistant.
const computeGoalPlan = (scope,requestedGoal) => {
  const subjects=getSubjects();
  const currentTarget = requestedGoal ?? (scope==='cum' ? appData.gpaxTarget ?? appData.gpaTarget ?? 3 : termGoal(getTerm()));
  const locks = getTerm().forecastGrades || {};
  const finished=calcTermGPA(getTerm());
  let fixedCredits=finished.credits, fixedPoints=(finished.gpa ?? 0)*fixedCredits;
  if(scope==='cum') for(const term of appData.terms) if(term.id!==currentTermId){
    const result=calcTermGPA(term);fixedCredits+=result.credits;fixedPoints+=(result.gpa ?? 0)*result.credits;
  }
  const rem=subjects.filter(s=>!excludedFromGpa(s)&&!isFinalized(s)&&s.credits>0);
  const remCr=rem.reduce((n,s)=>n+s.credits,0);
  const rows=rem.map(s=>({id:s.id,credits:s.credits,allowed:availableScenarioGrades(s),lock:locks[s.id]}));
  const result=buildGpaPlans({fixedCredits,fixedPoints,courses:rows,goal:currentTarget,gradePoints:GP});
  return {currentTarget,locks,fixedCredits,fixedPoints,rem,remCr,rows,result};
};
const renderTargetView = () => {
  const subjects = getSubjects();
  const targetSummary = document.getElementById('target-summary-box');
  if (goalOwner !== dataKey()) { goalScope='term'; goalOwner=dataKey(); }
  if (document.documentElement.classList.contains('hide-grades')) {
    targetSummary.innerHTML = privacyNotice;
    document.getElementById('target-list-container').innerHTML = '';
    return;
  }
  targetRangeOwner = dataKey(); targetRangeTerm = currentTermId;
  const {currentTarget,locks,fixedCredits,fixedPoints,rem,remCr,rows,result}=computeGoalPlan(goalScope);
  const hasSubjects=subjects.length>0;
  const hasUnassessed=subjects.some(s=>!isFinalized(s)&&!excludedFromGpa(s));
  const format=x=>x===null?'–':x.toFixed(2);
  const delta=x=> (x-currentTarget>=-1e-8?'+':'−')+Math.abs(x-currentTarget).toFixed(2);
  const goalCopy = !result.credits ? (hasSubjects?'ไม่มีหน่วยกิตที่ใช้คำนวณเหลือ':'ยังไม่มีวิชาในเทอมนี้') :
    !rem.length ? (hasUnassessed?'ไม่มีหน่วยกิตที่ใช้คำนวณเหลือ':'ประเมินครบทุกวิชาแล้ว')+' · '+(result.feasible?'ถึงเป้า':'ไม่ถึงเป้า') :
    result.feasible ? 'มีแผนที่ถึงเป้า' : 'ยังไม่ถึงเป้าตามเงื่อนไข';
  document.getElementById('page-description').textContent = termDescription(getTerm());
  const hasAnySubjects = appData.terms.some(t => t.subjects.length > 0);
  targetSummary.innerHTML = !hasSubjects&&!fixedCredits ? `<div class="workspace-start goal-start"><span class="workspace-start-icon" aria-hidden="true">${UI_ICONS.book}</span><div class="workspace-start-copy"><h2>ยังไม่มีวิชาในเทอมนี้</h2><p>เพิ่มรายวิชาเพื่อคำนวณแผนเกรดที่ถึงเป้าหมาย</p><div class="workspace-start-actions"><button class="btn btn-accent" type="button" onclick="openCourseCreate()">เพิ่มวิชาแรก</button><button class="btn btn-outline" type="button" onclick="openBuuImport()">เชื่อมต่อ BUU REG</button></div>${hasAnySubjects ? `<div class="planner-scope empty-scope" role="group" aria-label="ประเภทเป้าหมาย"><button type="button" data-goal-scope="term" aria-pressed="${goalScope==='term'}">GPA เทอมนี้</button><button type="button" data-goal-scope="cum" aria-pressed="${goalScope==='cum'}">GPAX สะสม</button></div>` : ''}<span class="sr-only">เป้าหมาย ${goalScope==='cum'?'GPAX':'GPA'} ${currentTarget.toFixed(2)}</span></div></div>` : `<div class="target-hero planner-hero goal-console">
    <div class="goal-controls">
      <div class="planner-scope" role="group" aria-label="ประเภทเป้าหมาย"><button type="button" data-goal-scope="term" aria-pressed="${goalScope==='term'}">GPA เทอมนี้</button><button type="button" data-goal-scope="cum" aria-pressed="${goalScope==='cum'}">GPAX สะสม</button></div>
      <div class="goal-input-panel"><div class="target-hero-summary"><label class="target-hero-label" id="target-gpa-label" ${hasSubjects || fixedCredits?'for="target-gpa-exact"':''}>เป้าหมาย ${goalScope==='cum'?'GPAX':'GPA'}</label><div class="target-hero-number grade-letter">${hasSubjects || fixedCredits ? `<form id="target-exact-form" class="target-exact-form"><div class="goal-value-control"><input id="target-gpa-exact" name="goal" type="number" inputmode="decimal" min="0" max="4" step="0.01" required value="${currentTarget.toFixed(2)}" aria-labelledby="target-gpa-label" aria-describedby="target-exact-help"><small class="target-scale">/ 4.00</small></div><button class="btn btn-accent goal-apply" type="submit">คำนวณ</button></form><output id="target-gpa-output" class="sr-only">${currentTarget.toFixed(2)}</output>` : `<span id="target-gpa-output">${currentTarget.toFixed(2)}</span><small class="target-scale">/ 4.00</small>`}</div>${hasSubjects || fixedCredits ? '<p id="target-exact-help" class="sr-only">พิมพ์เป้าหมายระหว่าง 0 ถึง 4 แล้วกดคำนวณ หรือเลือกค่าด้านล่าง</p>' : ''}</div>
      ${hasSubjects || fixedCredits ? `<div class="target-hero-range"><input hidden class="target-gpa-slider grade-letter" id="target-gpa-range" type="range" min="0" max="4" step="0.01" value="${currentTarget.toFixed(2)}" aria-labelledby="target-gpa-label" aria-valuetext="${currentTarget.toFixed(2)} จาก 4.00"><div class="gpa-presets" role="group" aria-label="เป้าหมายที่ใช้บ่อย">${['2.50','3.00','3.25','3.50'].map(v=>`<button type="button" data-gpa="${v}" aria-pressed="${Number(v)===currentTarget}">${v}</button>`).join('')}</div></div>` : ''}</div>
    </div>
    <div class="goal-overview grade-letter">
      <p role="status" class="target-hero-explanation goal-status ${result.credits?(result.feasible?'goal-reachable':'target-unreachable'):'goal-neutral'}">${goalCopy}${result.max!==null&&!result.feasible?' · ขาด '+Math.abs(result.max-currentTarget).toFixed(2):''}</p>
      <div class="goal-stat-grid"><div><small>ผลจริงปัจจุบัน</small><strong>${fixedCredits?format(fixedPoints/fixedCredits):'–'}</strong><span>${fixedCredits} หน่วยกิต</span></div><div><small>ทำได้สูงสุด</small><strong>${format(result.max)}</strong><span>รอผล ${remCr} หน่วยกิต</span></div></div>
    </div>
    ${!hasSubjects ? `<div class="target-state-actions"><button class="btn btn-accent" type="button" onclick="openCourseCreate()">เพิ่มวิชาแรก</button><button class="btn btn-outline" type="button" onclick="openBuuImport()">เชื่อมต่อ BUU REG</button></div>` : !rem.length ? `<div class="target-state-actions"><button class="btn btn-accent" type="button" onclick="switchView('analytics')">ดูผลวิเคราะห์</button><button class="btn btn-outline" type="button" onclick="document.getElementById('term-select').focus()">เปลี่ยนเทอม</button></div>` : ''}
  </div>`;
  const goalForm=document.getElementById('target-exact-form');
  if(goalForm?.elements)goalForm.dataset.baseline=draftFormState(goalForm);
  const selected=rows.filter(r=>r.allowed.includes(r.lock)).length;
  const invalidLocks=rows.filter(r=>r.lock && !r.allowed.includes(r.lock)).length;
  const planCount=result.plans.length;
  document.getElementById('target-list-container').innerHTML = rem.length ? `<div class="target-list planner-list goal-plans">
    <div class="planner-list-heading"><div><h2>${result.feasible?'แผนเกรด':'แผนที่ทำได้สูงสุด'}</h2><p>${rem.length} วิชาที่รอผล · เลือกช่องเกรดเพื่อล็อก</p></div>${selected||invalidLocks?`<button type="button" class="btn btn-outline" data-clear-forecast>ล้างล็อก (${selected+invalidLocks})</button>`:'<button type="button" class="btn btn-outline" data-clear-forecast disabled>ล้างล็อก</button>'}</div>
    ${invalidLocks?'<p role="status" class="goal-warning">เกรดที่ล็อกบางวิชาใช้ไม่ได้กับคะแนนล่าสุด กรุณาเลือกใหม่</p>':''}
    ${!planCount?'<p class="goal-warning">ยังคำนวณแผนไม่ได้ กรุณาตรวจสอบคะแนนและหน่วยกิต</p>':''}
    <div class="planner-plans planner-matrix-wrap${planCount===1?' single-plan':''}">
      <table class="planner-matrix" style="--plan-count:${planCount}">
        <caption class="sr-only">เปรียบเทียบ GPA ผลต่างจากเป้า และเกรดรายวิชาของทุกแผน</caption>
        <colgroup><col class="planner-course-col">${result.plans.map(()=>'<col>').join('')}</colgroup>
        <thead><tr><th scope="col">รายวิชา</th>${result.plans.map((plan,index)=>`<th scope="col" class="planner-plan"><h3>Plan ${index+1}</h3><strong class="planner-plan-gpa">${format(plan.gpa)}</strong><p class="planner-plan-state ${plan.reaches?'':'target-unreachable'}"><abbr title="${plan.reaches?'ถึงเป้าหมาย':'ต่ำกว่าเป้าหมาย'}">${plan.reaches?'Met':'Below'}</abbr><span>${delta(plan.gpa)}</span></p></th>`).join('')}</tr></thead>
        <tbody>${rem.map((course,i)=>`<tr><th scope="row"><button type="button" class="planner-course-link" data-plan-course="${course.id}">${escapeHTML(course.name)}</button><small>${course.credits} หน่วยกิต</small><select data-forecast="${course.id}" aria-label="ล็อกเกรดคาดการณ์ ${escapeHTML(course.name)}"><option value="">ไม่ล็อก</option>${rows[i].allowed.map(g=>`<option value="${g}" ${rows[i].lock===g?'selected':''}>${g}</option>`).join('')}</select></th>${result.plans.map(plan=>`<td><strong class="goal-grade">${plan.grades[i]}</strong></td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
    <details class="goal-details"><summary>คำอธิบายแผนและวิธีคำนวณ</summary><div>
      <p>${goalScope==='cum'?'รวมผลจริงทุกเทอมและจำลองวิชารอผลในเทอมที่เลือก':'ใช้ผลจริงและวิชารอผลในเทอมที่เลือก'} ไม่รวมวิชาที่ไม่คิด GPA</p>
      <p>แผนเป็นการจำลองตามคะแนนและหน่วยกิต ไม่ใช่การประเมินความยาก และไม่แก้ผลเรียนจริง</p>
      ${planCount?`<ul>${result.plans.map((plan,i)=>`<li><strong>Plan ${i+1}</strong> · ${escapeHTML(plan.name||'แผนเกรดรายวิชา')}</li>`).join('')}</ul>`:''}
      ${result.credits?`<p>ถ้าแต้มเกรดของวิชาเพิ่มขึ้น 1 แต้ม GPA จะเพิ่มตามหน่วยกิตดังนี้</p><ul>${[...new Set(rem.map(c=>c.credits))].sort((a,b)=>b-a).map(c=>`<li>${c} หน่วยกิต: +${(c/result.credits).toFixed(3)} GPA</li>`).join('')}</ul>`:''}
      ${planCount?'<p><strong>Met</strong> คือถึงเป้าหมาย และ <strong>Below</strong> คือต่ำกว่าเป้าหมาย ตัวเลขด้านล่างคือส่วนต่างของ GPA จากเป้าที่ตั้งไว้</p>':''}
      ${planCount<3&&result.feasible?'<p>แสดงเฉพาะแผนที่แตกต่างกันและถึงเป้า จำนวนแผนจึงอาจน้อยลงเมื่อมีข้อจำกัด</p>':''}
      <p>เกรดที่ล็อกจะบันทึกแยกตามเทอม</p>
    </div></details>
  </div>`:'';
};

const targetSummaryBox = document.getElementById('target-summary-box');
const snapTargetGpa = value => Math.min(400, Math.max(0, Math.round(value * 100))) / 100;
const stepTargetGpa = (value, direction) => snapTargetGpa(value + direction / 100);
targetSummaryBox.addEventListener('submit', event => {
  if (event.target.id !== 'target-exact-form') return;
  event.preventDefault();
  const exact = document.getElementById('target-gpa-exact');
  const range = document.getElementById('target-gpa-range');
  if (!exact?.checkValidity() || !range || !Number.isFinite(exact.valueAsNumber)) {
    exact?.reportValidity();
    return;
  }
  range.value = String(snapTargetGpa(exact.valueAsNumber));
  range.dispatchEvent(new Event('change', {bubbles:true}));
  document.querySelector('#target-exact-form button')?.focus({preventScroll:true});
});
targetSummaryBox.addEventListener('click', event => {
  const scopeButton=event.target.closest('[data-goal-scope]');
  if(scopeButton){if(scopeButton.dataset.goalScope===goalScope)return;confirmWorkspaceLeave(()=>{goalScope=scopeButton.dataset.goalScope;renderTargetView();targetSummaryBox.querySelector('[data-goal-scope="'+goalScope+'"]')?.focus({preventScroll:true});});return;}
  const button = event.target.closest('[data-gpa]');
  if (!button) return;
  const range = document.getElementById('target-gpa-range');
  const value = button.dataset.gpa;
  range.value = value === '+' || value === '-' ?
    String(stepTargetGpa(range.valueAsNumber, value === '+' ? 1 : -1)) : value;
  range.dispatchEvent(new Event('change', {bubbles:true}));
  targetSummaryBox.querySelector('[data-gpa="'+value+'"]')?.focus({preventScroll:true});
});
targetSummaryBox.addEventListener('input', event => {
  const range = event.target;
  if (!(range instanceof HTMLInputElement) || range.id !== 'target-gpa-range') return;
  const value = snapTargetGpa(range.valueAsNumber);
  range.value = String(value);
  document.getElementById('target-gpa-output').textContent = value.toFixed(2);
  const exact = document.getElementById('target-gpa-exact');
  if (exact) exact.value = value.toFixed(2);
  range.style.setProperty('--target-progress', `${value / 4 * 100}%`);
  range.setAttribute('aria-valuetext', `${value.toFixed(2)} จาก 4.00`);

});
targetSummaryBox.addEventListener('change', event => {
  const range = event.target;
  if (!(range instanceof HTMLInputElement) || range.id !== 'target-gpa-range') return;
  if (!targetRangeOwner || targetRangeOwner !== dataKey() || targetRangeTerm !== currentTermId) return;
  const key=goalScope==='cum'?'gpaxTarget':'gpaTarget';
  const record=goalScope==='cum'?appData:getTerm();
  const previous = record[key];
  record[key] = snapTargetGpa(range.valueAsNumber);
  if (!saveData({requireLocal:true})) {
    if(previous===undefined)delete record[key];else record[key] = previous;
    toast('บันทึกเป้าหมายไม่ได้ กรุณาลองอีกครั้ง', true);
  }
  renderTargetView();
  document.getElementById('target-gpa-exact')?.focus({preventScroll:true});
});
targetSummaryBox.addEventListener('keydown', event => {
  const range = event.target;
  if (!(range instanceof HTMLInputElement) || range.id !== 'target-gpa-range') return;
  const direction = ['ArrowRight', 'ArrowUp'].includes(event.key) ? 1 :
    ['ArrowLeft', 'ArrowDown'].includes(event.key) ? -1 : 0;
  if (!direction) return;
  event.preventDefault();
  range.value = String(stepTargetGpa(range.valueAsNumber, direction));
  range.dispatchEvent(new Event('input', { bubbles: true }));
  range.dispatchEvent(new Event('change', { bubbles: true }));
});

const forecastBox=document.getElementById('target-list-container');
forecastBox.addEventListener('change',event=>{
  const select=event.target.closest('[data-forecast]');
  if(!select||targetRangeOwner!==dataKey()||targetRangeTerm!==currentTermId)return;
  const id=Number(select.dataset.forecast), term=getTerm(), previous=term.forecastGrades;
  const chosen=select.value;
  const update=()=>{
  const locks={...previous};
  if(chosen && GRADES.includes(chosen))locks[id]=chosen;else delete locks[id];
  term.forecastGrades=locks;
  if(!saveData({requireLocal:true})){if(previous===undefined)delete term.forecastGrades;else term.forecastGrades=previous;toast('บันทึกแผนไม่ได้ กรุณาลองอีกครั้ง',true);}
  renderTargetView();playUiMotion(forecastBox, 'update');forecastBox.querySelector('[data-forecast="'+id+'"]')?.focus({preventScroll:true});
  };
  if(workspaceFormDirty(openWorkspaceForm())){select.value=previous?.[id]||'';confirmWorkspaceLeave(update);}else update();
});
forecastBox.addEventListener('click',event=>{
  const courseButton=event.target.closest('[data-plan-course]');
  if(courseButton){switchView('subject',Number(courseButton.dataset.planCourse));return;}
  if(!event.target.closest('[data-clear-forecast]'))return;
  if(targetRangeOwner!==dataKey()||targetRangeTerm!==currentTermId)return;
  const term=getTerm(),previous=term.forecastGrades;
  const clear=()=>{
  delete term.forecastGrades;
  if(!saveData({requireLocal:true})){term.forecastGrades=previous;toast('บันทึกแผนไม่ได้ กรุณาลองอีกครั้ง',true);}
  renderTargetView();playUiMotion(forecastBox, 'update');forecastBox.querySelector('[data-forecast]')?.focus({preventScroll:true});
  };
  confirmWorkspaceLeave(clear);
});

const getAllDeadlines = () => {
  const all = []; getSubjects().forEach(s => { (s.categories || []).forEach(c => { c.items.forEach(i => { if (i.deadline) all.push({ dl: i.deadline, item: i.name||'งาน', subj: s.name, cat: c.name, sId: s.id, categoryId:c.id, itemId:i.id, completed:i.completed===true }); }); }); });
  return all.sort((a, b) => new Date(a.dl) - new Date(b.dl));
};

const analyticsPerformance = document.getElementById('analytics-performance');
const analyticsCompare = document.getElementById('analytics-compare');
const analyticsFormatGpa = value => value === null ? '–' : value.toFixed(2);
const analyticsTermLabel = term => regTermKey(term) || term.name;
const analyticsTickLabel = function(value) {
  const label = Array.from(this.getLabelForValue(value));
  return label.length > 14 ? label.slice(0, 13).join('') + '…' : label.join('');
};

document.getElementById('analytics-privacy-button').addEventListener('click', () =>
  document.getElementById('btn-hide-grades-settings').click());

const analyticsTooltip = () => ({
  ...chartTooltip(document.documentElement.dataset.theme === 'dark'),
  backgroundColor:chartCssColor('--paper','#fffefa'),
  titleColor:chartCssColor('--ink','#181e25'),
  bodyColor:chartCssColor('--ink2','#4a535e'),
  borderColor:chartCssColor('--glass-border','#dfdbd2')
});

const analyticsFinalGrades = term => term.subjects.filter(isFinalized).map(subject => ({
  subject,
  grade:scoreToGrade(calcSubject(subject).score, subject)
}));

const renderAnalyticsChart = (id, key, config, emptyMessage) => {
  const canvas = document.getElementById(id);
  chartInstances[key]?.destroy();
  delete chartInstances[key];
  if (!config || typeof Chart !== 'function') {
    renderChartEmptyState(canvas, config ? 'กราฟยังไม่พร้อม ดูตัวเลขจากสรุปรายเทอมได้' : emptyMessage);
    return;
  }
  renderChartEmptyState(canvas);
  chartInstances[key] = new Chart(canvas, config);
};

const renderAnalyticsRadar = () => {
  const term = getTerm();
  const values = analyticsFinalGrades(term).map(({grade}) => grade.gp * 25);
  const termGpa = calcTermGPA(term).gpa;
  const terms = chronologicalTerms(appData.terms);
  const previous = terms.slice(0, terms.indexOf(term)).reverse()
    .map(previousTerm => calcTermGPA(previousTerm).gpa).find(value => value !== null);
  const canDraw = values.length >= 2 && termGpa !== null;
  document.getElementById('analytics-radar-caption').hidden = !canDraw || typeof Chart !== 'function';
  const average = values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
  const spread = Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length || 1));
  const accent = chartCssColor('--chart-accent','#235744');
  const ink = chartCssColor('--ink2','#566a60');
  const grid = chartCssColor('--chart-grid','#dde3d8');

  renderAnalyticsChart('analytics-radar-performance','radar', canDraw ? {
    type:'radar',
    data:{
      labels:['GPA เทอมนี้','ความสม่ำเสมอ','การพัฒนา','หน่วยกิตสะสม','เกรด A / B+'],
      datasets:[{label:'ผลการเรียน',data:[
        termGpa * 25, Math.max(0,100 - spread * 2),
        previous === undefined ? null : Math.max(0,Math.min(100,(termGpa - previous) * 25 + 50)),
        Math.min(100,calcCumGPA().credits / 120 * 100), values.filter(value => value >= 87.5).length / values.length * 100
      ],borderColor:accent,backgroundColor:chartCssColor('--chart-area','#23574418'),pointBackgroundColor:accent,borderWidth:2}]
    },
    options:{
      responsive:true, maintainAspectRatio:false, animation:false,
      scales:{r:{min:0,max:100,grid:{color:grid},angleLines:{color:grid},ticks:{stepSize:25,color:ink,backdropColor:'transparent'},pointLabels:{color:ink,font:{size:10}}}},
      plugins:{legend:{display:false},tooltip:{...analyticsTooltip(),callbacks:{label:context => context.parsed.r.toFixed(1)+'%'}}}
    }
  } : null, 'ต้องมีผลจริงอย่างน้อย 2 วิชาในเทอมนี้ก่อนแสดงกราฟ');
};

const renderAnalyticsComparison = () => {
  const terms = chronologicalTerms(appData.terms);
  const results = terms.map(term => calcTermGPA(term));
  const accent = chartCssColor('--chart-accent','#235744');
  const ink = chartCssColor('--ink2','#566a60');
  const canCompare = results.filter(result => result.gpa !== null).length >= 2;
  const axisTicks = { color:ink, maxRotation:0, autoSkip:true, maxTicksLimit:5, callback:analyticsTickLabel };
  renderAnalyticsChart('analytics-chart-compare','compare', canCompare ? {
    type:'bar',
    data:{
      labels:terms.map(analyticsTermLabel),
      datasets:[
        {label:'GPA',data:results.map(result => result.gpa),backgroundColor:accent,borderRadius:5},
        {label:'หน่วยกิต',data:results.map(result => result.gpa === null ? null : result.credits),backgroundColor:chartCssColor('--analytics-credit-chart','#9eae72'),borderRadius:5,yAxisID:'credits'}
      ]
    },
    options:{
      responsive:true, maintainAspectRatio:false, animation:false,
      interaction:{mode:'index',intersect:false},
      scales:{
        x:{grid:{display:false},ticks:axisTicks},
        y:{min:0,max:4,grid:{color:chartCssColor('--chart-grid','#dde3d8')},ticks:{color:ink,stepSize:1}},
        credits:{position:'right',beginAtZero:true,grid:{display:false},ticks:{color:ink}}
      },
      plugins:{legend:{labels:{color:ink,boxWidth:10,boxHeight:10}},tooltip:analyticsTooltip()}
    }
  } : null, 'ต้องมี GPA อย่างน้อย 2 เทอมก่อนจึงจะเปรียบเทียบได้');
};

[
  [analyticsPerformance, renderAnalyticsRadar],
  [analyticsCompare, renderAnalyticsComparison]
].forEach(([details, draw]) => details.addEventListener('toggle', () => {
  if (details.open && currentView === 'analytics' && !document.documentElement.classList.contains('hide-grades')) draw();
}));

const renderAnalytics = () => {
  const analyticsView=document.getElementById('view-analytics');
  const noCourses=appData.terms.every(t=>!t.subjects.length);
  analyticsView.classList.toggle('analytics-no-courses',noCourses);
  if (noCourses || document.documentElement.classList.contains('hide-grades')) {
    for (const key of ['gpaTrend','radar','compare']) {
      chartInstances[key]?.destroy();
      delete chartInstances[key];
    }
    return;
  }

  const term = getTerm();
  const current = calcTermGPA(term);
  const cumulative = calcCumGPA();
  const terms = chronologicalTerms(appData.terms);
  document.getElementById('stat-cum-gpa').textContent = analyticsFormatGpa(cumulative.gpa);
  document.getElementById('stat-cum-credits').textContent = cumulative.gpa === null ? 'ยังไม่มีผลที่ใช้คำนวณ' : cumulative.credits + ' หน่วยกิตที่คิด GPA';
  document.getElementById('analytics-term-gpa').textContent = analyticsFormatGpa(current.gpa);
  document.getElementById('analytics-term-credits').textContent = current.gpa === null ? 'ยังไม่มีผลที่ใช้คำนวณ' : current.credits + ' หน่วยกิตที่คิด GPA';

  const termGrades = analyticsFinalGrades(term);
  const totals = new Map();
  for (const {grade} of termGrades) totals.set(grade.letter, (totals.get(grade.letter) || 0) + 1);
  const bands = GRADES.map(grade=>'var(--g-'+grade[0].toLowerCase()+'-fg)');
  const segments = GRADES.flatMap((grade,index) => totals.has(grade) ? [{grade,count:totals.get(grade),color:bands[index]}] : []);
  document.getElementById('analytics-grade-overview').innerHTML = segments.length ? `
    <div class="analytics-segments" aria-hidden="true">${segments.map(({count,color}) => `<span style="flex:${count};background:${color}"></span>`).join('')}</div>
    <ul class="analytics-grades-list">${segments.map(({grade,count,color}) => `<li><span class="analytics-grade-dot" style="background:${color}" aria-hidden="true"></span><strong>${grade}</strong><span>${count} วิชา</span></li>`).join('')}</ul>
  ` : '<p class="analytics-empty">ยังไม่มีเกรดจริงสำหรับเทอมนี้</p>';

  const excluded = term.subjects.filter(subject=>excludedFromGpa(subject)).length;
  const pending = term.subjects.filter(subject=>!isFinalized(subject)&&!excludedFromGpa(subject)).length;
  const gpaCourseCount=termGrades.filter(({subject})=>subject.credits>0).length;
  document.getElementById('analytics-grade-note').textContent = [
    pending > 0 ? `รอผลจริง ${pending} วิชา` : '',
    excluded > 0 ? `ผลที่ไม่นับ GPA ${excluded} วิชา` : ''
  ].filter(Boolean).join(' · ');

  const insight = document.getElementById('analytics-next');
  const previous = terms.slice(0,terms.indexOf(term)).reverse().find(t =>
    regTermKey(term) && regTermKey(t) && regTermKey(term) !== regTermKey(t) && calcTermGPA(t).gpa !== null);
  const delta = previous && current.gpa !== null ?
    Math.round(current.gpa * 100) - Math.round(calcTermGPA(previous).gpa * 100) : null;
  const comparison = delta === null ? '' :
    (delta === 0 ? 'GPA เท่าเดิม' : 'GPA ' + (delta>0 ? 'เพิ่มขึ้น ' : 'ลดลง ') + (Math.abs(delta)/100).toFixed(2)) +
    ' เทียบกับ ' + regTermKey(previous);
  const empty = !term.subjects.length;
  insight.innerHTML = `<div><strong>${empty ? 'เทอมนี้ยังไม่มีรายวิชา' :
    pending ? 'รอผล ' + pending + ' วิชา' : 'มีผลครบแล้ว'}</strong>
    <small>${[comparison,empty ? 'เพิ่มวิชาเพื่อเริ่มติดตาม GPA' : 'คำนวณ GPA จาก ' + gpaCourseCount + ' ใน ' + term.subjects.length + ' วิชา'].filter(Boolean).map(escapeHTML).join(' · ')}</small></div>
    <button type="button" class="btn btn-outline">${empty ? 'เพิ่มวิชา' : pending ? 'ดูวิชาที่รอผล' : 'ดูรายวิชา'}</button>`;
  insight.querySelector('button').onclick = () => {
    if (empty) { switchView('dashboard'); return; }
    switchView('subjects');
    directorySearch.value = '';
    directoryFilter = pending ? 'pending' : 'all';
    window.subjectsReorderMode = false;
    renderSubjectsList();
    directorySearch.focus({preventScroll:true});
  };
  const ranked = [...termGrades].sort((a,b) => b.grade.gp - a.grade.gp);
  const best = ranked[0], lowest = ranked.at(-1);
  document.getElementById('analytics-best-worst').innerHTML = best ? `
    <div class="analytics-highlights">
      ${[ ['เกรดสูงสุด',best], ...(lowest.grade.gp !== best.grade.gp ? [['ควรทบทวน',lowest]] : []) ].map(([label,{subject,grade}]) => `
        <button type="button" class="analytics-course" onclick="switchView('subject',${Number(subject.id)})">
          <span><small>${label}</small><strong>${escapeHTML(subject.name)}</strong></span><span class="tag ${grade.letter}">${grade.letter}</span>${UI_ICONS.chevron}
        </button>`).join('')}
    </div>` : '<p class="analytics-empty">เพิ่มเกรดจริงเพื่อดูสรุปรายวิชา</p>';

  const allGrades = appData.terms.flatMap(analyticsFinalGrades);
  const termValues = appData.terms.map(item => calcTermGPA(item).gpa).filter(value => value !== null);
  const count = allGrades.length;
  document.getElementById('analytics-grade-dist').innerHTML = count ? `
    <div class="analytics-metrics">
      ${statMiniCard('accent','เกรดเฉลี่ยต่อวิชา',(allGrades.reduce((sum,entry) => sum + entry.grade.gp,0) / count).toFixed(2),`จาก ${count} วิชาที่มีผลจริง`)}
      ${statMiniCard('green','เกรด C ขึ้นไป',(allGrades.filter(entry => entry.grade.gp >= 2).length / count * 100).toFixed(0)+'%',`จาก ${count} วิชาที่มีผลจริง`)}
      ${statMiniCard('accent','เกรด A / B+',(allGrades.filter(entry => entry.grade.gp >= 3.5).length / count * 100).toFixed(0)+'%',`จาก ${count} วิชาที่มีผลจริง`)}
      ${termValues.length ? statMiniCard('neutral','GPA สูงสุด / ต่ำสุด',Math.max(...termValues).toFixed(2)+' / '+Math.min(...termValues).toFixed(2),'เฉพาะเทอมที่มี GPA') : ''}
    </div>` : '';

  document.getElementById('analytics-term-table').innerHTML = `
    <div class="analytics-table"><table><thead><tr><th scope="col">เทอม</th><th scope="col">GPA</th><th scope="col">หน่วยกิต</th></tr></thead>
    <tbody>${terms.map(item => {
      const result = calcTermGPA(item);
      return `<tr${item.id === currentTermId ? ' class="analytics-table-selected"' : ''}><th scope="row">${escapeHTML(analyticsTermLabel(item))}</th><td>${analyticsFormatGpa(result.gpa)}</td><td>${result.credits}</td></tr>`;
    }).join('')}</tbody></table></div>`;

  renderGpaTrend('analytics-gpa-trend','gpaTrend', {tooltip:analyticsTooltip(),spanGaps:false,xTick:analyticsTickLabel,emptyMessage:'กราฟจะแสดงเมื่อมีผลการเรียนที่ใช้คำนวณ GPA'});
  if (analyticsPerformance.open) renderAnalyticsRadar();
  if (analyticsCompare.open) renderAnalyticsComparison();
};

const termDirectory = document.getElementById('settings-term-list');
const renderSettingsTerms = () => {
  termDirectory.innerHTML = [...appData.terms].reverse().map(term => {
    const current = term.id === currentTermId;
    const credits = term.subjects.reduce((sum, subject) => sum + Number(subject.credits), 0);
    return `<button type="button" class="settings-row" data-select-term="${term.id}"${current ? ' aria-current="true"' : ''}>
      <span class="settings-row-icon">${UI_ICONS.calendar}</span>
      <span class="settings-row-label">${escapeHTML(term.regTermKey || term.name)}<small>${current ? 'กำลังดู · ' : ''}${credits} หน่วยกิต</small></span>
      ${current ? UI_ICONS.check : UI_ICONS.chevron}
    </button>`;
  }).join('');
  const noOtherTerm = appData.terms.length <= 1;
  document.getElementById('btn-delete-term').disabled = noOtherTerm;
  document.getElementById('settings-delete-term-detail').textContent = noOtherTerm ? 'ต้องมีอย่างน้อยหนึ่งเทอม' : 'ตรวจรายการก่อนยืนยัน';
};
// Apply a term change only after local storage confirms the write.
const changeTermSelection = (id, destination = currentView) => {
  if (!appData.terms.some(term => term.id === id)) return false;
  const previous = currentTermId, previousSelection = appData.currentTermId, previousSubject = currentSubjId;
  currentTermId = id; currentSubjId = null;
  if (!saveData({requireLocal:true})) {
    currentTermId = previous; appData.currentTermId = previousSelection; currentSubjId = previousSubject;
    bustCache(); termSelect.value = String(previous); toast('เปลี่ยนเทอมไม่ได้ กรุณาลองใหม่',true); return false;
  }
  if (activeModal?.id === 'settings-term-page') closeModal('settings-term-page');
  switchView(destination === 'subject' ? 'subjects' : destination);
  playTermChangeAnimation(); return true;
};
termDirectory.addEventListener('click', event => {
  const button = event.target.closest('[data-select-term]');
  if (!button) return;
  const id = Number(button.dataset.selectTerm);
  confirmWorkspaceLeave(() => changeTermSelection(id,'dashboard'));
});

document.getElementById('btn-add-term')?.addEventListener('click', () => {
  showPrompt('เพิ่มเทอมใหม่','กรุณาตั้งชื่อเทอมใหม่','add','',val => {
    const name = safeText(val,120).trim();
    if (!name) return;
    if(appData.terms.length>=50){toast('รองรับไม่เกิน 50 เทอม',true);return;}
    confirmWorkspaceLeave(() => {
      const id = generateId();
      appData.terms.push({id,name,subjects:[]});
      if (!changeTermSelection(id,'dashboard')) { appData.terms.pop(); bustCache(); return; }
      toast('เพิ่มเทอมใหม่เรียบร้อย');
    });
  });
});
document.getElementById('btn-rename-term')?.addEventListener('click', () => {
  const term = getTerm(), owner = dataKey();
  showPrompt('แก้ไขชื่อเทอม','เปลี่ยนชื่อสำหรับเทอมปัจจุบัน','edit',term.name,val => {
    const name = safeText(val,120).trim();
    if (!name || dataKey()!==owner || !appData.terms.includes(term)) return;
    const previous = term.name; term.name = name;
    if (!saveData({requireLocal:true})) { term.name=previous; bustCache(); toast('เปลี่ยนชื่อไม่ได้ กรุณาลองใหม่',true); return; }
    renderApp(); toast('เปลี่ยนชื่อเรียบร้อย');
  });
});
const deleteTermButton=document.getElementById('btn-delete-term');
let termToDelete=null;
deleteTermButton.addEventListener('click',()=>{
 if(appData.terms.length<=1)return;
 const owner=dataKey();
 if(!termToDelete){
   const select=document.createElement('select');
   select.setAttribute('aria-label','เลือกเทอมที่จะลบ');
   for(const t of appData.terms)select.add(new Option(t.name,t.id));
   select.value=String(currentTermId);
   const panel=document.createElement('div');panel.className='term-delete-picker';
   const warning=document.createElement('p');warning.textContent='การลบจะลบรายวิชา คะแนน และงานของเทอมที่เลือกด้วย';
   const confirm=document.createElement('button');confirm.type='button';confirm.className='btn btn-outline';confirm.textContent='ตรวจรายการลบ';
   const cancel=document.createElement('button');cancel.type='button';cancel.className='btn btn-outline';cancel.textContent='ยกเลิก';
   cancel.onclick=()=>{panel.remove();deleteTermButton.hidden=false;deleteTermButton.focus();};
   confirm.onclick=()=>{if(dataKey()!==owner){cancel.onclick();return;}termToDelete=Number(select.value);panel.remove();deleteTermButton.hidden=false;deleteTermButton.click();};
   panel.append(warning,select,confirm,cancel);deleteTermButton.after(panel);deleteTermButton.hidden=true;select.focus();return;
 }
 const term=appData.terms.find(t=>t.id===termToDelete);termToDelete=null;
 if(!term)return;
 showConfirm('ลบเทอม', 'ลบ '+term.name+' พร้อมรายวิชา '+term.subjects.length+' วิชา คะแนน และงานใช่หรือไม่?', 'delete',()=>{
   if(dataKey()!==owner||!appData.terms.includes(term)||appData.terms.length<=1)return;
   confirmWorkspaceLeave(()=>{
     if(dataKey()!==owner||!appData.terms.includes(term)||appData.terms.length<=1)return;
     const previous=appData.terms;
     appData.terms=previous.filter(t=>t!==term);
     const selected=appData.terms.find(t=>t.id===currentTermId)||appData.terms[0];
     if(!changeTermSelection(selected.id,'dashboard')){appData.terms=previous;bustCache();return;}
     toast('ลบเทอมเรียบร้อย');
   });
 });
});

// ─── LOCAL SAVE / RESTORE ───
document.getElementById('btn-backup').addEventListener('click', () => {
  document.getElementById('backup-export-preview').innerHTML =
    `<strong>${appData.terms.length} เทอม</strong><span>${appData.terms.reduce((count,term) => count + term.subjects.length,0)} วิชา · ไฟล์ JSON</span>`;
  document.getElementById('backup-export-feedback').textContent = '';
  openModal('backup-export-modal');
});
document.getElementById('backup-export-download').addEventListener('click', () => {
  downloadBackup();
  document.getElementById('backup-export-feedback').textContent = 'ส่งไฟล์สำรองไปยังรายการดาวน์โหลดแล้ว';
});
const preserveCurrent = () => { const key=dataKey();if(!key)return false;return storageSet(key+':recovery',JSON.stringify(appData)); };
const importName = value => String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const importCourseKey = course => course.regCode ? 'reg:'+course.regCode : 'name:'+importName(course.name);
const backupImportPlan = (current, incoming) => {
  const terms=JSON.parse(JSON.stringify(current.terms));
  const stats={newTerms:0,newCourses:0,skippedCourses:0,matchedTerms:0,calendarSkipped:!!current.calendar&&!!incoming.calendar};
  for(const incomingTerm of incoming.terms){
    const keys=new Set(incomingTerm.subjects.map(importCourseKey));
    const match=terms.find(term=>
      !(term.regAccountKey&&incomingTerm.regAccountKey&&term.regAccountKey!==incomingTerm.regAccountKey) &&
      !(term.regTermKey&&incomingTerm.regTermKey&&term.regTermKey!==incomingTerm.regTermKey) && (
      (incomingTerm.regTermKey && term.regTermKey===incomingTerm.regTermKey && (!term.regAccountKey||!incomingTerm.regAccountKey||term.regAccountKey===incomingTerm.regAccountKey)) ||
      (importName(term.name)===importName(incomingTerm.name) &&
        (term.id===incomingTerm.id || term.subjects.some(course=>keys.has(importCourseKey(course))))) ));
    if(!match){terms.push(JSON.parse(JSON.stringify(incomingTerm)));stats.newTerms++;stats.newCourses+=incomingTerm.subjects.length;continue;}
    stats.matchedTerms++;
    const existing=new Set(match.subjects.map(importCourseKey));
    for(const course of incomingTerm.subjects){
      const key=importCourseKey(course);
      if(existing.has(key)||match.subjects.some(old=>importName(old.name)===importName(course.name)&&(!old.regCode||!course.regCode))){stats.skippedCourses++;continue;}
      const copy=JSON.parse(JSON.stringify(course));
      const lock=incomingTerm.forecastGrades?.[course.id];
      if(match.subjects.some(old=>old.id===copy.id))copy.id=generateId();
      match.subjects.push(copy);existing.add(key);stats.newCourses++;
      if(GRADES.includes(lock)) (match.forecastGrades ||= {})[copy.id]=lock;
    }
  }
  return {data:{...current,calendar:current.calendar||incoming.calendar||null,terms},stats};
};
const mergeImported = imported => {
  let combined,stats;try{const plan=backupImportPlan(appData,imported);stats=plan.stats;combined=normalizeAppData({...plan.data,currentTermId});}catch{toast('รวมข้อมูลไม่ได้ จำนวนเทอมหรือวิชาเกินที่รองรับ',true);return;}
  if(!stats.newTerms&&!stats.newCourses&&(!imported.calendar||appData.calendar)){toast('ไม่มีข้อมูลใหม่ รายการซ้ำถูกข้ามทั้งหมด');return;}
  if(!preserveCurrent()){toast('เก็บสำเนาชุดเดิมไม่ได้ กรุณาส่งออกก่อนนำเข้า',true);return;}
  if (!saveData({ requireLocal:true, data:combined })) {toast('บันทึกไฟล์สำรองที่นำเข้าไม่ได้ ข้อมูลเดิมยังอยู่', true);return;}
  applyData(combined);switchView('dashboard');toast('นำเข้า '+stats.newCourses+' วิชา · ข้ามรายการซ้ำ '+stats.skippedCourses+' วิชา');
};
const previewBackupImport = (imported,title) => {
  const owner=dataKey(),before=JSON.stringify(appData),{stats}=backupImportPlan(appData,imported);
  const message='เทอมใหม่ '+stats.newTerms+' · วิชาใหม่ '+stats.newCourses+' · วิชาซ้ำหรือชื่อเดียวกันที่ข้าม '+stats.skippedCourses+' · เทอมที่รวม '+stats.matchedTerms+
    (stats.calendarSkipped?' · คงปฏิทินเดิม':'')+' ข้อมูลเดิมไม่ถูกแทนที่';
  showConfirm(title,message,'add',()=>confirmWorkspaceLeave(()=>{
    if(owner!==dataKey()||before!==JSON.stringify(appData)){toast('ข้อมูลเปลี่ยนแล้ว กรุณานำเข้าใหม่เพื่อตรวจรายการ',true);return;}
    mergeImported(imported);
  }),{confirmLabel:'รวมเฉพาะรายการใหม่',cancelLabel:'ยกเลิก'});
};
document.getElementById('btn-restore')?.addEventListener('click',()=>document.getElementById('backup-upload').click());
document.getElementById('backup-upload')?.addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(f.size>2000000){toast('ไฟล์สำรองต้องไม่เกิน 2 MB',true);return;}
  try{
    const imported=normalizeAppData(JSON.parse(await f.text()), { strictDeadlines:true });
    previewBackupImport(imported,'ตรวจไฟล์สำรองก่อนนำเข้า');
  }catch(error){
    toast(error.code === 'INVALID_DEADLINE' ? error.message : 'ไฟล์ข้อมูลไม่ถูกต้องหรือเกินจำนวนที่รองรับ ข้อมูลเดิมไม่เปลี่ยนแปลง', true);
  }
});
document.getElementById('btn-import-guest')?.addEventListener('click',()=>{
  if(storageGet('guest_mode')==='true'){toast('เข้าสู่ระบบ Google ก่อนนำเข้าข้อมูลผู้เยี่ยมชม',true);return;}
  try{const raw=storageGet('st_data:guest');if(!raw){toast('ไม่มีข้อมูลผู้เยี่ยมชม ในเครื่องนี้');return;}const data=normalizeAppData(JSON.parse(raw));
    previewBackupImport(data,'ตรวจข้อมูลผู้เยี่ยมชม ก่อนนำเข้า');
  }catch{toast('ข้อมูลผู้เยี่ยมชม อ่านไม่ได้',true);}
});
document.getElementById('btn-recovery')?.addEventListener('click',()=>{
  const key=dataKey(),raw=key&&storageGet(key+':recovery');if(!raw){toast('ยังไม่มีสำเนาก่อนการนำเข้าหรือแก้ข้อมูลขัดแย้ง');return;}
  try{downloadBackup(JSON.parse(raw),'UniGrade_Recovery');}catch{toast('อ่านสำเนากู้คืนไม่สำเร็จ',true);}
});
const studentProfileName = document.getElementById('student-profile-name');
let profileEditOwner;
window.openStudentProfile = () => {
  profileEditOwner = dataKey();
  studentProfileName.value = appData.profileName || (storageGet('guest_mode') !== 'true' && auth?.currentUser?.displayName) || '';
  openModal('settings-profile-page');
};
document.getElementById('student-profile-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!profileEditOwner || profileEditOwner !== dataKey()) return;
  appData.profileName = safeText(studentProfileName.value,80).trim();
  const saved = saveData();
  renderProfile(auth?.currentUser);
  closeModal('settings-profile-page');
  if (saved) toast('บันทึกโปรไฟล์แล้ว');
});
document.getElementById('btn-reset-profile-picture').addEventListener('click', () => {
  if (profileEditOwner !== dataKey()) return;
  appData.userProfilePic = null;
  saveData();
  renderProfile(auth?.currentUser);
  closeModal('settings-profile-picture');
});

document.getElementById('profile-upload')?.addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const owner = dataKey();
  if (!owner) return;
  if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>5000000){toast('เลือกรูป PNG, JPEG หรือ WebP ขนาดไม่เกิน 5 MB',true);return;}
  const url=URL.createObjectURL(f);
  try{
    const image=new Image();image.src=url;await image.decode();
    if (owner !== dataKey()) return;
    if(image.width*image.height>25000000)throw new Error('large image');
    const canvas=document.createElement('canvas');canvas.width=canvas.height=192;const ctx=canvas.getContext('2d');
    const edge=Math.min(image.width,image.height);ctx.drawImage(image,(image.width-edge)/2,(image.height-edge)/2,edge,edge,0,0,192,192);
    appData.userProfilePic=canvas.toDataURL('image/webp',.8);
    const saved = saveData();
    renderProfile(auth?.currentUser);
    if (activeModal?.id === 'settings-profile-picture') closeModal(activeModal.id);
    if (saved) toast('อัปเดตรูปโปรไฟล์แล้ว');
  }catch{toast('เปิดรูปนี้ไม่ได้ กรุณาเลือกรูปอื่น',true);}finally{URL.revokeObjectURL(url);}
});

// ─── PDF report ───
let pdfTerm;
let pdfBusy = false;
const pdfWrap = document.getElementById('pdf-export-wrap');
const pdfFeedback = document.getElementById('pdf-export-feedback');
const pdfDownload = document.getElementById('pdf-export-download');
const pdfPrint = document.getElementById('pdf-export-print');
const pdfTermSelect = document.getElementById('pdf-export-term');
const pdfName = document.getElementById('pdf-export-name');
const pdfGrades = document.getElementById('pdf-export-grades');
const reportArt = 'icon-192.png?v=7';
const populateReportTermSelect = select => {
  const selected = getTerm();
  select.replaceChildren(...chronologicalTerms(appData.terms).map(term => new Option(analyticsTermLabel(term), String(term.id))));
  select.value = String(selected.id);
  return selected;
};
const selectedReportTerm = select => appData.terms.find(term => String(term.id) === select.value) || getTerm();
const pdfPreview = document.getElementById('pdf-export-preview');
const pdfPrev = document.getElementById('pdf-preview-prev');
const pdfNext = document.getElementById('pdf-preview-next');
const pdfCount = document.getElementById('pdf-preview-count');
let previewPages = [], previewIndex = 0, previewVersion = 0;
const gradesPrivate = () => document.documentElement.classList.contains('hide-grades');
const updatePdfActions = () => {
  const available = !!pdfTerm?.subjects.length;
  if (gradesPrivate()) pdfGrades.checked = false;
  pdfTermSelect.disabled = pdfName.disabled = pdfBusy;
  pdfGrades.disabled = pdfBusy || gradesPrivate();
  document.getElementById('pdf-grade-description').textContent = gradesPrivate()
    ? 'ปิดไว้ตามการตั้งค่าความเป็นส่วนตัว' : 'ปิดเพื่อแสดงเฉพาะรายชื่อวิชาและหน่วยกิต';
  pdfDownload.disabled = pdfBusy || !available || !navigator.onLine;
  pdfDownload.setAttribute('aria-busy', String(pdfBusy));
  pdfPrint.disabled = pdfBusy || !available;
};
const captureReportSelection = () => {
  const grades = pdfGrades.checked && !gradesPrivate();
  return {
    term:JSON.parse(JSON.stringify(pdfTerm)), grades,
    name:pdfName.checked ? document.getElementById('profile-name').textContent : '',
    date:new Date().toLocaleDateString('th-TH',{dateStyle:'medium',timeZone:'Asia/Bangkok'}),
    cumulative:grades ? calcCumGPA().gpa : null
  };
};
const reportAssetsReady = async () => {
  const logo = new Image();
  logo.src = reportArt;
  await Promise.allSettled([document.fonts.ready, logo.decode()]);
};
function scalePdfPreview() {
  const frame = pdfPreview.querySelector('.pdf-sheet-frame');
  const paper = frame?.firstElementChild;
  if (!paper || !pdfPreview.clientWidth) return;
  const width = paper.offsetWidth;
  const margin = width / 19; // 10 mm on each side of 190 mm of report content.
  const scale = Math.min(1, Math.max(0.1, (pdfPreview.clientWidth - 24) / (width + margin * 2)));
  frame.style.width = `${(width + margin * 2) * scale}px`;
  frame.style.height = `${(width * 297 / 190) * scale}px`;
  paper.style.left = paper.style.top = `${margin * scale}px`;
  paper.style.transform = `scale(${scale})`;
}
function showPdfPage(index = 0) {
  previewIndex = Math.max(0, Math.min(index, previewPages.length - 1));
  pdfPreview.replaceChildren();
  if (previewPages.length) {
    const frame = document.createElement('div');
    frame.className = 'pdf-sheet-frame';
    frame.append(previewPages[previewIndex].cloneNode(true));
    pdfPreview.append(frame);
    scalePdfPreview();
  } else {
    pdfPreview.textContent = 'ยังไม่มีรายวิชาในเทอมนี้';
  }
  pdfCount.textContent = previewPages.length ? `${previewIndex + 1} / ${previewPages.length}` : '—';
  pdfPrev.disabled = previewIndex === 0;
  pdfNext.disabled = previewIndex >= previewPages.length - 1;
}
function updatePdfPreview() {
  if (!pdfTerm || pdfBusy) return;
  const version = ++previewVersion;
  const owner = dataKey();
  updatePdfActions();
  pdfFeedback.textContent = !pdfTerm.subjects.length ? 'เพิ่มรายวิชาก่อนส่งออกรายงาน'
    : !navigator.onLine ? 'ออฟไลน์ · ยังเปิดหน้าพิมพ์เพื่อบันทึก PDF ได้' : '';
  previewPages = [];
  if (pdfTerm.subjects.length) {
    previewPages = preparePdfReport(captureReportSelection()).map(page => page.cloneNode(true));
    pdfWrap.replaceChildren();
  }
  showPdfPage();
  // Re-measure once fonts/assets finish; do not overwrite a more recent selection.
  reportAssetsReady().then(() => {
    if (version !== previewVersion || owner !== dataKey() || activeModal?.id !== 'pdf-export-modal' || pdfBusy || !pdfTerm.subjects.length) return;
    previewPages = preparePdfReport(captureReportSelection()).map(page => page.cloneNode(true));
    pdfWrap.replaceChildren();
    showPdfPage(previewIndex);
  });
}
if (typeof ResizeObserver === 'function') new ResizeObserver(scalePdfPreview).observe(pdfPreview);
pdfPrev.addEventListener('click', () => showPdfPage(previewIndex - 1));
pdfNext.addEventListener('click', () => showPdfPage(previewIndex + 1));
document.getElementById('btn-export-pdf').addEventListener('click', () => {
  pdfTerm = populateReportTermSelect(pdfTermSelect);
  pdfName.checked = false;
  pdfGrades.checked = !gradesPrivate();
  openModal('pdf-export-modal');
  updatePdfPreview();
});
pdfTermSelect.addEventListener('change', () => {
  pdfTerm = selectedReportTerm(pdfTermSelect);
  updatePdfPreview();
});
pdfName.addEventListener('change', updatePdfPreview);
pdfGrades.addEventListener('change', updatePdfPreview);
for (const event of ['online','offline']) window.addEventListener(event, () => {
  if (activeModal?.id === 'pdf-export-modal') updatePdfPreview();
});

// Split using the measured print column so Thai word boundaries also survive raster export.
function wrapReportText(element, width = element.clientWidth) {
  const style = getComputedStyle(element);
  const context = document.createElement('canvas').getContext('2d');
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const maxWidth = width - 5;
  const segments = (value, granularity) => typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('th', {granularity}).segment(value), part => part.segment)
    : Array.from(value);
  const words = segments(element.textContent, 'word').flatMap(word =>
    context.measureText(word).width > maxWidth ? segments(word, 'grapheme') : [word]);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line.trim() && context.measureText(line + word).width > maxWidth) {
      lines.push(line.trimEnd());
      line = word.trimStart();
    } else {
      line += line ? word : word.trimStart();
    }
  }
  lines.push(line.trimEnd());
  if (lines.length > 1) element.innerHTML = lines.map(escapeHTML).join('<br>');
}

function preparePdfReport({term, grades, name, date, cumulative}) {
  const termName = escapeHTML(term.name);
  const courseCount = term.subjects.length;
  const credits = term.subjects.reduce((total, course) => total + course.credits, 0);
  const termGpa = grades ? calcTermGPA(term).gpa : null;
  const metrics = [
    ['รายวิชา', courseCount],
    ['หน่วยกิตรวม', credits],
    ...(grades ? [['GPA เทอมนี้', termGpa?.toFixed(2) ?? '–'], ['GPAX (ทุกเทอม)', cumulative?.toFixed(2) ?? '–']] : [])
  ];

  const makePage = first => {
    const page = document.createElement('article');
    page.className = 'grade-report';
    page.innerHTML = `<header class="grade-report-header">
      <div class="grade-report-brand"><img src="${reportArt}" width="28" height="28" alt=""> UniGrade</div>
      <div class="grade-report-date"><span>วันที่ออกรายงาน</span><strong>${escapeHTML(date)}</strong></div>
    </header>
    ${first ? `<div class="grade-report-hero">
      <div><h1>สรุปผลการเรียน</h1><p data-report-wrap>${termName}</p>${name ? `<small data-report-wrap>${escapeHTML(name)}</small>` : ''}</div>

    </div>
    <dl class="grade-report-metrics">${metrics.map(([label,value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`
    : `<h1 class="grade-report-continued"><span data-report-wrap>${termName}</span><small>รายวิชา (ต่อ)</small></h1>`}
    <h2>รายวิชา</h2>
    <table><thead><tr><th scope="col">ชื่อรายวิชา</th><th scope="col">หน่วยกิต</th>${grades ? '<th scope="col">คะแนนสะสม</th><th scope="col">เกรด</th>' : ''}</tr></thead><tbody></tbody></table>
    <footer><span>ข้อมูลจาก UniGrade · ไม่ใช่ใบรับรองผลการเรียน</span><strong></strong></footer>`;
    pdfWrap.append(page);
    page.querySelectorAll('[data-report-wrap]').forEach(element => wrapReportText(element));
    return page;
  };

  pdfWrap.replaceChildren();
  let page = makePage(true);
  let body = page.querySelector('tbody');
  for (const course of term.subjects) {
    const row = document.createElement('tr');
    let gradesHtml = '';
    if (grades) {
      const {score} = calcSubject(course);
      const {letter} = resultGrade(score, course);
      const pending = awaitingResult(course);
      const scoreLabel = course.quickMode || score === null ? '–' : score.toFixed(1);
      const tone = pending || letter === '-' ? 'neutral' : ['A','B+','B'].includes(letter) ? 'positive' : ['D','D+','F'].includes(letter) ? 'warm' : 'neutral';
      gradesHtml = `<td>${scoreLabel}</td><td><span class="report-grade report-grade-${tone}">${letter === '-' ? '–' : escapeHTML(letter)}</span>${pending ? '<small>รอผล</small>' : ''}</td>`;
    }
    row.innerHTML = `<td><strong>${escapeHTML(course.name)}</strong>${course.regCode ? `<small>${escapeHTML(course.regCode)}</small>` : ''}</td><td>${course.credits}</td>${gradesHtml}`;
    body.append(row);
    wrapReportText(row.cells[0].querySelector('strong'), row.cells[0].clientWidth - 16);
    if (page.scrollHeight > page.clientHeight && body.rows.length > 1) {
      page = makePage(false);
      body = page.querySelector('tbody');
      body.append(row);
    }
  }
  const pages = [...pdfWrap.children];
  pages.forEach((item,index) => { item.querySelector('footer strong').textContent = `หน้า ${index + 1} / ${pages.length}`; });
  return pages;
}

async function downloadPdfSelection(selection,valid) {
    const [html2pdf] = await Promise.all([FEATURE_LIBRARIES.html2pdf(), reportAssetsReady()]);
    if (!valid()) throw Error('ข้อมูลหรือบัญชีเปลี่ยนแล้ว');
    const pages = preparePdfReport(selection);
    const opt = {
      margin:10,
      image:{type:'jpeg',quality:0.95},
      html2canvas:{scale:2,backgroundColor:'#ffffff',logging:false},
      jsPDF:{unit:'mm',format:'a4',orientation:'portrait',compress:true},
      pagebreak:{mode:[]}
    };
    // Create exactly one A4 page per measured sheet, independently of canvas rounding.
    const worker = html2pdf().set(opt).from(pages[0]).toCanvas();
    const firstCanvas = await worker.get('canvas');
    const pdf = await worker.toPdf().get('pdf');
    const initialPages = pdf.getNumberOfPages();
    for (const [index, page] of pages.entries()) {
      if (!valid()) throw Error('ข้อมูลหรือบัญชีเปลี่ยนแล้ว');
      const canvas = index === 0 ? firstCanvas : await html2pdf().set(opt).from(page).toCanvas().get('canvas');
      const width = Math.min(190, 276 * canvas.width / canvas.height);
      pdf.addPage();
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 10, 10, width, width * canvas.height / canvas.width);
      canvas.width = canvas.height = 1;
    }
    for (let i = 0; i < initialPages; i++) pdf.deletePage(1);
    if (!valid()) throw Error('ข้อมูลหรือบัญชีเปลี่ยนแล้ว');
    pdf.setProperties({title:'UniGrade · สรุปผลการเรียน',creator:'UniGrade'});
    downloadFile(pdf.output('blob'), `UniGrade_Report_${fileDate()}.pdf`);
    return pages.length;
}
pdfDownload.addEventListener('click', async () => {
  if (pdfDownload.disabled) return;
  pdfBusy=true;updatePdfActions();pdfFeedback.textContent='กำลังจัดหน้ารายงาน…';
  const selection=captureReportSelection(),owner=dataKey(),version=previewVersion;
  const valid=()=>owner===dataKey()&&version===previewVersion&&activeModal?.id==='pdf-export-modal'&&!(selection.grades&&gradesPrivate());
  try{const n=await downloadPdfSelection(selection,valid);pdfFeedback.textContent='ส่งรายงาน '+n+' หน้าไปยังรายการดาวน์โหลดแล้ว';}
  catch{if(valid())pdfFeedback.textContent='ดาวน์โหลด PDF โดยตรงไม่สำเร็จ ใช้ปุ่มเปิดหน้าพิมพ์เพื่อบันทึก PDF ได้';}
  finally{pdfWrap.replaceChildren();pdfBusy=false;if(!valid()&&activeModal?.id==='pdf-export-modal')updatePdfPreview();else updatePdfActions();}
});
pdfPrint.addEventListener('click', () => {
  if (pdfPrint.disabled) return;
  preparePdfReport(captureReportSelection());
  document.body.classList.add('printing-grade-report');
  window.print();
});
window.addEventListener('afterprint', () => {
  if (!document.body.classList.contains('printing-grade-report')) return;
  document.body.classList.remove('printing-grade-report');
  pdfWrap.replaceChildren();
});

// ─── Shared grade reports ───
const shareModal = document.getElementById('share-modal');
const shareHide = document.getElementById('hide-grades-toggle');
const shareCreate = document.getElementById('share-create');
document.getElementById('share-sign-in').addEventListener('click',()=>signInGoogle());
const shareFeedback = document.getElementById('share-feedback');
const shareLinkInput = document.getElementById('share-link-text');
const shareResult = document.getElementById('share-result');
const shareTermSelect = document.getElementById('share-term-select');
let shareTerm = null;
let shareWriting = false;
const shareUid = () => db && userId && auth?.currentUser?.uid === userId && storageGet('guest_mode') !== 'true' ? userId : null;
const shareUrl = id => `${location.origin}${location.pathname}#share=${id}`;
const reportForTerm = (term, hide) => normalizeGradeReport({
  t:term.name, g:calcTermGPA(term), h:hide,
  s:term.subjects.map(subject => ({
    n:subject.name, c:subject.credits,
    gr:!hide ? resultGrade(calcSubject(subject).score, subject).letter : null,
    estimated:false
  }))
});
const shareProblem = error => error?.code === 'permission-denied'
  ? 'Firebase ยังไม่อนุญาตให้สร้างลิงก์แชร์ กรุณาลองใหม่เมื่อเปิดใช้งานการแชร์แล้ว'
  : 'ติดต่อ Firebase ไม่สำเร็จ กรุณาลองใหม่';
const shareCacheKey = uid => `unigrade:shared-links:${uid}`;
const recentShareRecords = uid => {
  if (!uid) return [];
  try {
    const saved = JSON.parse(storageGet(shareCacheKey(uid)));
    return Array.isArray(saved) ? saved.filter(item => item && SHARE_ID.test(item.id) && Number.isFinite(item.at) && Date.now() - item.at < SHARE_LIFETIME_MS).slice(0, 20) : [];
  } catch { return []; }
};
function updateShareAvailability() {
  if (shareModal.hidden) return;
  shareTermSelect.disabled = shareWriting;
  const unavailable = !navigator.onLine ? 'เชื่อมต่ออินเทอร์เน็ตเพื่อสร้างลิงก์'
    : !shareUid() ? 'เข้าสู่ระบบด้วย Google จากหน้าตั้งค่าบัญชีก่อนสร้างลิงก์'
    : !shareTerm?.subjects.length ? 'เพิ่มรายวิชาก่อนสร้างลิงก์' : '';
  shareCreate.disabled = shareWriting || !!unavailable;
  document.getElementById('share-sign-in').hidden=!!shareUid()||!navigator.onLine;
  document.getElementById('share-availability').textContent = unavailable;
}
const updateSharePreview = () => {
  if (!shareTerm) return;
  document.getElementById('share-preview').innerHTML = `<strong>${escapeHTML(shareTerm.name)}</strong><span>${shareTerm.subjects.length} วิชา · ${shareHide.checked ? 'ซ่อนเกรดและ GPA' : 'แสดงเกรดและ GPA'}</span>`;
  const report = reportForTerm(shareTerm, shareHide.checked);
  document.getElementById('share-contents').hidden = !report;
  document.getElementById('share-contents-table').innerHTML = report ? gradeShareTable(report) : '';
};
const shareRevoking = new Set();
const renderShareRecent = () => {
  const recent = recentShareRecords(shareUid());
  document.getElementById('share-recent-panel').hidden = !recent.length;
  document.getElementById('share-recent').innerHTML = recent.map(item =>
    `<div class="share-recent-row"><span><strong>${escapeHTML(item.term)}</strong><small>${escapeHTML(new Date(item.at).toLocaleDateString('th-TH',{day:'numeric', month:'short'}))} · ${item.hidden ? 'ซ่อนเกรด' : 'แสดงเกรด'}</small></span><button type="button" class="btn btn-outline" data-revoke-share="${item.id}" aria-label="ยกเลิกลิงก์แชร์ ${escapeHTML(item.term)}" ${shareRevoking.has(shareUid()+':'+item.id)?'disabled aria-busy="true"':''}>${shareRevoking.has(shareUid()+':'+item.id)?'กำลังยกเลิก…':'ยกเลิกลิงก์'}</button></div>`
  ).join('');
};
document.getElementById('btn-share').addEventListener('click', () => {
  shareTerm = populateReportTermSelect(shareTermSelect);
  shareHide.checked = true;
  shareLinkInput.value = '';
  shareResult.hidden = true;
  shareFeedback.textContent = '';
  updateSharePreview();
  openModal('share-modal');
  updateShareAvailability();
  renderShareRecent();
});
shareTermSelect.addEventListener('change', () => {
  shareTerm = selectedReportTerm(shareTermSelect);
  shareLinkInput.value = '';
  shareResult.hidden = true;
  shareFeedback.textContent = '';
  updateSharePreview();
  updateShareAvailability();
});
shareHide.addEventListener('change', () => {
  updateSharePreview();
  shareResult.hidden = true;
  shareLinkInput.value = '';
});
shareCreate.addEventListener('click', async () => {
  const uid = shareUid();
  if (!uid || shareCreate.disabled) return;
  const term = shareTerm;
  const report = reportForTerm(term, shareHide.checked);
  if (!report) return;
  shareWriting = true;
  shareHide.disabled = true;
  shareFeedback.textContent = 'กำลังบันทึกรายงาน…';
  updateShareAvailability();
  try {
    const id = createGradeShareId();
    const ref = doc(db, SHARE_COLLECTION, id);
    await setDoc(ref, {version:1, owner:uid, createdAt:serverTimestamp(), report});
    const recent = recentShareRecords(uid);
    storageSet(shareCacheKey(uid), JSON.stringify([{id, at:Date.now(), term:report.t, hidden:report.h}, ...recent].slice(0, 20)));
    if (shareModal.hidden || shareUid() !== uid || shareTerm !== term) return;
    shareLinkInput.value = shareUrl(id);
    document.getElementById('share-open').href = shareLinkInput.value;
    shareResult.hidden = false;
    shareFeedback.textContent = 'สร้างลิงก์แล้ว';
    renderShareRecent();
  } catch (error) {
    shareFeedback.textContent = shareProblem(error);
  } finally {
    shareWriting = false;
    shareHide.disabled = false;
    updateShareAvailability();
  }
});
document.getElementById('btn-copy-share').addEventListener('click', async () => {
  if (!shareLinkInput.value) return;
  try {
    await navigator.clipboard.writeText(shareLinkInput.value);
    shareFeedback.textContent = 'คัดลอกลิงก์แล้ว';
  } catch {
    shareLinkInput.select();
    shareFeedback.textContent = 'เลือกลิงก์แล้ว คัดลอกได้จากช่องด้านล่าง';
  }
});
document.getElementById('share-recent').addEventListener('click', event => {
  const button=event.target.closest('button[data-revoke-share]');
  const id = button?.dataset.revokeShare;
  const uid = shareUid();
  const key=uid+':'+id;
  if (!uid || !SHARE_ID.test(id || '') || shareRevoking.has(key)) return;
  if (!navigator.onLine) { shareFeedback.textContent = 'เชื่อมต่ออินเทอร์เน็ตเพื่อยกเลิกลิงก์'; return; }
  showConfirm('ยกเลิกลิงก์แชร์', 'ลิงก์นี้จะเปิดดูรายงานไม่ได้หลังยืนยัน', 'warn', async () => {
    if (shareUid() !== uid || shareRevoking.has(key)) return;
    shareRevoking.add(key);
    button.disabled=true;button.setAttribute('aria-busy','true');button.textContent='กำลังยกเลิก…';
    shareFeedback.textContent='กำลังยกเลิกลิงก์…';
    try {
      await deleteDoc(doc(db, SHARE_COLLECTION, id));
      storageSet(shareCacheKey(uid), JSON.stringify(recentShareRecords(uid).filter(item => item.id !== id)));
      if (shareUid()!==uid) return;
      if (shareLinkInput.value === shareUrl(id)) { shareResult.hidden = true; shareLinkInput.value = ''; }
      shareFeedback.textContent = 'ยกเลิกลิงก์แล้ว';
    } catch { if(shareUid()===uid)shareFeedback.textContent = 'ยกเลิกลิงก์ไม่สำเร็จ กรุณาลองใหม่'; }
    finally {shareRevoking.delete(key);if(shareUid()===uid)renderShareRecent();}
  });
});

function gradeShareTable(data) {
  return `<table aria-label="ผลการเรียนที่แชร์"><thead><tr><th scope="col">รายวิชา</th><th scope="col">หน่วยกิต</th>${data.h ? '' : '<th scope="col">เกรด</th>'}</tr></thead>
    <tbody>${data.s.map(course => `<tr><td>${escapeHTML(course.n)}</td><td>${course.c}</td>${data.h ? '' : `<td><strong>${course.gr || '–'}</strong>${course.estimated ? '<small>คาดการณ์</small>' : ''}</td>`}</tr>`).join('')}</tbody></table>`;
}
function renderSharedPage(data, state = '') {
  const page = document.createElement('main');
  page.className = 'shared-results';
  const heading = data ? escapeHTML(data.t) : 'ผลการเรียนที่แชร์';
  const summary = data?.h ? `${data.s.length} วิชา · ซ่อนเกรดและ GPA` :
    data ? `${data.s.length} วิชา · GPA ${data.g ? data.g.gpa.toFixed(2) : '–'}` : state;
  page.innerHTML = `<section><p class="shared-brand"><img src="assets/shore-mark.svg" alt="" width="36" height="36">UniGrade</p><h1>${heading}</h1>
    <p class="shared-summary" role="status">${escapeHTML(summary)}</p>${data ? gradeShareTable(data) : ''}
    ${data ? '<p class="shared-note">สำเนาจาก UniGrade ผลอย่างเป็นทางการตรวจได้จากระบบทะเบียน</p>' : ''}
    <a class="btn btn-accent" href="${escapeHTML(location.pathname)}">เปิด UniGrade</a></section>`;
  const oldPage = document.querySelector('.shared-results');
  if (oldPage) oldPage.replaceWith(page);
  else document.body.replaceChildren(page);
}
function checkShareLink() {
  const hash = location.hash;
  if (hash.startsWith('#share=')) {
    const id = hash.slice(7);
    if (!SHARE_ID.test(id)) { renderSharedPage(null, 'รูปแบบลิงก์ไม่ถูกต้อง'); return true; }
    if (!db || !navigator.onLine) { renderSharedPage(null, 'เชื่อมต่ออินเทอร์เน็ตแล้วเปิดลิงก์อีกครั้ง'); return true; }
    renderSharedPage(null, 'กำลังเปิดรายงาน…');
    getDocFromServer(doc(db, SHARE_COLLECTION, id)).then(snapshot => {
      const record = snapshot.data();
      const report = record?.version === 1 ? normalizeGradeReport(record.report) : null;
      renderSharedPage(report, 'ลิงก์หมดอายุหรือถูกยกเลิกแล้ว');
    }).catch(error => renderSharedPage(null, error?.code === 'permission-denied'
      ? 'เปิดรายงานไม่ได้ ลิงก์อาจหมดอายุหรือถูกยกเลิกแล้ว' : 'โหลดรายงานไม่สำเร็จ กรุณาลองใหม่'));
    return true;
  }
  if (!hash.startsWith('#s=')) return false;
  renderSharedPage(null,'กำลังเปิดลิงก์แชร์เวอร์ชันเดิม…');
  FEATURE_LIBRARIES.lzString().then(()=>{
    if(location.hash!==hash)return;
    if (hash.length > 100000 || !window.LZString) throw new Error('Invalid legacy link');
    const decoded = LZString.decompressFromEncodedURIComponent(hash.slice(3));
    if (!decoded || decoded.length > 100000) throw new Error('Invalid legacy report');
    const report = normalizeGradeReport(JSON.parse(decoded));
    if (!report) throw new Error('Invalid legacy report');
    renderSharedPage(report);
  }).catch(()=>{if(location.hash===hash)renderSharedPage(null, 'เปิดลิงก์แชร์เวอร์ชันเดิมไม่ได้');});
  return true;
}

// ─── CSV: quoted commas, embedded newlines, and escaped quotes. ───
const parseCSV = text => {
  const rows=[];let row=[],cell='',quoted=false;
  text=String(text).replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
    else if(c===','&&!quoted){row.push(cell);cell='';}
    else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}
    else cell+=c;
    if(rows.length>501||cell.length>10000)throw new Error('CSV too large');
  }
  if(quoted)throw new Error('unclosed quote');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
};
const csvSubjects = text => {
  const rows=parseCSV(text), subjects=[], errors=[];
  rows.forEach((row,index)=>{
    const p=row.map(x=>x.trim());
    if(index===0&&/^(วิชา|ชื่อวิชา|subject|course|name)$/i.test(p[0]))return;
    const name=safeText(p[0],120), credits=p[1]===''?3:Number(p[1]), grade=(p[2]||'').toUpperCase();
    if(!name||p.length<2||!Number.isFinite(credits)||credits<0||credits>20||(grade&&![...ENTRY_GRADES,'W'].includes(grade))){errors.push(index+1);return;}
    subjects.push({id:generateId(),name,credits,note:'',quickMode:!!grade,quickGrade:grade||null,categories:['assignment','midterm','final'].map((type,i)=>({id:generateId(),type,name:['คะแนนเก็บ','สอบกลางภาค','สอบปลายภาค'][i],items:[]}))});
  });
  return {subjects,errors};
};
const importCsvSubjects = subjects => {
  if (!preserveCurrent()) { toast('เก็บสำเนาเดิมไม่ได้ กรุณาส่งออกก่อน', true); return false; }
  const combined = JSON.parse(JSON.stringify(appData));
  const term = combined.terms.find(item => item.id === currentTermId);
  if (!term || term.subjects.length + subjects.length > 500) {
    toast('ไม่พบเทอม หรือวิชารวมเกิน 500 วิชา กรุณาตรวจสอบแล้วลองใหม่', true); return false;
  }
  term.subjects.push(...subjects);
  if (!saveData({requireLocal:true, data:combined})) {
    toast('บันทึก CSV ไม่ได้ ข้อมูลเดิมยังอยู่ กรุณาตรวจสอบพื้นที่จัดเก็บแล้วลองใหม่', true); return false;
  }
  applyData(combined);
  renderApp();
  toast(`นำเข้า ${subjects.length} วิชาแล้ว`);
  return true;
};
document.getElementById('csv-upload')?.addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(f.size>1000000){toast('CSV ต้องไม่เกิน 1 MB',true);return;}
  try{
    const {subjects,errors}=csvSubjects(await f.text());
    if(!subjects.length||subjects.length+getSubjects().length>500){toast('ไม่มีข้อมูลที่นำเข้าได้ หรือวิชารวมเกิน 500 วิชา',true);return;}
    closeModal('csv-modal');
    showConfirm('ตรวจสอบก่อนนำเข้า',`นำเข้าได้ ${subjects.length} วิชา${errors.length ? ' · ข้ามแถวที่ผิด '+errors.join(', ') : ''} ต้องการเพิ่มในเทอมปัจจุบันหรือไม่?`,'add',()=>{
      importCsvSubjects(subjects);
    });
  }catch{toast('อ่าน CSV ไม่ได้ ตรวจเครื่องหมายคำพูดและรูปแบบคอลัมน์',true);}
});


// ─── BUU REG: request-scoped login and a reviewable import. ───
let buuPending = null, buuController = null, buuOwner = null, buuMode = 'grades';
const buuStatus = (message, error = false) => {
  const el = document.getElementById('buu-status'); el.textContent = message; el.dataset.error = String(error);
};
const readRegResponse = async response => {
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;
  if (response.ok && payload && Array.isArray(payload.terms)) return payload;
  const fallback = response.status === 504
    ? 'ระบบใช้เวลาตอบนานเกินไป กรุณาลองดึงข้อมูลอีกครั้ง'
    : 'เซิร์ฟเวอร์ส่งข้อมูล REG ไม่ครบ กรุณาลองใหม่';
  const code = typeof payload?.code === 'string' && /^[A-Z_]{1,48}$/.test(payload.code) ? payload.code : null;
  const error = new Error(payload?.error ? payload.error + (code ? ` (${code})` : '') : fallback);
  error.status = response.status;
  throw error;
};
const regRequestMessage = error => {
  if (error.name === 'TimeoutError' || error.name === 'AbortError') return 'REG ใช้เวลาตอบนานเกินไป กรุณาลองใหม่';
  if (error instanceof TypeError) return navigator.onLine
    ? 'ติดต่อเซิร์ฟเวอร์ UniGrade ไม่สำเร็จ กรุณาลองใหม่'
    : 'อุปกรณ์ออฟไลน์ กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่';
  return error.message;
};
const resetBuuImport = () => {
  buuController?.abort(); buuController = null; buuPending = null; buuOwner = null;
  document.getElementById('buu-form').reset(); document.getElementById('buu-form').hidden = false;
  document.getElementById('buu-password').type = 'password';
  document.getElementById('buu-password-toggle').setAttribute('aria-pressed', 'false');
  document.getElementById('buu-password-toggle').setAttribute('aria-label', 'แสดงรหัสผ่าน');
  document.getElementById('buu-title').textContent = 'เชื่อมต่อ BUU REG';
  document.getElementById('buu-term-picker').open = false;
  document.getElementById('buu-description').hidden = false;
  document.getElementById('buu-preview').hidden = true; document.getElementById('buu-terms').replaceChildren();
  document.getElementById('buu-connect').disabled = false; document.getElementById('buu-connect').removeAttribute('aria-busy'); document.getElementById('buu-update').checked = false;
  buuStatus('');
};
window.openBuuImport = (mode = 'grades') => {
  if (!navigator.onLine) { toast('เชื่อมต่ออินเทอร์เน็ตก่อนเปิด BUU REG', true); return; }
  resetBuuImport();
  buuMode = mode;
  document.getElementById('buu-description').textContent = mode === 'calendar' ? 'ดึงปฏิทินการศึกษาของคุณจาก REG มาแสดงในกำหนดการถัดไป' : 'ใช้บัญชีนิสิตมหาวิทยาลัยบูรพา';
  document.getElementById('buu-back-label').textContent = document.getElementById('settings-reg-page').classList.contains('open') || currentView === 'settings' ? 'ตั้งค่า' : 'กลับ';
  openModal('buu-modal');
};
document.getElementById('buu-password-toggle')?.addEventListener('click', event => {
  const input = document.getElementById('buu-password');
  const visible = input.type === 'password';
  input.type = visible ? 'text' : 'password';
  event.currentTarget.setAttribute('aria-pressed', String(visible));
  event.currentTarget.setAttribute('aria-label', visible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน');
});
document.getElementById('buu-retry')?.addEventListener('click', () => { resetBuuImport(); document.getElementById('buu-username').focus(); });
const selectedRegTerms = () => [...document.querySelectorAll('[data-buu-term]:checked')].map(el=>buuPending.terms[Number(el.dataset.buuTerm)]);
const updateBuuTermSummary = () => {
  if (!buuPending) return;
  const chosen = selectedRegTerms();
  const calendar = document.getElementById('buu-calendar-check').checked && buuPending.calendar;
  const courses = chosen.flatMap(term=>term.subjects);
  const updateExisting = document.getElementById('buu-update');
  updateExisting.disabled = !chosen.length;
  document.getElementById('buu-term-summary').textContent = chosen.length === 1 ? chosen[0].name :
    chosen.length ? `เลือก ${chosen.length} จาก ${buuPending.terms.length} เทอม` : 'ยังไม่ได้เลือกเทอม';
  const rows = chosen.length ? [
    ['รายวิชา', `${courses.length} วิชา · ${Number(courses.reduce((n,c)=>n+Number(c.credits),0).toFixed(2))} หน่วยกิต`, UI_ICONS.book],
    ['ผลการเรียน', `${courses.filter(c=>c.grade).length} วิชามีผลแล้ว`, UI_ICONS.check]
  ] : [];
  if (calendar) rows.push(['ปฏิทินการศึกษา', calendar.events.length+' กำหนดการ',UI_ICONS.calendar]);
  document.getElementById('buu-import-summary').innerHTML = rows.map(([title, detail, icon]) =>
    `<div><dt><span class="subject-list-icon" aria-hidden="true">${icon}</span>${title}</dt><dd>${detail}</dd></div>`).join('');
  const confirm = document.getElementById('buu-import-confirm');
  const impact = document.getElementById('reg-impact');
  confirm.disabled = !chosen.length && !calendar;
  if (!chosen.length) {
    impact.textContent = calendar ? 'นำเข้าเฉพาะปฏิทิน' : 'เลือกเทอมหรือปฏิทินอย่างน้อย 1 รายการ';
    return;
  }
  try {
    // Preview with the real merge rules on a copy without allocating persistent IDs.
    let previewId = 0;
    const result = mergeBuuTerms(appData,chosen,{accountKey:buuPending.accountKey,updateExisting:updateExisting.checked,nextId:()=>--previewId});
    impact.textContent = `เพิ่ม ${result.added} · อัปเดต ${result.updated} · ข้าม ${result.skipped} วิชา` +
      (calendar ? ' · รวมปฏิทิน' : '');
  } catch (error) {
    confirm.disabled = true;
    impact.textContent = error.message;
  }
};
document.getElementById('buu-preview').addEventListener('change', updateBuuTermSummary);
for (const id of ['choose-terms','clear-terms']) {
  document.getElementById(id).onclick = () => {
    document.querySelectorAll('[data-buu-term]').forEach(box=>box.checked = id === 'choose-terms');
    updateBuuTermSummary();
  };
}
document.getElementById('buu-form')?.addEventListener('submit', async event => {
  event.preventDefault(); if (buuController) return;
  if (!navigator.onLine) { buuStatus('อุปกรณ์ออฟไลน์ กรุณาเชื่อมต่ออินเทอร์เน็ตก่อนดึงข้อมูล', true); return; }
  const button = document.getElementById('buu-connect'), passwordInput = document.getElementById('buu-password');
  const controller = new AbortController(); buuController = controller; buuOwner = dataKey();
  const owner = buuOwner;
  button.disabled = true; button.setAttribute('aria-busy','true'); document.getElementById('buu-preview').hidden = true;
  buuStatus('กำลังเข้าสู่ BUU REG และดึงข้อมูลการศึกษา…');
  const timer = setTimeout(() => controller.abort(), 65000);
  try {
    // Clear the visible password immediately; never put credentials in persistent storage.
    const body = JSON.stringify({ username: document.getElementById('buu-username').value.trim(), password: passwordInput.value, mode:buuMode, ownerKey:owner, remember:document.getElementById('buu-remember').checked });
    passwordInput.value = '';
    const response = await fetch('/api/buu/grades', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: controller.signal, cache: 'no-store' });
    const payload = await readRegResponse(response);
    if (buuController !== controller) return;
    if (owner !== dataKey()) throw new Error('บัญชี UniGrade เปลี่ยนไป กรุณาเชื่อมต่อใหม่');
    if (!/^[a-f0-9]{64}$/.test(payload.accountKey)) throw new Error('ข้อมูลจาก REG ไม่ครบถ้วน');
    let calendar = null;
    let calendarWarning = payload.calendarWarning;
    try {
      calendar = normalizeCalendar(payload.calendar);
    } catch (error) {
      if (!payload.terms.length) throw error;
      calendarWarning = 'รูปแบบปฏิทิน REG อ่านไม่ได้ สามารถนำเข้าผลการเรียนได้';
    }
    if (!payload.terms.length && !calendar) throw new Error(payload.calendarWarning || 'REG ไม่ได้ส่งผลการเรียนหรือปฏิทินกลับมา');
    buuPending = {...payload, calendar};
    document.getElementById('buu-calendar-option').hidden=!calendar; document.getElementById('buu-calendar-check').checked=!!calendar;
    document.getElementById('buu-calendar-summary').textContent=calendar ? `ปฏิทิน ${calendar.termKey} · ${calendar.groupName} · ${calendar.events.length} รายการ` : '';
    document.getElementById('buu-update').closest('label').hidden=!payload.terms.length || buuMode==='calendar';
    document.getElementById('buu-term-picker').hidden = !payload.terms.length;
    document.querySelector('.buu-review-heading').hidden = !payload.terms.length;
    document.getElementById('buu-terms').innerHTML = payload.terms.map((term, index) => `<div class="buu-term"><label class="buu-term-label"><input type="checkbox" data-buu-term="${index}" checked><strong>${escapeHTML(term.name)}</strong><small>${term.subjects.length} วิชา</small></label><div class="buu-table-wrap"><table class="buu-table"><thead><tr><th scope="col">รายวิชา</th><th scope="col">หน่วยกิต</th><th scope="col">เกรด</th></tr></thead><tbody>${term.subjects.map(s=>`<tr><td><code>${escapeHTML(s.code)}</code>${escapeHTML(s.name)}</td><td>${Number(s.credits)}</td><td class="buu-grade">${document.documentElement.classList.contains('hide-grades') ? '••' : escapeHTML(s.grade || (s.status === 'hidden' ? 'ยังไม่เปิดเผย' : 'รอประกาศ'))}</td></tr>`).join('')}</tbody></table></div></div>`).join('');
    updateBuuTermSummary();
    document.getElementById('buu-form').hidden = true; document.getElementById('buu-preview').hidden = false;
    document.getElementById('buu-title').textContent = 'ตรวจข้อมูลจาก REG';
    document.querySelector('#buu-preview .buu-warning').textContent = payload.terms.length ?
      'เลือกเทอมด้านล่าง แล้วตรวจยอดก่อนยืนยัน' : 'ตรวจสอบปฏิทินก่อนยืนยัน';
    document.getElementById('buu-description').hidden = true;
    const notes = [calendarWarning, payload.rememberWarning];
    buuStatus(notes.filter(Boolean).join('\n'));
    (payload.terms.length ? document.querySelector('#buu-term-picker > summary') : document.getElementById('buu-calendar-check')).focus({preventScroll:true});
  } catch (error) {
    if (buuController === controller) {
      buuPending = null;
      buuStatus(regRequestMessage(error), true);
    }
  } finally {
    clearTimeout(timer);
    if (buuController === controller) { buuController = null; button.disabled = false; button.removeAttribute('aria-busy'); }
  }
});
document.getElementById('buu-import-confirm')?.addEventListener('click', () => {
  if (!buuPending) return;
  if (buuOwner !== dataKey()) { resetBuuImport(); buuStatus('บัญชี UniGrade เปลี่ยนไป กรุณาเชื่อมต่อใหม่', true); return; }
  const terms = selectedRegTerms();
  const includeCalendar = document.getElementById('buu-calendar-check').checked && !!buuPending.calendar;
  if (!terms.length && !includeCalendar) { buuStatus('เลือกเทอมหรือปฏิทินที่ต้องการนำเข้า', true); return; }
  const previous = appData;
  try {
    const result = mergeBuuTerms(appData, terms, { accountKey: buuPending.accountKey, updateExisting: document.getElementById('buu-update').checked, nextId: generateId });
    if(includeCalendar)result.data.calendar=buuPending.calendar;
    regRuntime.pausedOwner=null;regRuntime.error='';
    const oldSync=appData.regSync?.accountKey===buuPending.accountKey ? appData.regSync : null;
    const priorKeys=appData.terms.filter(t=>t.regAccountKey===buuPending.accountKey).map(t=>t.regTermKey);
    result.data.regSync={accountKey:buuPending.accountKey,enabled:!!buuPending.remembered,
      termKeys:[...new Set([...(oldSync?.termKeys || priorKeys),...terms.map(t=>t.key)])],
      allTerms:buuMode==='calendar' ? !!oldSync?.allTerms : terms.length===buuPending.terms.length,
      calendar:includeCalendar || !!oldSync?.calendar,lastSyncAt:new Date().toISOString(),remembered:buuPending.remembered};
    const next = normalizeAppData(result.data);
    if (!syncSizeOK(JSON.stringify(next))) throw new Error('ข้อมูลมีขนาดเกินกำหนด กรุณาเลือกเทอมให้น้อยลง');
    if (!preserveCurrent()) throw new Error('เก็บสำเนาเดิมไม่ได้ กรุณาส่งออกข้อมูลก่อนนำเข้า');
    applyData(next);
    const target = appData.terms.find(t=>t.regTermKey === terms.at(-1)?.key && t.regAccountKey === buuPending.accountKey);
    if (target) currentTermId = target.id;
    if (!saveData({requireLocal:true})) { applyData(previous); throw new Error('บันทึกไม่ได้ ข้อมูลเดิมยังอยู่ กรุณาลองใหม่'); }
    closeModal('buu-modal');
    if (activeModal?.id === 'settings-reg-page') closeModal(activeModal.id);
    switchView(includeCalendar ? 'dashboard' : 'subjects');
    toast(includeCalendar ? `อัปเดตปฏิทินแล้ว${terms.length ? ' · เพิ่ม '+result.added+' วิชา' : ''}` : `นำเข้า ${result.added} วิชา · อัปเดต ${result.updated} · ข้าม ${result.skipped}`);
  } catch (error) { buuStatus(error.message, true); }
});

// Remembered REG credentials stay in an encrypted HttpOnly cookie, never appData.
const regRuntime={busy:false,lastAttempt:0,error:'',pausedOwner:null,promise:null,generation:0};
function renderRegSyncStatus(){
  const config=appData.regSync;
  const offline = !navigator.onLine;
  let message=offline ? 'ออฟไลน์ · การอัปเดต BUU REG ต้องใช้อินเทอร์เน็ต' : regRuntime.error || (!config?.remembered ? 'เชื่อมต่อ REG และเลือกจำบัญชี เพื่ออัปเดตครั้งถัดไปได้ทันที' : regRuntime.busy ? 'กำลังอัปเดตข้อมูล REG…' : config.lastSyncAt ? `อัปเดต REG ล่าสุด ${new Date(config.lastSyncAt).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}` : 'พร้อมอัปเดตข้อมูล REG');
  if(config?.enabled && !offline && !regRuntime.error && !regRuntime.busy)message+=' · อัตโนมัติทุก 5 นาทีขณะเปิดแอป';
  document.querySelectorAll('[data-reg-sync-status]').forEach(el=>{el.textContent=message;});
  const railStatus = document.getElementById('rail-reg-status');
  if (railStatus) railStatus.textContent = offline ? 'ออฟไลน์' : config?.lastSyncAt ? new Date(config.lastSyncAt).toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'}) + ' น.' : 'เชื่อมต่อระบบทะเบียน';
  document.querySelectorAll('[data-reg-auto-toggle]').forEach(el=>{el.textContent=config?.enabled ? 'ปิดอัปเดตอัตโนมัติ' : 'เปิดอัปเดตอัตโนมัติ';});
  const remembered = !!config?.remembered;
  const auto = document.getElementById('settings-reg-auto');
  auto.checked = remembered && !!config.enabled;
  auto.disabled = !remembered;
  document.getElementById('settings-reg-action-label').textContent = remembered ? 'อัปเดตข้อมูล REG ทันที' : 'เชื่อมต่อ BUU REG';
  document.getElementById('settings-reg-auto-detail').textContent = remembered ? 'ทุก 5 นาทีขณะเปิดแอป' : 'เชื่อมต่อและจำบัญชีก่อนเปิดใช้';
  document.getElementById('settings-reg-forget').disabled = !remembered || offline;
  const offlineHint = document.querySelector('.welcome-offline');
  if (offlineHint) offlineHint.hidden = !offline;
  document.querySelectorAll('[data-reg-update]').forEach(el=>{el.disabled=regRuntime.busy || offline;el.setAttribute('aria-busy',String(regRuntime.busy));});
  const subjectReg = document.querySelector('.subject-reg-action');
  if (subjectReg) subjectReg.textContent = remembered ? 'อัปเดต REG' : 'นำเข้า REG';
  const calendarReg = document.getElementById('calendar-reg-action');
  if (calendarReg) calendarReg.textContent = remembered ? 'อัปเดตปฏิทิน' : 'นำเข้าปฏิทิน REG';
}
async function runRegRefresh(manual=false,mode='grades'){
  const config=appData.regSync,owner=dataKey();
  if(!config?.remembered){if(manual)openBuuImport(mode);return;}
  if (regRuntime.busy || !owner || !isAppStarted) return;
  if (syncConflict) {
    if (manual) toast('จัดการข้อมูลซิงก์ที่ขัดแย้งก่อนอัปเดต REG', true);
    return;
  }
  if (manual && !navigator.onLine) { toast('เชื่อมต่ออินเทอร์เน็ตก่อนอัปเดต REG', true); return; }
  if (manual && mode !== 'calendar' && !config.allTerms && !config.termKeys.length) {
    openBuuImport('grades');
    buuStatus('เลือกเทอมที่ต้องการนำเข้าผลการเรียน');
    return;
  }
  if(!manual && (!config.enabled || document.hidden || regRuntime.pausedOwner===owner || Date.now()-Math.max(regRuntime.lastAttempt,Date.parse(config.lastSyncAt)||0)<300000))return;
  const generation=regRuntime.generation;
  regRuntime.busy=true;regRuntime.lastAttempt=Date.now();regRuntime.error='';renderRegSyncStatus();
  try{
    const response=await fetch('/api/buu/refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ownerKey:owner,accountKey:config.accountKey,calendarOnly:mode==='calendar' || !config.allTerms && !config.termKeys.length}),cache:'no-store',signal:AbortSignal.timeout(65000)});
    const payload = await readRegResponse(response);
    if (mode === 'calendar') {
      payload.calendar = normalizeCalendar(payload.calendar);
      if (!payload.calendar) throw new Error('ไม่พบข้อมูลปฏิทินที่ยืนยันได้จาก REG');
    }
    if(owner!==dataKey() || generation!==regRuntime.generation)return;
    const old=appData;
    const result=applyRegUpdate(appData,payload,generateId,{calendarOnly:mode==='calendar'}),next=normalizeAppData(result.data);
    if(!syncSizeOK(JSON.stringify(next)))throw new Error('ข้อมูล REG มีขนาดเกินกำหนด');
    if(!preserveCurrent())throw new Error('สำรองข้อมูลเดิมไม่ได้ กรุณาส่งออกก่อนอัปเดต');
    applyData(next);
    if(!saveData()){applyData(old);throw new Error('บันทึกข้อมูลไม่ได้ ข้อมูลเดิมยังอยู่');}
    regRuntime.pausedOwner=null;
    // Keep in-progress coursework input undisturbed during automatic refreshes.
    if(!subjectDraft && !document.querySelector('.modal-overlay.open') && (!document.activeElement || !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)))renderApp();
    regRuntime.error = [config.calendar ? payload.calendarWarning : null, payload.rememberWarning].filter(Boolean).join(' · ');
    if (manual) {
      const resultMessage = mode === 'calendar' ? 'อัปเดตปฏิทิน REG แล้ว' : 'อัปเดตผลการเรียนจาก REG แล้ว';
      toast([resultMessage,regRuntime.error].filter(Boolean).join(' · '));
    }
    return true;
  }catch(error){
    if(owner!==dataKey() || generation!==regRuntime.generation)return;
    regRuntime.error = regRequestMessage(error);
    if(error.status===401){regRuntime.pausedOwner=owner;if(manual){openBuuImport(mode);toast('กรุณาเชื่อมต่อ REG เพื่อจำบัญชีอีกครั้ง',true);}}
    else if(manual)toast(regRuntime.error,true);
    return false;
  }finally{regRuntime.busy=false;renderRegSyncStatus();}
}
window.updateRegNow=(mode='grades')=>{
  const task=()=>runRegRefresh(true,mode);
  regRuntime.promise=navigator.locks ? navigator.locks.request('unigrade-reg-refresh',task) : task();
  return regRuntime.promise;
};
window.toggleRegAutoSync=()=>{
  if(!appData.regSync?.remembered){openBuuImport();return;}
  appData.regSync.enabled=!appData.regSync.enabled;regRuntime.pausedOwner=null;saveData();renderRegSyncStatus();
  toast(appData.regSync.enabled?'เปิดอัปเดต REG อัตโนมัติแล้ว':'ปิดอัปเดต REG อัตโนมัติแล้ว');
};
async function forgetRegAccount(showMessage=true){
  const owner=dataKey(),accountKey=appData.regSync?.accountKey || buuPending?.accountKey || '0'.repeat(64);
  regRuntime.generation++;regRuntime.pausedOwner=owner;
  try{await regRuntime.promise;}catch{}
  try{const response=await fetch('/api/buu/refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ownerKey:owner || 'signed-out',accountKey,disconnect:true}),signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error('disconnect failed');}catch{if(showMessage){toast('ลบบัญชีที่จำไว้ไม่สำเร็จ กรุณาลองใหม่',true);return;}}
  if(owner===dataKey()){appData.regSync=null;saveData();regRuntime.error='';renderRegSyncStatus();}
  if(showMessage)toast('ลบบัญชี REG ที่จำไว้แล้ว ข้อมูลการเรียนยังอยู่');
}
window.forgetRegAccount=forgetRegAccount;
document.getElementById('settings-reg-auto').addEventListener('change', () => {
  window.toggleRegAutoSync();
  renderRegSyncStatus();
});
document.getElementById('settings-reg-forget').addEventListener('click', () => {
  showConfirm('ลบบัญชี REG ที่จำไว้', 'ครั้งถัดไปต้องกรอกรหัสนิสิตและรหัสผ่านใหม่ ข้อมูลการเรียนที่นำเข้าแล้วยังอยู่', 'delete', () => forgetRegAccount());
});
const maybeRefreshReg=()=>{
  if(!appData.regSync?.enabled || regRuntime.busy || document.hidden)return;
  const task=()=>runRegRefresh(false);
  regRuntime.promise=navigator.locks ? navigator.locks.request('unigrade-reg-refresh',{ifAvailable:true},lock=>lock?task():undefined) : task();
};
setInterval(maybeRefreshReg,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)maybeRefreshReg();});
window.addEventListener('focus',maybeRefreshReg);

window.dismissRegIntro=()=>{storageSet((dataKey() || 'st_data:guest')+':reg-intro-dismissed','true');renderDashboard();renderRegSyncStatus();};

// Calendar export is a downloadable snapshot and never sends account credentials.
const calendarExportSelection=()=>collectCalendarEvents({calendar:appData.calendar,term:getTerm()},{
  includeReg:document.getElementById('calendar-export-reg').checked,
  includeCourse:document.getElementById('calendar-export-course').checked,
  includePast:document.getElementById('calendar-export-range').value==='all'
});
let calendarExportBusy = false;
const updateCalendarExportCount=()=>{
  const count=calendarExportSelection().length;
  document.getElementById('calendar-export-count').textContent=count ? `${count} รายการ` : 'ไม่มีรายการให้ส่งออก';
  const button = document.getElementById('calendar-export-download');
  button.disabled = calendarExportBusy || !count;
};
window.openCalendarExport=()=>{
  const reg=document.getElementById('calendar-export-reg');reg.disabled=!appData.calendar?.events.length;reg.checked=!reg.disabled;
  const course=document.getElementById('calendar-export-course');course.checked=true;
  document.getElementById('calendar-export-term').textContent = getTerm().name;
  document.getElementById('calendar-export-reg-detail').textContent = reg.disabled ? 'ยังไม่ได้นำเข้าปฏิทิน' : appData.calendar.termKey;
  document.getElementById('calendar-export-range').value='upcoming';
  document.getElementById('calendar-export-feedback').textContent='';
  updateCalendarExportCount();openModal('calendar-export-modal');
};
['calendar-export-reg','calendar-export-course','calendar-export-range'].forEach(id=>document.getElementById(id)?.addEventListener('change',updateCalendarExportCount));
document.getElementById('calendar-export-download')?.addEventListener('click',async()=>{
  if (calendarExportBusy) return;
  calendarExportBusy = true;
  updateCalendarExportCount();
  const feedback=document.getElementById('calendar-export-feedback');feedback.textContent='กำลังสร้างไฟล์ปฏิทิน…';
  try{
    const events=calendarExportSelection(),ics=await buildCalendarIcs(events);
    downloadFile(new Blob([ics],{type:'text/calendar;charset=utf-8'}), `UniGrade_Schedule_${fileDate()}.ics`);
    feedback.textContent=`ดาวน์โหลด ${events.length} รายการแล้ว เปิดไฟล์ด้วยแอป Calendar หรือนำเข้า Google Calendar`;
    toast(`ส่งออกปฏิทิน ${events.length} รายการแล้ว`);
  }catch(error){feedback.textContent=error.message || 'ส่งออกไม่สำเร็จ กรุณาลองใหม่';}
  finally{calendarExportBusy = false; updateCalendarExportCount();}
});

const goBluda=(next)=>{
 const owner=dataKey(),term=currentTermId;
 if(!owner||owner!==dataOwner||document.documentElement.classList.contains('hide-grades')){toast('ปิดโหมดซ่อนเกรดก่อนใช้บลูด้า',true);return;}
 confirmWorkspaceLeave(()=>{
   if(owner!==dataKey()||term!==currentTermId||document.documentElement.classList.contains('hide-grades'))return;
   while(activeModal)closeModal(activeModal.id);
   if(currentView!=='assistant')switchView('assistant');
   if(currentView==='assistant')next();
 });
};
window.openGeminiCoach=(scope,subjectId,focus)=>{
 const selected=scope||(currentView==='subject'?'subject':currentView==='analytics'?'all':'term');
 const subject=subjectId??(currentView==='subject'?currentSubjId:null);
 goBluda(()=>assistantUI.beginPlan(selected,subject,focus));
};
window.openBludaHistory=()=>goBluda(()=>openModal('settings-gemini-history'));
let historyDatabase;
try { historyDatabase = window.indexedDB; } catch {}
const geminiHistoryStore = createAiHistoryStore({
  database: historyDatabase,
  readLegacy(key) { try { return normalizeAiHistory(JSON.parse(storageGet(key) || '[]')); } catch { return []; } },
  writeLegacy: (key, history) => storageSet(key, JSON.stringify(history)),
  clearLegacy: storageRemove
});
const historyFor = (owner, change) => owner
  ? geminiHistoryStore(owner + ':gemini-logs:v1', change) : Promise.reject(new Error('ไม่พบข้อมูลบัญชี'));
let historyRenderId = 0;
async function renderGeminiLogs(){
  const root = document.getElementById('gemini-log-list');
  const clear = document.getElementById('btn-clear-gemini-logs');
  const owner = dataKey(), renderId = ++historyRenderId;
  clear.hidden = true;
  root.textContent = 'กำลังเปิดประวัติ…';
  let history;
  try { history = await historyFor(owner); }
  catch {
    if (owner === dataKey() && renderId === historyRenderId) root.textContent = 'เปิดประวัติไม่ได้ กรุณาลองเปิดหน้านี้ใหม่';
    return;
  }
  if (owner !== dataKey() || renderId !== historyRenderId) return;
  clear.hidden = !history.length;
  if(!history.length){root.innerHTML='<div class="gemini-log-empty">เมื่อวิเคราะห์สำเร็จ คำตอบจะปรากฏตรงนี้</div>';return;}
  const scopeLabel={term:'เทอมที่เลือก',all:'ทุกเทอม',subject:'รายวิชา'};
  root.innerHTML=history.map(entry=>`<button type="button" class="settings-row gemini-log-item" data-gemini-log="${escapeHTML(entry.id)}">
    <span class="settings-row-icon icon-purple"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"/></svg></span>
    <span class="settings-row-label gemini-log-copy"><strong>${escapeHTML(entry.headline || 'คำแนะนำการอ่าน')}</strong><small>${new Date(entry.generatedAt).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})} · ${scopeLabel[entry.scope] || 'เทอมที่เลือก'} · ${entry.courseCount} วิชา</small></span>
    <svg class="settings-row-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
  </button>`).join('');
  root.querySelectorAll('[data-gemini-log]').forEach(button=>button.addEventListener('click',()=>openGeminiLog(button.dataset.geminiLog)));
}
window.openGeminiLog = async id => {
  const owner = dataKey();
  try {
    const history = await historyFor(owner);
    if (owner !== dataKey() || activeModal?.id !== 'settings-gemini-history') return;
    const entry = history.find(item => item.id === id);
    if (!entry) { renderGeminiLogs(); toast('ไม่พบประวัติรายการนี้', true); return; }
    document.getElementById('gemini-log-meta').textContent = `${new Date(entry.generatedAt).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})} · ${entry.courseCount} วิชา · ${entry.model}`;
    document.getElementById('gemini-log-delete').dataset.logId = entry.id;
    renderGeminiReport(entry.payload, {scope:entry.scope, terms:entry.terms}, 'gemini-log-result', false);
    openModal('gemini-log-modal');
  } catch { toast('เปิดประวัติรายการนี้ไม่ได้', true); }
};
async function updateGeminiHistory(button, change, message, close = false) {
  if (button.disabled) return;
  button.disabled = true;
  const owner = dataKey();
  try {
    await historyFor(owner, change);
    if (owner !== dataKey()) return;
    if (close) closeModal('gemini-log-modal');
    renderGeminiLogs();
    toast(message);
  } catch { toast('แก้ไขประวัติไม่ได้ กรุณาลองอีกครั้ง', true); }
  finally { button.disabled = false; }
}
document.getElementById('gemini-log-delete').addEventListener('click', event => {
  const button = event.currentTarget;
  const id = button.dataset.logId;
  updateGeminiHistory(button, list => list.filter(item => item.id !== id), 'ลบคำแนะนำแล้ว', true);
});
document.getElementById('btn-clear-gemini-logs').addEventListener('click', event => {
  const button = event.currentTarget;
  showConfirm('ล้างประวัติแผนการอ่าน', 'ลบคำแนะนำทั้งหมดที่เก็บในอุปกรณ์นี้หรือไม่?', 'delete',
    () => updateGeminiHistory(button, () => [], 'ล้างประวัติแผนการอ่านแล้ว'));
});
const aiList = items => `<ul>${(items || []).map(text => `<li>${escapeHTML(text)}</li>`).join('')}</ul>`;
const aiSafeUrl=value=>{try{const url=new URL(value);return url.protocol==='https:'?url.href:null;}catch{return null;}};
function renderGeminiReport(payload,context,rootId='gemini-result',scroll=true){
  const r=payload.report,byId=new Map(context.terms.flatMap(t=>t.subjects.map(s=>[s.id,s]))),badge={provided:'จากเนื้อหาที่คุณให้',inferred:'เสนอจากชื่อวิชา',source:'อ้างอิงข้อมูลที่ค้นพบ'};
  const root=typeof rootId==='string'?document.getElementById(rootId):rootId;
  root.innerHTML=`<div class="gemini-report-head"><span class="gemini-eyebrow">คำแนะนำเฉพาะคุณ · ${escapeHTML(payload.model)}</span><h2>${escapeHTML(r.headline)}</h2><p>${escapeHTML(r.overview)}</p><small>วิเคราะห์ ${payload.courseCount} วิชา · ${new Date(payload.generatedAt).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})}</small></div>
    <div class="gemini-two-col"><section class="gemini-block"><h3>จุดแข็งที่ต่อยอดได้</h3>${aiList(r.strengths)}</section><section class="gemini-block"><h3>จุดที่ควรตรวจและปรับปรุง</h3>${aiList(r.blindSpots)}</section></div>
    <section class="gemini-block"><h3>เริ่มจากสิ่งเหล่านี้ก่อน</h3>${(r.priorities || []).map((p,i)=>`<article class="gemini-priority"><span>${i+1}</span><div><h4>${escapeHTML(p.title)}</h4><small>${escapeHTML(byId.get(p.courseId)?.name || '')}</small><p>${escapeHTML(p.rationale)}</p>${aiList(p.steps)}</div></article>`).join('')}</section>
    <section><h3 class="gemini-section-title">รายละเอียดและหัวข้อเตรียมตัวรายวิชา</h3>${(r.courses || []).map(c=>{const subject=byId.get(c.courseId);return `<details class="gemini-course" ${context.scope==='subject'?'open':''}><summary><span>${escapeHTML(subject?.name || 'รายวิชา')}<small>${subject?.credits ?? 0} หน่วยกิต · เกรดที่บันทึก ${escapeHTML(subject?.grade || '-')}</small></span><span aria-hidden="true">＋</span></summary><div class="gemini-course-body"><p>${escapeHTML(c.summary)}</p><h4>สิ่งที่เห็นจากข้อมูล</h4>${aiList(c.observedFacts)}<h4>เนื้อหาที่ควรเตรียมและทบทวน</h4>${(c.topics || []).map(t=>`<article class="gemini-topic"><span class="gemini-basis">${badge[t.basis] || badge.inferred}</span><h4>${escapeHTML(t.topic)}</h4><p>${escapeHTML(t.why)}</p><p><strong>ลองฝึก:</strong> ${escapeHTML(t.practice)}</p></article>`).join('')}<h4>แผนปรับปรุงวิชานี้</h4>${aiList(c.prepSteps)}<p class="gemini-target-advice">${escapeHTML(c.targetAdvice)}</p></div></details>`;}).join('')}</section>
    <section class="gemini-block"><h3>แผนการอ่านหนังสือส่วนตัว</h3><div class="gemini-weeks">${(r.weeklyPlan || []).map(w=>`<article><small>${escapeHTML(w.week)} · ${Number(w.hours)} ชั่วโมง</small><h4>${escapeHTML(w.focus)}</h4>${aiList(w.actions)}</article>`).join('')}</div></section>
    <div class="gemini-two-col"><section class="gemini-block"><h3>ข้อมูลที่ช่วยให้แนะนำได้ตรงขึ้น</h3>${aiList(r.followUpQuestions)}</section><section class="gemini-block"><h3>ข้อจำกัดของการวิเคราะห์ครั้งนี้</h3>${aiList(r.limitations)}</section></div>
    ${(payload.sources || []).length?`<section class="gemini-block"><h3>แหล่งข้อมูลที่ค้นพบ</h3><ul>${payload.sources.map(s=>{const url=aiSafeUrl(s.url);return url?`<li><a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(s.title)}</a></li>`:'';}).join('')}</ul></section>`:''}
    <p class="gemini-report-notice">คำแนะนำจาก AI อาจคลาดเคลื่อน หัวข้อที่เสนอจากชื่อวิชาไม่ใช่คำยืนยันเนื้อหาสอนหรือข้อสอบ ตรวจสอบกับเอกสารและอาจารย์ก่อนใช้อ้างอิง</p>`;
  if(payload.searchEntryPoint){const frame=document.createElement('iframe');frame.title='Google Search suggestions';frame.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');frame.referrerPolicy='no-referrer';frame.className='gemini-search-suggestions';frame.srcdoc='<!doctype html><meta charset="utf-8">'+payload.searchEntryPoint;root.appendChild(frame);}
  if(scroll)root.scrollIntoView({behavior:'smooth',block:'start'});
}
let installPrompt = null;
let pwaRegistration;
const nativeInstall = document.getElementById('btn-pwa-native-install');
const installStatus = document.getElementById('pwa-install-status');
const updatePwaButton = document.getElementById('btn-pwa-check-update');
const offlineSummary = document.getElementById('pwa-offline-summary');
const offlineDetail = document.getElementById('pwa-offline-detail');
let checkingPwaUpdate = false;
const standalone = matchMedia('(display-mode: standalone)');
const isInstalled = () => standalone.matches || navigator.standalone === true;
const refreshInstallState = () => {
  const installed = isInstalled();
  const offline = !navigator.onLine;
  const shellReady = !!navigator.serviceWorker?.controller;
  nativeInstall.hidden = installed || offline || !installPrompt;
  updatePwaButton.disabled = offline || checkingPwaUpdate || !pwaRegistration;
  document.getElementById('pwa-update-summary').textContent = offline ? 'เชื่อมต่ออินเทอร์เน็ตเพื่อตรวจอัปเดต'
    : checkingPwaUpdate ? 'กำลังตรวจหาเวอร์ชันใหม่…'
    : pwaRegistration ? 'ตรวจหาเวอร์ชันล่าสุดของ UniGrade' : 'ระบบอัปเดตยังไม่พร้อมในเบราว์เซอร์นี้';
  document.getElementById('pwa-offline-notice').hidden = !offline;
  offlineSummary.textContent = shellReady ? 'ไฟล์แอปพร้อมสำหรับเปิดแบบออฟไลน์' : 'เบราว์เซอร์ยังไม่ได้เตรียมแอปสำหรับเปิดแบบออฟไลน์';
  offlineDetail.textContent = shellReady
    ? 'เปิดข้อมูลการเรียนที่เคยบันทึกบนอุปกรณ์นี้ได้เมื่อบัญชีพร้อมใช้งาน การซิงก์ Google, BUU REG และวิเคราะห์การเรียนด้วย AIต้องใช้อินเทอร์เน็ต'
    : 'เชื่อมต่ออินเทอร์เน็ตแล้วเปิด UniGrade ให้โหลดเสร็จ หากยังไม่พร้อม เบราว์เซอร์นี้อาจยังเปิดแอปใหม่ขณะออฟไลน์ไม่ได้';
  document.getElementById('pwa-installed-message').hidden = !installed;
  const isStandalone = navigator.standalone === true || standalone.matches;
  const isAppleTouch = /iPhone|iPod|iPad/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const isWide = document.documentElement.classList.contains('wide-device');
  document.documentElement.classList.toggle('pwa-standalone', isStandalone);
  document.documentElement.classList.toggle('ios-standalone', navigator.standalone === true && !isWide);
  document.documentElement.classList.toggle('ipados-standalone', isStandalone && isAppleTouch && isWide);
};
refreshInstallState();
standalone.addEventListener?.('change', refreshInstallState);
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  refreshInstallState();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  refreshInstallState();
  installStatus.textContent = 'ติดตั้ง UniGrade แล้ว';
});
document.getElementById('btn-pwa-install').addEventListener('click', () => {
  openModal('pwa-install-modal');
});
nativeInstall.addEventListener('click', async () => {
  const prompt = installPrompt;
  if (!prompt || !navigator.onLine) return;
  installPrompt = null;
  refreshInstallState();
  try {
    const result = await prompt.prompt();
    const choice = result ?? await prompt.userChoice;
    if (isInstalled()) return;
    installStatus.textContent = choice?.outcome === 'dismissed'
      ? 'ยังไม่ได้ติดตั้ง เปิดวิธีติดตั้งด้านบนได้ทุกเมื่อ'
      : 'ส่งคำขอติดตั้งแล้ว';
  } catch {
    installStatus.textContent = 'เปิดวิธีติดตั้งจากเมนูเบราว์เซอร์ด้านบนเพื่อดำเนินการต่อ';
  }
});
const pwaUpdateBanner = document.getElementById('pwa-update-banner');
const pwaUpdateBannerTitle = document.getElementById('pwa-update-banner-title');
const pwaUpdateBannerSummary = document.getElementById('pwa-update-banner-summary');
const pwaUpdateSubtitle = document.getElementById('pwa-update-subtitle');
const pwaUpdateNotes = document.getElementById('pwa-update-notes');
let pwaUpdateDismissed = false;
let pwaLastUpdateCheck = 0;
let pwaReleaseNotesPromise = null;
const loadReleaseNotes = () => {
  if (!navigator.onLine) return Promise.resolve(null);
  if (!pwaReleaseNotesPromise) {
    pwaReleaseNotesPromise = fetch(`./release-notes.json?t=${Date.now()}`, {cache:'no-store'})
      .then(res => res.ok ? res.json() : null)
      .catch(() => null);
  }
  return pwaReleaseNotesPromise;
};
const renderReleaseNotes = notes => {
  if (!pwaUpdateNotes) return;
  if (!notes || (!Array.isArray(notes.highlights) && !Array.isArray(notes.history))) {
    pwaUpdateNotes.hidden = true;
    pwaUpdateNotes.replaceChildren();
    return;
  }
  const meta = [notes.version ? `เวอร์ชัน ${notes.version}` : '', notes.date || ''].filter(Boolean).join(' · ');
  if (pwaUpdateSubtitle && meta) pwaUpdateSubtitle.textContent = `${meta} · พร้อมอัปเดตเมื่อบันทึกงานที่กำลังทำ`;
  if (pwaUpdateBannerTitle && notes.version) pwaUpdateBannerTitle.textContent = `มีเวอร์ชันใหม่ (${notes.version})`;
  const highlights = Array.isArray(notes.highlights) ? notes.highlights.filter(x => typeof x === 'string' && x.trim()) : [];
  if (pwaUpdateBannerSummary && highlights.length) {
    const first = highlights[0];
    pwaUpdateBannerSummary.textContent = highlights.length > 1 ? `${first} และอีก ${highlights.length - 1} รายการ` : first;
  }
  pwaUpdateNotes.replaceChildren();
  if (highlights.length) {
    const heading = document.createElement('strong');
    heading.className = 'pwa-update-notes-title';
    heading.textContent = 'สิ่งที่ปรับปรุงในรอบนี้';
    const list = document.createElement('ul');
    list.className = 'pwa-update-notes-list';
    for (const item of highlights) {
      const li = document.createElement('li');
      li.textContent = item;
      list.append(li);
    }
    pwaUpdateNotes.append(heading, list);
  }
  const history = Array.isArray(notes.history) ? notes.history.slice(1) : [];
  if (history.length) {
    const details = document.createElement('details');
    details.className = 'pwa-update-history';
    const summary = document.createElement('summary');
    summary.textContent = 'ประวัติการปรับปรุงก่อนหน้า';
    details.append(summary);
    for (const round of history) {
      if (!round || !Array.isArray(round.items) || !round.items.length) continue;
      const group = document.createElement('div');
      group.className = 'pwa-update-history-round';
      const label = document.createElement('strong');
      label.textContent = [round.version ? `เวอร์ชัน ${round.version}` : '', round.date || ''].filter(Boolean).join(' · ');
      const ul = document.createElement('ul');
      ul.className = 'pwa-update-notes-list';
      for (const line of round.items) {
        if (typeof line !== 'string' || !line.trim()) continue;
        const li = document.createElement('li');
        li.textContent = line;
        ul.append(li);
      }
      group.append(label, ul);
      details.append(group);
    }
    pwaUpdateNotes.append(details);
  }
  pwaUpdateNotes.hidden = !pwaUpdateNotes.childElementCount;
};
const showPwaUpdateNotice = async (openNow = false) => {
  const notes = await loadReleaseNotes();
  renderReleaseNotes(notes);
  if (openNow) {
    if (pwaUpdateBanner) pwaUpdateBanner.hidden = true;
    openModal('pwa-update-modal');
    return;
  }
  if (!pwaUpdateDismissed && pwaUpdateBanner) pwaUpdateBanner.hidden = false;
};
const trackPwaInstalling = worker => {
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
      pwaReleaseNotesPromise = null;
      refreshInstallState();
      showPwaUpdateNotice(false);
    }
  });
};
document.getElementById('btn-pwa-banner-open')?.addEventListener('click', () => showPwaUpdateNotice(true));
document.getElementById('btn-pwa-banner-dismiss')?.addEventListener('click', () => {
  pwaUpdateDismissed = true;
  if (pwaUpdateBanner) pwaUpdateBanner.hidden = true;
});
updatePwaButton.addEventListener('click', async () => {
  if (updatePwaButton.disabled) return;
  if (pwaRegistration.waiting) { showPwaUpdateNotice(true); return; }
  checkingPwaUpdate = true;
  refreshInstallState();
  installStatus.textContent = '';
  try {
    pwaReleaseNotesPromise = null;
    await pwaRegistration.update();
    const installing = pwaRegistration.installing;
    if (installing?.state === 'installing') {
      await new Promise(resolve => {
        const done = () => {
          if (installing.state === 'installing') return;
          installing.removeEventListener('statechange', done);
          resolve();
        };
        installing.addEventListener('statechange', done);
        done();
      });
    }
    if (!navigator.onLine || activeModal?.id !== 'pwa-install-modal') return;
    if (pwaRegistration.waiting) {
      installStatus.textContent = '';
      showPwaUpdateNotice(true);
    } else {
      installStatus.textContent = 'ตอนนี้ใช้เวอร์ชันล่าสุดแล้ว';
    }
  } catch {
    if (navigator.onLine) installStatus.textContent = 'ตรวจอัปเดตไม่สำเร็จ กรุณาลองใหม่';
  } finally {
    checkingPwaUpdate = false;
    refreshInstallState();
  }
});
document.getElementById('btn-pwa-apply-update').addEventListener('click', async event => {
  const button = event.currentTarget;
  if (hasWorkspaceDraft() || window.unsavedLocal || (localDirty && !await flushSync())) {
    toast('บันทึกงานที่ค้างอยู่ก่อนอัปเดต', true);
    return;
  }
  if (activeModal?.id !== 'pwa-update-modal') return;
  const worker = pwaRegistration?.waiting;
  if (!worker) { location.reload(); return; }
  button.disabled = true;
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {once:true});
  worker.postMessage({type:'ACTIVATE_UPDATE'});
});
const updateConnectionStatus = () => {
  const offline = !navigator.onLine;
  document.documentElement.toggleAttribute('data-offline', offline);
  document.getElementById('offline-status').hidden = !offline;
  document.getElementById('access-offline').hidden = !offline;
  refreshAuthButtons();
  const connect = document.getElementById('buu-connect');
  connect.disabled = offline || !!buuController;
  if (offline && activeModal?.id === 'buu-modal') buuStatus('ออฟไลน์ · เชื่อมต่ออินเทอร์เน็ตก่อนดึงข้อมูลจาก BUU REG', true);
  if (!offline && activeModal?.id === 'buu-modal' && !buuController && !buuPending) buuStatus('');
  renderRegSyncStatus();
  updateShareAvailability();
  updatePdfActions();
  if (offline) installStatus.textContent = '';
  refreshInstallState();
  if (!offline && pwaRegistration && Date.now() - pwaLastUpdateCheck > 30 * 60 * 1000) {
    pwaLastUpdateCheck = Date.now();
    pwaRegistration.update().catch(() => {});
  }
};
window.addEventListener('online', updateConnectionStatus);
window.addEventListener('offline', updateConnectionStatus);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && navigator.onLine && pwaRegistration && Date.now() - pwaLastUpdateCheck > 30 * 60 * 1000) {
    pwaLastUpdateCheck = Date.now();
    pwaRegistration.update().catch(() => {});
  }
});
updateConnectionStatus();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', refreshInstallState);
  navigator.serviceWorker.register('./unigrade-sw.js').then(registration => {
    pwaRegistration = registration;
    pwaLastUpdateCheck = Date.now();
    refreshInstallState();
    registration.addEventListener('updatefound', () => trackPwaInstalling(registration.installing));
    if (registration.installing) trackPwaInstalling(registration.installing);
    if (registration.waiting && navigator.serviceWorker.controller) showPwaUpdateNotice(false);
  }).catch(error => console.warn('Offline shell unavailable', error));
}

// Local-only recovery: retain the active workspace as a draft, never as an awarded grade.
const draftBanner=document.getElementById('draft-recovery-banner');
const draftWriter=(()=>{try{return crypto.randomUUID();}catch{return String(generateId());}})();
let trackedDraft=null, recoveryWarned=false;
const activeDraftStore=()=>{try{return createDraftStore(localStorage,dataKey(),draftWriter);}catch{return null;}};
const captureWorkspaceRecovery=()=>{
  if(!isAppStarted||!hasAppInitialized||dataOwner!==dataKey()||!dataKey())return;
  const store=activeDraftStore();if(!store)return;
  const create=isDraftSubject()?{...subjectDraft,name:draftName.value,regCode:draftCode.value}:null;
  let kind,payload;
  if(scoreDraftDirty()){
    const {subjectId,categoryId,itemId,origin,baseline}=scoreEditing;
    kind='score';payload={subjectId,categoryId,itemId,origin,baseline,courseDraft:create,values:Object.fromEntries(Object.entries(scoreFields).map(([name,input])=>[name,name==='locked'?input.checked:input.value])),destination:scoreCategory.value};
  }else if(noteDraftDirty()){
    kind='note';payload={subjectId:noteEditing.subjectId,baseline:noteEditing.baseline,value:noteInput.value,courseDraft:create};
  }else if(metadataDraftDirty()){
    kind='metadata';payload={subjectId:courseEditing.subjectId,baseline:courseEditing.baseline,values:{name:courseEditName.value,regCode:courseEditCode.value,credits:courseEditCredits.value}};
  }else if(create){
    kind='course-detail';payload={courseDraft:create};
  }else{
    const form=openWorkspaceForm();
    if(workspaceFormDirty(form)){
      const values=Object.fromEntries(new FormData(form));
      if(currentView==='calendar'){
        const item=values.editing?getSubjects().flatMap(s=>s.categories).flatMap(c=>c.items).find(i=>i.id===Number(values.editing)):null;
        kind='calendar';payload={values,baseline:item?JSON.stringify(item):null};
      }else if(currentView==='targets'){
        kind='goal';payload={values,scope:goalScope,baseline:goalScope==='cum'?appData.gpaxTarget??appData.gpaTarget??3:termGoal(getTerm())};
      }else{kind='course';payload={values};}
    }
  }
  if(kind){
    const record={kind,termId:currentTermId,view:currentView,payload};
    // No stable score or backup record is modified by this write.
    const signature=JSON.stringify(record);
    if(trackedDraft?.key===store.key&&trackedDraft.signature===signature)return;
    if(store.save(record)){trackedDraft={owner:dataKey(),key:store.key,signature};recoveryWarned=false;}
    else if(!recoveryWarned){recoveryWarned=true;toast('เก็บแบบร่างอัตโนมัติไม่ได้ กรุณาบันทึกก่อนปิดแอป',true);}
  }else if(trackedDraft?.owner===dataKey()){
    const entry=store.list().find(x=>x.key===trackedDraft.key);
    if(entry)store.remove(entry);
    trackedDraft=null;
  }
  refreshDraftRecoveryBanner();
};
const refreshDraftRecoveryBanner=()=>{
  if(!draftBanner||!isAppStarted||!hasAppInitialized)return;
  const entries=activeDraftStore()?.list()||[];
  // Hide content, including draft existence while an actual editor is active.
  draftBanner.hidden=!entries.length||hasWorkspaceDraft();
  document.getElementById('btn-recover-draft-settings').hidden=!entries.length;
};
const restoreCourseDraftRecord = (record,term)=>{
  const raw=record.payload.courseDraft;
  if(!raw||term.subjects.some(s=>s.id===raw.id))return false;
  const normalized=normalizeSubject(raw);
  if(normalized.id!==raw.id)return false;
  subjectDraft={...normalized,name:String(raw.name||'').slice(0,120),regCode:String(raw.regCode||'').slice(0,12),termId:term.id,status:'draft',entrySelected:raw.entrySelected===true};
  currentSubjId=subjectDraft.id;
  switchView('subject',subjectDraft.id);return true;
};
const restoreWorkspaceRecovery=(entry)=>{
  const {record}=entry,{kind,payload,termId}=record;
  if(record.owner!==dataKey()||dataOwner!==dataKey()||hasWorkspaceDraft()||!activeDraftStore()?.list().some(x=>x.key===entry.key&&JSON.stringify(x.record)===JSON.stringify(record)))return false;
  const term=appData.terms.find(t=>t.id===termId);if(!term)return false;
  const allowedView=['dashboard','subjects','subject','calendar','targets'].includes(record.view)?record.view:'subjects';
  // Verify identity/baseline before replacing editor contents.
  const course=payload.courseDraft||term.subjects.find(s=>s.id===payload.subjectId);
  if(['score','metadata','note'].includes(kind)&&!course)return false;
  if(kind==='score'){
    const category=course.categories?.find(c=>c.id===payload.categoryId);
    const item=category?.items.find(i=>i.id===payload.itemId);
    if(!category||payload.itemId&&(!item||JSON.stringify(item)!==payload.baseline)||!course.categories.some(c=>String(c.id)===String(payload.destination)))return false;
  }
  if(kind==='metadata'&&JSON.stringify(courseMetadata(course))!==JSON.stringify(payload.baseline))return false;
  if(kind==='note'&&(course.note||'')!==payload.baseline)return false;
  if(kind==='goal'&&(payload.scope==='cum'?appData.gpaxTarget??appData.gpaTarget??3:termGoal(term))!==payload.baseline)return false;
  if(document.documentElement.classList.contains('hide-grades')&&['score','goal','course-detail'].includes(kind)){toast('เปิดการแสดงเกรดก่อนกู้แบบร่างนี้',true);return false;}
  if(kind==='course'&&ENTRY_GRADES.includes(payload.values?.mode)&&document.documentElement.classList.contains('hide-grades'))return false;
  if(kind==='calendar'){
    const v=payload.values||{},sub=term.subjects.find(s=>String(s.id)===String(v.course));
    if(!sub)return false;
    if(v.editing){const item=sub.categories.flatMap(c=>c.items).find(i=>i.id===Number(v.editing));if(!item||JSON.stringify(item)!==payload.baseline)return false;}
  }
  currentTermId=termId;
  if(payload.courseDraft){if(!restoreCourseDraftRecord(record,term))return false;}
  else if(kind==='course-detail')return false;
  else if(kind==='course'){
    switchView(allowedView==='dashboard'?'dashboard':'subjects');
    const form=document.getElementById(currentView==='dashboard'?'fast-course':'directory-course-form');
    if(!form)return false;if(form.hidden)document.getElementById(currentView==='dashboard'?'toggle-course':'btn-add-subject')?.click();
    for(const name of ['course','credits','mode','regCode'])form.elements[name].value=String(payload.values?.[name]??'');
    if(form.elements.regCode.value)form.elements.regCode.closest('details').open=true;
    form.elements.course.focus();
  }else if(kind==='calendar'){
    switchView('calendar');const form=document.querySelector('#calendar-planner form');
    if(!form?.restoreCalendarDraft?.(payload.values,payload.baseline))return false;
  }else if(kind==='goal'){
    goalScope=payload.scope==='cum'?'cum':'term';goalOwner=dataKey();switchView('targets');
    const exact=document.getElementById('target-gpa-exact');if(!exact)return false;exact.value=String(payload.values?.goal??'');exact.focus();
  }else{
    switchView(kind==='score'&&['dashboard','calendar'].includes(payload.origin)?payload.origin:'subject',kind==='score'&&payload.origin?null:payload.subjectId);
  }
  if(kind==='score'){
    const subject=payload.courseDraft?getSubject():getSubjects().find(s=>s.id===payload.subjectId);
    openScoreEditor(payload.categoryId,payload.itemId??null,subject,payload.courseDraft?null:payload.origin);
    if(!scoreEditorVisible())return false;
    scoreCategory.value=String(payload.destination);
    for(const [name,input] of Object.entries(scoreFields)){if(name==='locked')input.checked=payload.values?.locked===true;else input.value=String(payload.values?.[name]??'');}
    updateScorePreview();
  }else if(kind==='metadata'){
    document.getElementById('btn-edit-subject').click();
    courseEditName.value=payload.values.name;courseEditCode.value=payload.values.regCode;courseEditCredits.value=payload.values.credits;
  }else if(kind==='note'){
    document.getElementById('btn-subject-note').click();noteInput.value=String(payload.value??'');
  }
  captureWorkspaceRecovery();
  // Only clear the recovered source if the new active draft was durably saved and the source did not change.
  const store=activeDraftStore();if(!recoveryWarned&&trackedDraft?.key===store?.key&&entry.key!==store.key)store.remove(entry);
  return true;
};
const showDraftRecovery=()=>{
  const entries=activeDraftStore()?.list()||[];
  if(!entries.length){toast('ไม่มีแบบร่างที่เก็บไว้');return;}
  const names={course:'เพิ่มรายวิชา','course-detail':'ตั้งค่ารายวิชา',score:'คะแนน',calendar:'กำหนดการ',goal:'เป้าหมาย GPA',metadata:'รายละเอียดวิชา',note:'โน้ต'};
  const list=document.getElementById('draft-recovery-list');list.replaceChildren();
  entries.forEach(entry=>{
    const row=document.createElement('section');row.className='draft-recovery-item';
    const title=document.createElement('strong');title.textContent=names[entry.record.kind]||'แบบร่าง';
    const meta=document.createElement('small');meta.textContent=(appData.terms.find(t=>t.id===entry.record.termId)?.name||'เทอมไม่มีอยู่แล้ว')+' · '+new Date(entry.record.savedAt).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'});
    const restore=document.createElement('button');restore.type='button';restore.className='btn btn-accent';restore.textContent='กู้แบบร่าง';
    const remove=document.createElement('button');remove.type='button';remove.className='btn btn-outline';remove.textContent='ทิ้งแบบร่าง';
    restore.onclick=()=>{closeModal('draft-recovery-modal');if(activeModal?.id==='settings-data-page')closeModal('settings-data-page');confirmWorkspaceLeave(()=>{
      try{if(!restoreWorkspaceRecovery(entry))toast('กู้คืนไม่ได้: ข้อมูลเปลี่ยนหรือไม่พบรายการเดิม แบบร่างยังถูกเก็บไว้',true);else toast('กู้แบบร่างแล้ว ยังไม่ได้บันทึกผลการเรียน');}catch{toast('แบบร่างอ่านไม่ได้หรือข้อมูลเดิมเปลี่ยน',true);}
    });};
    remove.onclick=()=>showConfirm('ทิ้งแบบร่างที่เก็บไว้?','จะลบเฉพาะแบบร่าง ไม่เปลี่ยนผลการเรียนที่บันทึกแล้ว','warn',()=>{if(activeDraftStore()?.remove(entry)){refreshDraftRecoveryBanner();closeModal('draft-recovery-modal');}else toast('แบบร่างมีการเปลี่ยนแปลง กรุณาเปิดใหม่',true);},{destructive:true,confirmLabel:'ทิ้งแบบร่าง'});
    const actions=document.createElement('div');actions.className='draft-recovery-actions';actions.append(restore,remove);row.append(title,meta,actions);list.append(row);
  });
  openModal('draft-recovery-modal');
};
document.getElementById('btn-draft-recovery').addEventListener('click',showDraftRecovery);
document.getElementById('btn-recover-draft-settings').addEventListener('click',showDraftRecovery);
// Synchronous capture for typed fields; deferred capture follows application click/submit handlers.
document.addEventListener('input',captureWorkspaceRecovery);
document.addEventListener('change',captureWorkspaceRecovery);
for(const event of ['click','submit'])document.addEventListener(event,()=>queueMicrotask(captureWorkspaceRecovery));
window.addEventListener('pagehide',captureWorkspaceRecovery);
document.addEventListener('visibilitychange',()=>{if(document.hidden)captureWorkspaceRecovery();});
window.addEventListener('storage',event=>{if(event.key?.startsWith('st_draft:v1:'))refreshDraftRecoveryBanner();});

// Assistant uses the same owner-scoped, local-first Firestore document as the
// rest of the app. Only explicit confirmation writes grades and chat history.
import {prepareAction} from './bluda-actions.js';
function learningContext(){
  const c=assistantContext();
  if(!c.owner||c.hidden)throw Error('ไม่สามารถเข้าถึงข้อมูลได้');
  const info={
    today:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(new Date()),
    name:appData.profileName||(!c.guest&&auth?.currentUser?.uid===userId&&auth.currentUser.displayName)||'',
    currentTermId, cumulative:calcCumGPA(), gpaxTarget:appData.gpaxTarget,
    terms:appData.terms.map(t=>({id:t.id,name:t.name,gpaTarget:termGoal(t),result:calcTermGPA(t),
      forecasts:t.forecastGrades,subjects:t.subjects.map(s=>{
        const result=calcSubject(s);
        return {id:s.id,name:s.name,credits:s.credits,regCode:s.regCode,regStatus:s.regStatus,note:s.note,goalGrade:s.goalGrade,quickMode:s.quickMode,quickGrade:s.quickGrade,customBoundaries:s.customBoundaries,categories:s.categories.map(c=>({id:c.id,type:c.type,name:c.name,items:c.items.map(i=>({id:i.id,name:i.name,score:i.score,maxScore:i.maxScore,weight:i.weight,locked:i.locked,deadline:i.deadline,completed:i.completed}))})),finalized:isFinalized(s),score:s.quickMode?null:result.score,
          grade:s.quickMode?s.quickGrade:resultGrade(result.score,s).letter};
      })})),
    calendar:appData.calendar?.events?.map(({title,start,end})=>({title,start,end})),
    theme:themeChoice,navigation:appData.mobileNav,regConnected:!!appData.regSync?.remembered,regAuto:!!appData.regSync?.enabled
  };
  // Bound the projection without passing raw auth, profile pictures, history or sync credentials.
  const fits=()=>new TextEncoder().encode(JSON.stringify(info)).length<=160000;
  if(!fits()){info.omitted='ข้อมูลบางส่วนย่อเนื่องจากขนาด';for(const t of info.terms){if(t.id===currentTermId)continue;for(const c of t.subjects){delete c.note;delete c.categories;}}}
  if(!fits())for(const t of info.terms)for(const c of t.subjects)delete c.note;
  if(!fits())throw Error('ข้อมูลการเรียนใหญ่เกินไป ลองใช้คำสั่งในเครื่องหรือส่งเฉพาะคำถาม');
  return JSON.stringify(info);
}
const assistantContext = () => ({
  termName:dataKey()===dataOwner?getTerm()?.name:'',
  owner:dataKey()===dataOwner?dataOwner:null,termId:currentTermId,subjects:dataKey()===dataOwner?getSubjects():[],
  history:dataKey()===dataOwner?appData.assistantHistory||[]:[],guest:storageGet('guest_mode')==='true',
  hidden:document.documentElement.classList.contains('hide-grades'),
  signature:JSON.stringify(appData)
});
const assistantRead = () => {
  const c=assistantContext();
  if(!c.owner||c.hidden)return {owner:null,hidden:true,subjects:[]};
  return {owner:c.owner,hidden:false,subjects:c.subjects.map(({id,name,regCode,credits})=>({id,name,regCode,credits})),
    summary:()=>({termName:getTerm().name,term:calcTermGPA(getTerm()),cum:calcCumGPA(),registered:c.subjects.reduce((n,s)=>n+Number(s.credits||0),0)}),
    course:id=>{const s=c.subjects.find(s=>String(s.id)===String(id));if(!s)return null;const result=calcSubject(s);return {score:s.quickMode?null:result.score,grade:resultGrade(result.score,s).letter,finalized:isFinalized(s),quickMode:s.quickMode,items:(s.categories||[]).flatMap(cat=>cat.items.map(({name,score,maxScore,locked})=>({name,score,maxScore,locked})))};},
    plan:(scope,goal)=>{const p=computeGoalPlan(scope,goal);return {...p.result,goal:p.currentTarget,courses:p.rem.map(({name})=>({name}))};},
    schedule:mode=>{
      const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(new Date());
      const tomorrow=new Date(Date.parse(today+'T00:00:00+07:00')+86400000);
      const nextDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(tomorrow);
      let events;
      if(mode==='overdue')events=getAllDeadlines().filter(e=>!e.completed&&e.dl<today);
      else if(mode==='today'||mode==='tomorrow'){
        const day=mode==='today'?today:nextDay;
        events=[...getAllDeadlines().filter(e=>!e.completed&&e.dl===day),...(appData.calendar?.events||[]).filter(e=>calendarEventContainsDay(e,day)).map(e=>({...e,source:'reg'}))];
      }else events=getStudySchedule();
      return events.map(e=>({date:dateLabel(e.dl?e.dl+'T00:00:00+07:00':e.start,true),title:e.source==='reg'?e.title+' (REG)':e.item+' · '+e.subj}));
    }
  };
};
const assistantNavigate = (action,owner,termId) => {
  const c=assistantContext();
  if(!c.owner||c.owner!==owner||c.hidden||c.termId!==termId)return false;
  if(action.id==='coach'){window.openGeminiCoach(action.courseId?'subject':'term',action.courseId,action.focus);return true;}
  if(action.id==='coachHistory'){window.openBludaHistory();return true;}
  if(action.id==='coachReport'){window.openBludaHistory();if(activeModal?.id==='settings-gemini-history')window.openGeminiLog(action.logId);return true;}
  const pages=['dashboard','subjects','targets','calendar','analytics','settings'];
  if(pages.includes(action.id)){switchView(action.id);return true;}
  if(action.id==='subject'){const s=c.subjects.find(s=>String(s.id)===String(action.courseId));if(!s)return false;switchView('subject',s.id);return true;}
  const tools={editSubject:'edit-subject',grade:'open-grade',note:'subject-note',score:'add-score-direct'};
  if(Object.hasOwn(tools,action.id)){
    const s=c.subjects.find(s=>s.id===action.courseId);
    if(!s)return false;
    switchView('subject',s.id);
    const button=document.getElementById('btn-'+tools[action.id]);
    if(!button||button.disabled)return false;
    button.click();return true;
  }
  if(action.id==='draft'){showDraftRecovery();return true;}
  if(action.id==='conflict'){
    if(tabConflictKey===c.owner||conflictRemote&&conflictOwner===c.owner)showSyncConflict();
    else toast('ไม่มีข้อมูลขัดแย้งที่ต้องแก้ไข');
    return true;
  }
  if(action.id==='sync'){
    openModal('settings-account-page');
    const syncButton=document.getElementById('btn-sync-google');
    if(!syncButton.hidden&&!syncButton.disabled)syncButton.focus();
    return true;
  }
  const buttons={pin:'pin-toggle',backup:'backup',restore:'restore',recovery:'recovery',
    addTerm:'add-term',renameTerm:'rename-term',deleteTerm:'delete-term'};
  if(Object.hasOwn(buttons,action.id)){
    const button=document.getElementById('btn-'+buttons[action.id]);
    if(action.id==='recovery'){
      if(!storageGet(c.owner+':recovery')){toast('ยังไม่มีจุดกู้คืนในเครื่องนี้');return true;}
      button.disabled=false;
    }
    if(!button||button.disabled||button.hidden)return false;
    button.click();return true;
  }
  const routes={photo:()=>openModal('settings-profile-picture'),csv:()=>openModal('csv-modal'),help:()=>openModal('settings-help-page'),profile:()=>window.openStudentProfile(),importGrades:()=>window.openBuuImport(),createCourse:()=>window.openCourseCreate(),guide:()=>window.openInfoTab(),finder:()=>window.showFinder(),pdf:()=>document.getElementById('btn-export-pdf').click(),share:()=>document.getElementById('btn-share').click(),calendarExport:()=>window.openCalendarExport(),data:()=>openModal('settings-data-page'),reg:()=>openModal('settings-reg-page'),nav:()=>window.openNavSettings(),account:()=>openModal('settings-account-page'),terms:()=>openModal('settings-term-page'),theme:()=>document.getElementById('btn-theme-toggle-modal').click(),privacy:()=>document.getElementById('btn-hide-grades-settings').click(),install:()=>openModal('pwa-install-modal'),assistant:()=>{}};
  if(!Object.hasOwn(routes,action.id))return false;
  routes[action.id]();return true;
};
const assistantCommit = (rows,ctx,prepared=null) => {
  const c=assistantContext();
  if(!c.owner||c.owner!==dataOwner||c.owner!==ctx.owner||c.termId!==ctx.termId||c.signature!==ctx.signature||c.hidden||syncConflict||tabConflictKey===c.owner)
    return {ok:false,message:'ข้อมูลหรือบัญชีเปลี่ยนแล้ว กรุณาตรวจคำสั่งใหม่'};
  try {
    const before=c.signature, next=prepared?.next??JSON.parse(before);
    if(!prepared)next.terms.find(t=>t.id===c.termId).subjects=buildSmartChanges(rows,getTerm(),{generateId,newCourseCategories,normalizeSubject,scoreProgress});
    const reply=prepared?.removed?'ลบแล้ว '+prepared.count+' วิชา · ย้อนกลับได้จากปุ่มย้อนกลับชุดล่าสุด':'บลูด้าบันทึกให้แล้ว '+rows.length+' รายการค่ะ';
    next.assistantHistory=normalizeAssistantHistory([...(next.assistantHistory||[]),{text:ctx.text,reply,at:Date.now(),messages:[...(Array.isArray(ctx.messages)?ctx.messages:[]),{role:'assistant',text:reply}]}]);
    if(!syncSizeOK(JSON.stringify(next)))return {ok:false,message:'ข้อมูลใหญ่เกินขนาดการซิงก์ กรุณาสำรองและล้างประวัติก่อน'};
    if(!saveData({requireLocal:true,data:next,selectedTermId:next.currentTermId}))return {ok:false,message:'บันทึกไม่ได้ ข้อมูลเดิมไม่เปลี่ยนแปลง'};
    appData=next;bustCache();if(prepared)refreshNativeChanges();return {ok:true,message:reply,undo:{owner:c.owner,before,after:JSON.stringify(next)}};
  } catch(error){return {ok:false,message:error.message};}
};
function refreshNativeChanges(){
  if(currentTermId!==appData.currentTermId)currentSubjId=null;
  currentTermId=appData.currentTermId;
  applyMobileNav();
  renderProfile(storageGet('guest_mode')==='true'?null:auth?.currentUser);
  renderApp();renderRegSyncStatus();
}
const assistantUndo = undo => {
  const c=assistantContext();
  if(c.owner!==undo.owner||c.signature!==undo.after||c.hidden||syncConflict||tabConflictKey===c.owner)return {ok:false,message:'ข้อมูลเปลี่ยนแล้ว ไม่สามารถย้อนกลับอย่างปลอดภัย'};
  const previous=JSON.parse(undo.before);
  if(!saveData({requireLocal:true,data:previous,selectedTermId:previous.currentTermId}))return {ok:false,message:'ย้อนกลับไม่ได้ ข้อมูลเดิมยังอยู่'};
  appData=previous;bustCache();refreshNativeChanges();return {ok:true,message:'ย้อนกลับชุดล่าสุดแล้ว'};
};
function assistantEffectSummary(a,c){
  const v=a.values||{},keys=Object.keys(v),only=(...allowed)=>keys.every(k=>allowed.includes(k));
  if(a.op==='theme'&&only('choice')&&['light','dark','system'].includes(v.choice))return 'เปลี่ยนธีมเป็น '+({light:'สว่าง',dark:'มืด',system:'ตามระบบ'})[v.choice]+' บนอุปกรณ์นี้';
  if(a.op==='syncReg'&&only('mode')&&['grades','calendar'].includes(v.mode)){
    if(!appData.regSync?.remembered)throw Error('ยังไม่ได้เชื่อมต่อ REG ต้องเข้าสู่ระบบ REG ด้วยตัวเองก่อน');
    return 'อัปเดต'+(v.mode==='grades'?'ผลการเรียน':'ปฏิทิน')+'จากบัญชี REG ที่เชื่อมต่อไว้ สำรองข้อมูลเดิมก่อนอัปเดต';
  }
  if(a.op==='exportData'&&only('format','includePast','includeGrades','includeName')&&['backup','pdf','calendar'].includes(v.format)&&['includePast','includeGrades','includeName'].every(k=>!(k in v)||typeof v[k]==='boolean')){
    return v.format==='backup'?'ดาวน์โหลดไฟล์สำรอง JSON ทุกเทอมลงอุปกรณ์นี้':v.format==='calendar'?'ดาวน์โหลดปฏิทิน REG และกำหนดส่งในเทอมนี้เป็น ICS '+(v.includePast?'ทุกวัน':'เฉพาะวันที่ยังไม่ผ่าน'):'ดาวน์โหลด PDF '+c.termName+' · '+(v.includeGrades===false?'ไม่แสดงเกรด':'แสดงเกรด')+' · '+(v.includeName?'แสดงชื่อ':'ไม่แสดงชื่อ');
  }
  throw Error('รายละเอียดคำสั่งไม่ครบหรือไม่รองรับ');
}
async function assistantExecute(a,c){
  const valid=()=>{const now=assistantContext();return !!now.owner&&!now.hidden&&now.owner===c.owner&&now.termId===c.termId&&now.signature===c.signature&&!syncConflict&&tabConflictKey!==c.owner;};
  if(!valid())throw Error('ข้อมูลเปลี่ยนแล้ว กรุณาสั่งใหม่');
  assistantEffectSummary(a,c);const v=a.values;
  if(a.op==='theme'){setThemeChoice(v.choice);return {message:'เปลี่ยนธีมแล้ว'};}
  if(a.op==='syncReg'){
    if(regRuntime.busy||!navigator.onLine)throw Error('ระบบ REG ไม่พร้อม กรุณาลองใหม่');
    const ok=await window.updateRegNow(v.mode);
    if(!ok)throw Error(regRuntime.error||'ยังไม่ได้อัปเดต REG กรุณาตรวจการเชื่อมต่อและเทอมที่เลือก');
    if(dataKey()!==c.owner)throw Error('บัญชีเปลี่ยนแล้ว');
    return {message:'อัปเดต REG สำเร็จแล้ว'};
  }
  if(v.format==='backup'){downloadBackup();return {message:'ส่งไฟล์สำรอง JSON ไปยังรายการดาวน์โหลดแล้ว'};}
  if(v.format==='calendar'){
    const events=collectCalendarEvents({calendar:appData.calendar,term:getTerm()},{includeReg:true,includeCourse:true,includePast:!!v.includePast});
    if(!events.length)throw Error('ไม่มีรายการปฏิทินให้ส่งออก');
    const ics=await buildCalendarIcs(events);if(!valid())throw Error('ข้อมูลเปลี่ยนแล้ว');
    downloadFile(new Blob([ics],{type:'text/calendar;charset=utf-8'}),'UniGrade_Schedule_'+fileDate()+'.ics');return {message:'ส่งไฟล์ ICS '+events.length+' รายการไปยังรายการดาวน์โหลดแล้ว'};
  }
  if(pdfBusy||!getTerm().subjects.length)throw Error('ยังไม่มีวิชาหรือกำลังสร้าง PDF อยู่');
  pdfBusy=true;const grades=v.includeGrades!==false;
  try{const count=await downloadPdfSelection({term:JSON.parse(JSON.stringify(getTerm())),grades,name:v.includeName?document.getElementById('profile-name').textContent:'',date:new Date().toLocaleDateString('th-TH',{dateStyle:'medium',timeZone:'Asia/Bangkok'}),cumulative:grades?calcCumGPA().gpa:null},valid);return {message:'ส่ง PDF '+count+' หน้าไปยังรายการดาวน์โหลดแล้ว'};}
  finally{pdfWrap.replaceChildren();pdfBusy=false;updatePdfActions();}
}
// Store chats alongside the account state without changing the grade revision.
async function assistantThreads(owner,change){
  const valid=()=>owner&&owner===dataKey()&&owner===dataOwner;
  if(!valid())throw Error('บัญชีเปลี่ยนแล้ว');
  const key=owner+':bluda-threads:v2';
  const read=raw=>{try{return normalizeThreads(JSON.parse(raw));}catch{return [];}};
  const legacyKey=owner+':bluda-threads';
  const mergeLegacy=rows=>{
    let legacy;
    try{legacy=JSON.parse(storageGet(legacyKey));}catch{}
    return normalizeThreads([...rows,...(Array.isArray(legacy)?legacy.slice(0,8).map((messages,i)=>({id:'legacy-'+i,at:0,messages})):[])]);
  };
  const ref=getDocRef();
  if(!ref){
    if(storageGet('guest_mode')!=='true')throw Error('บัญชียังไม่พร้อมซิงก์');
    const rows=mergeLegacy(read(storageGet(key)));
    if(!change)return rows;
    const next=normalizeThreads(change(rows));
    if(!storageSet(key,JSON.stringify(next)))throw Error('บันทึกแชทในเครื่องไม่ได้');
    storageRemove(legacyKey);
    return next;
  }
  if(!change&&!storageGet(legacyKey)){
    const snap=await getDocFromServer(ref);
    if(!valid())throw Error('บัญชีเปลี่ยนแล้ว');
    return read(snap.data()?.bludaThreads);
  }
  const rows=await runTransaction(db,async tx=>{
    const snap=await tx.get(ref);
    if(!valid())throw Error('บัญชีเปลี่ยนแล้ว');
    const current=mergeLegacy(read(snap.data()?.bludaThreads));
    const next=normalizeThreads(change?change(current):current);
    tx.set(ref,{bludaThreads:JSON.stringify(next)},{merge:true});
    return next;
  });
  if(!valid())throw Error('บัญชีเปลี่ยนแล้ว');
  storageRemove(legacyKey);return rows;
}
function normalizeThreads(rows){
  if(!Array.isArray(rows))return [];
  return [...new Map(rows.filter(r=>r&&typeof r.id==='string'&&r.id.length<=100&&Array.isArray(r.messages)).map(r=>[r.id,{
    id:r.id,at:Number(r.at)||0,messages:r.messages.filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.text==='string').slice(-40).map(m=>({role:m.role,text:m.text.slice(0,1500)}))
  }])).values()].filter(r=>r.messages.some(m=>m.role==='user')).sort((a,b)=>b.at-a.at).slice(0,12);
}
const assistantUI=mountAssistant(document.getElementById('view-assistant'),{
  threads:assistantThreads,
  learningContext,effectSummary:assistantEffectSummary,execute:assistantExecute,
  prepare:(a,c)=>prepareAction(a,c,{plan:assistantRead().plan,normalizeNav,normalizeSubject,newCourseCategories,generateId,GRADES,calcTermGPA,scoreProgress,isCalendarDate,finalNeeded:finalGoalFor,boundaries:getBoundaries,validBoundaries}),
  apply:(prepared,c)=>assistantCommit([prepared.summary],{...c,text:prepared.summary},prepared),
  get:storageGet,set:storageSet,remove:storageRemove,
  confirmUndo:fn=>showConfirm('ย้อนกลับการแก้ไขล่าสุด','คืนข้อมูลก่อนบลูด้าบันทึกล่าสุด','warn',fn,{confirmLabel:'ย้อนกลับ'}),
  status:async()=>{const res=await fetch('/api/ai/analyze',{cache:'no-store'});return res.json();},
  async request(body,signal){
    const res=await fetch('/api/ai/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal,cache:'no-store'});
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data)throw Error(data?.error||'ติดต่อบลูด้าไม่ได้ กรุณาลองใหม่');
    return data;
  },
  buildPlan(options){
    const data=buildCoachContext(appData,{...options,termId:currentTermId},s=>{
      const result=calcSubject(s);return {letter:resultGrade(result.score,s).letter,score:s.quickMode?null:result.score,finalized:isFinalized(s)};
    });
    return {...data,search:options.search};
  },
  renderPlan:(payload,context,node)=>renderGeminiReport(payload,context,node,false),
  async savePlan(payload,context,owner){
    if(owner!==dataOwner||owner!==dataKey())return false;
    try{const entry=createAiHistoryEntry(payload,context);await historyFor(owner,list=>addAiHistoryEntry(list,entry));return true;}catch{return false;}
  },
  context:assistantContext,owner:()=>dataKey()===dataOwner?dataOwner:null,subjects:()=>dataKey()===dataOwner?getSubjects():[],read:assistantRead,navigate:assistantNavigate,commit:assistantCommit,undo:assistantUndo,
  clearHistory:done=>{const owner=dataKey();showConfirm('ล้างประวัติบลูด้า?','ลบเฉพาะประวัติข้อความ ไม่ลบรายวิชาหรือคะแนน','warn',()=>{
    if(!dataKey()||dataKey()!==owner||dataKey()!==dataOwner||document.documentElement.classList.contains('hide-grades'))return;
    const previous=appData.assistantHistory;appData.assistantHistory=[];
    if(!saveData({requireLocal:true})){appData.assistantHistory=previous;toast('ล้างประวัติไม่ได้',true);return;}
    done();
  },{destructive:true,confirmLabel:'ล้างประวัติ',cancelLabel:'ยกเลิก'});}
});
window.openAssistant=(id=null)=>confirmWorkspaceLeave(()=>{while(activeModal)closeModal(activeModal.id);switchView('assistant');assistantUI.seed('',id);});
window.openAssistantFromScore=()=>{const id=currentCourse(scoreEditing)?.id;window.openAssistant(id);};

const navNames={dashboard:'ภาพรวม',subjects:'รายวิชา',assistant:'บลูด้า',targets:'เป้าหมาย',analytics:'วิเคราะห์',calendar:'ปฏิทิน',settings:'ตั้งค่า'};
let appliedNav='', navDraft=[], navDraftOwner=null;
const applyMobileNav=()=>{
  const selected=normalizeNav(appData.mobileNav), signature=selected.join(',');
  if(appliedNav===signature)return;
  appliedNav=signature;
  const dock=document.getElementById('apple-dock');
  const nodes=new Map([...dock.querySelectorAll('.dock-item[data-view]')].map(b=>[b.dataset.view,b]));
  for(const name of [...selected,...NAV_PAGES.filter(x=>!selected.includes(x))]){
    const b=nodes.get(name);if(!b)continue;b.dataset.mobileVisible=String(selected.includes(name));dock.append(b);
  }
  dock.style.setProperty('--custom-dock-count',String(selected.length));
  dock.dispatchEvent(new Event('unigrade-nav-change'));
};
const drawNavSettings=()=>{
  const list=document.getElementById('nav-settings-list');list.replaceChildren();
  for(const name of [...navDraft,...NAV_PAGES.filter(x=>!navDraft.includes(x))]){
    const index=navDraft.indexOf(name),row=document.createElement('div');row.className='nav-settings-row';
    const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=index>=0;
    check.disabled=index<0&&navDraft.length>=5||index>=0&&navDraft.length<=2;
    check.onchange=()=>{navDraft=check.checked?[...navDraft,name]:navDraft.filter(x=>x!==name);drawNavSettings();};
    label.append(check,document.createTextNode(navNames[name]));row.append(label);
    for(const delta of [-1,1]){const b=document.createElement('button');b.type='button';b.className='btn btn-outline';b.innerHTML=delta<0?'<svg class="audit-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>':'<svg class="audit-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14m-6-6 6 6 6-6"/></svg>';b.setAttribute('aria-label',(delta<0?'เลื่อนขึ้น ':'เลื่อนลง ')+navNames[name]);b.disabled=index<0||index+delta<0||index+delta>=navDraft.length;b.onclick=()=>{[navDraft[index],navDraft[index+delta]]=[navDraft[index+delta],navDraft[index]];drawNavSettings();};row.append(b);}
    list.append(row);
  }
  document.getElementById('nav-settings-status').textContent=navDraft.length+' / 5 เมนู';
};
window.openNavSettings=()=>{navDraft=normalizeNav(appData.mobileNav);navDraftOwner=dataKey();drawNavSettings();openModal('settings-nav-page');};
document.getElementById('nav-reset').onclick=()=>{navDraft=[...DEFAULT_NAV];drawNavSettings();};
document.getElementById('nav-save').onclick=()=>{
  if(!dataKey()||navDraftOwner!==dataKey()||navDraft.length<2||navDraft.length>5)return;
  const previous=appData.mobileNav;appData.mobileNav=[...navDraft];
  if(!saveData({requireLocal:true})){appData.mobileNav=previous;toast('บันทึกเมนูไม่ได้',true);return;}
  applyMobileNav();closeModal('settings-nav-page');toast('ปรับแถบนำทางแล้ว');
};

if (!checkShareLink()) restoreAppSession();

/* Search current term and navigate through the existing actions. */
const finder = document.getElementById('finder');
document.getElementById('finder-shortcut').textContent=/Mac|iPhone|iPad/i.test(navigator.userAgentData?.platform||navigator.platform||'')?'⌘ K':'Ctrl K';
window.showFinder = () => {
  if (activeModal || finder.open || mainApp.style.display === 'none') return;
  const field = finder.querySelector('input');
  const results = finder.querySelector('#found');
  const options = [
    ['บลูด้า เพิ่มรายวิชา กรอกคะแนนด้วยข้อความ','','',()=>window.openAssistant()],
    ['ภาพรวมการเรียน','','สมุดเกรด',()=>switchView('dashboard')],
    ['จัดการรายวิชา','','',()=>switchView('subjects')],
    ['วางแผนเป้าหมาย GPA','','',()=>switchView('targets')],
    ['ปฏิทิน งานและสอบ','','',()=>switchView('calendar')],
    ['วิเคราะห์ผลการเรียน','','',()=>switchView('analytics')],
    ['ตั้งค่า','','',()=>switchView('settings')],
    ['จัดการเทอม','','',()=>openModal('settings-term-page')],
    ['ส่งออก PDF รายงานผลการเรียน','','',()=>document.getElementById('btn-export-pdf').click()],
    ['แชร์ผลการเรียน สร้างลิงก์','','',()=>document.getElementById('btn-share').click()],
    ['นำเข้า CSV รายวิชา','','',()=>openModal('csv-modal')],
    ['สำรองข้อมูล ดาวน์โหลด JSON','','',()=>document.getElementById('btn-backup').click()],
    ['นำเข้า ส่งออก และกู้คืนข้อมูล','','',()=>openModal('settings-data-page')],
    ['เชื่อมต่อ BUU REG','','',()=>openModal('settings-reg-page')],
    ...getSubjects().map(s=>[s.name,s.regCode,'',()=>switchView('subject',s.id)])
  ];
  field.value='';
  field.oninput=()=>{
    results.replaceChildren();
    for (const [title,subText,keywords,action] of options) {
      if (![title,subText,keywords].join(' ').toLowerCase().includes(field.value.trim().toLowerCase())) continue;
      const button=document.createElement('button');
      button.type='button';
      const titleEl = document.createElement('span');
      titleEl.className = 'finder-title';
      titleEl.textContent = title;
      button.append(titleEl);
      if (subText) {
        const subEl = document.createElement('small');
        subEl.className = 'finder-sub';
        subEl.textContent = subText;
        button.append(subEl);
      }
      button.onclick=()=>{ finder.close(); action(); };
      results.append(button);
    }
    if (!results.childElementCount) results.textContent='ไม่พบวิชาหรือคำสั่ง';
  };
  field.oninput();
  field.onkeydown=e=>{
    if (e.key==='Enter' && !e.isComposing) {e.preventDefault(); results.firstElementChild?.click();}
    if (e.key==='ArrowDown') {e.preventDefault();results.firstElementChild?.focus();}
  };
  results.onkeydown=e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const buttons=[...results.querySelectorAll('button')];const index=buttons.indexOf(document.activeElement);if(e.key==='ArrowUp'&&index<=0)field.focus();else buttons[(index+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();};
  finder.showModal();
  field.focus();
};
document.addEventListener('keydown',e=>{
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k' && !activeModal && mainApp.style.display!=='none') {
    e.preventDefault();
    window.showFinder();
  }
});


 // The visual viewport also shrinks on mobile browsers that keep the layout viewport fixed.
 if(window.visualViewport){
   const viewport=window.visualViewport;
   const root=document.documentElement;
   let restingHeight=viewport.height, previousWidth=window.innerWidth;
   const syncKeyboardViewport=()=>{
     const focused=document.activeElement;
     const editing=focused?.matches('textarea,input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=file],[readonly]),[contenteditable=true]');
     if(previousWidth!==window.innerWidth){previousWidth=window.innerWidth;restingHeight=viewport.height;}
     if(!editing)restingHeight=Math.max(restingHeight,viewport.height);
     const open=window.innerWidth<=900&&viewport.scale===1&&(editing||root.classList.contains('keyboard-open'))&&Math.max(restingHeight,window.innerHeight)-viewport.height>110;
     root.classList.toggle('keyboard-open',!!open);
     if(open){
       root.style.setProperty('--keyboard-viewport-height',viewport.height+'px');
       root.style.setProperty('--keyboard-viewport-top',viewport.offsetTop+'px');
     }
   };
   viewport.addEventListener('resize',syncKeyboardViewport);
   viewport.addEventListener('scroll',syncKeyboardViewport);
   document.addEventListener('focusin',syncKeyboardViewport);
   document.addEventListener('focusout',()=>requestAnimationFrame(syncKeyboardViewport));
 }
