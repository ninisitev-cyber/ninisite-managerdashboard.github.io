export type Lang = 'en' | 'fa';

const STORAGE_KEY = 'ninisite-watch-lang';

const dict = {
  brand: { en: 'Ninisite Watch', fa: 'دیدبان نی‌نی‌سایت' },
  navMain: { en: 'Main', fa: 'ناوبری اصلی' },
  navDashboard: { en: 'Dashboard', fa: 'داشبورد' },
  navControl: { en: 'Control', fa: 'مرکز کنترل' },
  navDetector: { en: 'Detector', fa: 'آشکارساز' },
  navCrawlReview: { en: 'Crawl review', fa: 'بازبینی خزش' },
  navAnalysis: { en: 'Analysis report', fa: 'گزارش تحلیلی' },
  navSegmentation: { en: 'Audience segments', fa: 'بخش‌بندی مخاطب' },
  navPipelineReview: { en: 'Pipeline review', fa: 'بازبینی دو خط لوله' },
  langEn: { en: 'EN', fa: 'EN' },
  langFa: { en: 'FA', fa: 'فا' },
  langSwitch: { en: 'Language', fa: 'زبان' },

  // Detector
  detectorSkip: { en: 'Skip to detector', fa: 'رفتن به آشکارساز' },
  detectorTitle: { en: 'Detector | Ninisite Watch', fa: 'آشکارساز | دیدبان نی‌نی‌سایت' },
  detectorEyebrow: { en: 'KEYWORD DETECTOR', fa: 'آشکارساز کلیدواژه' },
  detectorH1: { en: 'Label messages. Export crawled flags.', fa: 'برچسب‌گذاری پیام و خروجی اکسل خزش' },
  detectorLead: {
    en: 'Type a message to get live keyword labels. For crawled topic pages that were flagged, download an Excel workbook. Keyword hits are provisional review referrals, not legal findings.',
    fa: 'پیام بنویسید تا برچسب زنده بگیرید. برای پست‌های خزش‌شدهٔ علامت‌خورده، اکسل دانلود کنید. نتیجهٔ کلیدواژه حکم قانونی نیست.',
  },
  lexiconLoading: { en: 'Loading lexicon…', fa: 'در حال بارگذاری واژه‌نامه…' },
  liveTitle: { en: 'Realtime message labels', fa: 'برچسب‌گذاری زندهٔ پیام' },
  liveHelp: { en: 'Write or paste a message. Labels appear as you type.', fa: 'پیام را بنویسید یا بچسبانید؛ برچسب‌ها هم‌زمان ظاهر می‌شوند.' },
  livePlaceholder: { en: 'Type a message to label…', fa: 'پیام را برای برچسب‌گذاری بنویسید…' },
  clear: { en: 'Clear', fa: 'پاک کردن' },
  ready: { en: 'Ready', fa: 'آماده' },
  crawlLabelsTitle: { en: 'Crawled content labels', fa: 'برچسب محتوای خزش‌شده' },
  crawlLabelsHelp: {
    en: 'Scan stored topic pages with the same lexicon. When labels exist, download Excel.',
    fa: 'صفحه‌های تاپیک ذخیره‌شده را با همان واژه‌نامه اسکن کنید. در صورت وجود برچسب، اکسل بگیرید.',
  },
  scan3: { en: 'Scan last 3 pages', fa: 'اسکن ۳ صفحهٔ آخر' },
  scan10: { en: 'Scan last 10 pages', fa: 'اسکن ۱۰ صفحهٔ آخر' },
  downloadExcel: { en: 'Download Excel', fa: 'دانلود Excel' },
  rebuildExcel: { en: 'Rebuild Excel from latest scan', fa: 'بازسازی Excel از آخرین اسکن' },
  readyToScan: { en: 'Ready to scan', fa: 'آماده برای اسکن' },
  excelReadyTitle: { en: 'Labeled crawl results are ready.', fa: 'نتایج برچسب‌خوردهٔ خزش آماده است.' },
  excelReadyHelp: { en: 'Download the Excel workbook of flagged posts.', fa: 'فایل اکسل پست‌های علامت‌خورده را دانلود کنید.' },
  excelReadyBtn: { en: 'Download Excel of labeled crawl', fa: 'دانلود Excel برچسب‌های خزش' },
  thSeverity: { en: 'Severity', fa: 'شدت' },
  thCategory: { en: 'Category', fa: 'دسته' },
  thTerm: { en: 'Term', fa: 'کلیدواژه' },
  thTitle: { en: 'Title', fa: 'عنوان' },
  thUrl: { en: 'URL', fa: 'نشانی' },
  detectorFooter: {
    en: 'Keyword labels are for human review only. No legal, medical, or identity determination is made.',
    fa: 'برچسب‌های کلیدواژه‌ای فقط برای بازبینی انسانی؛ تشخیص حقوقی، پزشکی یا هویت انجام نمی‌شود.',
  },
  noLabels: { en: 'No labels', fa: 'بدون برچسب' },
  typeToLabel: { en: 'Type a message to label', fa: 'پیامی برای برچسب‌گذاری بنویسید' },
  labelsCount: { en: 'label', fa: 'برچسب' },
  labelsCountPlural: { en: 'labels', fa: 'برچسب' },
  lexicon: { en: 'lexicon', fa: 'واژه‌نامه' },
  localApi: { en: 'local API', fa: 'API محلی' },
  static: { en: 'static', fa: 'ایستا' },
  terms: { en: 'terms', fa: 'عبارت' },
  run: { en: 'Run', fa: 'اجرا' },
  flags: { en: 'Flags', fa: 'پرچم' },
  pagesScanned: { en: 'Pages scanned', fa: 'صفحهٔ اسکن‌شده' },
  scanLoadedLocal: { en: 'Latest crawl scan loaded from local API.', fa: 'آخرین اسکن از API محلی بارگذاری شد.' },
  scanLoadedStatic: { en: 'Showing published crawl-scan snapshot.', fa: 'تصویر ایستای آخرین اسکن نمایش داده شد.' },
  scanNone: {
    en: 'No crawl scan yet. Use Scan (needs local server) or open a published Excel if available.',
    fa: 'هنوز اسکنی نیست. از دکمه‌های اسکن استفاده کنید (نیاز به سرور محلی).',
  },
  scanning: { en: 'Scanning depth', fa: 'در حال اسکن عمق' },
  scanDoneExcel: { en: 'Scan finished · Excel ready for download.', fa: 'اسکن تمام شد · Excel آماده است.' },
  scanDoneNone: { en: 'Scan finished · no keyword labels found.', fa: 'اسکن تمام شد · برچسبی یافت نشد.' },
  scanFailed: { en: 'Scan failed. Run the local server with npm run review.', fa: 'اسکن ناموفق بود. سرور محلی (npm run review) را بررسی کنید.' },
  excelRebuilt: { en: 'Excel rebuilt and downloaded.', fa: 'فایل Excel تازه ساخته و دانلود شد.' },
  lexiconFailed: { en: 'Lexicon failed to load.', fa: 'واژه‌نامه بارگذاری نشد.' },

  // Control
  controlSkip: { en: 'Skip to control center', fa: 'رفتن به مرکز کنترل' },
  controlTitle: { en: 'Control | Ninisite Watch', fa: 'مرکز کنترل | دیدبان نی‌نی‌سایت' },
  controlEyebrow: { en: 'CONTROL CENTER', fa: 'مرکز کنترل' },
  controlH1: { en: 'Crawl status, auto-analysis, keyword review', fa: 'خزش، تحلیل خودکار و بازبینی کلیدواژه' },
  controlLead: {
    en: 'Connected to the crawl database for live coverage stats and keyword pre-screen of stored topic pages. Keyword hits are provisional referrals for human review, not legal findings.',
    fa: 'به پایگاه خزش وصل می‌شود، پوشش را زنده نشان می‌دهد و پست‌های ذخیره‌شده را با کلیدواژه پیش‌بررسی می‌کند. نتیجه حکم قانونی نیست.',
  },
  refreshAnalysis: { en: 'Refresh analysis', fa: 'تازه‌سازی تحلیل' },
  autoRefresh: { en: 'Auto-refresh every 30 seconds', fa: 'تحلیل خودکار هر ۳۰ ثانیه' },
  connecting: { en: 'Connecting…', fa: 'در حال اتصال…' },
  quickReviewTitle: { en: 'Quick keyword review of crawled posts', fa: 'بازبینی سریع پست‌های خزش‌شده' },
  quickReviewHelp: {
    en: 'Scans stored topic pages only. Ads are not crawled. Choose review depth:',
    fa: 'فقط صفحه‌های تاپیک ذخیره‌شده را می‌سنجد. تبلیغات خزش نمی‌شوند. عمق را انتخاب کنید:',
  },
  review3: { en: 'Review last 3 pages / topic', fa: 'بازبینی ۳ صفحهٔ آخر هر تاپیک' },
  review10: { en: 'Review last 10 pages / topic', fa: 'بازبینی ۱۰ صفحهٔ آخر هر تاپیک' },
  openDetectorExcel: { en: 'Open detector + Excel', fa: 'آشکارساز و Excel' },
  loadingControl: { en: 'Loading control center…', fa: 'در حال بارگذاری مرکز کنترل…' },
  controlFooter: {
    en: 'Aggregate crawl stats and keyword flags for internal review. Full user posts are not published here.',
    fa: 'آمار تجمیعی و پرچم کلیدواژه‌ای برای بازبینی داخلی؛ متن کامل کاربران منتشر نمی‌شود.',
  },

  // Crawl review
  crawlSkip: { en: 'Skip to report', fa: 'رفتن به گزارش' },
  crawlTitle: { en: 'Crawl review | Ninisite Watch', fa: 'بازبینی خزش | دیدبان نی‌نی‌سایت' },
  crawlEyebrow: { en: 'CRAWL REVIEW', fa: 'بازبینی گردآوری' },
  crawlH1: { en: 'How is the crawl doing?', fa: 'خزش سایت در چه وضعیتی است؟' },
  crawlLead: {
    en: 'URL coverage, successful pages, pagination progress, and failure reasons from the crawl database. Pending counts can rise as new links are discovered.',
    fa: 'پوشش نشانی‌ها، صفحه‌های موفق، صفحه‌بندی و خطاها از پایگاه خزش. شمار در انتظار با کشف پیوند تازه ممکن است افزایش یابد.',
  },
  loadingData: { en: 'Loading data…', fa: 'در حال خواندن داده…' },
  loadingReport: { en: 'Loading report…', fa: 'در حال بارگذاری گزارش…' },
  computing: { en: 'Computing…', fa: 'در حال محاسبه…' },
  loading: { en: 'Loading…', fa: 'در حال بارگذاری…' },

  crawlComplete: { en: 'Recorded crawl looks complete.', fa: 'خزش ثبت‌شده کامل است.' },
  crawlIncomplete: { en: 'Crawl is still in progress.', fa: 'خزش هنوز کامل نشده است.' },
  urlsRemain: { en: 'URLs remain in queue.', fa: 'نشانی در صف است.' },
  lastRequest: { en: 'Last request', fa: 'آخرین درخواست' },
  workerRecent: { en: 'Worker activity was seen recently.', fa: 'کارگر خزش اخیراً فعال بوده است.' },
  workerQuiet: { en: 'No request observed in the last 5 minutes.', fa: 'در ۵ دقیقه اخیر درخواست تازه‌ای دیده نشد.' },
  analyzed: { en: 'Analyzed', fa: 'تحلیل' },
  successfulPages: { en: 'Successful pages', fa: 'صفحه‌های موفق' },
  storedInDb: { en: 'Stored in database', fa: 'ذخیره‌شده در پایگاه' },
  urlCoverage: { en: 'URL coverage', fa: 'پوشش URL' },
  completedOverInScope: { en: 'Completed ÷ in-scope', fa: 'تکمیل‌شده ÷ درون محدوده' },
  topicPagesStored: { en: 'Topic pages stored', fa: 'تاپیک‌های ذخیره‌شده' },
  discussionTopicPages: { en: 'Discussion topic pages', fa: 'صفحهٔ موضوع گفتگو' },
  adsSkipped: { en: 'Ads skipped', fa: 'تبلیغ کنارگذاشته' },
  adRoutes: { en: 'Ad routes / hosts', fa: 'مسیر/میزبان آگهی' },
  crawlQueue: { en: 'Crawl queue', fa: 'وضعیت خزش' },
  completed: { en: 'Completed', fa: 'تکمیل‌شده' },
  pending: { en: 'Pending', fa: 'در انتظار' },
  processing: { en: 'Processing', fa: 'در حال پردازش' },
  failed: { en: 'Failed', fa: 'ناموفق' },
  skipped: { en: 'Skipped', fa: 'کنارگذاشته' },
  blocked: { en: 'Blocked', fa: 'مسدود' },
  topFailures: { en: 'Top failures', fa: 'خطاهای پرتکرار' },
  noFailures: { en: 'No failures recorded.', fa: 'خطایی ثبت نشده است.' },
  latestKeywordScan: { en: 'Latest keyword scan', fa: 'آخرین اسکن کلیدواژه' },
  pageDepth: { en: 'page depth', fa: 'عمق صفحه' },
  started: { en: 'Started', fa: 'شروع' },
  finished: { en: 'Finished', fa: 'پایان' },
  flaggedTopics: { en: 'Flagged topics', fa: 'موضوع‌های علامت‌خورده' },
  downloadExcelDetector: { en: 'Download Excel on Detector', fa: 'دانلود Excel در آشکارساز' },
  byCategory: { en: 'By category', fa: 'بر اساس دسته' },
  bySeverity: { en: 'By severity', fa: 'بر اساس شدت' },
  none: { en: 'None', fa: 'موردی نیست' },
  noScanYet: { en: 'No scan yet. Use the 3-page or 10-page buttons, or open Detector.', fa: 'هنوز اسکنی اجرا نشده است. یکی از دکمه‌های ۳ یا ۱۰ صفحه را بزنید.' },
  flaggedQueue: { en: 'Flagged post review queue', fa: 'صف بازبینی پست‌های علامت‌خورده' },
  flaggedQueueHelp: { en: 'Title, category, keyword, and a short normalized snippet only.', fa: 'فقط عنوان، دسته، کلیدواژه و برش کوتاه نرمال‌شده نمایش داده می‌شود.' },
  untitled: { en: 'Untitled', fa: 'بدون عنوان' },
  noFlags: { en: 'No flags to show.', fa: 'پرچمی برای نمایش وجود ندارد.' },
  connectedLocal: { en: 'Connected to local SQLite · auto-refresh available', fa: 'متصل به SQLite محلی · تحلیل خودکار فعال‌شدنی است' },
  staticSnapshot: { en: 'Static snapshot · live scan needs local server', fa: 'نسخهٔ ایستا · اسکن زنده فقط روی سرور محلی' },
  liveScanNeedsServer: { en: 'Live scan needs the local server (npm run review).', fa: 'اسکن زنده فقط با سرور محلی (npm run review) ممکن است.' },
  depthDone: { en: 'done', fa: 'تمام شد' },
  excelOnDetector: { en: 'Excel on Detector', fa: 'Excel در آشکارساز' },
  scanFailedShort: { en: 'Scan failed', fa: 'اسکن ناموفق' },
  publishedSnapshot: { en: 'Published snapshot', fa: 'نسخهٔ منتشرشده' },
  couldNotRefresh: { en: 'Could not refresh analysis.', fa: 'تازه‌سازی تحلیل ممکن نشد.' },
  couldNotLoadControl: { en: 'Could not load control center.', fa: 'بارگذاری مرکز کنترل ممکن نشد.' },

  inScopeUrls: { en: 'In-scope URLs', fa: 'نشانی‌های درون محدوده' },
  discoveredUrls: { en: 'Discovered URLs', fa: 'URL کشف‌شده' },
  storedHtml: { en: 'Stored HTML/JSON', fa: 'HTML/JSON ذخیره‌شده' },
  remaining: { en: 'Remaining', fa: 'نشانی‌های باقی‌مانده' },
  pendingProcessing: { en: 'Pending + processing', fa: 'در انتظار + پردازش' },
  urlStatus: { en: 'URL status', fa: 'وضعیت نشانی‌ها' },
  statusTotalsMatch: { en: 'In-scope excludes skipped URLs. Bars use every queue status as the total.', fa: 'درون محدوده، نشانی‌های کنارگذاشته را شامل نمی‌شود. نوارها بر اساس همهٔ وضعیت‌های صف هستند.' },
  paginationProgress: { en: 'Pagination progress', fa: 'پیشرفت صفحه‌بندی' },
  paginationHelp: { en: 'Sequences are checked up to the configured page cap or natural end.', fa: 'دنباله‌های صفحه‌بندی تا سقف تنظیم‌شده یا انتهای شناسایی‌شده بررسی می‌شوند.' },
  of: { en: 'of', fa: 'از' },
  sequencesCompleted: { en: 'of sequences completed.', fa: 'از دنباله‌ها تکمیل شده است.' },
  discussionTopics: { en: 'Discussion topics', fa: 'موضوع‌های گفتگو' },
  topicsDiscovered: { en: 'Topics discovered', fa: 'موضوع کشف‌شده' },
  withPages1to10: { en: 'With pages 1–10', fa: 'دارای صفحه‌های ۱ تا ۱۰' },
  shorterComplete: { en: 'Shorter topics complete', fa: 'موضوع کوتاه‌ترِ کامل' },
  stillIncomplete: { en: 'Still incomplete', fa: 'هنوز ناقص' },
  topicReportTime: { en: 'Topic report time', fa: 'زمان گزارش موضوع‌ها' },
  pagesByDay: { en: 'Stored pages by day', fa: 'صفحه‌های ذخیره‌شده در هر روز' },
  fetchDay: { en: 'Fetch day, not publication date.', fa: 'روز دریافت صفحه، نه تاریخ انتشار مطلب.' },
  daysWithPages: { en: 'days with successful pages', fa: 'روز دارای صفحهٔ موفق ثبت‌شده' },
  failuresExclusions: { en: 'Failures and exclusions', fa: 'خطاها و کنارگذاری‌ها' },
  notCountedCompleted: { en: 'These are not counted as completed coverage.', fa: 'این موارد در درصد تکمیل‌شده حساب نشده‌اند.' },
  skipReasons: { en: 'Skip reasons', fa: 'دلایل کنارگذاری' },
  noExclusions: { en: 'No exclusions recorded.', fa: 'کنارگذاری ثبت نشده است.' },
  howUpdates: { en: 'How this report updates', fa: 'این گزارش چگونه به‌روز می‌شود؟' },
  howUpdatesHelp: {
    en: 'Locally, Refresh recomputes aggregates from read-only SQLite. It does not start a new crawl. On GitHub Pages you see the last published snapshot.',
    fa: 'در اجرای محلی، تازه‌سازی داده‌ها را از SQLite فقط‌خواندنی دوباره محاسبه می‌کند و خزش تازه‌ای آغاز نمی‌کند. در GitHub Pages آخرین snapshot منتشرشده نمایش داده می‌شود.',
  },
  recordedRunStatus: { en: 'Recorded run status', fa: 'آخرین وضعیتِ ثبت‌شدهٔ فرایند' },
  connectedSqliteRefresh: { en: 'Connected to local SQLite · refresh available', fa: 'متصل به SQLite محلی · تحلیل تازه با دکمه' },
  publishedFreshLocal: { en: 'Published snapshot · fresh compute only on local server', fa: 'نسخهٔ منتشرشده · محاسبهٔ تازه فقط در سرور محلی' },
  freshNeedsLocal: { en: 'Fresh SQLite analysis needs the local server.', fa: 'برای محاسبهٔ تازه از SQLite، سایت را با سرور محلی اجرا کنید.' },
  publishedUnavailable: { en: 'Published snapshot is unavailable.', fa: 'تصویر دادهٔ منتشرشده در دسترس نیست.' },
  reportInvalid: { en: 'Report schema or status totals are invalid.', fa: 'ساختار یا جمع وضعیت‌های گزارش معتبر نیست.' },
  refreshFailed: { en: 'Refresh failed.', fa: 'به‌روزرسانی ممکن نشد.' },
  noReason: { en: 'no reason recorded', fa: 'دلیل ثبت نشده' },
  thCategoryTerm: { en: 'Category / term', fa: 'دسته / کلیدواژه' },
  thPage: { en: 'Page', fa: 'صفحه' },
  hybridTitle: { en: 'Hybrid classification', fa: 'رده‌بندی ترکیبی' },
  hybridHelp: {
    en: 'Keyword evidence and semantic API evidence stay separate. No keyword hit is not a safety clearance. API failure does not mark a message safe.',
    fa: 'شواهد واژه‌ای و شواهد API جدا می‌مانند. نبود کلیدواژه به معنی ایمن بودن نیست. خطای API پیام را ایمن علامت نمی‌زند.',
  },
  semanticApi: { en: 'Run semantic API', fa: 'تحلیل معنایی با API' },
  classMode: { en: 'Classification mode', fa: 'حالت رده‌بندی' },
  apiConnection: { en: 'API connection', fa: 'اتصال API' },
  apiReady: { en: 'Ready', fa: 'آماده' },
  apiMissing: { en: 'Not configured', fa: 'تنظیم‌نشده' },
  processedMessages: { en: 'Processed messages', fa: 'پیام‌های پردازش‌شده' },
  pendingSemantic: { en: 'Pending semantic', fa: 'معنایی در انتظار' },
  failedSemantic: { en: 'Failed semantic', fa: 'معنایی ناموفق' },
  apiRequests: { en: 'API requests', fa: 'درخواست API' },
  tokenUse: { en: 'Tokens in / out', fa: 'توکن ورودی / خروجی' },
  estimatedCost: { en: 'Estimated API cost', fa: 'هزینهٔ برآوردی API' },
  legacyLabeling: { en: 'Legacy labeling ledger', fa: 'دفتر برچسب‌گذاری قبلی' },
  dailyBudgetLeft: { en: 'Daily budget left', fa: 'بودجهٔ روزانهٔ باقی‌مانده' },
  reviewQueue: { en: 'Human review queue', fa: 'صف بازبینی انسانی' },
  decisionPolicy: { en: 'Decision policy', fa: 'سیاست تصمیم' },
  policyLabel: { en: 'Policy assessment', fa: 'ارزیابی سیاست' },
  workflowLabel: { en: 'Workflow', fa: 'وضعیت پردازش' },
  topicsLabel: { en: 'Topics', fa: 'موضوع‌ها' },
  safetyLabel: { en: 'Safety subjects', fa: 'موضوع‌های ایمنی' },
  contextLabel: { en: 'Context', fa: 'زمینه' },
  normalizedLabel: { en: 'Normalized text', fa: 'متن نرمال‌شده' },
  keywordEvidence: { en: 'Keyword evidence', fa: 'شواهد واژه‌ای' },
  apiEvidence: { en: 'API evidence', fa: 'شواهد API' },
  apiStatus: { en: 'API status', fa: 'وضعیت API' },
  priorityLabel: { en: 'Review priority', fa: 'اولویت بازبینی' },
  noneFound: { en: 'None identified', fa: 'موردی شناسایی نشد' },
  reviewSamples: { en: 'Redacted classification samples', fa: 'نمونه‌های رده‌بندی‌شدهٔ پاک‌سازی‌شده' },
  reviewSamplesHelp: {
    en: 'These are redacted texts already stored by the classifier. Approving or correcting a label does not change the crawl database.',
    fa: 'این متن‌ها پیش از ذخیره پاک‌سازی شده‌اند. تأیید یا اصلاح برچسب، پایگاه خزش را تغییر نمی‌دهد.',
  },
  saveReview: { en: 'Save review', fa: 'ثبت بازبینی' },
  reviewerName: { en: 'Reviewer name', fa: 'نام بازبین' },
  classUnavailable: { en: 'Classification service needs the local server.', fa: 'سرویس رده‌بندی به سرور محلی نیاز دارد.' },
  crawlFooter: {
    en: 'Crawl aggregates stay on this page. When the local server is running, a separate queue shows redacted classification samples and human review controls.',
    fa: 'آمار خزش در همین صفحه می‌ماند. با سرور محلی، صف جداگانه‌ای نمونه‌های پاک‌سازی‌شده و کنترل بازبینی را نشان می‌دهد.',
  },
} as const;

