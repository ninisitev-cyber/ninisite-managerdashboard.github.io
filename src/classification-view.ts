import { getLang, t, type Lang } from './i18n.js';

export type ClassStatus = {
  predictions: number; verified: number; pending_review: number;
  semantic_pending: number; semantic_failed: number; semantic_available: number;
  api_requests: number; input_tokens: number; output_tokens: number;
  api_accounted_usd: number; api_budget_usd: number;
  measured_usd?: number; reserved_unknown_usd?: number;
  legacy_labeling_accounted_usd?: number; legacy_labeling_budget_usd?: number;
  daily_accounted_usd: number; daily_budget_usd: number; daily_remaining_usd: number;
  api_available: boolean; classification_mode: string; decision_policy: string; review_queue: number;
  taxonomy: { topics: string[]; safety: string[]; contexts: string[]; priorities: string[]; policy_assessments: string[]; review_statuses: string[] };
};

export type HybridResult = {
  normalized_text?: string; topics: string[]; safety: string[]; contexts: string[];
  priority: string; policy_assessment?: string; workflow?: string; uncertain?: boolean;
  semantic: { status: string; reason?: string; model?: string; labels?: { topics?: string[]; safety?: string[]; contexts?: string[] } };
  moderation?: { status: string; categories?: string[]; reason?: string };
  interpretation?: string; disagreements?: Record<string, unknown>;
  keyword_evidence?: Array<{ matched_text: string; canonical_form: string; category: string; contextual_intent: string }>;
  keyword?: { topics: string[]; safety: string[]; contexts: string[] };
};

const clean = (s: string) => s.replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]!));

export async function fetchClassStatus(): Promise<ClassStatus> {
  const response = await fetch('./api/classification/status', { cache: 'no-store' });
  if (!response.ok) throw new Error('classification status unavailable');
  return response.json();
}

export function statusPanel(s: ClassStatus, lang: Lang = getLang()): string {
  const fa = lang === 'fa';
  const n = (x: number) => Number(x || 0).toLocaleString(fa ? 'fa-IR' : 'en-US');
  const money = (x: number) => `$${Number(x || 0).toFixed(4)}`;
  const rows: Array<[string, string]> = [
    [t('classMode', lang), s.classification_mode],
    [t('apiConnection', lang), s.api_available ? t('apiReady', lang) : t('apiMissing', lang)],
    [t('processedMessages', lang), n(s.predictions)],
    [t('pendingSemantic', lang), n(s.semantic_pending)],
    [fa ? 'تحلیل معنایی موفق' : 'Successful semantic', n(s.semantic_available)],
    [t('failedSemantic', lang), n(s.semantic_failed)],
    [t('apiRequests', lang), n(s.api_requests)],
    [t('tokenUse', lang), `${n(s.input_tokens)} / ${n(s.output_tokens)}`],
    [t('estimatedCost', lang), `${money(s.api_accounted_usd)} / $${s.api_budget_usd}`],
    [t('legacyLabeling', lang), typeof s.legacy_labeling_accounted_usd === 'number' ? `${money(s.legacy_labeling_accounted_usd)} / $5` : '—'],
    [t('dailyBudgetLeft', lang), money(s.daily_remaining_usd)],
    [t('reviewQueue', lang), n(s.review_queue)],
  ];
  return `<section class="panel"><h2>${t('hybridTitle', lang)}</h2><ul class="list">${rows.map(([k, v]) => `<li><span>${clean(k)}</span><strong>${clean(String(v))}</strong></li>`).join('')}</ul><p class="note">${t('decisionPolicy', lang)}: ${clean(s.decision_policy)}. ${t('hybridHelp', lang)}</p></section>`;
}

function chips(values: string[] | undefined, lang: Lang): string {
  const items = values && values.length ? values : [t('noneFound', lang)];
  return items.map(v => `<span class="chip">${clean(v)}</span>`).join('');
}

export function hybridHtml(p: HybridResult, lang: Lang = getLang()): string {
  const apiLabels = p.semantic.labels;
  const apiChips = apiLabels ? chips([...(apiLabels.topics || []), ...(apiLabels.safety || []), ...(apiLabels.contexts || [])], lang) : clean(p.semantic.status);
  const moderation = p.moderation && p.moderation.status !== 'disabled'
    ? '<p><strong>OpenAI Moderation</strong> · ' + clean(p.moderation.status) + ' · ' + clean((p.moderation.categories || []).join(' · ') || p.moderation.reason || '') + '</p>'
    : '';
  const disagreement = Object.keys(p.disagreements || {});
  const compare = disagreement.length ? '<p>' + (lang === 'fa' ? 'اختلاف روش‌ها' : 'Method disagreement') + ' · ' + clean(disagreement.join(' · ')) + '</p>' : '';
  return `
    <p><strong>${t('normalizedLabel', lang)}:</strong> ${clean(p.normalized_text || '')}</p>
    <p><strong>${t('topicsLabel', lang)}</strong></p><div class="chip-row">${chips(p.topics, lang)}</div>
    <p><strong>${t('safetyLabel', lang)}</strong></p><div class="chip-row">${chips(p.safety, lang)}</div>
    <p><strong>${t('contextLabel', lang)}</strong></p><div class="chip-row">${chips(p.contexts, lang)}</div>
    <p><strong>${t('policyLabel', lang)}:</strong> ${clean(p.policy_assessment || 'not_assessed')} · <strong>${t('priorityLabel', lang)}:</strong> ${clean(p.priority)} · <strong>${t('workflowLabel', lang)}:</strong> ${clean(p.workflow || '')}</p>
    <p><strong>${t('apiStatus', lang)}:</strong> ${clean(p.semantic.status)}${p.semantic.model ? ' · ' + clean(p.semantic.model) : ''}${p.semantic.reason ? ' · ' + clean(p.semantic.reason) : ''}</p>
    <p><strong>${t('keywordEvidence', lang)}</strong></p>
    ${(p.keyword_evidence || []).length ? (p.keyword_evidence || []).map(e => `<div class="note">${clean(e.matched_text)} ← ${clean(e.canonical_form)} · ${clean(e.category)} · ${clean(e.contextual_intent)}</div>`).join('') : `<p class="note">${t('noneFound', lang)}</p>`}
    <p><strong>${t('apiEvidence', lang)}</strong></p>
    <div class="chip-row">${apiChips}</div>${moderation}${compare}`;
}

