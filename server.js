const cluster = require("cluster");
const os = require("os");
const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");

const numCPUs = os.cpus().length;

if (cluster.isPrimary) {
  console.log(`Nova Utopia Primary PID ${process.pid} spawning ${numCPUs} Ampere worker cores...`);
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }
  cluster.on("exit", (worker) => {
    console.log(`Worker ${worker.process.pid} died, respawning...`);
    cluster.fork();
  });
  return;
}

const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const DB_FILE = path.join(__dirname, "users.json");

app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// --- Per-Worker In-Memory LRU Asset Cache (Total ~2 GB across workers) ---
const MAX_CACHE_BYTES = Math.floor((2 * 1024 * 1024 * 1024) / Math.max(1, numCPUs));
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const assetCache = new Map();
let currentCacheBytes = 0;

function getCached(key) {
  const entry = assetCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    currentCacheBytes -= entry.size;
    assetCache.delete(key);
    return null;
  }
  // Refresh LRU order
  assetCache.delete(key);
  assetCache.set(key, entry);
  return entry;
}

function setCached(key, buffer, contentType) {
  const size = buffer.length;
  if (size > 15 * 1024 * 1024) return; // Skip single files > 15MB
  while (currentCacheBytes + size > MAX_CACHE_BYTES && assetCache.size > 0) {
    const oldestKey = assetCache.keys().next().value;
    const oldest = assetCache.get(oldestKey);
    currentCacheBytes -= oldest.size;
    assetCache.delete(oldestKey);
  }
  assetCache.set(key, {
    buffer,
    contentType,
    size,
    expires: Date.now() + CACHE_TTL_MS
  });
  currentCacheBytes += size;
}

