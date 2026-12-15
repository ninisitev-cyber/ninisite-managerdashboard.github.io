import { bootI18n, getLang, mountLangSwitch, onLangChange, t, type Lang } from './i18n.js';

type Counts = Record<string, number>;
interface Snapshot {
  schemaVersion: number;
  generatedAt: string;
  crawl: { snapshotAt: string; complete: boolean; allDiscovered: number; inScope: number; successfulPages: number; statuses: Counts; urlCoveragePercent: number; sequences: number; completedSequences: number; topics: Counts; integrityOk: boolean; foreignKeyViolations: number; undocumentedExclusions: number; unresolvedBrowserAudits: number; history: { hour: string; pages: number }[] };
  labeling: { snapshotAt: string; messages: number; prepared: number; contributors: number; sourceTopicPages: number; humanReview: number; contentCounts: Counts; participationCounts: Counts; contributorsByRole: Counts; confidenceCounts: Counts; modelActions: Counts; conservativeCostUsd: number; budgetUsd: number; taxonomyVersion: string; requestedModel: string; reportedModel: string; exactBuildVerified: boolean; legalVerdicts: number; sensitivePersonalAttributeLabels: number };
  scope: { topicPageLimit: number; otherListingPageLimit: number; messageClassificationValidated: boolean; liveConnection: boolean };
}

interface CatalogMetric { id: string; labelEn: string; labelFa: string; value: number | string | boolean | null }
interface DatasetCard {
  id: string; titleEn: string; titleFa: string; href: string; file: string; status: string;
  noteEn: string; noteFa: string; metrics: CatalogMetric[];
}
interface Catalog {
  schemaVersion: number; generatedAt: string; productionReady: false; humanVerifiedAccuracy: null;
  adsEnabled: boolean; userProfiles: boolean; datasets: DatasetCard[];
}

const app = document.querySelector<HTMLDivElement>('#app')!;
const number = (n: number, digits = 0, lang: Lang = getLang()) => new Intl.NumberFormat(lang === 'fa' ? 'fa-IR' : 'en-US', { maximumFractionDigits: digits }).format(n);
const percent = (n: number, lang: Lang = getLang()) => `${number(n, 1, lang)}${lang === 'fa' ? '٪' : '%'}`;
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const date = (s: string, lang: Lang = getLang()) => new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-GB', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tehran' }).format(new Date(s));
let data: Snapshot;
let catalog: Catalog | null = null;
let chartMode: 'hourly' | 'cumulative' = 'hourly';
let filter: 'all' | 'review' | 'ordinary' = 'all';
let query = '';
bootI18n();