export type I18nKey = keyof typeof dict;

const categories = {
  child_sexual_safety_review: { en: 'Child sexual safety review', fa: 'ایمنی جنسی کودک' },
  adult_sexual_explicit: { en: 'Adult sexual explicit', fa: 'محتوای جنسی صریح بزرگسال' },
  sexual_violence_or_coercion: { en: 'Sexual violence / coercion', fa: 'خشونت/اجبار جنسی' },
  threat_or_violence: { en: 'Threat or violence', fa: 'تهدید یا خشونت' },
  self_harm_encouragement_or_instructions: { en: 'Self-harm encouragement / instructions', fa: 'تشویق/آموزش خودآزاری' },
  hate_or_identity_abuse: { en: 'Hate / identity abuse', fa: 'نفرت‌پراکنی' },
  targeted_harassment: { en: 'Targeted harassment', fa: 'آزار هدفمند' },
  potentially_dangerous_instructions: { en: 'Dangerous instructions', fa: 'دستورالعمل خطرناک' },
  suspected_scam_or_deception_review: { en: 'Suspected scam / deception', fa: 'کلاهبرداری مشکوک' },
  commercial_promotion: { en: 'Commercial promotion', fa: 'تبلیغ تجاری' },
  medical_claim_needs_verification: { en: 'Medical claim needs verification', fa: 'ادعای پزشکی نیازمند بررسی' },
  persian_profanity: { en: 'Persian profanity / insults', fa: 'ناسزا و فحش فارسی' },
  english_profanity: { en: 'English profanity', fa: 'ناسزا و فحش انگلیسی' },
} as const;

