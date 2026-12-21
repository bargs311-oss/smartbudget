// SmartBudget – Service Worker: האפליקציה נפתחת גם בלי רשת.
// אסטרטגיה: קבצי האפליקציה – רשת קודם (תמיד הגרסה העדכנית), ובלי רשת – העותק השמור.
// גופנים – מהמטמון קודם. קריאות לשרת הנתונים (Apps Script) לא נשמרות כאן: יש להן עותק משלהן ב-localStorage.
const CACHE = 'sb-shell-v1';
const SHELL = [
    './', 'index.html', 'work.html', 'sb.css?v=1', 'cloud.js?v=3', 'payroll.js?v=3', 'sb-ui.js?v=2',
    'manifest.json', 'manifest-work.json', 'icon-192.png', 'clock-icon-192.png', 'favicon.png', 'clock-favicon.png'
];

self.addEventListener('install', e => {
    e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
    e.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

function isFont(url) { return url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'; }

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);

    if (isFont(url) || url.hostname === 'cdn.jsdelivr.net') {
        e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
            if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
            return res;
        })));
        return;
    }
    if (url.origin !== self.location.origin) return; // Apps Script ועוד – ישר לרשת

    e.respondWith(fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
    }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' })
        .then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined))
        .then(hit => hit || new Response('', { status: 504, statusText: 'offline' }))));
});
