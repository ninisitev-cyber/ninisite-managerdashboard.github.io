type Prediction = {
  id?: number; topics: string[]; safety: string[]; contexts: string[]; priority: string;
  policy_assessment?: string; workflow?: string; normalized_text?: string;
  uncertain: boolean; keyword_evidence: Array<{matched_text: string; canonical_form: string; category: string; contextual_intent: string; severity: string}>;
  keyword?: {topics: string[]; safety: string[]; contexts: string[]};
  semantic: {status: string; reason?: string; model?: string; labels?: {topics?: string[]; safety?: string[]; contexts?: string[]}};
  moderation?: {status: string; categories?: string[]; reason?: string};
  effective_mode?: string; disagreements?: Record<string, unknown>; interpretation?: string;
  redacted_text: string; cached?: boolean; source_url?: string; pii_removed?: Record<string, number>; human_locked?: boolean;
};
type RecordRow = {id: number; source_url: string | null; redacted_text: string; result: Prediction;
  annotation_status: string | null; topics_json: string | null; safety_json: string | null;
  contexts_json: string | null; annotation_priority: string | null; annotation_policy?: string | null;
  history?: {status: string; reviewer: string; notes: string; created_at: string}[]};
type Mode = 'keyword_only' | 'semantic_only' | 'hybrid';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const message = byId<HTMLTextAreaElement>('message');
const notice = byId<HTMLElement>('notice');
const result = byId<HTMLElement>('result');
const records = byId<HTMLElement>('records');
let timer: number | undefined;
let requestSequence = 0;

