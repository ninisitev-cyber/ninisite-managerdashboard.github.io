// @ts-nocheck -- Node's built-in SQLite is available in Node 22; this package has no Node typings.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { readFile, stat, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { constants as fsConstants } from 'node:fs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const repoRoot = path.resolve(project, '..');
const dist = path.join(project, 'dist');
const database = path.resolve(process.env.CRAWL_DB_PATH || path.join(repoRoot, 'data', 'crawler_database.sqlite'));
const moderationDb = path.resolve(process.env.MODERATION_DB_PATH || path.join(repoRoot, 'data', 'content_moderation.sqlite'));
const topicsFile = path.resolve(process.env.TOPIC_COVERAGE_PATH || path.join(repoRoot, 'data', 'topic_coverage.json'));
const lexicon = path.resolve(process.env.BAD_KEYWORDS_PATH || path.join(repoRoot, 'config', 'bad_content_keywords.json'));
const scanExport = path.join(project, 'public', 'data', 'bad-content-review.json');
const xlsxExport = path.join(project, 'public', 'data', 'keyword-flags.xlsx');
const publicLexicon = path.join(project, 'public', 'data', 'bad_content_keywords.json');
const pythonBin = process.env.CRAWLER_PYTHON || path.join(repoRoot, '.venv', 'Scripts', 'python.exe');
const port = Number(process.env.PORT || 4173);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function openDb(readOnly = true) {
  // Prefer URI read-only so a live crawler WAL writer does not block the dashboard forever.
  const uri = pathToFileURL(database).href + (readOnly ? '?mode=ro' : '');
  try {
    return new DatabaseSync(readOnly ? uri : database, { readOnly });
  } catch {
    return new DatabaseSync(database, { readOnly });
  }
}

function runPythonJson(args, timeoutMs = 120_000) {
  return new Promise(async (resolve, reject) => {
    try { await access(pythonBin, fsConstants.F_OK); } catch {
      return reject(new Error(`Python not found at ${pythonBin}`));
    }
    const child = spawn(pythonBin, args, {
      cwd: repoRoot, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Python helper timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    child.on('error', err => { clearTimeout(timer); reject(err); });
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(stderr || stdout || `exit ${code}`));
      try { resolve(JSON.parse(stdout)); }
      catch (error) { reject(error); }
    });
  });
}

async function loadCachedCrawl() {
  try {
    return JSON.parse(await readFile(path.join(project, 'public', 'data', 'crawl-review.json'), 'utf8'));
  } catch {
    return null;
  }
}

async function analyzeCrawl() {
  const fresh = await runPythonJson([
    path.join(repoRoot, 'scripts', 'dashboard_crawl_stats.py'),
    database,
    topicsFile,
  ], 45_000);
  try {
    await writeFile(path.join(project, 'public', 'data', 'crawl-review.json'), JSON.stringify(fresh, null, 2) + '\n');
  } catch { /* cache write is best-effort */ }
  return fresh;
}

function readScanSummary() {
  try {
    const db = new DatabaseSync(moderationDb, { readOnly: true });
    try {
      const exists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='content_flag_runs'").get();
      if (!exists) return { run: null, flags: [], by_category: {}, by_severity: {} };
      const run = db.prepare('SELECT * FROM content_flag_runs ORDER BY started_at DESC LIMIT 1').get();
      if (!run) return { run: null, flags: [], by_category: {}, by_severity: {} };
      const flags = db.prepare(`SELECT f.topic_id,f.page_number,f.category,f.term,f.severity,f.policy_hint,f.title,f.snippet,f.flagged_at,COALESCE(u.url,'') AS url
        FROM content_flags f LEFT JOIN flag_urls u ON u.url_id=f.url_id
        WHERE f.run_id=?
        ORDER BY CASE f.severity WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, f.id DESC
        LIMIT 80`).all(run.id);
      const byCategory = Object.fromEntries(db.prepare('SELECT category, COUNT(*) AS n FROM content_flags WHERE run_id=? GROUP BY category ORDER BY n DESC').all(run.id).map(r => [r.category, r.n]));
      const bySeverity = Object.fromEntries(db.prepare('SELECT severity, COUNT(*) AS n FROM content_flags WHERE run_id=? GROUP BY severity').all(run.id).map(r => [r.severity, r.n]));
      let stats = {};
      try { stats = JSON.parse(run.statistics || '{}'); } catch { stats = {}; }
      return {
        run: {
          id: run.id,
          started_at: run.started_at,
          finished_at: run.finished_at,
          page_depth: run.page_depth,
          lexicon_version: run.lexicon_version,
          statistics: stats,
        },
        flags,
        by_category: byCategory,
        by_severity: bySeverity,
      };
    } finally { db.close(); }
  } catch {
    return { run: null, flags: [], by_category: {}, by_severity: {} };
  }
}

