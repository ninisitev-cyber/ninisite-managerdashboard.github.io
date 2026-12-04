/** Client-side mirror of the morphology-aware detector for realtime labeling.

When the API serves `compiled_terms` (v2), those pre-expanded morphological forms
are used. Context exceptions are applied locally around each hit.
*/

export type LexiconTerm = {
  category: string;
  term: string;
  norm: string;
  severity: string;
  policy_hint: string;
  concept_id?: string;
  canonical_form?: string;
  matching_method?: string;
  context_required?: boolean;
  context_exceptions?: string[];
  has_object_clitic?: boolean;
  is_negative?: boolean;
  is_infinitive?: boolean;
};

export type Lexicon = {
  version: string;
  purpose: string;
  terms: LexiconTerm[];
  guards: string[];
  exceptions?: {
    negation_cues?: string[];
    reported_speech_cues?: string[];
    figurative_cues?: string[];
    window_tokens?: number;
  };
  engine?: string;
};

export type TagHit = LexiconTerm & {
  index: number;
  snippet: string;
  contextual_intent?: string;
  confidence?: string;
  evidence?: string[];
};

const ARABIC_YE: Record<string, string> = {
  ي: 'ی', ك: 'ک', ة: 'ه', ؤ: 'و', إ: 'ا', أ: 'ا', آ: 'ا', ٱ: 'ا', ۀ: 'ه', ہ: 'ه', ے: 'ی', ى: 'ی',
};
const AMBIGUOUS_SWEAR_SKIP = new Set(['ان']);
const REPEAT_RE = /(.)\1{2,}/gu;
const MI_SPACE_RE = /(^|[\s])(ن?می)\s+(?=[\u0600-\u06ff])/gu;

export function normalize(text: string, stripObfuscation = false): string {
  if (!text) return '';
  let value = text.normalize('NFKC');
  value = Array.from(value).map(ch => ARABIC_YE[ch] || ch).join('');
  value = value.replace(/آ/g, 'ا');
  value = value.replace(/[\u064b-\u065f\u0670\u06d6-\u06ed]/g, '');
  value = value.replace(/\u200c/g, '');
  value = value.replace(/[\u0640ـ]+/g, '');
  if (stripObfuscation) {
    value = value.replace(/[.\u00b7\u2022*_\u200c\u200d\-]+/g, '');
  }
  value = value.replace(REPEAT_RE, '$1');
  value = value.toLowerCase();
  value = value.replace(/[^\w\u0600-\u06ff]+/gu, ' ');
  value = value.replace(MI_SPACE_RE, '$1$2');
  return value.replace(/\s+/g, ' ').trim();
}

export function compileLexicon(raw: {
  version?: string;
  purpose?: string;
  engine?: string;
  categories?: Record<string, { severity?: string; policy_hint?: string; terms?: string[] }>;
  false_positive_guard_terms?: string[];
  word?: string[];
  compiled_terms?: Array<Partial<LexiconTerm> & { term: string; category: string }>;
  exceptions?: Lexicon['exceptions'];
}): Lexicon {
  const terms: LexiconTerm[] = [];
  const seen = new Set<string>();

  if (Array.isArray(raw.compiled_terms) && raw.compiled_terms.length) {
    for (const item of raw.compiled_terms) {
      const norm = item.norm || normalize(item.term);
      if (!norm || AMBIGUOUS_SWEAR_SKIP.has(norm) || norm.length < 2) continue;
      const key = `${item.category}::${norm}`;
      if (seen.has(key)) continue;
      seen.add(key);
      terms.push({
        category: item.category,
        term: item.term,
        norm,
        severity: item.severity || 'medium',
        policy_hint: item.policy_hint || 'review',
        concept_id: item.concept_id,
        canonical_form: item.canonical_form,
        matching_method: item.matching_method,
        context_required: item.context_required,
        context_exceptions: item.context_exceptions || [],
        has_object_clitic: item.has_object_clitic,
        is_negative: item.is_negative,
        is_infinitive: item.is_infinitive,
      });
    }
  } else {
    const categories = { ...(raw.categories || {}) };
    if (Array.isArray(raw.word) && raw.word.length) {
      const existing = categories.persian_profanity?.terms || [];
      categories.persian_profanity = {
        severity: categories.persian_profanity?.severity || 'medium',
        policy_hint: categories.persian_profanity?.policy_hint || 'review',
        terms: [...existing, ...raw.word],
      };
    }
    for (const [category, meta] of Object.entries(categories)) {
      for (const term of meta.terms || []) {
        const norm = normalize(term);
        if (!norm || AMBIGUOUS_SWEAR_SKIP.has(norm) || norm.length < 2) continue;
        const key = `${category}::${norm}`;
        if (seen.has(key)) continue;
        seen.add(key);
        terms.push({
          category,
          term,
          norm,
          severity: meta.severity || 'medium',
          policy_hint: meta.policy_hint || 'review',
        });
      }
    }
  }

  terms.sort((a, b) => {
    const ap = a.norm.includes(' ') ? 0 : 1;
    const bp = b.norm.includes(' ') ? 0 : 1;
    if (ap !== bp) return ap - bp;
    return b.norm.length - a.norm.length;
  });

  return {
    version: raw.version || '0',
    purpose: raw.purpose || '',
    terms,
    guards: (raw.false_positive_guard_terms || []).map(t => normalize(t)).filter(Boolean),
    exceptions: raw.exceptions,
    engine: raw.engine,
  };
}

