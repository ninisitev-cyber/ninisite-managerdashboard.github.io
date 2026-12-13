type QueueKind = 'exclusion' | 'clusters' | 'tags' | 'keywords' | 'brands';
type Algorithm = 'kmeans' | 'hdbscan';
type Field = string | number | boolean | string[] | null | undefined;
type Item = Record<string, Field>;
type Category = { id: string; name: string };
type Geometry = { clusters?: number; noiseRate?: number | null; silhouetteExcludedNoise?: number | null };
type Method = Partial<Record<Algorithm, Geometry>> & {
  cacheHits?: number; cacheMisses?: number; cacheHitRate?: number; requests?: number; measuredUsd?: number;
};
type Workspace = {
  comparison?: {runId: string; messages: number; splits: Record<string, number>; methods: Record<string, Method>} | null;
  datasetManifest?: {runId: string; datasets: {file: string; rows: number}[]} | null;
  exclusionCategories?: string[];
  topicCategories?: Category[];
  brandCategories?: Category[];
};

const COHERE = 'cohere-embed-v4';
const BASELINE = 'local-tfidf-svd-v1';
const LIMIT = 500;
const PAGE_SIZE = 8;
const nf = new Intl.NumberFormat('fa-IR');
const percentage = new Intl.NumberFormat('fa-IR', {style:'percent', maximumFractionDigits:2});
const decimal = new Intl.NumberFormat('fa-IR', {maximumFractionDigits:4});
const dollars = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', maximumFractionDigits:6});
const exclusionNames = new Map([
  ['political_content', 'محتوای سیاسی'], ['religious_content', 'محتوای مذهبی'],
  ['political_and_religious', 'سیاسی و مذهبی'], ['incidental_reference', 'اشارهٔ گذرا'],
  ['neither', 'هیچ‌کدام'], ['uncertain', 'نامطمئن'],
]);
const datasetNames = new Map([
  ['eligible_messages.jsonl','پیام‌های واجد شرایط'], ['exclusion_review.jsonl','تصمیم‌ها و شواهد حذف'],
  ['cluster_membership.jsonl','عضویت در خوشهٔ کشف'], ['cluster_review.jsonl','شواهد بازبینی خوشه‌ها'],
  ['topic_annotations.jsonl','فرم برچسب‌گذاری موضوع'], ['brand_annotations.jsonl','فرم برچسب‌گذاری برند'],
  ['brand_evidence.jsonl','شواهد تطبیق دقیق برند'],
]);

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', value = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value;
  return node;
}
const text = (value: Field) => Array.isArray(value) ? value.join(' · ') : String(value ?? '');
const count = (value: number | undefined) => value === undefined ? '—' : nf.format(value);
const rate = (value: number | null | undefined) => typeof value === 'number' ? percentage.format(value) : '—';
const reviewer = byId<HTMLInputElement>('reviewer');
const search = byId<HTMLInputElement>('search');
const modelFilter = byId<HTMLSelectElement>('model');
const statusFilter = byId<HTMLSelectElement>('state');
const notice = byId('notice');
let workspace: Workspace = {};
let kind: QueueKind = 'exclusion';
let algorithm: Algorithm = 'kmeans';
let data: Item[] = [];
let pendingExclusions: number | undefined;
let pendingClusters: number | undefined;
let selected = '';
let page = 0;
let request = 0;
let busy = false;
let failed = false;
let saving = false;

try { reviewer.value = sessionStorage.getItem('pipeline-reviewer') || ''; } catch { /* optional */ }
reviewer.addEventListener('change', () => {
  try { sessionStorage.setItem('pipeline-reviewer', reviewer.value.trim()); } catch { /* optional */ }
});

