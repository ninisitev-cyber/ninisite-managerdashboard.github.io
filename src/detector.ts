import { hybridHtml, type HybridResult } from './classification-view.js';
import { compileLexicon, matchTerms, type Lexicon, type TagHit } from './keywords.js';
import {
  bootI18n, categoryLabel, formatNumber, getLang, onLangChange, t, type Lang,
} from './i18n.js';

type Counts = Record<string, number>;
type Flag = {
  topic_id: string | null; page_number: number; category: string; term: string; severity: string;
  policy_hint: string; title: string; snippet: string; flagged_at: string; url: string;
};
type Scan = {
  run: null | { id: string; started_at: string; finished_at: string | null; page_depth: number; lexicon_version: string; statistics: Counts & Record<string, unknown> };
  flags: Flag[]; by_category: Counts; by_severity: Counts;
};

const clean = (s: string) => s.replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]!));

const liveInput = document.querySelector<HTMLTextAreaElement>('#live-input')!;
const liveStatus = document.querySelector<HTMLElement>('#live-status')!;
const liveTags = document.querySelector<HTMLElement>('#live-tags')!;
const lexiconMeta = document.querySelector<HTMLElement>('#lexicon-meta')!;
const errorBox = document.querySelector<HTMLElement>('#error')!;
const scan3 = document.querySelector<HTMLButtonElement>('#scan3')!;
const scan10 = document.querySelector<HTMLButtonElement>('#scan10')!;
const scanStatus = document.querySelector<HTMLElement>('#scan-status')!;
const scanSummary = document.querySelector<HTMLElement>('#scan-summary')!;
const scanTable = document.querySelector<HTMLTableElement>('#scan-table')!;
const scanBody = scanTable.tBodies[0]!;
const downloadXlsx = document.querySelector<HTMLAnchorElement>('#download-xlsx')!;
const downloadXlsxReady = document.querySelector<HTMLAnchorElement>('#download-xlsx-ready')!;
const excelGate = document.querySelector<HTMLElement>('#excel-gate')!;
const refreshExport = document.querySelector<HTMLButtonElement>('#refresh-export')!;
const clearLive = document.querySelector<HTMLButtonElement>('#clear-live')!;
const hybridStatus = document.querySelector<HTMLElement>('#hybrid-status')!;
const hybridResult = document.querySelector<HTMLElement>('#hybrid-result')!;
const hybridSemantic = document.querySelector<HTMLButtonElement>('#hybrid-semantic')!;

let lexicon: Lexicon | null = null;
let latestHits: TagHit[] = [];
let latestScan: Scan | null = null;
let debounceTimer: number | undefined;
let hybridTimer: number | undefined;
let latestHybrid: HybridResult | null = null;
let localApi = false;
let hasCrawlLabels = false;
let lastScanStatusKey: 'scanLoadedLocal' | 'scanLoadedStatic' | 'scanNone' | 'scanDoneExcel' | 'scanDoneNone' | 'scanFailed' | 'excelRebuilt' | 'readyToScan' | 'scanning' = 'readyToScan';
let lastScanDepth: number | null = null;

bootI18n();