async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch('./api/classification/' + path, body ? {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body),
  } : {cache: 'no-store'});
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
  return payload as T;
}
function chip(text: string, variant = ''): HTMLElement {
  const el = document.createElement('span'); el.className = 'chip ' + variant; el.textContent = text; return el;
}
function section(parent: HTMLElement, title: string, values: string[], variant = '') {
  const label = document.createElement('strong'); label.textContent = title + ': '; parent.append(label);
  const row = document.createElement('div'); row.className = 'chips';
  (values.length ? values : ['موردی شناسایی نشد']).forEach(x => row.append(chip(x, variant)));
  parent.append(row);
}
function render(p: Prediction) {
  result.replaceChildren(); result.hidden = false;
  const heading = document.createElement('h3'); heading.textContent = 'نتیجهٔ تحلیل' + (p.cached ? ' · از حافظه' : ''); result.append(heading);
  if (p.normalized_text) section(result, 'متن نرمال‌شده', [p.normalized_text]);
  section(result, 'موضوع‌ها', p.topics);
  section(result, 'برچسب‌های ایمنی', p.safety, p.safety.length ? 'warn' : '');
  section(result, 'زمینه', p.contexts);
  section(result, 'ارزیابی سیاست', [p.policy_assessment || 'not_assessed']);
  section(result, 'اولویت بازبینی', [p.priority, p.uncertain ? 'نیازمند بررسی زمینه' : '']);
  section(result, 'وضعیت پردازش', [p.workflow || '']);
  if (p.effective_mode) section(result, 'روش مؤثر', [p.effective_mode]);
  section(result, 'وضعیت API', [p.semantic.status === 'available' ? `فعال · ${p.semantic.model || ''}` : `${p.semantic.status} · ${p.semantic.reason || ''}`]);
  if (p.keyword) section(result, 'برچسب واژه‌ای', [...p.keyword.topics, ...p.keyword.safety, ...p.keyword.contexts]);
  if (p.semantic.labels) section(result, 'برچسب API', [...(p.semantic.labels.topics || []), ...(p.semantic.labels.safety || []), ...(p.semantic.labels.contexts || [])]);
  if (p.moderation && p.moderation.status !== 'disabled') section(result, 'سیگنال OpenAI Moderation',
    [p.moderation.status, ...(p.moderation.categories || []), ...(p.moderation.reason ? [p.moderation.reason] : [])]);
  if (Object.keys(p.disagreements || {}).length) section(result, 'اختلاف روش‌ها', Object.keys(p.disagreements || {}));
  if (p.interpretation) result.append(document.createTextNode(p.interpretation));
  if (p.keyword_evidence.length) {
    const h = document.createElement('strong'); h.textContent = 'شواهد واژه‌ای:'; result.append(h);
    p.keyword_evidence.forEach(e => {const line = document.createElement('div'); line.className = 'evidence';
      line.textContent = `${e.matched_text} ← ${e.canonical_form} · ${e.category} · ${e.contextual_intent} · ${e.severity}`; result.append(line);});
  }
  if (p.pii_removed && Object.keys(p.pii_removed).length) {
    const info = document.createElement('p'); info.className = 'hint'; info.textContent = 'اطلاعات شخصی از متن حذف شد.'; result.append(info);
  }
}
async function classify(mode: Mode = 'keyword_only') {
  const text = message.value.trim();
  if (!text) {result.hidden = true; return;}
  const seq = ++requestSequence;
  notice.textContent = mode !== 'keyword_only' ? 'در حال درخواست تحلیل معنایی…' : 'در حال تحلیل…';
  try {
    const p = await api<Prediction>('classify', {text, mode});
    if (seq !== requestSequence) return;
    render(p); notice.textContent = 'تحلیل ذخیره شد.';
    void loadStatus(); void loadRecords();
  } catch (error) {if (seq === requestSequence) notice.textContent = error instanceof Error ? error.message : String(error);}
}
async function loadStatus() {
  try {const s = await api<{predictions: number; verified: number; review_queue: number; semantic_pending: number; semantic_failed: number; api_requests: number; input_tokens: number; output_tokens: number; api_available: boolean; api_accounted_usd: number; api_budget_usd: number; daily_remaining_usd: number; classification_mode: string; legacy_labeling_accounted_usd?: number}>('status');
    const legacy = typeof s.legacy_labeling_accounted_usd === 'number' ? ` · برچسب‌گذاری قبلی $${s.legacy_labeling_accounted_usd.toFixed(4)} / $5 جدا` : '';
    byId('stats').textContent = `${s.classification_mode} · ${s.predictions.toLocaleString('fa-IR')} تحلیل · صف بازبینی ${s.review_queue.toLocaleString('fa-IR')} · در انتظار ${s.semantic_pending.toLocaleString('fa-IR')} · ناموفق ${s.semantic_failed.toLocaleString('fa-IR')} · API ${s.api_available ? 'آماده' : 'تنظیم‌نشده'} · ${s.api_requests.toLocaleString('fa-IR')} درخواست · توکن ${s.input_tokens.toLocaleString('fa-IR')}/${s.output_tokens.toLocaleString('fa-IR')} · $${s.api_accounted_usd.toFixed(4)} / $${s.api_budget_usd}${legacy} · ماندهٔ روزانه $${s.daily_remaining_usd.toFixed(2)}`;
  } catch {byId('stats').textContent = 'سرور محلی در دسترس نیست';}
}
function multiSelect(all: string[], selected: string[], title: string): HTMLElement {
  const wrap = document.createElement('details');
  const summary = document.createElement('summary'); summary.textContent = title; wrap.append(summary);
  all.forEach(value => {const label = document.createElement('label'); label.style.display = 'inline-block'; label.style.margin = '4px 8px';
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.value = value; checkbox.checked = selected.includes(value);
    label.append(checkbox, ' ' + value); wrap.append(label);});
  return wrap;
}
let taxonomy: {topics: string[]; safety: string[]; contexts: string[]; policy_assessments?: string[]; priorities?: string[]} | null = null;
async function loadRecords() {
  try {
    const q = encodeURIComponent(byId<HTMLInputElement>('search').value);
    const status = encodeURIComponent(byId<HTMLSelectElement>('filter').value);
    const rows = await api<RecordRow[]>(`list?q=${q}&status=${status}`);
    records.replaceChildren();
    if (!rows.length) {records.textContent = 'موردی برای نمایش وجود ندارد.'; return;}
    rows.forEach(row => {
      const card = document.createElement('article'); card.className = 'record';
      const meta = document.createElement('div'); meta.className = 'meta'; meta.textContent = `#${row.id} · ${row.source_url || 'متن آزمایشی'} · ${row.annotation_status || 'unreviewed'}`; card.append(meta);
      const excerpt = document.createElement('p'); excerpt.className = 'excerpt'; excerpt.textContent = row.redacted_text; card.append(excerpt);
      if (!taxonomy) {records.append(card); return;}
      const topics = multiSelect(taxonomy.topics, row.topics_json ? JSON.parse(row.topics_json) : row.result.topics, 'موضوع‌ها');
      const safety = multiSelect(taxonomy.safety, row.safety_json ? JSON.parse(row.safety_json) : row.result.safety, 'ایمنی');
      const contexts = multiSelect(taxonomy.contexts, row.contexts_json ? JSON.parse(row.contexts_json) : row.result.contexts, 'زمینه');
      card.append(topics, safety, contexts);
      const actions = document.createElement('div'); actions.className = 'actions';
      const policy = document.createElement('select');
      (taxonomy.policy_assessments || ['not_assessed']).forEach(value => policy.add(new Option(value, value)));
      policy.value = row.annotation_policy || row.result.policy_assessment || 'not_assessed';
      const priority = document.createElement('select'); (taxonomy.priorities || ['low','medium','high','urgent']).forEach(value => priority.add(new Option(value, value)));
      priority.value = row.annotation_priority || row.result.priority;
      const reviewer = document.createElement('input'); reviewer.placeholder = 'نام بازبین'; reviewer.setAttribute('aria-label','نام بازبین');
      const notes = document.createElement('input'); notes.placeholder = 'یادداشت بازبین'; notes.setAttribute('aria-label','یادداشت بازبین');
      const statusSelect = document.createElement('select'); ['approved','corrected','uncertain'].forEach(value => statusSelect.add(new Option(value, value)));
      statusSelect.value = row.annotation_status && row.annotation_status !== 'unreviewed' ? row.annotation_status : 'approved';
      const save = document.createElement('button'); save.textContent = 'ثبت بازبینی';
      save.onclick = async () => {save.disabled = true; try {
        const checked = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLInputElement>('input:checked')).map(x => x.value);
        await api('annotate', {id: row.id, topics: checked(topics), safety: checked(safety), contexts: checked(contexts),
          priority: priority.value, status: statusSelect.value, reviewer: reviewer.value, notes: notes.value, policy_assessment: policy.value});
        notice.textContent = `بازبینی #${row.id} ثبت شد.`; void loadStatus(); void loadRecords();
      } catch (error) {notice.textContent = error instanceof Error ? error.message : String(error); save.disabled = false;}};
      actions.append(policy, priority, statusSelect, reviewer, notes, save); card.append(actions);
      if (row.history?.length) {
        const history = document.createElement('details');
        const title = document.createElement('summary'); title.textContent = 'تاریخچهٔ بازبینی'; history.append(title);
        for (const entry of row.history) {
          const item = document.createElement('p');
          item.textContent = [entry.created_at, entry.status, entry.reviewer, entry.notes].filter(Boolean).join(' · ');
          history.append(item);
        }
        card.append(history);
      }
      records.append(card);
    });
  } catch (error) {records.textContent = error instanceof Error ? error.message : String(error);}
}