function snippet(text: string, start: number, radius = 90): string {
  const left = Math.max(0, start - radius);
  const right = Math.min(text.length, start + radius);
  const chunk = text.slice(left, right).replace(/\n/g, ' ');
  return `${left ? '…' : ''}${chunk}${right < text.length ? '…' : ''}`.trim();
}

function tokenHit(norm: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|\\s)${escaped}(\\s|$)`).test(norm);
}

function findTokenIndex(tokens: string[], phrase: string[]): number {
  if (!phrase.length) return -1;
  for (let i = 0; i <= tokens.length - phrase.length; i += 1) {
    let ok = true;
    for (let j = 0; j < phrase.length; j += 1) {
      if (tokens[i + j] !== phrase[j]) { ok = false; break; }
    }
    if (ok) return i;
  }
  return -1;
}

function analyzeContext(tokens: string[], tokenIndex: number, phraseLen: number, item: LexiconTerm, lexicon: Lexicon) {
  const radius = lexicon.exceptions?.window_tokens ?? 4;
  const left = Math.max(0, tokenIndex - radius);
  const right = Math.min(tokens.length, tokenIndex + Math.max(phraseLen - 1, 0) + radius + 1);
  const nearby = tokens.slice(left, right);
  const nearbyText = nearby.join(' ');
  const evidence: string[] = [];

  for (const cue of item.context_exceptions || []) {
    if (cue && (nearby.includes(cue) || nearbyText.includes(cue))) {
      return { suppressed: true, contextual_intent: 'nonviolent_or_unrelated', severity: 'low', confidence: 'high', evidence: [`context_exception:${cue}`] };
    }
  }

  const negation = lexicon.exceptions?.negation_cues || [];
  const reported = lexicon.exceptions?.reported_speech_cues || [];
  const figurative = lexicon.exceptions?.figurative_cues || [];

  if (figurative.some(c => nearby.includes(c) || nearbyText.includes(c))) {
    return { suppressed: false, contextual_intent: 'figurative', severity: 'low', confidence: 'medium', evidence: ['figurative_cue'] };
  }
  if (negation.some(c => nearby.includes(c) || nearbyText.includes(c)) && !item.has_object_clitic) {
    return { suppressed: false, contextual_intent: 'opposition_to_violence', severity: 'low', confidence: 'medium', evidence: ['negation_cue'] };
  }
  if (reported.some(c => nearby.includes(c) || nearbyText.includes(c)) && !item.has_object_clitic) {
    return { suppressed: false, contextual_intent: 'reported_violence', severity: 'medium', confidence: 'medium', evidence: ['reported_speech_cue'] };
  }
  if (item.has_object_clitic) {
    return { suppressed: false, contextual_intent: 'possible_direct_threat', severity: item.severity || 'high', confidence: 'high', evidence: ['object_or_imperative_morphology'] };
  }
  if (item.is_infinitive || item.matching_method === 'lemma') {
    return {
      suppressed: false,
      contextual_intent: 'violence_related_keyword',
      severity: item.context_required ? 'medium' : (item.severity || 'medium'),
      confidence: 'medium',
      evidence: ['canonical_or_lemma_form'],
    };
  }
  if (item.is_negative) {
    return { suppressed: false, contextual_intent: 'negated_violence_verb', severity: 'low', confidence: 'medium', evidence: ['negative_verb_form'] };
  }
  evidence.push('keyword_match');
  return { suppressed: false, contextual_intent: 'keyword_match', severity: item.severity || 'medium', confidence: 'medium', evidence };
}

export function matchTerms(text: string, lexicon: Lexicon): TagHit[] {
  const norm = normalize(text);
  const loose = normalize(text, true);
  if (!norm && !loose) return [];
  if (lexicon.guards.some(g => norm.includes(g)) && norm.length < 80) return [];

  const tokens = norm.split(/\s+/).filter(Boolean);
  const hits: TagHit[] = [];
  const seenConcept = new Set<string>();

  for (const item of lexicon.terms) {
    let haystack = norm;
    if (!tokenHit(haystack, item.norm) && loose && loose !== norm) {
      if (tokenHit(loose, item.norm)) haystack = loose;
      else continue;
    } else if (!tokenHit(haystack, item.norm)) {
      continue;
    }
    const index = haystack.indexOf(item.norm);
    if (index < 0) continue;

    const phrase = item.norm.split(/\s+/);
    let tokenIndex = findTokenIndex(tokens, phrase);
    if (tokenIndex < 0) tokenIndex = tokens.indexOf(phrase[0] || '');
    if (tokenIndex < 0) tokenIndex = 0;

    const conceptKey = item.concept_id || `${item.category}::${item.norm}`;
    if (seenConcept.has(conceptKey)) continue;

    const ctx = analyzeContext(tokens, tokenIndex, phrase.length, item, lexicon);
    if (ctx.suppressed) continue;

    seenConcept.add(conceptKey);
    hits.push({
      ...item,
      severity: ctx.severity,
      index,
      snippet: snippet(haystack, index),
      contextual_intent: ctx.contextual_intent,
      confidence: ctx.confidence,
      evidence: ctx.evidence,
    });
  }

  hits.sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 } as Record<string, number>;
    return (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9) || a.index - b.index;
  });
  return hits;
}

export function tagsToCsv(hits: TagHit[], sourceLabel = 'input'): string {
  const header = ['source', 'category', 'term', 'severity', 'policy_hint', 'snippet', 'intent', 'canonical'];
  const rows = hits.map(h => [
    sourceLabel, h.category, h.term, h.severity, h.policy_hint, h.snippet,
    h.contextual_intent || '', h.canonical_form || '',
  ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
  return `\uFEFF${[header.join(','), ...rows].join('\n')}`;
}
