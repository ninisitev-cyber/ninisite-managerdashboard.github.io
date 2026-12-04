import { fetchClassStatus, statusPanel, type ClassStatus } from './classification-view.js';
import {
  bootI18n, categoryLabel, formatNumber, formatPercent, formatWhen, getLang, onLangChange, t, type Lang,
} from './i18n.js';

type Counts = Record<string, number>;
type Item = { reason: string | null; count: number };
type Crawl = {
  schemaVersion: number; analyzedAt: string; databaseUpdatedAt: string; discovered: number; inScope: number;
  successfulPages: number; topicPages?: number; statuses: Counts; coveragePercent: number;
  pagination: { total: number; completed: number };
  run: { status: string; startedAt: string | null; lastRequestAt: string | null; requestRecentlyObserved: boolean; id?: string | null };
  adsSkipped?: number; topics: Counts | null; topicsUpdatedAt: string | null; history: { day: string; pages: number }[];
  failures: Item[]; exclusions: Item[]; complete: boolean;
};
type Flag = {
  topic_id: string | null; page_number: number; category: string; term: string; severity: string;
  policy_hint: string; title: string; snippet: string; flagged_at: string; url: string;
};
type Scan = {
  run: null | { id: string; started_at: string; finished_at: string | null; page_depth: number; lexicon_version: string; statistics: Counts & Record<string, unknown> };
  flags: Flag[]; by_category: Counts; by_severity: Counts;
};
type Status = { crawl: Crawl; scan: Scan; lexicon: { version: string; purpose: string; categories: Record<string, { severity: string; terms: number }> }; autoAnalysisSeconds: number };

const content = document.querySelector<HTMLElement>('#content')!;
const error = document.querySelector<HTMLElement>('#error')!;
const mode = document.querySelector<HTMLElement>('#source-mode')!;
const refreshBtn = document.querySelector<HTMLButtonElement>('#refresh')!;
const autoBox = document.querySelector<HTMLInputElement>('#auto')!;
const scan3 = document.querySelector<HTMLButtonElement>('#scan3')!;
const scan10 = document.querySelector<HTMLButtonElement>('#scan10')!;
const scanStatus = document.querySelector<HTMLElement>('#scan-status')!;

const clean = (s: string) => s.replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]!));

let timer: number | undefined;
let local = false;
let latestStatus: Status | null = null;
let classSnap: ClassStatus | null = null;

bootI18n();

function rows(items: Item[], empty: string, lang: Lang) {
  return items.length
    ? `<ul class="list">${items.map(x => `<li><span>${clean(x.reason || t('noReason', lang))}</span><strong>${formatNumber(x.count, lang)}</strong></li>`).join('')}</ul>`
    : `<p>${empty}</p>`;
}