message.addEventListener('input', () => {++requestSequence; window.clearTimeout(timer); timer = window.setTimeout(() => void classify(), 500);});
byId('keyword').onclick = () => {window.clearTimeout(timer); void classify();};
byId('semantic').onclick = () => {window.clearTimeout(timer); void classify('semantic_only');};
byId('hybrid').onclick = () => {window.clearTimeout(timer); void classify('hybrid');};
byId('clear').onclick = () => {window.clearTimeout(timer); message.value = ''; result.hidden = true; notice.textContent = ''; ++requestSequence;};
byId('batch').onclick = async () => {
  const button = byId<HTMLButtonElement>('batch'); button.disabled = true;
  byId('batch-status').textContent = 'در حال پردازش…';
  try {const limit = Number(byId<HTMLInputElement>('batch-limit').value);
    const retry = byId<HTMLInputElement>('batch-retry').checked;
    const retryPending = byId<HTMLInputElement>('batch-pending').checked;
    const mode = byId<HTMLSelectElement>('batch-mode').value;
    const out = await api<{processed: number; messages?: number; pages?: number; pages_fallback?: number; unique_texts?: number; duplicates?: number; excluded?: number; pending?: number; skipped_existing_or_errors?: number; failed: number; retried: number; failed_queue?: number; limit?: number; limit_unit?: string}>('batch', {limit, mode, retry_failed: retry, retry_pending: retryPending});
    if (retryPending) {
      byId('batch-status').textContent = 'تحلیل کامل: ' + out.retried + '؛ در انتظار: ' + (out.pending ?? 0);
      void loadStatus(); void loadRecords(); return;
    }
    const messages = out.messages ?? out.processed;
    const pages = out.pages ?? out.processed;
    const unit = out.limit_unit === 'messages' ? 'پیام' : (out.limit_unit ?? '');
    byId('batch-status').textContent = `${messages} پیام از ${pages} صفحه پردازش شد (${out.pages_fallback ?? 0} بازگشت به متن صفحه)؛ متن یکتا ${out.unique_texts ?? '—'}؛ تکراری ${out.duplicates ?? out.skipped_existing_or_errors}؛ حذف‌شده ${out.excluded ?? 0}؛ در انتظار معنایی ${out.pending ?? 0}؛ ${out.retried} خطای قبلی دوباره انجام شد؛ خطای تازه ${out.failed}؛ صف خطا ${out.failed_queue}. حد این اجرا: ${out.limit ?? ''} ${unit}.`;
    void loadStatus(); void loadRecords();
  } catch (error) {byId('batch-status').textContent = error instanceof Error ? error.message : String(error);}
  finally {button.disabled = false;}
};
byId('reload').onclick = () => void loadRecords();
byId('search').addEventListener('input', () => {window.clearTimeout(timer); timer = window.setTimeout(() => void loadRecords(), 300);});
byId('filter').addEventListener('change', () => void loadRecords());
void (async () => {try {const s = await api<{taxonomy: typeof taxonomy}>('status'); taxonomy = s.taxonomy; await loadStatus(); await loadRecords();}
  catch {notice.textContent = 'این صفحه به سرور محلی نیاز دارد. npm run review را اجرا کنید.';}})();