async function buildMergedLexiconFile() {
  const { stdout } = await runPython([
    path.join(repoRoot, 'scripts', 'build_lexicon.py'),
    '--lexicon', lexicon,
    '--swear', path.join(repoRoot, 'config', 'persian_swear_words.json'),
    '--output', publicLexicon,
  ], 60_000);
  try { return JSON.parse(stdout); }
  catch { return { wrote: publicLexicon, raw: stdout }; }
}

async function readMergedLexicon() {
  try {
    return JSON.parse(await readFile(publicLexicon, 'utf8'));
  } catch {
    await buildMergedLexiconFile();
    return JSON.parse(await readFile(publicLexicon, 'utf8'));
  }
}

async function lexiconInfo() {
  const raw = await readMergedLexicon();
  const categories = Object.fromEntries(Object.entries(raw.categories || {}).map(([k, v]) => [k, {
    severity: v.severity,
    policy_hint: v.policy_hint,
    terms: (v.terms || []).length,
  }]));
  return {
    version: raw.version,
    purpose: raw.purpose,
    engine: raw.engine,
    compiled_terms: Array.isArray(raw.compiled_terms) ? raw.compiled_terms.length : undefined,
    categories,
    path: lexicon,
    external_sources: raw.external_sources || [],
  };
}

function runPython(args, timeoutMs = 300_000) {
  return new Promise(async (resolve, reject) => {
    try { await access(pythonBin, fsConstants.F_OK); } catch {
      return reject(new Error(`Python not found at ${pythonBin}`));
    }
    const child = spawn(pythonBin, args, { cwd: repoRoot, windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Python timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', err => { clearTimeout(timer); reject(err); });
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(stderr || stdout || `exit ${code}`));
      resolve({ stdout, stderr });
    });
  });
}

function classificationRequest(payload, timeoutMs = 45_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(pythonBin, [path.join(repoRoot, 'scripts', 'classification_mvp.py')],
      { cwd: repoRoot, windowsHide: true });
    let out = '';
    let err = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error('Classification timed out')); }, timeoutMs);
    child.stdout.setEncoding('utf8').on('data', chunk => { out += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { err += chunk; });
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.stdin.on('error', error => { clearTimeout(timer); child.kill(); reject(error); });
    child.on('close', code => {
      clearTimeout(timer);
      try {
        const parsed = JSON.parse(out);
        if (code !== 0 || !parsed.ok) reject(new Error(parsed.error || 'Classification failed'));
        else resolve(parsed.data);
      } catch (error) { reject(new Error(err.slice(0, 500) || String(error))); }
    });
    child.stdin.end(JSON.stringify(payload), 'utf8');
  });
}

async function exportKeywordXlsx(runId = null) {
  const args = [
    path.join(repoRoot, 'scripts', 'export_keyword_flags_xlsx.py'),
    '--results-db', moderationDb,
    '--output', xlsxExport,
  ];
  if (runId) args.push('--run-id', runId);
  const { stdout } = await runPython(args, 120_000);
  try { return JSON.parse(stdout); }
  catch { return { wrote: xlsxExport, raw: stdout }; }
}

async function syncPublicLexicon() {
  try {
    await buildMergedLexiconFile();
  } catch {
    try { await writeFile(publicLexicon, await readFile(lexicon)); } catch { /* best-effort */ }
  }
}

function runPythonScan(pages) {
  return (async () => {
    const args = [
      path.join(repoRoot, 'scripts', 'scan_bad_content.py'),
      '--database', database,
      '--results-db', moderationDb,
      '--lexicon', lexicon,
      '--pages', String(pages),
      '--export', scanExport,
    ];
    const { stdout } = await runPython(args, 600_000);
    let scanRequest;
    try { scanRequest = JSON.parse(stdout); }
    catch { scanRequest = { ok: true, stdout }; }
    let xlsx = null;
    try { xlsx = await exportKeywordXlsx(scanRequest.run_id || scanRequest?.scan?.run_id || null); }
    catch (error) { xlsx = { error: error instanceof Error ? error.message : String(error) }; }
    return { scanRequest, summary: readScanSummary(), xlsx };
  })();
}