type ReviewRow = {
  id: number; source_url: string | null; redacted_text: string;
  annotation_status: string | null; annotation_priority: string | null; annotation_policy: string | null;
  topics_json: string | null; safety_json: string | null; contexts_json: string | null;
  result: HybridResult;
};

export async function mountReview(host: HTMLElement, lang: Lang = getLang()): Promise<void> {
  host.innerHTML = `<p class="note">${t('loading', lang)}</p>`;
  try {
    const status = await fetchClassStatus();
    const rows = await (await fetch('./api/classification/list?limit=20', { cache: 'no-store' })).json() as ReviewRow[];
    const tax = status.taxonomy;
    host.innerHTML = `<section class="panel"><h2>${t('reviewSamples', lang)}</h2><p>${t('reviewSamplesHelp', lang)}</p><div id="review-cards"></div></section>`;
    const cards = host.querySelector<HTMLElement>('#review-cards')!;
    if (!Array.isArray(rows) || !rows.length) {
      cards.textContent = t('noneFound', lang);
      return;
    }
    rows.forEach(row => {
      const article = document.createElement('article');
      article.className = 'record';
      const selected = (raw: string | null, fallback: string[]) => raw ? JSON.parse(raw) as string[] : fallback;
      article.innerHTML = `<div class="note">#${row.id} · ${clean(row.source_url || '')} · ${clean(row.annotation_status || row.result.workflow || 'unreviewed')}</div><p dir="rtl">${clean(row.redacted_text).slice(0, 500)}</p>`;
      const topics = checks(tax.topics, selected(row.topics_json, row.result.topics));
      const evidence = document.createElement('details');
      evidence.innerHTML = '<summary>' + t('hybridTitle', lang) + '</summary>' + hybridHtml(row.result, lang);
      article.append(evidence);
      const safety = checks(tax.safety, selected(row.safety_json, row.result.safety));
      const contexts = checks(tax.contexts, selected(row.contexts_json, row.result.contexts));
      const policy = document.createElement('select');
      tax.policy_assessments.forEach(value => policy.add(new Option(value, value)));
      policy.value = row.annotation_policy || row.result.policy_assessment || 'not_assessed';
      const priority = document.createElement('select');
      tax.priorities.forEach(value => priority.add(new Option(value, value)));
      priority.value = row.annotation_priority || row.result.priority;
      const reviewStatus = document.createElement('select');
      ['approved', 'corrected', 'uncertain'].forEach(value => reviewStatus.add(new Option(value, value)));
      reviewStatus.value = row.annotation_status && row.annotation_status !== 'unreviewed' ? row.annotation_status : 'approved';
      const reviewer = document.createElement('input');
      reviewer.placeholder = t('reviewerName', lang);
      reviewer.setAttribute('aria-label', t('reviewerName', lang));
      const notes = document.createElement('input');
      notes.placeholder = 'notes';
      notes.setAttribute('aria-label', 'notes');
      const save = document.createElement('button');
      save.type = 'button';
      save.textContent = t('saveReview', lang);
      save.onclick = async () => {
        save.disabled = true;
        const checked = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLInputElement>('input:checked')).map(x => x.value);
        try {
          const response = await fetch('./api/classification/annotate', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: row.id, topics: checked(topics), safety: checked(safety), contexts: checked(contexts),
            priority: priority.value, status: reviewStatus.value, reviewer: reviewer.value, notes: notes.value,
            policy_assessment: policy.value,
          }),
        });
          const payload = await response.json();
          save.textContent = response.ok ? (lang === 'fa' ? 'ثبت شد' : 'Saved') : (payload.error || 'error');
        } catch {
          save.textContent = t('classUnavailable', lang);
        } finally {
          save.disabled = false;
        }
      };
      article.append(topics, safety, contexts, policy, priority, reviewStatus, reviewer, notes, save);
      cards.append(article);
    });
  } catch {
    host.innerHTML = `<p class="note">${t('classUnavailable', lang)}</p>`;
  }
}

function checks(all: string[], selected: string[]): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'chip-row';
  all.forEach(value => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = value;
    box.checked = selected.includes(value);
    label.append(box, ' ' + value);
    wrap.append(label);
  });
  return wrap;
}