function render(status: Status, lang: Lang = getLang()) {
  latestStatus = status;
  const d = status.crawl;
  const scan = status.scan;
  const remaining = (d.statuses.pending || 0) + (d.statuses.processing || 0);
  const stats = (scan.run?.statistics || {}) as Counts;
  const flagCount = Number(stats.flags || scan.flags.length || 0);
  const n = (x: number) => formatNumber(x, lang);
  content.innerHTML = `
  <section class="banner ${d.complete ? '' : 'warn'}">
    <strong>${d.complete ? t('crawlComplete', lang) : t('crawlIncomplete', lang)}</strong>
    <p>${n(remaining)} ${t('urlsRemain', lang)} ${t('lastRequest', lang)}: ${formatWhen(d.run.lastRequestAt, lang)}. ${d.run.requestRecentlyObserved ? t('workerRecent', lang) : t('workerQuiet', lang)}</p>
    <p class="note">${t('analyzed', lang)}: ${formatWhen(d.analyzedAt, lang)} · SQLite: ${formatWhen(d.databaseUpdatedAt, lang)} · ${t('lexicon', lang)}: ${clean(status.lexicon.version)}</p>
  </section>
  <section class="grid metrics" aria-label="Control metrics">
    <article class="card"><span class="label">${t('successfulPages', lang)}</span><strong>${n(d.successfulPages)}</strong><small>${t('storedInDb', lang)}</small></article>
    <article class="card"><span class="label">${t('urlCoverage', lang)}</span><strong>${formatPercent(d.coveragePercent, lang)}</strong><small>${t('completedOverInScope', lang)}</small></article>
    <article class="card"><span class="label">${t('topicPagesStored', lang)}</span><strong>${n(d.topicPages || 0)}</strong><small>${t('discussionTopicPages', lang)}</small></article>
    <article class="card"><span class="label">${t('adsSkipped', lang)}</span><strong>${n(d.adsSkipped || 0)}</strong><small>${t('adRoutes', lang)}</small></article>
  </section>
  <div class="grid sections">
    <section class="panel">
      <h2>${t('crawlQueue', lang)}</h2>
      <ul class="list">
        <li><span>${t('completed', lang)}</span><strong>${n(d.statuses.completed || 0)}</strong></li>
        <li><span>${t('pending', lang)}</span><strong>${n(d.statuses.pending || 0)}</strong></li>
        <li><span>${t('processing', lang)}</span><strong>${n(d.statuses.processing || 0)}</strong></li>
        <li><span>${t('failed', lang)}</span><strong>${n(d.statuses.failed || 0)}</strong></li>
        <li><span>${t('skipped', lang)}</span><strong>${n(d.statuses.skipped || 0)}</strong></li>
      </ul>
      <h3>${t('topFailures', lang)}</h3>${rows(d.failures, t('noFailures', lang), lang)}
    </section>
    <section class="panel">
      <h2>${t('latestKeywordScan', lang)}</h2>
      ${scan.run ? `
        <p>${t('run', lang)}: <b>${clean(scan.run.id)}</b> · ${t('pageDepth', lang)}: <b>${n(scan.run.page_depth)}</b></p>
        <p>${t('started', lang)}: ${formatWhen(scan.run.started_at, lang)} · ${t('finished', lang)}: ${formatWhen(scan.run.finished_at, lang)}</p>
        <div class="chip-row">
          <span class="chip">${t('flags', lang)}: ${n(flagCount)}</span>
          <span class="chip">${t('flaggedTopics', lang)}: ${n(Number(stats.flagged_topics || 0))}</span>
          <span class="chip">${t('pagesScanned', lang)}: ${n(Number(stats.pages_scanned || 0))}</span>
        </div>
        ${flagCount > 0 ? `<p><a class="secondary link-btn" href="./detector.html">${t('downloadExcelDetector', lang)}</a></p>` : ''}
        <h3>${t('byCategory', lang)}</h3>
        <ul class="list">${Object.entries(scan.by_category).map(([k, v]) => `<li><span>${clean(categoryLabel(k, lang))}</span><strong>${n(v)}</strong></li>`).join('') || `<li><span>${t('none', lang)}</span><strong>0</strong></li>`}</ul>
        <h3>${t('bySeverity', lang)}</h3>
        <ul class="list">${Object.entries(scan.by_severity).map(([k, v]) => `<li><span class="sev ${clean(k)}">${clean(k)}</span><strong>${n(v)}</strong></li>`).join('') || `<li><span>${t('none', lang)}</span><strong>0</strong></li>`}</ul>
      ` : `<p>${t('noScanYet', lang)}</p>`}
      <p class="note">${clean(status.lexicon.purpose)}</p>
    </section>
  </div>
  <section class="panel">
    <h2>${t('flaggedQueue', lang)}</h2>
    <p>${t('flaggedQueueHelp', lang)}</p>
    ${scan.flags.length ? `
      <table class="flag-table">
        <thead><tr><th>${t('thSeverity', lang)}</th><th>${t('thCategoryTerm', lang)}</th><th>${t('thTitle', lang)}</th><th>${t('thPage', lang)}</th><th>${t('thUrl', lang)}</th></tr></thead>
        <tbody>${scan.flags.map(f => `
          <tr>
            <td><span class="sev ${clean(f.severity)}">${clean(f.severity)}</span></td>
            <td><div>${clean(categoryLabel(f.category, lang))}</div><small>${clean(f.term)}</small><div class="note">${clean(f.snippet || '')}</div></td>
            <td>${clean(f.title || t('untitled', lang))}</td>
            <td>${n(f.page_number)}</td>
            <td class="mono">${clean(f.url || '')}</td>
          </tr>`).join('')}
        </tbody>
      </table>` : `<p>${t('noFlags', lang)}</p>`}
  </section>${classSnap ? statusPanel(classSnap, lang) : ''}`;
  mode.textContent = local ? t('connectedLocal', lang) : t('staticSnapshot', lang);
}