function sendFile(res, filePath, downloadName) {
  return readFile(filePath).then(bytes => {
    res.writeHead(200, {
      'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${downloadName}"`,
      'Cache-Control': 'no-store',
      'Content-Length': bytes.length,
    });
    res.end(bytes);
  });
}

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

if (process.argv.includes('--export')) {
  const crawl = await analyzeCrawl();
  await writeFile(path.join(project, 'public', 'data', 'crawl-review.json'), JSON.stringify(crawl, null, 2) + '\n');
  const scan = readScanSummary();
  await writeFile(scanExport, JSON.stringify(scan, null, 2) + '\n');
  console.log('Wrote crawl-review.json and bad-content-review.json');
} else {
  let current = await loadCachedCrawl();
  let refreshing = null;
  let scanning = null;

  async function refresh() {
    if (!refreshing) {
      refreshing = analyzeCrawl()
        .then(value => (current = value))
        .catch(error => {
          console.error('analysis refresh failed:', error);
          if (!current) {
            current = {
              schemaVersion: 1,
              analyzedAt: new Date().toISOString(),
              source: 'SQLite unavailable',
              databaseUpdatedAt: null,
              discovered: 0,
              inScope: 0,
              successfulPages: 0,
              topicPages: 0,
              statuses: { completed: 0, pending: 0, processing: 0, failed: 0, skipped: 0, blocked: 0 },
              coveragePercent: 0,
              pagination: { total: 0, completed: 0 },
              run: { id: null, status: 'unavailable', startedAt: null, endedAt: null, notes: String(error), lastRequestAt: null, requestRecentlyObserved: false },
              adsSkipped: 0,
              topics: null,
              topicsUpdatedAt: null,
              history: [],
              failures: [],
              exclusions: [],
              complete: false,
              error: error instanceof Error ? error.message : String(error),
            };
          } else {
            current = { ...current, refreshError: error instanceof Error ? error.message : String(error) };
          }
          return current;
        })
        .finally(() => { refreshing = null; });
    }
    return refreshing;
  }

  http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');

      if (url.pathname === '/api/crawl-review' && req.method === 'GET') {
        if (!current) void refresh();
        return json(res, 200, current || { status: 'warming' });
      }
      if (url.pathname === '/api/crawl-review/refresh' && req.method === 'POST') return json(res, 200, await refresh());

      if (url.pathname === '/api/control/status' && req.method === 'GET') {
        if (!current) void refresh();
        else if (!refreshing) void refresh();
        return json(res, 200, {
          crawl: current || { status: 'warming', source: 'cache miss' },
          scan: readScanSummary(),
          lexicon: await lexiconInfo(),
          autoAnalysisSeconds: 30,
          options: { pageDepths: [3, 10] },
        });
      }
      if (url.pathname === '/api/control/analysis/refresh' && req.method === 'POST') {
        const crawl = await refresh();
        return json(res, 200, { crawl, scan: readScanSummary(), refreshedAt: new Date().toISOString() });
      }
      if (url.pathname === '/api/control/scan/latest' && req.method === 'GET') {
        return json(res, 200, readScanSummary());
      }
      if (url.pathname === '/api/control/scan' && req.method === 'POST') {
        if (scanning) return json(res, 409, { error: 'Scan already running' });
        const body = await readBody(req);
        const pages = Number(body.pages || 3);
        if (![3, 10].includes(pages)) return json(res, 400, { error: 'pages must be 3 or 10' });
        scanning = runPythonScan(pages)
          .then(async result => {
            await refresh();
            return { ...result, crawl: current };
          })
          .finally(() => { scanning = null; });
        return json(res, 200, await scanning);
      }

      if (url.pathname === '/api/detector/lexicon' && req.method === 'GET') {
        await syncPublicLexicon();
        return json(res, 200, await readMergedLexicon());
      }
      if (url.pathname.startsWith('/api/classification/')) {
        const action = url.pathname.split('/')[3];
        if (action === 'status' && req.method === 'GET') return json(res, 200, await classificationRequest({ action }));
        if (action === 'list' && req.method === 'GET') return json(res, 200, await classificationRequest({
          action, query: url.searchParams.get('q') || '', status: url.searchParams.get('status') || '', limit: 50,
        }));
        if (action === 'export' && req.method === 'GET') {
          const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'jsonl';
          const result = await classificationRequest({ action, format });
          res.writeHead(200, { 'Content-Type': format === 'csv' ? 'text/csv; charset=utf-8' : 'application/x-ndjson; charset=utf-8',
            'Content-Disposition': `attachment; filename="verified-labels.${format}"`, 'Cache-Control': 'no-store' });
          return res.end((format === 'csv' ? '\ufeff' : '') + result.content);
        }
        if (['classify', 'annotate', 'batch'].includes(action) && req.method === 'POST') {
          const body = await readBody(req);
          if (action === 'batch' && (Number(body.limit) < 1 || Number(body.limit) > 2000))
            return json(res, 400, { error: 'Batch limit must be 1–2000' });
          return json(res, 200, await classificationRequest({ ...body, action }, action === 'batch' ? 300_000 : 110_000));
        }
        return json(res, 405, { error: 'Method not allowed' });
      }
      if (url.pathname === '/api/detector/tag' && req.method === 'POST') {
        const body = await readBody(req);
        const text = String(body.text || '');
        const stdout = await new Promise((resolve, reject) => {
          const child = spawn(pythonBin, [
            path.join(repoRoot, 'scripts', 'tag_text.py'),
            '--lexicon', lexicon,
          ], { cwd: repoRoot, windowsHide: true });
          let out = '';
          let err = '';
          const timer = setTimeout(() => { child.kill(); reject(new Error('tag timed out')); }, 30_000);
          child.stdout.on('data', chunk => { out += chunk; });
          child.stderr.on('data', chunk => { err += chunk; });
          child.on('error', e => { clearTimeout(timer); reject(e); });
          child.on('close', code => {
            clearTimeout(timer);
            if (code !== 0) reject(new Error(err || out || `exit ${code}`));
            else resolve(out);
          });
          child.stdin.end(text, 'utf8');
        });
        return json(res, 200, JSON.parse(stdout));
      }
      if (url.pathname === '/api/detector/tag.xlsx' && req.method === 'POST') {
        const body = await readBody(req);
        const tags = Array.isArray(body.tags) ? body.tags : [];
        const tmpJson = path.join(project, 'public', 'data', '_live-tags.json');
        await writeFile(tmpJson, JSON.stringify({
          text: String(body.text || ''),
          tags,
          exportedAt: new Date().toISOString(),
        }, null, 2));
        const out = path.join(project, 'public', 'data', 'live-tags.xlsx');
        const { stdout } = await runPython([
          path.join(repoRoot, 'scripts', 'export_live_tags_xlsx.py'),
          '--input', tmpJson,
          '--output', out,
        ], 60_000);
        void stdout;
        return sendFile(res, out, `live-tags-${Date.now()}.xlsx`);
      }
      if (url.pathname === '/api/detector/export.xlsx' && req.method === 'GET') {
        try {
          await access(xlsxExport, fsConstants.F_OK);
        } catch {
          await exportKeywordXlsx();
        }
        return sendFile(res, xlsxExport, 'keyword-flags.xlsx');
      }
      if (url.pathname === '/api/detector/export.xlsx' && req.method === 'POST') {
        await exportKeywordXlsx();
        return sendFile(res, xlsxExport, 'keyword-flags.xlsx');
      }

      if (url.pathname === '/api/segmentation/status' && req.method === 'GET') {
        try {
          const raw = await readFile(path.join(project, 'public', 'data', 'segmentation.json'), 'utf8');
          return json(res, 200, JSON.parse(raw));
        } catch {
          return json(res, 200, { schemaVersion: 1, run: null, limitations: ['No segmentation summary has been exported.'] });
        }
      }
      if (url.pathname === '/api/segmentation/refresh' && req.method === 'POST') {
        await runPython(['-m', 'segmentation.cli', 'export-dashboard'], 120_000);
        const raw = await readFile(path.join(project, 'public', 'data', 'segmentation.json'), 'utf8');
        return json(res, 200, JSON.parse(raw));
      }
      if (url.pathname === '/api/pipeline-review/summary' && req.method === 'GET') {
        try {
          return json(res, 200, await runPythonJson(['-m', 'content_exclusion.cli', 'summary'], 60_000));
        } catch {
          return json(res, 200, { schemaVersion: 1, productionReady: false, humanVerifiedAccuracy: null, storePresent: false });
        }
      }
      if (url.pathname === '/api/pipeline-review/workspace' && req.method === 'GET') {
        return json(res, 200, await runPythonJson(['-m', 'segmentation.cli', 'review-workspace'], 60_000));
      }
      if (url.pathname === '/api/pipeline-review/queue' && req.method === 'GET') {
        const kind = url.searchParams.get('kind') || 'exclusion';
        const allowed = new Set(['exclusion', 'tags', 'keywords', 'brands', 'clusters']);
        if (!allowed.has(kind)) return json(res, 400, { error: 'unknown queue' });
        const requested = Number(url.searchParams.get('limit') || 100);
        const limit = String(Number.isInteger(requested) && requested > 0 ? Math.min(requested, 500) : 100);
        const args = kind === 'exclusion'
          ? ['-m', 'content_exclusion.cli', '--limit', limit, 'queue']
          : ['-m', 'segmentation.cli', 'review-queue', '--kind', kind, '--limit', limit, '--comparison-only'];
        return json(res, 200, await runPythonJson(args, 60_000));
      }
      if (url.pathname === '/api/pipeline-review/decision' && req.method === 'POST') {
        const body = await readBody(req);
        const kind = String(body.kind || '');
        const action = String(body.action || '');
        const reviewer = String(body.reviewer || '').trim();
        const allowedActions = new Set(['confirm', 'correct', 'reject', 'uncertain']);
        if (!allowedActions.has(action) || !reviewer || reviewer.length > 100) {
          return json(res, 400, { error: 'action and reviewer are required' });
        }
        const notes = String(body.notes || '').slice(0, 500);
        if (kind === 'exclusion') {
          const args = ['-m', 'content_exclusion.cli', 'review', '--message-id', String(body.message_id || ''), '--action', action, '--reviewer', reviewer, '--notes', notes];
          if (body.classification) args.push('--classification', String(body.classification));
          return json(res, 200, await runPythonJson(args, 60_000));
        }
        if (kind === 'tags') {
          const args = ['-m', 'segmentation.cli', 'review-tag', '--tag-id', String(body.tag_id || ''), '--action', action, '--reviewer', reviewer];
          if (body.label) args.push('--label', String(body.label));
          return json(res, 200, await runPythonJson(args, 60_000));
        }
        if (kind === 'keywords') {
          return json(res, 200, await runPythonJson(['-m', 'segmentation.cli', 'review-keyword', '--candidate-id', String(body.candidate_id || ''), '--action', action, '--reviewer', reviewer, '--notes', notes], 60_000));
        }
        if (kind === 'brands') {
          return json(res, 200, await runPythonJson(['-m', 'segmentation.cli', 'review-brand', '--brand-id', String(body.brand_id || ''), '--action', action, '--reviewer', reviewer], 60_000));
        }
        if (kind === 'clusters') {
          const clusterAction = action === 'confirm' ? 'approve' : action === 'uncertain' ? 'mixed' : action;
          const run = path.resolve(repoRoot, String(body.run_dir || ''));
          if (path.dirname(run) !== path.join(repoRoot, 'runs') || !path.basename(run).startsWith('embed-v4-')) {
            return json(res, 400, { error: 'invalid comparison run' });
          }
          const args = ['-m', 'segmentation.cli', 'review-cluster', '--run-dir', run, '--algorithm', String(body.algorithm || ''), '--cluster-id', String(body.cluster_id || ''), '--action', clusterAction, '--reviewer', reviewer, '--notes', notes];
          for (const category of (Array.isArray(body.category) ? body.category : [])) {
            if (typeof category === 'string') args.push('--category', category);
          }
          return json(res, 200, await runPythonJson(args, 60_000));
        }
        return json(res, 400, { error: 'unknown queue' });
      }
      if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'Unknown API route' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed' });
      const name = decodeURIComponent(url.pathname);
      let file = path.resolve(dist, '.' + name);
      if (file !== dist && !file.startsWith(dist + path.sep)) return json(res, 403, { error: 'Forbidden' });
      if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
      const bytes = await readFile(file);
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch (error) {
      if (error?.code === 'ENOENT') return json(res, 404, { error: 'Not found' });
      console.error(error);
      json(res, 500, { error: error instanceof Error ? error.message : 'Server error' });
    }
  }).listen(port, '127.0.0.1', () => {
    console.log(`Control dashboard: http://127.0.0.1:${port}/control.html`);
    console.log(`Detector:          http://127.0.0.1:${port}/detector.html`);
    console.log(`Crawl review:      http://127.0.0.1:${port}/crawl-review.html`);
    console.log(`Segmentation:      http://127.0.0.1:${port}/segmentation.html`);
    console.log(`Pipeline review:   http://127.0.0.1:${port}/pipeline-review.html`);
    // Start after listen so a blocked SQLite open cannot prevent binding the port.
    setImmediate(() => {
      void syncPublicLexicon();
      void refresh();
    });
  });
}
