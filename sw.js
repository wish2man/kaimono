// かいもの帳 PWA の Service Worker。
// 役割は「インストール可能にする」ことと「外枠（このフォルダのファイル）を手元に置いて起動を速くする」こと。
// 買い物リスト本体（Apps Script 側）の通信には一切手を出さない。
// ファイルを更新したら VERSION を上げる（古いキャッシュが消えて新しい外枠に入れ替わる）。
const VERSION = "kaimono-shell-v5";
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  // 別オリジン（script.google.com など）は素通し
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // ページ本体（外枠）は手元のキャッシュを即座に出し、更新確認は裏で行う（次に開いたときに反映）。
  // 以前は毎回 GitHub に「更新はあるか」を聞いて、返事が来るまで本体（Apps Script）の読み込みを
  // 始められなかった。外枠はめったに変わらないので、その待ち時間ぶん起動が遅くなっていた。
  // GitHub Pages は10分キャッシュさせるので、裏の確認は no-cache でサーバーに聞く。
  if (req.mode === "navigate") {
    e.respondWith(
      caches.open(VERSION).then((c) =>
        c.match("index.html").then((hit) => {
          const refresh = fetch(req, { cache: "no-cache" })
            .then((res) => { if (res.ok) c.put("index.html", res.clone()); return res; });
          if (hit) { e.waitUntil(refresh.catch(() => {})); return hit; }
          return refresh.catch(() => caches.match("index.html"));
        })
      )
    );
    return;
  }
  // アイコン等はキャッシュ優先
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