async function get<T>(name: string): Promise<T> {
  const response = await fetch('./api/pipeline-review/' + name, { cache: 'no-store' });
  if (!response.ok) throw new Error('Review API unavailable');
  return response.json() as Promise<T>;
}
function showNotice(message = '', style = '') {
  notice.hidden = !message;
  notice.textContent = message;
  notice.className = 'notice' + (style ? ' ' + style : '');
}
function metric(label: string, value: string, note: string) {
  const card = el('article','metric');
  card.append(el('span','',label),el('strong','',value),el('small','',note));
  return card;
}
function renderMetrics() {
  const run = workspace.comparison;
  const cohere = run?.methods[COHERE];
  const cacheNote = cohere?.cacheHits == null ? 'تعبیهٔ استفاده‌شده از حافظه' :
    nf.format(cohere.cacheHits) + ' تعبیه از حافظه';
  const usage = cohere?.measuredUsd == null ? '—' : dollars.format(cohere.measuredUsd);
  const cards = byId('metrics');
  cards.replaceChildren(
    metric('پیام‌های واجد شرایط',count(run?.messages),'در آخرین اجرای مقایسه'),
    metric('موارد حذف در انتظار',count(pendingExclusions),'نیازمند بررسی شواهد'),
    metric('خوشه‌های در انتظار',count(pendingClusters),'هر دو مدل و الگوریتم'),
    metric('هزینهٔ ثبت‌شده',usage,cacheNote),
  );
  if (run) (cards.lastElementChild?.querySelector('strong') as HTMLElement).dir = 'ltr';
  cards.ariaBusy = 'false';
}
function renderComparison() {
  const host = byId('comparison-chart');
  const run = workspace.comparison;
  document.querySelectorAll<HTMLButtonElement>('[data-algorithm]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.algorithm === algorithm));
  });
  host.replaceChildren();
  if (!run) {
    host.append(el('p','empty','اجرای کامل مقایسه در دسترس نیست.'));
    return;
  }
  const header = el('div','chart-row heading');
  ['مدل تعبیه','خوشه','نویز','جدایی'].forEach(label => header.append(el('span','',label)));
  host.append(header);
  for (const [id,label] of [[COHERE,'Cohere Embed v4'],[BASELINE,'TF-IDF + SVD']]) {
    const entry = run.methods[id]?.[algorithm];
    if (!entry) continue;
    const row = el('div','chart-row' + (id === BASELINE ? ' baseline' : ''));
    const labelHost = el('div');
    labelHost.append(el('strong','',label));
    const track = el('div','bar-track');
    track.setAttribute('aria-hidden','true');
    const fill = el('i','bar-fill');
    fill.style.width = Math.max(0, Math.min(1, entry.noiseRate || 0)) * 100 + '%';
    track.append(fill); labelHost.append(track);
    row.append(labelHost,el('span','',count(entry.clusters)),el('span','',rate(entry.noiseRate)),
      el('span','',entry.silhouetteExcludedNoise == null ? '—' : decimal.format(entry.silhouetteExcludedNoise)));
    host.append(row);
  }
}
function renderCohort() {
  const chart = byId('cohort-chart');
  chart.replaceChildren();
  const run = workspace.comparison;
  if (!run || run.messages <= 0) { chart.append(el('p','empty','تقسیم داده در دسترس نیست.')); return; }
  const track = el('div','cohort-track'); track.setAttribute('aria-hidden','true');
  const legend = el('div','split-list');
  for (const [key,label] of [['discovery','کشف'],['dev','توسعه'],['test','آزمون']]) {
    const number = run.splits[key] || 0;
    const segment = el('span'); segment.style.flex = String(number); track.append(segment);
    const row = el('div','split-row');
    const name = el('span'); name.append(el('i','dot '+key),document.createTextNode(label));
    row.append(name,el('strong','',count(number)+' · '+rate(number/run.messages))); legend.append(row);
  }
  chart.append(track,legend);
}
function renderDatasets() {
  const host = byId('dataset-list');
  const manifest = workspace.datasetManifest;
  host.replaceChildren();
  if (!manifest) { host.append(el('p','panel-foot','نسخهٔ محلی مجموعه‌داده‌ها برای این اجرا در دسترس نیست.')); return; }
  const list = el('div','dataset-table');
  for (const dataset of manifest.datasets) {
    const row = el('div','dataset-row');
    const filename = el('code','',dataset.file); filename.dir = 'ltr';
    row.append(el('strong','',datasetNames.get(dataset.file) || dataset.file),el('span','',count(dataset.rows)+' ردیف'),filename);
    list.append(row);
  }
  const path = 'runs/' + manifest.runId + '/datasets';
  const location = el('div','dataset-path');
  const pathNode = el('code','',path); pathNode.dir = 'ltr';
  const copy = el('button','secondary','کپی مسیر'); copy.type = 'button';
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(path); copy.textContent = 'مسیر کپی شد'; }
    catch { copy.textContent = 'کپی در دسترس نیست'; }
  });
  location.append(pathNode,copy);
  host.append(list,location);
}
function renderWorkspace(online: boolean) {
  byId('connection').textContent = online ? 'سرور محلی فعال' : 'سرور محلی در دسترس نیست';
  byId('connection-dot').className = 'connection-dot ' + (online ? 'online' : 'offline');
  const run = workspace.comparison;
  if (run) {
    const stamp = /^embed-v4-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/.exec(run.runId);
    if (stamp) {
      const date = new Date(stamp[1]+'-'+stamp[2]+'-'+stamp[3]+'T'+stamp[4]+':'+stamp[5]+':'+stamp[6]+'Z');
      byId('run-date').textContent = new Intl.DateTimeFormat('fa-IR',{dateStyle:'long', timeZone:'Asia/Tehran'}).format(date);
    }
    byId('run-id').textContent = run.runId;
    byId('run-description').textContent = 'Cohere و TF-IDF روی یک مجموعهٔ ثابت از پیام‌های واجد شرایط مقایسه شده‌اند.';
  } else {
    byId('run-description').textContent = online ? 'هنوز اجرای کامل مقایسه ثبت نشده است.' : 'برای بازبینی، سرور محلی را با npm run review اجرا کنید.';
  }
  renderMetrics(); renderComparison(); renderCohort(); renderDatasets();
}

