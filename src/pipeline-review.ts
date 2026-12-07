const stats = document.querySelector<HTMLElement>('#stats')!;
const note = document.querySelector<HTMLElement>('#stats-note')!;
const limits = document.querySelector<HTMLElement>('#limits')!;
const queueHost = document.querySelector<HTMLElement>('#queue')!;
const notice = document.querySelector<HTMLElement>('#notice')!;

function text(value: unknown): string {
  return String(value ?? '');
}

async function loadSummary(): Promise<Record<string, unknown>> {
  try {
    const response = await fetch('./api/pipeline-review/summary');
    if (response.ok) return await response.json();
  } catch { /* static file below */ }
  const response = await fetch('./data/two_pipelines.json');
  if (!response.ok) return { productionReady: false, humanVerifiedAccuracy: null };
  return await response.json();
}

function renderSummary(summary: Record<string, unknown>) {
  const eligible = summary.eligible ?? '—';
  const excluded = summary.excluded ?? '—';
  const pending = summary.reviewPending ?? '—';
  stats.textContent = `آمادهٔ تولید: خیر · دقت انسانی: ندارد · واجد تحلیل ${text(eligible)} · خارج‌شده ${text(excluded)} · در انتظار بازبینی ${text(pending)}`;
  const embedding = (summary.embedding && typeof summary.embedding === 'object')
    ? summary.embedding as Record<string, unknown>
    : {};
  const comparison = (embedding.latestComparison && typeof embedding.latestComparison === 'object')
    ? embedding.latestComparison as Record<string, unknown>
    : null;
  const embedNote = embedding.status === 'verified'
    ? `تعبیه‌سازی Cohere تأیید شد (${text(embedding.dimensions || 1536)} بُعد). پیش‌فرض همچنان local-tfidf-svd-v1 است.`
    : 'تعبیه‌سازی خارجی هنوز تأیید نشده است. پیش‌فرض local-tfidf-svd-v1 است.';
  const compareNote = comparison
    ? ` آخرین مقایسه: ${text(comparison.runId)} · پیام ${text(comparison.messages)} · هزینه ${text(comparison.measuredUsd ?? 0)} دلار.`
    : '';
  note.textContent = `سقف آزمایش ۹ دلار است. ${embedNote}${compareNote}`;
  const items = Array.isArray(summary.limitations) ? summary.limitations.map(text) : [
    'Human gold is absent. Operational counts are not accuracy.',
    'DeepSeek embeddings stay blocked. Cohere embed-v4 uses embeddings.float only; chat completions are not used as vectors.',
  ];
  limits.replaceChildren();
  const title = document.createElement('h2');
  title.textContent = 'محدودیت‌ها';
  const list = document.createElement('ul');
  list.className = 'limit-list';
  for (const item of items) {
    const row = document.createElement('li');
    row.textContent = item;
    list.append(row);
  }
  limits.append(title, list);
}

function field(label: string, value: unknown) {
  const row = document.createElement('p');
  const strong = document.createElement('strong');
  strong.textContent = label + ': ';
  row.append(strong, document.createTextNode(text(value)));
  return row;
}

function renderItem(kind: string, item: Record<string, unknown>) {
  const card = document.createElement('article');
  card.className = 'panel';
  card.append(field('شناسه', item.message_id || item.tag_id || item.candidate_id || item.brand_id || item.cluster_id));
  if (item.classification) card.append(field('رده', item.classification));
  if (item.label) card.append(field('برچسب', item.label));
  if (item.keyword) card.append(field('کلیدواژه', Array.isArray(item.keyword) ? item.keyword.join(' | ') : item.keyword));
  if (item.evidence) card.append(field('عبارت شاهد', Array.isArray(item.evidence) ? item.evidence.join(' | ') : item.evidence));
  if (item.provenance) card.append(field('منشأ', item.provenance));
  if (item.members != null) card.append(field('اعضای غیرآزمون', item.members));
  if (item.review_action) card.append(field('بازبینی ذخیره‌شده', item.review_action));
  if (item.central_excerpt) card.append(field('نمونه مرکزی', item.central_excerpt));
  if (item.boundary_excerpt && item.boundary_excerpt !== item.central_excerpt) {
    card.append(field('نمونه مرزی', item.boundary_excerpt));
  }
  if (item.excerpt) {
    const excerpt = document.createElement('p');
    excerpt.dir = 'rtl';
    excerpt.textContent = text(item.excerpt);
    card.append(excerpt);
  }
  const reviewer = document.createElement('input');
  reviewer.placeholder = 'نام بازبین';
  reviewer.maxLength = 100;
  const notes = document.createElement('input');
  notes.placeholder = 'یادداشت';
  notes.maxLength = 500;
  const classification = document.createElement('input');
  classification.placeholder = 'ردهٔ اصلاح‌شده، فقط برای correct';
  const actions = document.createElement('div');
  for (const action of ['confirm', 'correct', 'reject', 'uncertain']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action;
    button.addEventListener('click', async () => {
      notice.textContent = '';
      const response = await fetch('./api/pipeline-review/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind, action, reviewer: reviewer.value, notes: notes.value,
          classification: classification.value, label: classification.value,
          message_id: item.message_id, tag_id: item.tag_id, candidate_id: item.candidate_id,
          brand_id: item.brand_id, algorithm: item.algorithm, cluster_id: item.cluster_id,
          run_dir: item.run_dir,
        }),
      });
      notice.textContent = response.ok ? 'ثبت شد.' : 'ثبت نشد. سرور محلی و شناسه را بررسی کنید.';
      if (response.ok) await loadQueue(kind);
    });
    actions.append(button);
  }
  card.append(reviewer, classification, notes, actions);
  return card;
}

async function loadQueue(kind: string) {
  queueHost.replaceChildren();
  let payload: { items?: Record<string, unknown>[] } = { items: [] };
  try {
    const response = await fetch('./api/pipeline-review/queue?kind=' + encodeURIComponent(kind));
    if (response.ok) payload = await response.json();
    else notice.textContent = 'صف فقط با سرور محلی (npm run review) در دسترس است.';
  } catch {
    notice.textContent = 'صف فقط با سرور محلی (npm run review) در دسترس است.';
  }
  const items = payload.items || [];
  if (!items.length) {
    const empty = document.createElement('p');
    empty.textContent = 'موردی در این صف نیست.';
    queueHost.append(empty);
    return;
  }
  for (const item of items) queueHost.append(renderItem(kind, item));
}

document.querySelectorAll<HTMLButtonElement>('[data-queue]').forEach(button => {
  button.addEventListener('click', () => loadQueue(button.dataset.queue || 'exclusion'));
});

loadSummary().then(renderSummary).catch(() => {
  stats.textContent = 'خلاصه در دسترس نیست.';
});
loadQueue('exclusion');

export {};