async function loadClassSnap() {
  try { classSnap = await fetchClassStatus(); } catch { classSnap = null; }
}

async function load(refresh = false) {
  const lang = getLang();
  const classTask = loadClassSnap();
  refreshBtn.disabled = true;
  refreshBtn.textContent = refresh ? t('computing', lang) : t('loading', lang);
  error.hidden = true;
  try {
    let response: Response;
    if (refresh) {
      response = await fetch('./api/control/analysis/refresh', { method: 'POST', cache: 'no-store' });
      if (!response.ok) throw new Error(t('couldNotRefresh', lang));
      local = true;
      const payload = await response.json();
      const status = await (await fetch('./api/control/status', { cache: 'no-store' })).json() as Status;
      await classTask;
      render({ ...status, crawl: payload.crawl, scan: payload.scan });
    } else {
      try {
        response = await fetch('./api/control/status', { cache: 'no-store' });
        if (!response.ok) throw new Error('Local API unavailable');
        local = true;
        await classTask;
        render(await response.json() as Status);
      } catch (e) {
        response = await fetch('./data/crawl-review.json', { cache: 'no-store' });
        if (!response.ok) throw e;
        local = false;
        const crawl = await response.json() as Crawl;
        let scan: Scan = { run: null, flags: [], by_category: {}, by_severity: {} };
        try { scan = await (await fetch('./data/bad-content-review.json', { cache: 'no-store' })).json(); } catch { /* optional */ }
        await classTask;
        render({ crawl, scan, lexicon: { version: 'snapshot', purpose: t('publishedSnapshot', lang), categories: {} }, autoAnalysisSeconds: 30 });
      }
    }
  } catch (e) {
    error.hidden = false;
    error.textContent = e instanceof Error ? e.message : t('couldNotLoadControl', lang);
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.textContent = t('refreshAnalysis', getLang());
  }
}

async function runScan(pages: 3 | 10) {
  const lang = getLang();
  if (!local) {
    error.hidden = false;
    error.textContent = t('liveScanNeedsServer', lang);
    return;
  }
  scan3.disabled = scan10.disabled = true;
  scanStatus.textContent = `${t('scanning', lang)} ${pages}…`;
  error.hidden = true;
  try {
    const response = await fetch('./api/control/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pages }),
      cache: 'no-store',
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || t('scanFailedShort', lang));
    const status = await (await fetch('./api/control/status', { cache: 'no-store' })).json() as Status;
    await loadClassSnap();
    render(status);
    const flags = status.scan.run?.statistics?.flags ?? status.scan.flags.length;
    scanStatus.textContent = `${t('scanning', lang)} ${pages} ${t('depthDone', lang)} · ${formatNumber(Number(flags), lang)} ${t('flags', lang)}` + (Number(flags) > 0 ? ` · ${t('excelOnDetector', lang)}` : '');
  } catch (e) {
    error.hidden = false;
    error.textContent = e instanceof Error ? e.message : t('scanFailedShort', lang);
    scanStatus.textContent = t('scanFailedShort', lang);
  } finally {
    scan3.disabled = scan10.disabled = false;
  }
}

function setupAuto() {
  if (timer) window.clearInterval(timer);
  if (!autoBox.checked || !local) return;
  timer = window.setInterval(() => { void load(true); }, 30_000);
}

refreshBtn.addEventListener('click', () => { void load(true).then(setupAuto); });
autoBox.addEventListener('change', setupAuto);
scan3.addEventListener('click', () => void runScan(3));
scan10.addEventListener('click', () => void runScan(10));
onLangChange((lang) => {
  if (latestStatus) render(latestStatus, lang);
  refreshBtn.textContent = t('refreshAnalysis', lang);
});
void load().then(setupAuto);

export {};