type Listener = (lang: Lang) => void;
const listeners = new Set<Listener>();

export function getLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'fa') return saved;
  } catch { /* ignore */ }
  return 'en';
}

export function setLang(lang: Lang): void {
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  applyDocumentLang(lang);
  applyStaticI18n(lang);
  updateLangSwitch(lang);
  listeners.forEach(fn => fn(lang));
}

export function onLangChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function t(key: I18nKey, lang: Lang = getLang()): string {
  return dict[key][lang];
}

export function categoryLabel(category: string, lang: Lang = getLang()): string {
  const row = (categories as Record<string, { en: string; fa: string }>)[category];
  return row ? row[lang] : category;
}

export function formatNumber(n: number, lang: Lang = getLang()): string {
  return new Intl.NumberFormat(lang === 'fa' ? 'fa-IR' : 'en-US').format(n);
}

export function formatPercent(n: number, lang: Lang = getLang()): string {
  const value = new Intl.NumberFormat(lang === 'fa' ? 'fa-IR' : 'en-US', { maximumFractionDigits: 1 }).format(n);
  return lang === 'fa' ? `${value}٪` : `${value}%`;
}

export function formatWhen(s: string | null | undefined, lang: Lang = getLang()): string {
  if (!s) return lang === 'fa' ? 'ثبت نشده' : 'not recorded';
  return new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran',
  }).format(new Date(s));
}