function itemId(item: Item): string {
  return text(item.cluster_id ?? item.tag_id ?? item.candidate_id ?? item.message_id ?? item.brand_id);
}
function isCohere(item: Item): boolean { return text(item.cluster_id).startsWith('comparison-cohere-'); }
function queueLabel(item: Item): string {
  if (kind === 'clusters') return (isCohere(item) ? 'Cohere' : 'TF-IDF') + ' · ' +
    (item.algorithm === 'hdbscan' ? 'HDBSCAN' : 'K-means') + ' · ' + count(Number(item.members)) + ' عضو';
  if (kind === 'exclusion') return text(item.evidence) || 'مورد نیازمند بازبینی';
  if (kind === 'brands') return text(item.name_fa || item.canonical_name || item.brand_id);
  return text(item.keyword || item.label);
}
function excerpt(label: string, value: Field, distance?: Field) {
  const box = el('div','excerpt');
  const head = el('div','excerpt-header'); head.append(el('strong','',label));
  if (typeof distance === 'number') head.append(el('span','','فاصله '+decimal.format(distance)));
  box.append(head,el('p','',text(value)));
  return box;
}
function categories(): Category[] {
  if (kind === 'exclusion') return (workspace.exclusionCategories || []).map(id => ({id, name:exclusionNames.get(id) || id}));
  if (kind === 'clusters') return workspace.topicCategories || [];
  if (kind === 'tags') return workspace.brandCategories || [];
  return [];
}
function renderDetail(item?: Item) {
  const detail = byId('detail');
  detail.replaceChildren();
  if (!item) { detail.append(el('p','empty',busy ? 'در حال بارگذاری…' : 'موردی برای نمایش وجود ندارد.')); return; }
  detail.append(el('h3','',queueLabel(item)));
  const metadata = el('bdi','meta',itemId(item)); metadata.dir = 'ltr'; detail.append(metadata);
  if (item.review_action) detail.append(el('p','panel-foot','تصمیم ثبت‌شده · '+text(item.review_action)));
  if (item.evidence || item.keyword) {
    const chips = el('div','evidence');
    const values = item.evidence || item.keyword;
    (Array.isArray(values) ? values : [text(values)]).forEach(value => chips.append(el('span','tag',value)));
    detail.append(chips);
  }
  if (item.excerpt) detail.append(excerpt('بخشی از پیام',item.excerpt));
  if (item.central_excerpt) detail.append(excerpt('نمونهٔ مرکزی',item.central_excerpt,item.central_distance));
  if (item.boundary_excerpt) detail.append(excerpt('نمونهٔ مرزی',item.boundary_excerpt,item.boundary_distance));
  if (item.provenance) detail.append(el('p','meta','منشأ · '+text(item.provenance)));
  const fields = el('div','detail-fields');
  const category = el('select');
  const available = categories();
  if (available.length) {
    const label = el('label','','دسته‌بندی');
    const placeholder = el('option','','انتخاب دسته'); placeholder.value = ''; category.append(placeholder);
    for (const entry of available) {
      const option = el('option','',entry.name); option.value = entry.id; category.append(option);
    }
    category.value = text(item.classification || item.label);
    label.append(category); fields.append(label);
  }
  const notesLabel = el('label','','یادداشت بازبینی');
  const notes = el('textarea'); notes.maxLength = 500; notes.rows = 2; notesLabel.append(notes); fields.append(notesLabel);
  const actions = el('div','detail-actions');
  const choices = kind === 'exclusion' ? [['correct','ثبت دسته','primary'],['uncertain','نامطمئن','secondary']]
    : kind === 'clusters' ? [['correct','ثبت دسته','primary'],['uncertain','خوشهٔ مختلط','secondary'],['reject','رد خوشه','danger']]
    : kind === 'tags' ? [['confirm','تأیید','primary'],['correct','اصلاح دسته','secondary'],['reject','رد','danger']]
    : [['confirm','تأیید','primary'],['uncertain','نامطمئن','secondary'],['reject','رد','danger']];
  for (const [action,label,className] of choices) {
    const button = el('button',className,label); button.type = 'button'; button.disabled = saving || busy;
    button.addEventListener('click',() => void saveDecision(item,action,category,notes));
    actions.append(button);
  }
  detail.append(fields,actions);
}
function renderQueue(focusItem = false) {
  const list = byId('queue'); list.replaceChildren();
  const pattern = search.value.trim().toLocaleLowerCase();
  const visible = data.filter(item => {
    if (kind === 'clusters') {
      if (modelFilter.value !== 'all' && isCohere(item) !== (modelFilter.value === 'cohere')) return false;
      if (statusFilter.value !== 'all' && Boolean(item.review_action) !== (statusFilter.value === 'reviewed')) return false;
    }
    return [itemId(item),queueLabel(item),text(item.evidence),text(item.excerpt),text(item.central_excerpt),text(item.boundary_excerpt)]
      .some(value => value.toLocaleLowerCase().includes(pattern));
  });
  const pageCount = Math.max(1,Math.ceil(visible.length/PAGE_SIZE));
  page = Math.min(page,pageCount-1);
  const items = visible.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE);
  const choice = items.find(item => itemId(item) === selected) || items[0];
  selected = choice ? itemId(choice) : '';
  for (const item of items) {
    const button = el('button','queue-line'); button.type = 'button';
    button.setAttribute('aria-current',String(itemId(item) === selected));
    button.append(el('span','row-label',queueLabel(item)),el('small','',itemId(item)));
    button.addEventListener('click',() => {selected = itemId(item); renderQueue(true);});
    list.append(button);
  }
  if (!items.length) list.append(el('p','empty',busy ? 'در حال بارگذاری…' : failed ? 'بارگذاری صف ناموفق بود.' : 'موردی با این فیلترها پیدا نشد.'));
  byId('queue-count').textContent = busy ? 'در حال بارگذاری' : failed ? 'صف در دسترس نیست' :
    count(visible.length) + ' مورد ' + (data.length === LIMIT ? 'از فهرست بارگذاری‌شده' : 'در این نما');
  byId('pages').hidden = pageCount === 1;
  byId('page-label').textContent = count(page+1) + ' از ' + count(pageCount);
  byId<HTMLButtonElement>('prev').disabled = page === 0;
  byId<HTMLButtonElement>('next').disabled = page >= pageCount-1;
  renderDetail(choice);
  if (focusItem) list.querySelector<HTMLButtonElement>('[aria-current=true]')?.focus();
}
async function saveDecision(item: Item, action: string, category: HTMLSelectElement, notes: HTMLTextAreaElement) {
  if (saving) return;
  const name = reviewer.value.trim();
  if (!name) { showNotice('نام بازبین را وارد کنید.','error'); reviewer.focus(); return; }
  if (action === 'correct' && !category.value) { showNotice('یک دسته انتخاب کنید.','error'); category.focus(); return; }
  const activeKind = kind;
  saving = true;
  const buttons = byId('detail').querySelectorAll<HTMLButtonElement>('button');
  buttons.forEach(button => {button.disabled = true;});
  showNotice('در حال ثبت تصمیم…','info');
  try {
    const response = await fetch('./api/pipeline-review/decision', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        kind:activeKind, action, reviewer:name, notes:notes.value,
        classification:category.value, label:category.value, category:category.value ? [category.value] : [],
        message_id:item.message_id, tag_id:item.tag_id, candidate_id:item.candidate_id,
        brand_id:item.brand_id, algorithm:item.algorithm, cluster_id:item.cluster_id, run_dir:item.run_dir,
      }),
    });
    if (!response.ok) throw new Error('review save failed');
    saving = false;
    if (kind === activeKind) await loadQueue(false, true);
    else if (activeKind === 'exclusion' || activeKind === 'clusters') void loadCounts();
    showNotice('تصمیم بازبینی ثبت شد.');
  } catch {
    showNotice('تصمیم ثبت نشد. دسته و اتصال سرور را بررسی کنید.','error');
  } finally {
    saving = false;
    buttons.forEach(button => {button.disabled = false;});
  }
}
function fetchQueue(target: QueueKind) {
  return get<{items: Item[]}>('queue?kind='+encodeURIComponent(target)+'&limit='+LIMIT);
}
function setCount(target: QueueKind, items: Item[]) {
  if (target === 'exclusion') pendingExclusions = items.length;
  if (target === 'clusters') pendingClusters = items.filter(item => !item.review_action).length;
  renderMetrics();
}
async function loadCounts() {
  const target = kind === 'exclusion' ? 'clusters' : 'exclusion';
  try { const result = await fetchQueue(target); setCount(target,result.items); } catch { /* queue handles its own error */ }
}
async function loadQueue(reset: boolean, preserveNotice = false) {
  const token = ++request;
  const target = kind;
  if (reset) { page = 0; selected = ''; data = []; }
  busy = true; failed = false;
  if (!preserveNotice) showNotice();
  byId('model-filter').hidden = target !== 'clusters';
  byId('state-filter').hidden = target !== 'clusters';
  document.querySelectorAll<HTMLButtonElement>('[data-queue]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.queue === kind)));
  renderQueue();
  try {
    const result = await fetchQueue(target);
    if (token !== request) return;
    data = result.items; setCount(target,data);
  } catch {
    if (token !== request) return;
    failed = true;
    showNotice('صف بازبینی با سرور محلی در دسترس است.','info');
  } finally {
    if (token === request) { busy = false; renderQueue(); }
  }
}

document.querySelectorAll<HTMLButtonElement>('[data-queue]').forEach(button => button.addEventListener('click',() => {
  kind = button.dataset.queue as QueueKind;
  search.value = '';
  void loadQueue(true);
}));
document.querySelectorAll<HTMLButtonElement>('[data-algorithm]').forEach(button => button.addEventListener('click',() => {
  algorithm = button.dataset.algorithm as Algorithm; renderComparison();
}));
for (const input of [search,modelFilter,statusFilter]) input.addEventListener('input',() => { page = 0; renderQueue(); });
byId('prev').addEventListener('click',() => { page = Math.max(0,page-1); renderQueue(); });
byId('next').addEventListener('click',() => { page += 1; renderQueue(); });
async function loadWorkspace() {
  try {
    workspace = await get<Workspace>('workspace');
    renderWorkspace(true);
    renderQueue();
  } catch {
    renderWorkspace(false);
  }
}
byId('refresh').addEventListener('click',() => { void loadQueue(false); void loadCounts(); void loadWorkspace(); });
void loadWorkspace();
void loadQueue(true);
void loadCounts();

export {};
