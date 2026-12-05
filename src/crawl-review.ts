import { mountReview } from './classification-view.js';
import {
  bootI18n, formatNumber, formatPercent, formatWhen, getLang, onLangChange, t, type Lang,
} from './i18n.js';

type Counts = Record<string, number>;
type Item = { reason: string | null; count: number };
type Review = {
  schemaVersion: number; analyzedAt: string; databaseUpdatedAt: string; discovered: number; inScope: number;
  successfulPages: number; statuses: Counts; coveragePercent: number;
  pagination: { total: number; completed: number };
  run: { status: string; startedAt: string | null; lastRequestAt: string | null; requestRecentlyObserved: boolean };
  topics: Counts | null; topicsUpdatedAt: string | null; history: { day: string; pages: number }[];
  failures: Item[]; exclusions: Item[]; complete: boolean;
};

const content = document.querySelector<HTMLElement>('#content')!;
const button = document.querySelector<HTMLButtonElement>('#update')!;
const mode = document.querySelector<HTMLElement>('#source-mode')!;
const error = document.querySelector<HTMLElement>('#error')!;
const clean = (s: string) => s.replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]!));

let local = false;
let latest: Review | null = null;

bootI18n();

function rows(items: Item[], empty: string, lang: Lang) {
  return items.length
    ? `<ul class="list">${items.map(x => `<li><span>${clean(x.reason || t('noReason', lang))}</span><strong>${formatNumber(x.count, lang)}</strong></li>`).join('')}</ul>`
    : `<p>${empty}</p>`;
}

function render(d: Review, lang: Lang = getLang()) {
  latest = d;
  const remaining = (d.statuses.pending || 0) + (d.statuses.processing || 0);
  const queueTotal = Object.values(d.statuses).reduce((a, b) => a + b, 0);
  const seqPct = d.pagination.total ? 100 * d.pagination.completed / d.pagination.total : 0;
  const topics = d.topics;
  const peak = Math.max(1, ...d.history.map(x => x.pages), 1);
  const n = (x: number) => formatNumber(x, lang);
  const statusNames: Record<string, string> = {
    completed: t('completed', lang),
    pending: t('pending', lang),
    processing: t('processing', lang),
    failed: t('failed', lang),
    skipped: t('skipped', lang),
    blocked: t('blocked', lang),
  };
  content.innerHTML = `<section class="banner ${d.complete ? '' : 'warn'}"><strong>${d.complete ? t('crawlComplete', lang) : t('crawlIncomplete', lang)}</strong><p>${n(remaining)} ${t('urlsRemain', lang)} ${t('lastRequest', lang)}: ${formatWhen(d.run.lastRequestAt, lang)}. ${d.run.requestRecentlyObserved ? t('workerRecent', lang) : t('workerQuiet', lang)}</p><p class="note">${t('analyzed', lang)}: ${formatWhen(d.analyzedAt, lang)} · SQLite: ${formatWhen(d.databaseUpdatedAt, lang)}</p></section>
  <section class="grid metrics" aria-label="Key metrics"><article class="card"><span class="label">${t('inScopeUrls', lang)}</span><strong>${n(d.inScope)}</strong><small>${t('discoveredUrls', lang)}</small></article><article class="card"><span class="label">${t('successfulPages', lang)}</span><strong>${n(d.successfulPages)}</strong><small>${t('storedHtml', lang)}</small></article><article class="card"><span class="label">${t('urlCoverage', lang)}</span><strong>${formatPercent(d.coveragePercent, lang)}</strong><small>${t('completedOverInScope', lang)}</small></article><article class="card"><span class="label">${t('remaining', lang)}</span><strong>${n(remaining)}</strong><small>${t('pendingProcessing', lang)}</small></article></section>
  <div class="grid sections"><section class="panel"><h2>${t('urlStatus', lang)}</h2><p>${t('statusTotalsMatch', lang)}</p>${Object.entries(statusNames).map(([key, label]) => `<div class="status-row"><span>${label}</span><b>${n(d.statuses[key] || 0)}</b><div class="track" aria-label="${label}: ${formatPercent(100 * (d.statuses[key] || 0) / Math.max(1, queueTotal), lang)}"><i class="fill ${key}" style="width:${100 * (d.statuses[key] || 0) / Math.max(1, queueTotal)}%"></i></div></div>`).join('')}</section><section class="panel"><h2>${t('paginationProgress', lang)}</h2><p>${t('paginationHelp', lang)}</p><div class="big">${n(d.pagination.completed)} ${t('of', lang)} ${n(d.pagination.total)}</div><div class="progress" role="img" aria-label="${formatPercent(seqPct, lang)}"><span style="width:${seqPct}%"></span></div><div>${formatPercent(seqPct, lang)} ${t('sequencesCompleted', lang)}</div>${topics ? `<h2 style="margin-top:24px">${t('discussionTopics', lang)}</h2><ul class="list"><li><span>${t('topicsDiscovered', lang)}</span><strong>${n(topics.topics_discovered || 0)}</strong></li><li><span>${t('withPages1to10', lang)}</span><strong>${n(topics.topics_with_first_ten_pages || 0)}</strong></li><li><span>${t('shorterComplete', lang)}</span><strong>${n(topics.shorter_topics_complete || 0)}</strong></li><li><span>${t('stillIncomplete', lang)}</span><strong>${n(topics.topics_pending || 0)}</strong></li></ul><p class="note">${t('topicReportTime', lang)}: ${formatWhen(d.topicsUpdatedAt, lang)}</p>` : ''}</section></div>
  <div class="grid sections"><section class="panel"><h2>${t('pagesByDay', lang)}</h2><p>${t('fetchDay', lang)}</p><div class="bars" role="img">${d.history.map(x => `<div class="bar-wrap"><i class="bar" style="height:${Math.max(2, 100 * x.pages / peak)}%"></i><span class="tip">${clean(x.day)}: ${n(x.pages)}</span></div>`).join('')}</div><p class="note">${n(d.history.length)} ${t('daysWithPages', lang)}</p></section><section class="panel"><h2>${t('failuresExclusions', lang)}</h2><p>${t('notCountedCompleted', lang)}</p><h3>${t('topFailures', lang)}</h3>${rows(d.failures, t('noFailures', lang), lang)}<h3>${t('skipReasons', lang)}</h3>${rows(d.exclusions, t('noExclusions', lang), lang)}</section></div>
  <section class="panel"><h2>${t('howUpdates', lang)}</h2><p>${t('howUpdatesHelp', lang)}</p><p class="note">${t('recordedRunStatus', lang)}: ${clean(d.run.status)}.</p></section>`;
  mode.textContent = local ? t('connectedSqliteRefresh', lang) : t('publishedFreshLocal', lang);
  const panel = document.querySelector<HTMLElement>('#class-panel');
  if (panel && local) void mountReview(panel, lang);
}

