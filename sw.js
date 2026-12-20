/* 한 번 받은 페이지·지도·글꼴을 기기에 저장해 두고, 인터넷이 없을 때도 열리게 합니다. (tools/build_deploy.py 가 deploy/ 로 복사)
   - 페이지: 저장본을 바로 엽니다. 주소에 ?v=새버전 이 붙어 오면(페이지가 version.txt 를 보고 붙입니다) 새로 받아 저장본을 바꿉니다.
   - 지도 조각·글리프·글꼴·지도 라이브러리: 저장본 우선.  지도 스타일·타일 목록: 인터넷 우선, 안 되면 저장본.
   - 사진 묶음(p-….bin 장소·맛집, g-….bin 구간 안내): 저장본 우선.
   - version.txt, 끼니 동기화(Firebase), 걷는 길(OSRM), 큰 사진은 건드리지 않습니다. */
const C = 'trip-v1', PAGE = new URL('__page', self.registration.scope).href, VER = new URL('__ver', self.registration.scope).href;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const timed = (url, opt, ms) => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms); return fetch(url, Object.assign({signal: ac.signal}, opt)).finally(() => clearTimeout(t)); };
async function page(req){ const v = new URL(req.url).searchParams.get('v'), c = await caches.open(C);
  const hit = await c.match(PAGE), hv = await c.match(VER), have = hv ? await hv.text() : null;
  if(hit && (!v || v === have)) return hit;
  try{ const r = await fetch(req.url, {cache: 'reload'});
    if(r.ok){ await c.put(PAGE, r.clone()); await c.put(VER, new Response(v || '')); } return r; }
  catch(e){ if(hit) return hit; throw e; } }
/* 사진 묶음(p-<해시>.bin, g-<해시>.bin): 내용이 바뀌면 이름이 바뀌므로 저장본을 그대로 쓰고, 새 이름을 저장할 때 같은 종류의 예전 것은 지웁니다 */
async function photos(url){ const c = await caches.open(C), hit = await c.match(url); if(hit) return hit;
  const r = await fetch(url); if(r.ok){ await c.put(url, r.clone()); const pre = /\/([pg])-[0-9a-f]+\.bin$/.exec(new URL(url).pathname)[1]; (await c.keys()).forEach(k => { if(new RegExp('/' + pre + '-[0-9a-f]+\.bin$').test(new URL(k.url).pathname) && k.url !== url) c.delete(k); }); } return r; }
async function cacheFirst(url, opt){ const c = await caches.open(C), hit = await c.match(url); if(hit) return hit;
  const r = await fetch(url, opt); if(r.ok) c.put(url, r.clone()); return r; }
async function netFirst(url, opt){ const c = await caches.open(C);
  try{ const r = await timed(url, opt, 5000); if(r.ok) c.put(url, r.clone()); return r; }
  catch(e){ const hit = await c.match(url); if(hit) return hit; throw e; } }
self.addEventListener('fetch', e => { const r = e.request; if(r.method !== 'GET') return; const u = new URL(r.url), cors = {mode: 'cors', credentials: 'omit'};
  if(u.origin === location.origin){ if(/(version\.txt|sw\.js)$/.test(u.pathname)) return;
    if(/\/[pg]-[0-9a-f]+\.bin$/.test(u.pathname)) return e.respondWith(photos(r.url));
    return e.respondWith(r.mode === 'navigate' ? page(r) : netFirst(r.url, {})); }
  if(u.host === 'tiles.openfreemap.org') return e.respondWith(/\.(pbf|png|webp|jpg)$/.test(u.pathname) ? cacheFirst(r.url, cors) : netFirst(r.url, cors));
  if(u.host === 'unpkg.com' || u.host === 'cdn.jsdelivr.net') return e.respondWith(cacheFirst(r.url, cors)); });