function showError(message: string | null) {
  if (!message) { errorBox.hidden = true; errorBox.textContent = ''; return; }
  errorBox.hidden = false;
  errorBox.textContent = message;
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function setExcelAvailable(available: boolean) {
  hasCrawlLabels = available;
  excelGate.hidden = !available;
  const href = localApi ? `./api/detector/export.xlsx?t=${Date.now()}` : './data/keyword-flags.xlsx';
  downloadXlsx.href = href;
  downloadXlsxReady.href = href;
}

function renderLive(hits: TagHit[], lang: Lang = getLang()) {
  latestHits = hits;
  const n = (x: number) => formatNumber(x, lang);
  if (!hits.length) {
    liveTags.innerHTML = `<span class="chip">${t('noLabels', lang)}</span>`;
    liveStatus.textContent = liveInput.value.trim()
      ? `${t('noLabels', lang)} · ${t('lexicon', lang)} ${lexicon?.version || ''}`
      : `${t('typeToLabel', lang)} · ${t('lexicon', lang)} ${lexicon?.version || ''}`;
    return;
  }
  liveTags.innerHTML = hits.map(h => {
    const canon = h.canonical_form && h.canonical_form !== h.term ? ` → ${clean(h.canonical_form)}` : '';
    const intent = h.contextual_intent ? ` · ${clean(h.contextual_intent)}` : '';
    return `<span class="chip label-chip"><span class="sev ${clean(h.severity)}">${clean(h.severity)}</span> ${clean(categoryLabel(h.category, lang))} · <b>${clean(h.term)}</b>${canon}${intent}</span>`;
  }).join('');
  const unit = hits.length === 1 ? t('labelsCount', lang) : t('labelsCountPlural', lang);
  const engine = lexicon?.engine ? ` · ${lexicon.engine}` : '';
  liveStatus.textContent = `${n(hits.length)} ${unit} · ${t('lexicon', lang)} ${lexicon?.version || ''}${engine}`;
}

function runLiveTag() {
  if (!lexicon) return;
  renderLive(matchTerms(liveInput.value, lexicon));
}

function scheduleLiveTag() {
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(runLiveTag, 100);
  window.clearTimeout(hybridTimer);
  hybridTimer = window.setTimeout(() => { void runHybrid(false); }, 700);
}

async function runHybrid(semantic: boolean) {
  const text = liveInput.value.trim();
  if (!text) { hybridResult.innerHTML = ''; hybridStatus.textContent = ''; latestHybrid = null; return; }
  hybridStatus.textContent = t('loading', getLang());
  try {
    const response = await fetch('./api/classification/classify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, mode: semantic ? 'hybrid' : 'keyword_only' }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
    latestHybrid = payload as HybridResult;
    hybridResult.innerHTML = hybridHtml(latestHybrid, getLang());
    hybridStatus.textContent = latestHybrid.policy_assessment || '';
  } catch (error) {
    hybridStatus.textContent = error instanceof Error ? error.message : String(error);
  }
}

async function loadLexicon() {
  const candidates = ['./api/detector/lexicon', './data/bad_content_keywords.json'];
  let lastError: unknown;
  for (const url of candidates) {
    try {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error(`lexicon ${response.status}`);
      lexicon = compileLexicon(await response.json());
      localApi = url.startsWith('./api/');
      const lang = getLang();
      lexiconMeta.textContent = `${t('lexicon', lang)} ${lexicon.version} · ${formatNumber(lexicon.terms.length, lang)} ${t('terms', lang)} · ${localApi ? t('localApi', lang) : t('static', lang)}`;
      runLiveTag();
      return;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Lexicon unavailable');
}

function renderScan(scan: Scan, lang: Lang = getLang()) {
  latestScan = scan;
  const stats = (scan.run?.statistics || {}) as Counts;
  const flagCount = Number(stats.flags ?? scan.flags.length ?? 0);
  const n = (x: number) => formatNumber(x, lang);
  scanSummary.innerHTML = [
    scan.run ? `<span class="chip">${t('run', lang)} ${clean(scan.run.id)}</span>` : '',
    `<span class="chip">${t('flags', lang)} ${n(flagCount)}</span>`,
    stats.pages_scanned != null ? `<span class="chip">${t('pagesScanned', lang)} ${n(Number(stats.pages_scanned))}</span>` : '',
    ...Object.entries(scan.by_severity || {}).map(([k, v]) =>
      `<span class="chip"><span class="sev ${clean(k)}">${clean(k)}</span> ${n(v)}</span>`),
  ].filter(Boolean).join('');

  setExcelAvailable(flagCount > 0);

  if (!scan.flags.length) {
    scanTable.hidden = true;
    scanBody.innerHTML = '';
    return;
  }
  scanTable.hidden = false;
  scanBody.innerHTML = scan.flags.slice(0, 60).map(f => `
    <tr>
      <td><span class="sev ${clean(f.severity)}">${clean(f.severity)}</span></td>
      <td>${clean(categoryLabel(f.category, lang))}</td>
      <td>${clean(f.term)}</td>
      <td>${clean(f.title || '—')}</td>
      <td class="mono">${f.url ? `<a href="${clean(f.url)}" target="_blank" rel="noopener">${clean(f.url)}</a>` : '—'}</td>
    </tr>`).join('');
}

function setScanStatus(key: typeof lastScanStatusKey, depth: number | null = null) {
  lastScanStatusKey = key;
  lastScanDepth = depth;
  const lang = getLang();
  if (key === 'scanning' && depth != null) {
    scanStatus.textContent = `${t('scanning', lang)} ${depth}…`;
  } else {
    scanStatus.textContent = t(key, lang);
  }
}

async function loadLatestScan() {
  try {
    const response = await fetch('./api/control/scan/latest', { cache: 'no-store' });
    if (response.ok) {
      renderScan(await response.json());
      setScanStatus('scanLoadedLocal');
      localApi = true;
      return;
    }
  } catch { /* fall through */ }
  try {
    const response = await fetch('./data/bad-content-review.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('no scan snapshot');
    renderScan(await response.json());
    setScanStatus('scanLoadedStatic');
  } catch {
    setExcelAvailable(false);
    setScanStatus('scanNone');
  }
}

async function runScan(pages: 3 | 10) {
  scan3.disabled = scan10.disabled = true;
  setScanStatus('scanning', pages);
  showError(null);
  try {
    const response = await fetch('./api/control/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pages, exportXlsx: true }),
    });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `HTTP ${response.status}`);
    const payload = await response.json();
    renderScan(payload.summary || payload);
    localApi = true;
    setScanStatus(hasCrawlLabels ? 'scanDoneExcel' : 'scanDoneNone');
  } catch (error) {
    showError(error instanceof Error ? error.message : String(error));
    setScanStatus('scanFailed');
  } finally {
    scan3.disabled = scan10.disabled = false;
  }
}

async function refreshXlsx() {
  refreshExport.disabled = true;
  showError(null);
  try {
    const response = await fetch('./api/detector/export.xlsx', { method: 'POST' });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `HTTP ${response.status}`);
    const blob = await response.blob();
    downloadBlob(`keyword-flags-${new Date().toISOString().slice(0, 10)}.xlsx`, blob);
    setExcelAvailable(true);
    setScanStatus('excelRebuilt');
  } catch (error) {
    showError(error instanceof Error ? error.message : String(error));
  } finally {
    refreshExport.disabled = false;
  }
}

function refreshUiForLang(lang: Lang) {
  if (lexicon) {
    lexiconMeta.textContent = `${t('lexicon', lang)} ${lexicon.version} · ${formatNumber(lexicon.terms.length, lang)} ${t('terms', lang)} · ${localApi ? t('localApi', lang) : t('static', lang)}`;
  }
  renderLive(latestHits, lang);
  if (latestHybrid) hybridResult.innerHTML = hybridHtml(latestHybrid, lang);
  if (latestScan) renderScan(latestScan, lang);
  setScanStatus(lastScanStatusKey, lastScanDepth);
}

liveInput.addEventListener('input', scheduleLiveTag);
clearLive.addEventListener('click', () => { liveInput.value = ''; runLiveTag(); hybridResult.innerHTML = ''; hybridStatus.textContent = ''; latestHybrid = null; liveInput.focus(); });
hybridSemantic.addEventListener('click', () => { void runHybrid(true); });
scan3.addEventListener('click', () => { void runScan(3); });
scan10.addEventListener('click', () => { void runScan(10); });
refreshExport.addEventListener('click', () => { void refreshXlsx(); });
onLangChange(refreshUiForLang);

void (async () => {
  try {
    await loadLexicon();
    await loadLatestScan();
  } catch (error) {
    showError(error instanceof Error ? error.message : String(error));
    lexiconMeta.textContent = t('lexiconFailed');
  }
})();

export {};