async function load(refresh = false) {
  const lang = getLang();
  button.disabled = true;
  button.textContent = refresh ? t('computing', lang) : t('loading', lang);
  error.hidden = true;
  try {
    let response: Response;
    if (refresh && !local) throw new Error(t('freshNeedsLocal', lang));
    try {
      response = await fetch(refresh ? './api/crawl-review/refresh' : './api/crawl-review', { method: refresh ? 'POST' : 'GET', cache: 'no-store' });
      if (!response.ok) throw new Error('Local API unavailable');
      local = true;
    } catch (e) {
      if (refresh) throw e;
      response = await fetch('./data/crawl-review.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(t('publishedUnavailable', lang));
      local = false;
    }
    const data = await response.json() as Review;
    const statusSum = Object.values(data.statuses).reduce((a, b) => a + b, 0);
    const inScopeFromStatuses = statusSum - (data.statuses.skipped || 0);
    if (data.schemaVersion !== 1 || !Number.isFinite(data.inScope) || inScopeFromStatuses !== data.inScope) {
      throw new Error(t('reportInvalid', lang));
    }
    render(data);
  } catch (e) {
    error.hidden = false;
    error.textContent = e instanceof Error ? e.message : t('refreshFailed', lang);
  } finally {
    button.disabled = false;
    button.textContent = t('refreshAnalysis', getLang());
  }
}

button.addEventListener('click', () => void load(true));
onLangChange((lang) => {
  if (latest) render(latest, lang);
  button.textContent = t('refreshAnalysis', lang);
});
void load();

export {};
