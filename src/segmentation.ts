interface Category { id: string; nameFa: string; parentId: string | null; activationPolicy: string; descriptionFa?: string }
interface MethodRow { id: string; status: string; detail?: string }
interface GateRow { id: string; target: number | string | null; observed: number | string | null; status: string }
interface ReferenceMethod { id: string; status: string; n?: number; precision?: number; recall?: number; macroF1?: number; exactMatch?: number; coverage?: number }
interface ReferenceGates {
  basis?: string; referenceModel?: string; directModel?: string; reportedModels?: string[];
  selectedMethod?: string | null; referenceComplete?: boolean; testN?: number; devN?: number;
  calls?: number; promptTokens?: number; completionTokens?: number; measuredUsd?: number;
  gates: GateRow[]; methods: ReferenceMethod[];
}
interface Summary {
  schemaVersion: number;
  generatedAt?: string;
  taxonomyVersion?: string;
  keywordsStatus?: string;
  limitations?: string[];
  categories?: Category[];
  audit?: { status?: string; maxPageId?: number | null; topicUrls?: number | null; fetchedAtFirst?: string | null; fetchedAtLast?: string | null; capturedAtMeaning?: string | null; blocker?: string | null; note?: string | null; recordsLoaded?: number | null; uniqueTexts?: number | null; duplicateRate?: number | null; userIdentifiersExtracted?: boolean };
  run?: null | {
    runId: string; dryRun: boolean; liveApiCalls: number; costUsd: number; evaluationComplete: boolean; evaluationReason: string;
    records: number; uniqueTexts: number; capturedAtMin?: string | null; capturedAtMax?: string | null; threads?: number; contentTypeCounts?: Record<string, number>; keywordCounts: Record<string, number>;
    clusters: { algorithm: string; clusters: number | null; noiseRate: number | null }[];
    gates: GateRow[]; methods: MethodRow[];     userAggregation?: string; embeddingModel?: string;
    labelingModel?: string | null; reportedModels?: string[]; servedModels?: string[];
    modelMatched?: boolean | null; promptTokens?: number; completionTokens?: number;
    requireReviewClear?: boolean;
    clusterReviews?: { approved?: number; corrected?: number; rejected?: number };
    semanticFallback?: { status?: string; limit?: number | null; candidates?: number; called?: number };
    referenceGates?: ReferenceGates | null;
  };
}