const paths: Record<string, string> = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  chart: 'M3 3v18h18 M7 15l4-5 4 3 6-8',
  layers: 'm12 3 10 6-10 6L2 9z M2 14l10 6 10-6',
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  shield: 'M12 3 3 7v6c0 5 9 9 9 9s9-4 9-9V7z m-5 9 3 3 7-7',
  arrow: 'M7 17 17 7 M7 7h10v10',
  download: 'M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5',
  refresh: 'M20 7A9 9 0 1 0 21 15 M20 2v5h-5',
  print: 'M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6z',
  clock: 'M12 8v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  info: 'M12 11v6 M12 7h.01 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  search: 'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  check: 'm5 12 4 4L19 6',
  external: 'M14 3h7v7 m0-7L10 14 M10 3H3v18h18v-7',
};
const icon = (name: string, extra = '') => `<svg class="icon ${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.info}"/></svg>`;
const contentNamesEn: Record<string, string> = {
  ordinary_discussion: 'Ordinary discussion',
  health_or_reproductive_education: 'Health / reproductive education',
  adult_relationship_discussion: 'Adult relationship discussion',
  adult_sexual_discussion_non_graphic: 'Non-graphic adult sexual discussion',
  adult_sexual_explicit: 'Adult sexual explicit',
  child_sexual_safety_review: 'Child sexual safety — review',
  sexual_violence_or_coercion: 'Sexual violence / coercion',
  targeted_harassment: 'Targeted harassment',
  hate_or_identity_abuse: 'Hate / identity abuse',
  threat_or_violence: 'Threat or violence',
  self_harm_discussion: 'Self-harm discussion',
  self_harm_encouragement_or_instructions: 'Self-harm encouragement / instructions',
  medical_claim_needs_verification: 'Medical claim needs verification',
  potentially_dangerous_instructions: 'Potentially dangerous instructions',
  suspected_scam_or_deception_review: 'Suspected scam / deception',
  commercial_promotion: 'Commercial promotion',
  privacy_information_removed: 'Personal info removed in preprocessing',
  insufficient_context: 'Insufficient context',
};
const contentNamesFa: Record<string, string> = {
  ordinary_discussion: 'گفت‌وگوی معمول',
  health_or_reproductive_education: 'آموزش سلامت و باروری',
  adult_relationship_discussion: 'روابط بزرگسالان',
  adult_sexual_discussion_non_graphic: 'گفت‌وگوی جنسی غیرصریح',
  adult_sexual_explicit: 'محتوای جنسی صریح بزرگسالان',
  child_sexual_safety_review: 'ایمنی جنسی کودکان؛ نیازمند بررسی',
  sexual_violence_or_coercion: 'خشونت یا اجبار جنسی',
  targeted_harassment: 'آزار هدفمند',
  hate_or_identity_abuse: 'نفرت‌پراکنی یا توهین هویتی',
  threat_or_violence: 'تهدید یا خشونت',
  self_harm_discussion: 'گفت‌وگو دربارهٔ خودآسیبی',
  self_harm_encouragement_or_instructions: 'تشویق یا دستورالعمل خودآسیبی',
  medical_claim_needs_verification: 'ادعای پزشکی نیازمند بررسی',
  potentially_dangerous_instructions: 'دستورالعمل بالقوه خطرناک',
  suspected_scam_or_deception_review: 'احتمال فریب؛ نیازمند بررسی',
  commercial_promotion: 'تبلیغ تجاری',
  privacy_information_removed: 'حذف اطلاعات شخصی در پیش‌پردازش',
  insufficient_context: 'زمینهٔ ناکافی برای تصمیم',
};
const roleNamesEn: Record<string, string> = {
  question_asking: 'Asking a question', experience_sharing: 'Sharing experience', advice_offering: 'Offering advice',
  supportive_reply: 'Supportive reply', resource_sharing: 'Sharing a resource', promotion_observed: 'Promotion observed',
  conversation_other: 'Other conversation', insufficient_evidence: 'Insufficient evidence',
};
const roleNamesFa: Record<string, string> = {
  question_asking: 'طرح پرسش', experience_sharing: 'بیان تجربه', advice_offering: 'ارائهٔ پیشنهاد',
  supportive_reply: 'پاسخ حمایتی', resource_sharing: 'معرفی منبع', promotion_observed: 'تبلیغ مشاهده‌شده',
  conversation_other: 'سایر گفت‌وگوها', insufficient_evidence: 'شواهد ناکافی',
};
const contentNames = () => getLang() === 'fa' ? contentNamesFa : contentNamesEn;
const roleNames = () => getLang() === 'fa' ? roleNamesFa : roleNamesEn;
const reviewKeys = new Set(['child_sexual_safety_review', 'sexual_violence_or_coercion', 'adult_sexual_explicit', 'targeted_harassment', 'hate_or_identity_abuse', 'threat_or_violence', 'self_harm_encouragement_or_instructions', 'medical_claim_needs_verification', 'potentially_dangerous_instructions', 'suspected_scam_or_deception_review']);

function validate(value: unknown): Snapshot {
  const d = value as Snapshot;
  if (!d || d.schemaVersion !== 1 || !d.crawl || !d.labeling || !d.scope) throw new Error('Snapshot schema is invalid.');
  const quantities = [d.crawl.inScope, d.crawl.successfulPages, d.labeling.messages, d.labeling.humanReview, d.labeling.conservativeCostUsd, ...Object.values(d.crawl.statuses), ...Object.values(d.labeling.contentCounts)];
  if (quantities.some(n => !Number.isFinite(n) || n < 0) || Object.values(d.crawl.statuses).reduce((a, b) => a + b, 0) !== d.crawl.inScope || d.labeling.messages > d.labeling.prepared || d.labeling.humanReview > d.labeling.messages || d.labeling.conservativeCostUsd > d.labeling.budgetUsd) throw new Error('Snapshot metrics failed consistency checks.');
  return d;
}