export function applyDocumentLang(lang: Lang = getLang()): void {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
  document.body.classList.toggle('ltr', lang === 'en');
  document.body.classList.toggle('rtl', lang === 'fa');
}

export function applyStaticI18n(lang: Lang = getLang()): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n as I18nKey | undefined;
    if (!key || !(key in dict)) return;
    el.textContent = t(key, lang);
  });
  document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-i18n-placeholder]').forEach(el => {
    const key = el.dataset.i18nPlaceholder as I18nKey | undefined;
    if (!key || !(key in dict)) return;
    el.placeholder = t(key, lang);
  });
  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach(el => {
    const key = el.dataset.i18nAria as I18nKey | undefined;
    if (!key || !(key in dict)) return;
    el.setAttribute('aria-label', t(key, lang));
  });
  document.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach(el => {
    const key = el.dataset.i18nTitle as I18nKey | undefined;
    if (!key || !(key in dict)) return;
    document.title = t(key, lang);
  });
}

function updateLangSwitch(lang: Lang): void {
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach(btn => {
    const active = btn.dataset.lang === lang;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('active', active);
  });
}

export function mountLangSwitch(root?: ParentNode): void {
  const hosts = Array.from((root || document).querySelectorAll<HTMLElement>('[data-lang-switch]'));
  for (const host of hosts) {
    if (host.dataset.ready === '1') continue;
    host.dataset.ready = '1';
    host.innerHTML = `
      <span class="lang-label">${t('langSwitch')}</span>
      <button type="button" data-lang="en" aria-pressed="false">${t('langEn')}</button>
      <button type="button" data-lang="fa" aria-pressed="false">${t('langFa')}</button>
    `;
    host.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach(btn => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang as Lang));
    });
  }
  updateLangSwitch(getLang());
}

export function bootI18n(): Lang {
  const lang = getLang();
  applyDocumentLang(lang);
  mountLangSwitch();
  applyStaticI18n(lang);
  return lang;
}