const names: Record<string, string> = {
  health: 'سلامت', 'health.general': 'سلامت عمومی', personal_care: 'بهداشت فردی',
  'personal_care.hair_care': 'مراقبت از مو', 'personal_care.hygiene': 'بهداشت',
  food: 'خوراکی', 'food.restaurants': 'رستوران', 'food.dairy': 'لبنیات',
  finance: 'مسائل مالی', 'finance.general': 'امور مالی عمومی', education: 'آموزش',
  'education.preschool': 'پیش‌دبستانی', 'education.school': 'مدرسه', transport: 'حمل‌ونقل',
  'transport.general': 'حمل‌ونقل عمومی', home_appliances: 'لوازم خانگی', 'home_appliances.general': 'لوازم خانگی',
  family: 'خانواده', 'family.parenting': 'فرزندپروری',
};
const policyFa: Record<string, string> = { contextual_only: 'فقط بافت', eligible_if_permitted: 'در صورت مجوز', disabled: 'غیرفعال' };
const statusFa: Record<string, string> = {
  met: 'رسیده', missed: 'نرسیده', not_evaluated: 'ارزیابی نشده', unscored: 'بدون برچسب انسانی', not_run: 'اجرا نشده', scored: 'امتیازدهی شده', deferred: 'به تعویق افتاده',
  reference_met: 'هدف مرجع برقرار است', reference_missed: 'هدف مرجع برقرار نیست', reference_not_evaluated: 'مرجع کافی نیست',
};
const gateFa: Record<string, string> = {
  precision: 'دقت میکرو', macro_f1: 'اف۱ کلان', priority_precision: 'کمترین دقت اولویت',
  coverage: 'پوشش', hybrid_near_direct: 'فاصله اف۱ از مدل مستقیم', label_cost_reduction: 'کاهش هزینه برچسب',
};
const methodFa: Record<string, string> = {
  keyword: 'کلیدواژه', direct_llm: 'مدل مستقیم', hdbscan: 'اچ‌دی‌بی‌اسکن', kmeans: 'کی‌مینز',
  hybrid_hdbscan: 'ترکیبی اچ‌دی‌بی‌اسکن', hybrid_kmeans: 'ترکیبی کی‌مینز',
};
const limitationFa: Record<string, string> = {
  'No advertising delivery or user-profile activation is part of this run.': 'تحویل تبلیغ و فعال‌سازی پروفایل کاربر در این اجرا نیست.',
  'User identifiers were not extracted. Audience segments stay deferred.': 'شناسهٔ کاربر استخراج نشد. بخش مخاطب در سطح فرد ساخته نمی‌شود.',
  'Embeddings are local character hashing (local-hashing-char-v1), not a multilingual semantic model.': 'برداردادن محلی با درهم‌سازی نویسه‌هاست، نه مدل معنایی چندزبانه.',
  'Embeddings are local TF-IDF character n-grams plus SVD fit on the discovery split, not a neural multilingual model.': 'بردارها از تکرار نویسه‌ها ساخته و روی دادهٔ کشف فشرده شده‌اند. این مدل عصبی چندزبانه نیست و دادهٔ آزمون در ساخت آن نبوده است.',
  'Taxonomy keywords are unverified seeds.': 'کلیدواژه‌های رده‌بندی هنوز بذر تأییدنشده‌اند.',
  'captured_at is crawler fetch time when the source is the SQLite crawl, not a verified publish time.': 'زمان ثبت، زمان خزش است نه زمان انتشار پست.',
  'Silhouette and cluster counts are internal diagnostics, not business success.': 'شمارهٔ خوشه و سیلوئت تشخیص داخلی‌اند، نه موفقیت تجاری.',
  'Accuracy gates were not evaluated because human gold labels are missing or unmatched.': 'چون برچسب انسانی نیست، آستانه‌های دقت ارزیابی نشده‌اند.',
  'Direct LLM and cluster-label API calls were not sent.': 'درخواست برچسب‌گذاری به API فرستاده نشد.',
  'Token cost is a local ceiling of the configured USD-per-million rates times measured tokens. It is not a Metis invoice.': 'هزینه، سقف محلی است: نرخ هر میلیون توکن ضرب در توکن اندازه‌گیری‌شده. این فاکتور متیس نیست.',
  'LLM labels were schema-checked against the taxonomy. They are not human gold and were not used as accuracy.': 'برچسب مدل با طرح رده‌بندی چک شده است. برچسب انسانی نیست و برای دقت استفاده نشده.',
  'Unreviewed cluster labels are not copied onto members.': 'برچسب خوشه‌ای که بازبینی نشده به اعضا کپی نمی‌شود.',
  'Semantic fallback was not called. Keyword residuals stay labeled keyword.': 'بازگشت معنایی فراخوانی نشد. باقی‌ماندهٔ کلیدواژه با نام کلیدواژه می‌ماند.',
};
const number = (value: number | null | undefined) => value == null || Number.isNaN(value) ? '—' : new Intl.NumberFormat('fa-IR').format(value);
const esc = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));

function stripRestricted(value: Summary): Summary {
  const copy = JSON.parse(JSON.stringify(value)) as Summary;
  const blob = JSON.stringify(copy);
  if (blob.includes('normalized_text') || blob.includes('Bearer ')) throw new Error('restricted field in summary');
  return copy;
}