// --- Server-Side User & Bookmark Storage (Atomic Writes) ---
function readUsers() {
  try {
    if (!fs.existsSync(DB_FILE)) return {};
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch (e) {
    return {};
  }
}

function writeUsers(data) {
  const tmp = DB_FILE + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function hashPass(pass) {
  return crypto.createHash("sha256").update(String(pass)).digest("hex");
}

function cleanUser(raw) {
  return String(raw || "").trim().toLowerCase().replace(/\s+/g, "");
}

app.post("/api/signup", (req, res) => {
  const user = cleanUser(req.body.username);
  const pass = req.body.password;
  if (!user || !pass) return res.status(400).json({ ok: false, error: "Username and password required." });

  const users = readUsers();
  if (users[user]) return res.status(409).json({ ok: false, error: "Username taken." });

  const hashed = hashPass(pass);
  users[user] = {
    pass: hashed,
    lightMode: false,
    bookmarks: [
      { title: "Wikipedia", url: "https://en.m.wikipedia.org" },
      { title: "DuckDuckGo", url: "https://html.duckduckgo.com/html/" },
      { title: "Archive.org", url: "https://archive.org" },
      { title: "Hacker News", url: "https://news.ycombinator.com" }
    ]
  };
  writeUsers(users);
  res.json({ ok: true, user, token: hashed, lightMode: false, bookmarks: users[user].bookmarks });
});

app.post("/api/signin", (req, res) => {
  const user = cleanUser(req.body.username);
  const pass = req.body.password;
  if (!user || !pass) return res.status(400).json({ ok: false, error: "Username and password required." });

  const users = readUsers();
  const record = users[user];
  if (!record) return res.status(404).json({ ok: false, error: "Account does not exist." });
  if (record.pass !== hashPass(pass)) return res.status(401).json({ ok: false, error: "Wrong password." });

  res.json({
    ok: true,
    user,
    token: record.pass,
    lightMode: !!record.lightMode,
    bookmarks: record.bookmarks || []
  });
});

app.post("/api/session", (req, res) => {
  const user = cleanUser(req.body.username);
  const token = String(req.body.token || "");
  if (!user || !token) return res.status(400).json({ ok: false });

  const users = readUsers();
  const record = users[user];
  if (!record || record.pass !== token) return res.status(401).json({ ok: false });

  res.json({
    ok: true,
    user,
    token: record.pass,
    lightMode: !!record.lightMode,
    bookmarks: record.bookmarks || []
  });
});

app.post("/api/sync", (req, res) => {
  const user = cleanUser(req.body.username);
  if (!user || user === "guest") return res.json({ ok: true });

  const users = readUsers();
  if (!users[user]) return res.status(404).json({ ok: false });

  if (Array.isArray(req.body.bookmarks)) users[user].bookmarks = req.body.bookmarks;
  if (typeof req.body.lightMode === "boolean") users[user].lightMode = req.body.lightMode;
  writeUsers(users);
  res.json({ ok: true });
});

// --- Multi-Core RAM-Cached Ad-Blocking Proxy with Full Asset Rewriting ---
const AD_DOMAINS = [
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "adnxs.com",
  "criteo.com",
  "taboola.com",
  "outbrain.com",
  "pubmatic.com",
  "rubiconproject.com",
  "amazon-adsystem.com",
  "mgid.com",
  "moatads.com",
  "scorecardresearch.com",
  "googletagmanager.com",
  "google-analytics.com"
];

function resolveAndProxy(rawUrl, baseUrl, proxyPrefix) {
  if (!rawUrl) return rawUrl;
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("javascript:") ||
    trimmed.startsWith("#") ||
    trimmed.includes("/browse?url=")
  ) {
    return rawUrl;
  }
  try {
    const abs = new URL(trimmed, baseUrl).href;
    if (abs.startsWith("http://") || abs.startsWith("https://")) {
      return proxyPrefix + encodeURIComponent(abs);
    }
  } catch (e) {}
  return rawUrl;
}

app.get("/", (req, res) => {
  res.send(`Nova Utopia Cluster Worker ${process.pid} Ready (RAM Cache: ${(currentCacheBytes / 1024 / 1024).toFixed(1)} MB)`);
});

app.all("/browse", async (req, res) => {
  const targetUrl = req.query.url;
  const blockAds = req.query.shield !== "0";
  if (!targetUrl) return res.status(400).send("Missing ?url=");

  if (blockAds && AD_DOMAINS.some(d => targetUrl.toLowerCase().includes(d))) {
    return res.status(204).send("");
  }

  // Serve cached GET assets directly from RAM in <5ms
  const cacheKey = `${blockAds ? "1" : "0"}:${targetUrl}`;
  if (req.method === "GET") {
    const hit = getCached(cacheKey);
    if (hit) {
      res.setHeader("Content-Type", hit.contentType);
      res.setHeader("X-Nova-Cache", "HIT");
      return res.send(hit.buffer);
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const fetchOptions = {
      method: req.method,
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36",
        "Accept": req.headers["accept"] || "*/*",
        "Accept-Language": "en-US,en;q=0.9"
      }
    };

    if (req.method !== "GET" && req.method !== "HEAD" && req.body && Object.keys(req.body).length > 0) {
      fetchOptions.headers["Content-Type"] = req.headers["content-type"] || "application/json";
      fetchOptions.body = JSON.stringify(req.body);
    }

    const response = await fetch(targetUrl, fetchOptions);
    clearTimeout(timeout);

    const contentType = response.headers.get("content-type") || "text/html";
    res.setHeader("Content-Type", contentType);
    res.removeHeader("X-Frame-Options");
    res.removeHeader("Content-Security-Policy");

    const finalUrl = response.url || targetUrl;
    const parsedOrigin = new URL(finalUrl).origin;
    const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
    const proxyPrefix = `${proto}://${req.get("host")}/browse?shield=${blockAds ? "1" : "0"}&url=`;

    if (contentType.includes("text/html")) {
      let html = await response.text();

      let adBlockPayload = "";
      if (blockAds) {
        html = html.replace(
          /<script[^>]+src=["'][^"']*(doubleclick|googlesyndication|googleadservices|googletagmanager|google-analytics|adnxs|criteo|taboola|outbrain|pubmatic|amazon-adsystem|mgid|moatads|scorecardresearch)[^"']*["'][^>]*><\/script>/gi,
          ""
        );

        adBlockPayload = `
          <style>
            iframe[src*="ads"],iframe[src*="doubleclick"],iframe[src*="googlesyndication"],
            iframe[src*="taboola"],iframe[src*="outbrain"],iframe[src*="criteo"],
            [id*="google_ads"],[id*="div-gpt-ad"],[id*="ad-slot"],[id*="sticky-ad"],
            [class*="adsbygoogle"],[class*="ad-container"],[class*="ad-wrapper"],
            [data-ad],[data-google-query-id],ins.adsbygoogle,.taboola,.OUTBRAIN {
              display: none !important;
              height: 0 !important;
              width: 0 !important;
              pointer-events: none !important;
            }
          </style>
        `;
      }

      // Rewrite <script src>, <link href>, and <img src> so Next.js/React bundles load same-origin from RAM cache
      html = html.replace(
        /(<(?:script|link|img|source)\b[^>]*?\b(?:src|href)=["'])([^"']+)(["'])/gi,
        (match, prefix, urlVal, quote) => {
          return prefix + resolveAndProxy(urlVal, finalUrl, proxyPrefix) + quote;
        }
      );

      const runtimeShim = `
        <base href="${finalUrl}">
        ${adBlockPayload}
        <script>
          (function() {
            // 1. Safe in-memory storage fallback so React/Next.js never crashes
            try {
              var test = window.localStorage.length;
            } catch (e) {
              var mem = {};
              var fakeStorage = {
                getItem: function(k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
                setItem: function(k, v) { mem[k] = String(v); },
                removeItem: function(k) { delete mem[k]; },
                clear: function() { mem = {}; }
              };
              Object.defineProperty(window, "localStorage", { value: fakeStorage });
              Object.defineProperty(window, "sessionStorage", { value: fakeStorage });
            }

            var PROXY = ${JSON.stringify(proxyPrefix)};
            var ORIG_ORIGIN = ${JSON.stringify(parsedOrigin)};
            window.open = function() { return null; };

            function toProxy(u) {
              try {
                if (!u || typeof u !== "string") return u;
                if (u.startsWith("data:") || u.startsWith("blob:") || u.startsWith("javascript:")) return u;
                var abs = new URL(u, ORIG_ORIGIN).href;
                if (abs.startsWith("http") && !abs.includes("/browse?url=")) {
                  return PROXY + encodeURIComponent(abs);
                }
              } catch (e) {}
              return u;
            }

            // 2. Intercept dynamic <script> & <link> tags created by Next.js/Webpack routers
            var origCreate = document.createElement;
            document.createElement = function(tag) {
              var el = origCreate.call(document, tag);
              var lower = String(tag).toLowerCase();
              if (lower === "script" || lower === "link" || lower === "img") {
                var desc = Object.getOwnPropertyDescriptor(
                  lower === "link" ? HTMLLinkElement.prototype :
                  lower === "script" ? HTMLScriptElement.prototype : HTMLImageElement.prototype,
                  lower === "link" ? "href" : "src"
                );
                if (desc && desc.set) {
                  Object.defineProperty(el, lower === "link" ? "href" : "src", {
                    get: desc.get,
                    set: function(val) { desc.set.call(this, toProxy(val)); }
                  });
                }
              }
              return el;
            };

            // 3. Route SPA fetch() calls through RAM-cached proxy
            var origFetch = window.fetch;
            window.fetch = function(input, init) {
              if (typeof input === "string") {
                input = toProxy(input);
              } else if (input && input.url) {
                input = new Request(toProxy(input.url), input);
              }
              return origFetch.call(this, input, init);
            };

            // 4. Route XHR calls through RAM-cached proxy
            var origOpen = XMLHttpRequest.prototype.open;
            XMLHttpRequest.prototype.open = function(method, url) {
              arguments[1] = toProxy(url);
              return origOpen.apply(this, arguments);
            };

            // 5. Keep clicked links inside proxy
            document.addEventListener("click", function(e) {
              var a = e.target.closest("a[href]");
              if (!a) return;
              var href = a.href;
              if (href && (href.startsWith("http://") || href.startsWith("https://")) && !href.includes("/browse?url=")) {
                e.preventDefault();
                location.href = PROXY + encodeURIComponent(href);
              }
            }, true);
          })();
        </script>
      `;

      html = html.includes("<head>")
        ? html.replace("<head>", `<head>${runtimeShim}`)
        : runtimeShim + html;

      return res.send(html);
    }

    // Rewrite relative url(...) inside CSS files so fonts & background images stay proxied
    if (contentType.includes("text/css")) {
      let css = await response.text();
      css = css.replace(/url\((['"]?)([^'")]+)\1\)/gi, (m, q, u) => {
        return `url(${q}${resolveAndProxy(u, finalUrl, proxyPrefix)}${q})`;
      });
      const cssBuf = Buffer.from(css, "utf8");
      if (req.method === "GET") setCached(cacheKey, cssBuf, contentType);
      return res.send(cssBuf);
    }

    // Cache binary/JS/JSON assets in RAM and serve immediately
    const buffer = Buffer.from(await response.arrayBuffer());
    if (req.method === "GET" && response.ok) {
      setCached(cacheKey, buffer, contentType);
    }
    res.setHeader("X-Nova-Cache", "MISS");
    res.send(buffer);
  } catch (err) {
    clearTimeout(timeout);
    res.status(504).send("Page timed out or failed: " + err.message);
  }
});

const PORT = process.env.PORT || 3010;
app.listen(PORT, () => console.log(`Worker ${process.pid} listening on port ${PORT}`));
