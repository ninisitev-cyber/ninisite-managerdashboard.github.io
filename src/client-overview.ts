type Crawl = {analyzedAt?: string; databaseUpdatedAt?: string; discovered?: number; successfulPages?: number; inScope?: number; coveragePercent?: number};
const fmt = (n: number) => new Intl.NumberFormat('fa-IR').format(Math.round(n));
async function main() {
  const response = await fetch('./data/crawl-review.json', {cache: 'no-store'});
  if (!response.ok) throw new Error('آمار گزارش بارگذاری نشد.');
  const data = await response.json() as Crawl;
  const date = data.databaseUpdatedAt || data.analyzedAt;
  if (date) {
    const parsed = new Date(date);
    const label = new Intl.DateTimeFormat('fa-IR', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran'}).format(parsed);
    document.querySelectorAll<HTMLElement>('#updated,#date-pill').forEach(el => {el.textContent = label;});
  }
  const set = (id: string, value: string) => {const el = document.getElementById(id); if (el) el.textContent = value;};
  set('hero-pages', fmt(data.successfulPages || 0));
  set('discovered', fmt(data.discovered || 0));
  set('pages', fmt(data.successfulPages || 0));
  set('pending', fmt((data as any).statuses?.pending || 0));
  const percent = Math.max(0, Math.min(100, data.coveragePercent || 0));
  set('coverage', `${new Intl.NumberFormat('fa-IR', {maximumFractionDigits: 1}).format(percent)}٪`);
  document.getElementById('ring')?.style.setProperty('--percent', String(percent));
}
void main().catch(error => {const el=document.getElementById('updated'); if(el) el.textContent=error instanceof Error?error.message:'داده در دسترس نیست';});