async function loadSummary(): Promise<Summary> {
  try {
    const response = await fetch('./api/segmentation/status', { cache: 'no-store' });
    if (response.ok) return stripRestricted(await response.json());
  } catch { /* static file is the fallback */ }
  const response = await fetch('./data/segmentation.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('summary missing');
  return stripRestricted(await response.json());
}

function statusChip(status: string): string {
  const tone = status.includes('missed') ? 'missed' : status === 'met' || status === 'reference_met' ? 'met' : 'not_evaluated';
  return `<span class="status ${tone}">${esc(statusFa[status] || status)}</span>`;
}

function render(data: Summary): void {
  const run = data.run;
  const stats = document.querySelector('#stats')!;
  const note = document.querySelector('#stats-note')!;
  if (!run) {
    stats.textContent = 'هنوز آزمایشی ذخیره نشده';
    note.textContent = data.audit?.blocker || 'خروجی آزمایش در دسترس نیست.';
  } else {
    stats.textContent = run.evaluationComplete ? 'ارزیابی با برچسب انسانی' : 'ارزیابی دقت کامل نیست';
    const reported = (run.reportedModels || []).filter(Boolean).join('، ');
    const modelNote = run.labelingModel ? `، مدل ${run.labelingModel}` : '';
    const answerNote = reported ? `، پاسخ ${reported}` : '';
    note.textContent = `${number(run.records)} متن، ${number(run.uniqueTexts)} متن یکتا، ${run.dryRun ? 'بدون API' : number(run.liveApiCalls) + ' فراخوانی'}${modelNote}${answerNote}`;
  }
  const limits = data.limitations || [];
  document.querySelector('#limits')!.innerHTML = `<div class="section-head"><div><p class="eyebrow">محدودیت‌ها</p><h2>چه چیزی ادعا نمی‌شود</h2></div></div><ul class="limit-list">${limits.map(item => `<li>${esc(limitationFa[item] || item)}</li>`).join('')}</ul>
    <p class="hint">نمونهٔ این اجرا: ${number(run?.threads)} تاپیک، از ${esc(run?.capturedAtMin || '—')} تا ${esc(run?.capturedAtMax || '—')} (زمان خزش، نه زمان انتشار). پایگاه: وضعیت ${esc(data.audit?.status || 'نامشخص')}، بزرگ‌ترین شناسهٔ صفحه ${number(data.audit?.maxPageId)}، نشانی کشف‌شدهٔ تاپیک ${number(data.audit?.topicUrls)}. شناسهٔ کاربری استخراج نشده است.</p>
    <p class="hint">شمار نشانی تاپیک شامل نشانی‌های کشف‌شده‌ای است که هنوز صفحهٔ ذخیره‌شده ندارند. زمان‌های کنار شناسهٔ صفحه، ابتدا و انتهای شناسه‌ها هستند نه کل بازهٔ خزش.</p>`;
  const methods = run?.methods || [];
  const clusters = run?.clusters || [];
  const counts = Object.entries(run?.keywordCounts || {}).sort((a, b) => b[1] - a[1]);
  const maxCount = Math.max(1, ...counts.map(([, count]) => count));
  document.querySelector('#methods')!.innerHTML = `<div class="section-head"><div><p class="eyebrow">روش‌ها</p><h2>وضعیت آزمایش</h2></div><span class="pill">${esc(run?.embeddingModel || 'embedding محلی')}</span></div>
    <p class="hint">${run?.evaluationComplete ? 'امتیازها روی برچسب انسانی محاسبه شده‌اند.' : 'برچسب انسانی موجود نیست؛ خروجی مدل به‌عنوان حقیقت استفاده نشده است.'} تجمیع کاربر: ${esc(statusFa[run?.userAggregation || 'deferred'] || 'به تعویق افتاده')}.</p>
    <p class="hint">${run?.dryRun ? 'فراخوانی زنده انجام نشده است.' : `توکن ورودی ${number(run?.promptTokens)}، توکن خروجی ${number(run?.completionTokens)}، سقف محلی ${number(run?.costUsd)} دلار. این عدد فاکتور متیس نیست.`}${run?.modelMatched === false ? ' شناسهٔ مدل در پاسخ با درخواست یکی نبود.' : ''}</p>
    <table class="seg-table"><thead><tr><th>روش</th><th>وضعیت</th><th>توضیح</th></tr></thead><tbody>${methods.map(row => {
      const translated = limitationFa[row.detail || ''] || row.detail || '';
      const detail = row.status === 'unscored'
        ? `پیش‌بینی هست، ولی دقت حساب نشده است. ${translated}`.trim()
        : (translated || (row.status === 'not_run' ? 'API روشن نبود.' : ''));
      return `<tr><td>${esc(row.id)}</td><td>${statusChip(row.status)}</td><td>${esc(detail)}</td></tr>`;
    }).join('') || '<tr><td colspan="3">هنوز روشی اجرا نشده است.</td></tr>'}</tbody></table>
    <h3>بازبینی خوشه</h3>
    <p class="hint">تأیید ${number(run?.clusterReviews?.approved || 0)}، اصلاح ${number(run?.clusterReviews?.corrected || 0)}، رد ${number(run?.clusterReviews?.rejected || 0)}. بازبینی اجباری: ${run?.requireReviewClear === false ? 'خاموش' : 'روشن'}. بازگشت معنایی: ${esc(statusFa[run?.semanticFallback?.status || 'not_run'] || 'اجرا نشده')}، نامزد ${number(run?.semanticFallback?.candidates || 0)}، فراخوانی ${number(run?.semanticFallback?.called || 0)}.</p>
    <h3>خوشه‌ها</h3>
    <table class="seg-table"><thead><tr><th>الگوریتم</th><th>تعداد خوشه</th><th>نرخ نویز</th></tr></thead><tbody>${clusters.map(row => `<tr><td>${esc(row.algorithm)}</td><td>${number(row.clusters)}</td><td>${row.noiseRate == null ? '—' : number(Math.round(row.noiseRate * 1000) / 10) + '٪'}</td></tr>`).join('') || '<tr><td colspan="3">خوشه‌ای ثبت نشده است.</td></tr>'}</tbody></table>
    <h3>برچسب کلیدواژه (شواهد، نه برچسب نهایی)</h3>
    <div class="bars">${counts.map(([key, count]) => `<div class="bar-row"><span>${esc(names[key] || key)}</span><div class="track"><i style="width:${count / maxCount * 100}%"></i></div><b>${number(count)}</b></div>`).join('') || '<p class="hint">هنوز شمارش کلیدواژه نیست.</p>'}</div>`;
  const reference = run?.referenceGates;
  const gates = (reference?.gates && reference.gates.length ? reference.gates : run?.gates) || [];
  const gateChart = gates.map(row => {
    const observed = typeof row.observed === 'number' ? row.observed : null;
    const target = typeof row.target === 'number' ? row.target : null;
    const width = observed == null ? 0 : Math.max(0, Math.min(1, observed)) * 100;
    const mark = target == null ? null : Math.max(0, Math.min(1, target)) * 100;
    const tone = row.status.includes('missed') ? 'missed' : row.status.includes('met') ? 'met' : 'open';
    return `<div class="gate-row"><span>${esc(gateFa[row.id] || row.id)}</span><div class="gate-track" title="${esc(gateFa[row.id] || row.id)}"><i class="${tone}" style="width:${width}%"></i>${mark == null ? '' : `<b style="inset-inline-start:${mark}%"></b>`}</div><em>${observed == null ? '—' : number(Math.round(observed * 1000) / 1000)} / ${target == null ? '—' : number(target)}</em></div>`;
  }).join('');
  const methodChart = (reference?.methods || []).filter(row => row.status === 'scored').map(row => {
    const width = Math.max(0, Math.min(1, row.macroF1 || 0)) * 100;
    return `<div class="gate-row"><span>${esc(methodFa[row.id] || row.id)}</span><div class="gate-track"><i class="met" style="width:${width}%"></i></div><em>${number(row.macroF1)}</em></div>`;
  }).join('');
  document.querySelector('#gates')!.innerHTML = `<div class="section-head"><div><p class="eyebrow">آستانه‌های پیشنهادی</p><h2>دروازه‌های آزمایش</h2></div></div>
    <p class="hint">${reference?.referenceComplete ? `مرجع ${esc(reference.referenceModel || '')} روی ${number(reference.testN)} متن آزمون و ${number(reference.devN)} متن توسعه. روش انتخاب‌شده: ${esc(methodFa[reference.selectedMethod || ''] || reference.selectedMethod || '—')}. این برچسب انسانی نیست و قبول آزمایش محسوب نمی‌شود. هزینهٔ سقف محلی ${number(reference.measuredUsd)} دلار برای ${number(reference.calls)} فراخوانی.${(reference.methods || []).find(row => row.id === reference.selectedMethod)?.coverage === 0 ? ' روش انتخاب‌شده روی این زیرنمونه برچسبی ندارد، چون برچسب خوشه بازبینی نشده و در آن اجرا بازگشت کلیدواژه خاموش بوده است.' : ''}` : 'این آستانه‌ها فرض طراحی‌اند. تا وقتی برچسب انسانی نباشد، وضعیت «ارزیابی‌نشده» است و به معنی رد یا قبول روش نیست.'}</p>
    <div class="gate-chart" role="img" aria-label="نمودار دروازه‌ها، مقدار مشاهده‌شده در برابر هدف">${gateChart}</div>
    ${methodChart ? `<h3>اف۱ کلان روش‌ها نسبت به همان مرجع</h3><div class="gate-chart" role="img" aria-label="نمودار اف۱ کلان روش‌ها">${methodChart}</div>` : ''}
    <table class="seg-table"><thead><tr><th>معیار</th><th>هدف</th><th>مشاهده</th><th>وضعیت</th></tr></thead><tbody>${gates.map(row => `<tr><td>${esc(gateFa[row.id] || row.id)}</td><td>${esc(String(row.target ?? '—'))}</td><td>${esc(String(row.observed ?? '—'))}</td><td>${statusChip(row.status)}</td></tr>`).join('') || '<tr><td colspan="4">دروازه‌ای ثبت نشده است.</td></tr>'}</tbody></table>`;
  const categories = data.categories || [];
  document.querySelector('#taxonomy')!.innerHTML = `<div class="section-head"><div><p class="eyebrow">نسخه ${esc(data.taxonomyVersion || '—')}</p><h2>رده‌های تجاری</h2></div><span class="pill">${esc(data.keywordsStatus || 'کلیدواژه تأیید نشده')}</span></div>
    <table class="seg-table"><thead><tr><th>شناسه</th><th>نام</th><th>والد</th><th>سیاست</th></tr></thead><tbody>${categories.map(row => `<tr><td>${esc(row.id)}</td><td>${esc(row.nameFa || names[row.id] || row.id)}</td><td>${esc(row.parentId || '—')}</td><td>${esc(policyFa[row.activationPolicy] || row.activationPolicy)}</td></tr>`).join('')}</tbody></table>`;
}

loadSummary().then(render).catch(error => {
  const notice = document.querySelector('#notice')!;
  notice.textContent = error instanceof Error ? error.message : 'بارگذاری ناموفق بود';
});

export {};