function trend(): string {
  const points = data.crawl.history;
  if (!points.length) return '<p class="empty">No time-series data recorded.</p>';
  let total = 0;
  const values = points.map(p => chartMode === 'hourly' ? p.pages : (total += p.pages));
  const max = Math.max(1, ...values);
  const x = (i: number) => 54 + i * (650 / Math.max(1, values.length - 1));
  const y = (n: number) => 190 - n / max * 150;
  const line = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const area = `M${x(0)},190 L${values.map((v, i) => `${x(i)},${y(v)}`).join(' L')} L${x(values.length - 1)},190 Z`;
  return `<svg viewBox="0 0 750 232" class="trend-chart" role="img" aria-label="${chartMode === 'hourly' ? 'Hourly' : 'Cumulative'} pages chart; crawl time, not content publish time">
    <defs><linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#0c9c8c" stop-opacity=".22"/><stop offset="100%" stop-color="#0c9c8c" stop-opacity=".01"/></linearGradient></defs>
    ${[0, .25, .5, .75, 1].map(v => `<line x1="54" x2="710" y1="${y(max * v)}" y2="${y(max * v)}" stroke="#e8edf2" stroke-dasharray="4 5"/><text x="39" y="${y(max * v) + 4}" text-anchor="end" class="axis-label">${number(max * v)}</text>`).join('')}
    <path d="${area}" fill="url(#trendFill)"/><polyline points="${line}" fill="none" stroke="#0c9c8c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    ${values.map((v, i) => `<g tabindex="0" class="chart-point"><title>${esc(date(points[i].hour))}; ${number(v)} pages</title><circle cx="${x(i)}" cy="${y(v)}" r="5" fill="white" stroke="#0c9c8c" stroke-width="2"/></g>`).join('')}
    ${points.map((p, i) => i % Math.max(1, Math.ceil(points.length / 6)) === 0 || i === points.length - 1 ? `<text x="${x(i)}" y="218" text-anchor="middle" class="axis-label">${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tehran' }).format(new Date(p.hour))}</text>` : '').join('')}
  </svg>`;
}

function donut(): string {
  const d = data.crawl, done = d.statuses.completed || 0, radius = 64, circumference = 2 * Math.PI * radius;
  const dash = circumference * done / Math.max(1, d.inScope);
  return `<div class="donut-layout"><div class="donut"><svg viewBox="0 0 170 170" role="img" aria-label="${percent(d.urlCoveragePercent)} of in-scope discovered URLs completed"><circle cx="85" cy="85" r="${radius}" fill="none" stroke="#e8edf2" stroke-width="16"/><circle cx="85" cy="85" r="${radius}" fill="none" stroke="#0c9c8c" stroke-width="16" stroke-dasharray="${dash} ${circumference}" transform="rotate(-90 85 85)" stroke-linecap="round"/></svg><div class="donut-center"><strong>${percent(d.urlCoveragePercent)}</strong><span>URL coverage</span></div></div><div class="legend">${[['completed', 'Completed', 'teal'], ['pending', 'Pending', 'gray'], ['processing', 'Processing', 'blue'], ['skipped', 'Documented skip', 'amber'], ['failed', 'Failed', 'red']].map(([key, label, color]) => `<div><span><i class="dot ${color}"></i>${label}</span><b>${number(d.statuses[key] || 0)}</b></div>`).join('')}</div></div>`;
}

function contentRows(): string {
  const names = contentNames();
  const lang = getLang();
  const q = query.trim().toLowerCase();
  const entries = Object.keys(names).filter(key => (filter === 'all' || (filter === 'review' ? reviewKeys.has(key) : !reviewKeys.has(key))) && names[key].toLowerCase().includes(q));
  if (!entries.length) return `<tr><td colspan="4" class="empty">${lang === 'fa' ? 'موردی با این جست‌وجو یافت نشد.' : 'No groups match this search.'}</td></tr>`;
  return entries.map(key => {
    const count = data.labeling.contentCounts[key] || 0;
    const review = reviewKeys.has(key);
    return `<tr><td><span class="table-dot ${review ? 'amber' : 'teal'}"></span>${names[key]}</td><td class="numeric">${number(count)}</td><td><div class="share-cell"><span>${percent(count / data.labeling.messages * 100)}</span><div class="mini-track"><i style="width:${count / data.labeling.messages * 100}%"></i></div></div></td><td><span class="tag ${review ? 'warm' : 'neutral'}">${review ? (lang === 'fa' ? 'ارجاع برای بررسی' : 'Review referral') : (lang === 'fa' ? 'برچسب توصیفی' : 'Descriptive label')}</span></td></tr>`;
  }).join('');
}

function metricText(value: CatalogMetric['value'], lang: Lang): string {
  if (typeof value === 'boolean') return value ? (lang === 'fa' ? 'بله' : 'yes') : (lang === 'fa' ? 'خیر' : 'no');
  if (typeof value === 'number') return number(value, Number.isInteger(value) ? 0 : 4, lang);
  return value == null ? '—' : esc(value);
}

function datasetBoard(lang: Lang): string {
  if (!catalog) return '';
  const cards = catalog.datasets.map(card => {
    const title = lang === 'fa' ? card.titleFa : card.titleEn;
    const note = lang === 'fa' ? card.noteFa : card.noteEn;
    const metrics = card.metrics.map(metric => `<div><span>${esc(lang === 'fa' ? metric.labelFa : metric.labelEn)}</span><strong>${metricText(metric.value, lang)}</strong></div>`).join('');
    return `<a class="dataset-card" href="${esc(card.href)}"><div class="dataset-top"><h2>${esc(title)}</h2><span class="tag ${card.status === 'missing' ? 'warm' : 'cool'}">${esc(card.status)}</span></div><div class="dataset-metrics">${metrics}</div><p>${esc(note)}</p></a>`;
  }).join('');
  const heading = lang === 'fa' ? 'مجموعه‌داده‌های منتشرشده' : 'Published datasets';
  const lead = lang === 'fa'
    ? 'شش مجموعهٔ تجمیعی. دقت انسانی، تبلیغ، و پروفایل کاربر در این‌ها نیست.'
    : 'Six aggregate datasets. Human accuracy, ads, and user profiles are not in them.';
  return `<section id="datasets" class="dataset-board" aria-label="${heading}"><div class="panel-heading"><div><h2>${heading}</h2><p>${lead}</p></div><span class="small-pill">${date(catalog.generatedAt, lang)}</span></div><div class="dataset-grid">${cards}</div></section>`;
}

function catalogNumber(datasetId: string, metricId: string): number | null {
  const metric = catalog?.datasets.find(item => item.id === datasetId)?.metrics.find(item => item.id === metricId);
  return typeof metric?.value === 'number' ? metric.value : null;
}

function render(): void {
  const lang = getLang();
  const d = data.crawl, l = data.labeling;
  const pending = catalogNumber('crawl-review', 'pending') ?? ((d.statuses.pending || 0) + (d.statuses.processing || 0));
  const pagesNow = catalogNumber('crawl-review', 'successfulPages') ?? d.successfulPages;
  const inScopeNow = catalogNumber('crawl-review', 'inScope') ?? d.inScope;
  const coverageNow = catalogNumber('crawl-review', 'coveragePercent') ?? d.urlCoveragePercent;
  const reviewShare = l.humanReview / l.messages * 100;
  const roles = roleNames();
  const roleEntries = Object.entries(roles).sort((a, b) => (l.participationCounts[b[0]] || 0) - (l.participationCounts[a[0]] || 0));
  const maxRole = Math.max(...Object.values(l.participationCounts), 1);
  const nav = lang === 'fa'
    ? [['overview', 'grid', 'نمای کلی'], ['crawl', 'layers', 'گردآوری و پوشش'], ['content', 'chart', 'شناخت محتوا'], ['participation', 'people', 'مشارکت'], ['quality', 'shield', 'کیفیت']]
    : [['overview', 'grid', 'Overview'], ['crawl', 'layers', 'Crawl & coverage'], ['content', 'chart', 'Content labels'], ['participation', 'people', 'Participation'], ['quality', 'shield', 'Quality']];
  app.innerHTML = `
    <aside class="sidebar"><a href="#overview" class="brand"><span class="brand-mark">${lang === 'fa' ? 'ن' : 'N'}</span><span>${t('brand', lang)}<span class="brand-sub">${lang === 'fa' ? 'داده و هوش مصنوعی' : 'Data &amp; AI management'}</span></span></a><div class="side-label">${lang === 'fa' ? 'فضای مدیریت' : 'Management'}</div><nav aria-label="Dashboard sections">${nav.map(([id, i, name], n) => `<a href="#${id}" class="nav-link ${n === 0 ? 'active' : ''}">${icon(i)}<span>${name}</span>${n === 0 ? '<i class="nav-active"></i>' : ''}</a>`).join('')}</nav><div class="sidebar-bottom"><div class="lang-switch" data-lang-switch aria-label="${t('langSwitch', lang)}"></div><div class="private-mark">${icon('shield')} ${lang === 'fa' ? 'فقط دادهٔ تجمیعی' : 'Aggregate data only'}</div><p>${lang === 'fa' ? 'هیچ متن خام، شناسهٔ فردی یا کلید دسترسی در این داشبورد نیست.' : 'No raw posts, personal IDs, or API keys are shown here.'}</p><a href="./client-overview.html">${lang === 'fa' ? 'گزارش مشتریان و تبلیغات' : 'Client &amp; advertising brief'} ${icon('chart')}</a><a href="./control.html">${t('navControl', lang)} ${icon('chart')}</a><a href="./segmentation.html">${t('navSegmentation', lang)}</a><a href="./detector.html">${t('navDetector', lang)} + Excel ${icon('chart')}</a><a href="./classification.html">${lang === 'fa' ? 'رده‌بندی محتوا' : 'Content classification'} ${icon('layers')}</a><a href="./pipeline-review.html">${t('navPipelineReview', lang)} ${icon('layers')}</a><a href="./crawl-review.html">${t('navCrawlReview', lang)} ${icon('chart')}</a><a href="./ninisite_all_in_one.html" target="_blank" rel="noreferrer">${t('navAnalysis', lang)} ${icon('external')}</a></div></aside>
    <main id="main"><header class="topbar"><div class="breadcrumb">${lang === 'fa' ? 'پنل مدیریت' : 'Management'} <span>/</span> ${lang === 'fa' ? 'نمای کلی' : 'Overview'}</div><div class="toolbar"><span class="snapshot-badge"><i></i> ${lang === 'fa' ? 'تصویر دادهٔ ثبت‌شده' : 'Published snapshot'}</span><div class="lang-switch" data-lang-switch aria-label="${t('langSwitch', lang)}"></div><a href="./detector.html" class="icon-button" aria-label="${t('navDetector', lang)}" title="${t('navDetector', lang)}">${icon('search')}</a><a href="./ninisite_all_in_one.html" class="icon-button" aria-label="${t('navAnalysis', lang)}" title="${t('navAnalysis', lang)}" target="_blank" rel="noreferrer">${icon('external')}</a><button id="refresh" class="icon-button" aria-label="${t('refreshAnalysis', lang)}" title="${t('refreshAnalysis', lang)}">${icon('refresh')}</button><button id="print" class="icon-button" aria-label="Print" title="Print">${icon('print')}</button><span class="avatar" aria-label="Management view">${lang === 'fa' ? 'م' : 'M'}</span></div></header>
    <div class="workspace"><section id="overview" class="intro"><div><div class="eyebrow">NINISITE / MANAGEMENT INTELLIGENCE</div><h1>From data to decisions,<br/><span>with clearer visibility.</span></h1><p>Management view of crawl coverage, content labeling, and data quality for Ninisite.</p><a class="button secondary analysis-report-link" href="./control.html">${icon('refresh')} Control center</a><a class="button secondary analysis-report-link" href="./detector.html">${icon('search')} Detector &amp; Excel export</a><a class="button secondary analysis-report-link" href="./crawl-review.html">${icon('layers')} Crawl review</a></div><div class="intro-meta"><div class="date-label">${icon('clock')} Crawl snapshot time</div><strong>${date(d.snapshotAt)}</strong><span>Asia/Tehran · updates when a new snapshot is published</span><button id="export" class="button secondary">${icon('download')} Download aggregate JSON</button></div></section>
    <div class="notice">${icon('info')}<div><strong>${lang === 'fa' ? 'خزش هنوز کامل نیست.' : 'Crawl is not complete yet.'}</strong><span> ${lang === 'fa' ? `${number(pending)} نشانی در صف است. تحلیل پیام روی نمونهٔ ${number(l.messages)}تایی است.` : `${number(pending)} URLs remain queued. Message analysis is limited to a fixed sample of ${number(l.messages)} messages.`}</span></div><span class="notice-status">${lang === 'fa' ? 'در جریان' : 'In progress'}</span></div>
    ${datasetBoard(lang)}
    <section class="kpi-grid" aria-label="Key metrics"><article class="kpi"><div class="kpi-top"><span>${lang === 'fa' ? 'صفحهٔ کامل‌شده' : 'Completed pages'}</span>${icon('layers')}</div><strong>${number(pagesNow)}</strong><div class="kpi-foot"><span class="positive">${number(inScopeNow)} ${lang === 'fa' ? 'نشانی در محدوده' : 'in-scope URLs'}</span><span>${lang === 'fa' ? 'صف فعلی' : 'Current queue'}</span></div></article><article class="kpi"><div class="kpi-top"><span>${lang === 'fa' ? 'پوشش نشانی' : 'URL coverage'}</span>${icon('chart')}</div><strong>${percent(coverageNow)}</strong><div class="kpi-foot"><span>${number(pagesNow)} ${lang === 'fa' ? 'کامل‌شده' : 'completed'}</span><span class="tag warm">${lang === 'fa' ? 'پوشش ناتمام' : 'Incomplete coverage'}</span></div></article><article class="kpi"><div class="kpi-top"><span>Analyzed messages</span>${icon('people')}</div><strong>${number(l.messages)}</strong><div class="kpi-foot"><span>${number(l.contributors)} observed contributors</span><span class="tag cool">Fixed sample</span></div></article><article class="kpi"><div class="kpi-top"><span>Human review queue</span>${icon('shield')}</div><strong>${number(l.humanReview)}</strong><div class="kpi-foot"><span>${percent(reviewShare)} of sample messages</span><span class="tag warm">Needs review</span></div></article></section>
    <section id="crawl" class="chart-grid"><article class="panel trend-panel"><div class="panel-heading"><div><h2>${lang === 'fa' ? 'نمونهٔ قدیمی خزش' : 'Earlier crawl sample'}</h2><p>${lang === 'fa' ? 'نمودار از تصویر ۲۵ نوامبر است، نه از صف فعلی' : 'Chart uses the 25 November snapshot, not the current queue'}</p></div><div class="segmented" aria-label="Chart mode"><button data-chart="hourly" class="${chartMode === 'hourly' ? 'selected' : ''}" aria-pressed="${chartMode === 'hourly'}">Hourly</button><button data-chart="cumulative" class="${chartMode === 'cumulative' ? 'selected' : ''}" aria-pressed="${chartMode === 'cumulative'}">Cumulative</button></div></div><div id="trend">${trend()}</div><div class="chart-note"><i class="dot teal"></i> Crawl timestamps in Asia/Tehran; not publish traffic.</div></article><article class="panel"><div class="panel-heading"><div><h2>${lang === 'fa' ? 'پوشش همان نمونهٔ قدیمی' : 'Coverage in that older sample'}</h2><p>${lang === 'fa' ? '۲۵ نوامبر، جدا از صف فعلی' : '25 November, separate from the current queue'}</p></div><span class="small-pill">${number(d.inScope)} URLs</span></div>${donut()}<div class="panel-footer">Skips include pagination caps and documented exclusions.</div></article></section>
    <section class="coverage-strip"><div><span class="strip-icon">${icon('layers')}</span><div><span>Pagination sequences covered</span><strong>${number(d.completedSequences)} <small>of ${number(d.sequences)}</small></strong></div></div><div><span>Topics with first 10 pages</span><strong>${number(d.topics.topics_with_first_ten_pages)}</strong></div><div><span>Shorter topics complete</span><strong>${number(d.topics.shorter_topics_complete)}</strong></div><div><span>Pagination goal</span><strong>${number(data.scope.topicPageLimit)} <small>pages / topic</small></strong></div><p>Hitting the requested cap is not the same as reaching every natural sequence end.</p></section>
    <section id="participation" class="analysis-grid"><article class="panel role-panel"><div class="panel-heading"><div><h2>Observed participation roles</h2><p>Message roles, not personal traits</p></div><span class="small-pill">${number(l.contributors)} contributors</span></div><div class="role-chart">${roleEntries.map(([key, name]) => `<div class="role-row"><div><span>${name}</span><strong>${number(l.participationCounts[key] || 0)}</strong></div><div class="role-track"><i style="width:${(l.participationCounts[key] || 0) / maxRole * 100}%"></i></div></div>`).join('')}</div><div class="panel-footer">Roles can overlap; counts are not influence scores.</div></article><article class="panel review-panel"><div class="panel-heading"><div><h2>From labels to review</h2><p>Uncertainty alone can trigger review</p></div>${icon('shield')}</div><div class="review-number">${number(l.humanReview)}<span>messages in human review queue</span></div><div class="review-meter"><i style="width:${reviewShare}%"></i></div><div class="review-breakdown"><div><span>Model suggested review</span><strong>${number(l.modelActions.review || 0)}</strong></div><div><span>Insufficient content context</span><strong>${number(l.contentCounts.insufficient_context || 0)}</strong></div><div><span>Model suggested allow</span><strong>${number(l.modelActions.allow || 0)}</strong></div></div><div class="review-callout">${icon('info')} A model “allow” suggestion does not remove human review. These labels are not legal verdicts or automated moderation decisions.</div></article></section>
    <section id="content" class="panel content-panel"><div class="panel-heading"><div><h2>Sample content labels</h2><p>Multi-label content groups · percentages use ${number(l.messages)} messages</p></div><span class="small-pill">Taxonomy ${esc(l.taxonomyVersion)}</span></div><div class="table-controls"><div class="segmented" aria-label="Content filter"><button data-filter="all" class="${filter === 'all' ? 'selected' : ''}" aria-pressed="${filter === 'all'}">All groups</button><button data-filter="review" class="${filter === 'review' ? 'selected' : ''}" aria-pressed="${filter === 'review'}">Review referrals</button><button data-filter="ordinary" class="${filter === 'ordinary' ? 'selected' : ''}" aria-pressed="${filter === 'ordinary'}">Descriptive</button></div><label class="search">${icon('search')}<input id="content-search" type="search" aria-label="Search content groups" placeholder="Search content groups…" value="${esc(query)}"/></label></div><div class="table-scroll"><table><thead><tr><th scope="col">Content group</th><th scope="col">Messages</th><th scope="col">Share of sample</th><th scope="col">Label type</th></tr></thead><tbody id="content-rows">${contentRows()}</tbody></table></div><div class="panel-footer">Groups overlap. Health education is separate from explicit sexual content. Zero in the sample does not prove absence site-wide.</div></section>
    <section id="quality" class="quality-grid"><article class="panel"><div class="panel-heading"><div><h2>Data health &amp; QA</h2><p>Local crawl database audit</p></div>${icon('shield')}</div><div class="quality-list"><div><span>SQLite integrity</span><span class="check-badge">${icon('check')}${d.integrityOk ? 'Passed' : 'Needs review'}</span></div><div><span>Foreign key violations</span><strong>${number(d.foreignKeyViolations)}</strong></div><div><span>Undocumented exclusions</span><strong>${number(d.undocumentedExclusions)}</strong></div><div><span>Unresolved browser audits</span><strong>${number(d.unresolvedBrowserAudits)}</strong></div></div><div class="panel-footer">Final site-discovery audit runs after the queue drains.</div></article><article class="panel cost-panel"><div class="panel-heading"><div><h2>Model processing cost</h2><p>All trials, retries, and incremental runs</p></div><span class="tag cool">Under budget</span></div><div class="cost-value"><bdi>$${l.conservativeCostUsd.toFixed(4)}</bdi><span>of $${number(l.budgetUsd)} budget</span></div><div class="cost-meter"><i style="width:${l.conservativeCostUsd / l.budgetUsd * 100}%"></i></div><div class="cost-detail"><span>${percent(l.conservativeCostUsd / l.budgetUsd * 100)} of conservative budget</span><span><bdi>$${(l.budgetUsd - l.conservativeCostUsd).toFixed(2)}</bdi> remaining</span></div><p>Local conservative accounting; provider invoices remain the cost of record.</p></article></section>
    <section class="methodology"><h2>What these figures mean</h2><div><p><b>Snapshot, not a live crawl feed.</b> This is a static dashboard of exported aggregates. Reload fetches the latest published snapshot only.</p><p><b>Provisional labels, not final judgments.</b> Classification accuracy is not validated against human gold labels. Model confidence is self-reported; legal status is not assessed.</p><p><b>Two independent clocks.</b> Crawl snapshot time differs from message-prep time. ${number(l.sourceTopicPages)} topic-page records fed the analysis sample.</p></div><details><summary>Version and metric provenance</summary><dl><div><dt>Sample analysis report time</dt><dd>${date(l.snapshotAt)}</dd></div><div><dt>Requested model</dt><dd dir="ltr">${esc(l.requestedModel)}</dd></div><div><dt>Reported model</dt><dd dir="ltr">${esc(l.reportedModel)}</dd></div><div><dt>Exact model build</dt><dd>Not independently verified.</dd></div><div><dt>Other listing page cap</dt><dd>${number(data.scope.otherListingPageLimit)} pages</dd></div></dl></details></section><footer class="footer"><span>Ninisite Watch <i></i> data analysis with clear provenance</span><span>Aggregate stats only · no personal data</span></footer></div></main><div id="toast" class="toast" role="status" aria-live="polite"></div>`;
  bind();
  document.querySelectorAll('[data-lang-switch]').forEach(node => {
    delete (node as HTMLElement).dataset.ready;
  });
  mountLangSwitch(app);
}

function toast(message: string): void {
  const el = document.querySelector<HTMLElement>('#toast')!;
  el.textContent = message;
  el.classList.add('visible');
  window.setTimeout(() => el.classList.remove('visible'), 4000);
}
function bind(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-chart]').forEach(b => b.addEventListener('click', () => {
    chartMode = b.dataset.chart as typeof chartMode;
    document.querySelector('#trend')!.innerHTML = trend();
    document.querySelectorAll('[data-chart]').forEach(el => {
      const selected = (el as HTMLElement).dataset.chart === chartMode;
      el.classList.toggle('selected', selected);
      el.setAttribute('aria-pressed', String(selected));
    });
  }));
  document.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.filter as typeof filter;
    document.querySelector('#content-rows')!.innerHTML = contentRows();
    document.querySelectorAll('[data-filter]').forEach(el => {
      const selected = (el as HTMLElement).dataset.filter === filter;
      el.classList.toggle('selected', selected);
      el.setAttribute('aria-pressed', String(selected));
    });
  }));
  document.querySelector<HTMLInputElement>('#content-search')!.addEventListener('input', e => {
    query = (e.target as HTMLInputElement).value;
    document.querySelector('#content-rows')!.innerHTML = contentRows();
  });
  document.querySelector('#print')!.addEventListener('click', () => window.print());
  document.querySelector('#export')!.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ninisite-aggregate-snapshot.json';
    a.click();
    URL.revokeObjectURL(url);
    toast(getLang() === 'fa' ? 'تصویر دادهٔ تجمیعی دریافت شد.' : 'Aggregate snapshot downloaded.');
  });
  document.querySelector('#refresh')!.addEventListener('click', async () => {
    const b = document.querySelector<HTMLButtonElement>('#refresh')!;
    b.disabled = true;
    try {
      await load();
      toast(getLang() === 'fa' ? 'آخرین تصویر منتشرشده دریافت شد.' : 'Latest published snapshot loaded; no live crawler connection.');
    } catch {
      toast(getLang() === 'fa' ? 'دریافت تصویر تازه موفق نبود؛ دادهٔ قبلی حفظ شد.' : 'Could not fetch a newer snapshot; previous data kept.');
      b.disabled = false;
    }
  });
  document.querySelectorAll<HTMLAnchorElement>('.nav-link').forEach(a => a.addEventListener('click', () => {
    document.querySelectorAll('.nav-link').forEach(n => n.classList.remove('active'));
    a.classList.add('active');
  }));
}
onLangChange(() => { if (data) render(); });
async function load(): Promise<void> {
  const [snapshotResponse, catalogResponse] = await Promise.all([
    fetch(new URL('../data/snapshot.json', import.meta.url), { cache: 'no-store' }),
    fetch(new URL('../data/catalog.json', import.meta.url), { cache: 'no-store' }),
  ]);
  if (!snapshotResponse.ok) throw new Error('Could not load snapshot.');
  data = validate(await snapshotResponse.json());
  if (catalogResponse.ok) {
    const payload = await catalogResponse.json() as Catalog;
    if (payload?.schemaVersion === 1 && Array.isArray(payload.datasets) && payload.productionReady === false) catalog = payload;
  }
  render();
}
load().catch(() => {
  app.innerHTML = `<main class="error-screen"><h1>Data unavailable</h1><p>The published snapshot could not be loaded. Check connectivity and the site path.</p><button class="button" id="retry">Try again</button></main>`;
  document.querySelector('#retry')?.addEventListener('click', () => location.reload());
});
