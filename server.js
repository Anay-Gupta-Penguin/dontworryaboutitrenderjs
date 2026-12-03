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
app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true, limit: "4mb" }));
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// --- Per-Worker In-Memory LRU Asset Cache (Total ~2 GB across workers) ---
const MAX_CACHE_BYTES = Math.floor((2 * 1024 * 1024 * 1024) / Math.max(1, numCPUs));
const CACHE_TTL_MS = 10 * 60 * 1000;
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
  assetCache.delete(key);
  assetCache.set(key, entry);
  return entry;
}

function setCached(key, buffer, contentType) {
  const size = buffer.length;
  if (size > 20 * 1024 * 1024) return;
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
      { title: "Wikipedia", url: "https://wikipedia.org" },
      { title: "DuckDuckGo", url: "https://duckduckgo.com" },
      { title: "Archive.org", url: "https://archive.org" },
      { title: "Hacker News", url: "https://ycombinator.com" }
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
// --- Live Web Search API (DuckDuckGo Web Index -> Clean Utopia JSON) ---
app.get("/api/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.status(400).json({ ok: false, results: [] });

  const cacheKey = "search:" + q.toLowerCase();
  const hit = getCached(cacheKey);
  if (hit) {
    res.setHeader("Content-Type", "application/json");
    return res.send(hit.buffer);
  }

  try {
    const ddgRes = await fetch("https://duckduckgo.com", {
      method: "POST",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept-Language": "en-US,en;q=0.9"
      },
      body: new URLSearchParams({ q }).toString()
    });

    const html = await ddgRes.text();
    const results = [];
    const blocks = html.split(/class="result\s+results_links/i).slice(1);

    const decodeEntities = (str) =>
      String(str || "")
        .replace(/<[^>]*>/g, "")
        .replace(/&quot;/g, '"')
        .replace(/&#039;|&#39;|&apos;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ")
        .trim();

    for (const block of blocks) {
      const linkMatch = block.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      const snipMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/i) ||
                        block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/div>/i);

      if (!linkMatch) continue;
      let rawHref = linkMatch[1];
      if (rawHref.includes("uddg=")) {
        try {
          const parsed = new URL(rawHref, "https://duckduckgo.com");
          rawHref = decodeURIComponent(parsed.searchParams.get("uddg") || rawHref);
        } catch (e) {}
      }
      if (!rawHref.startsWith("http") || rawHref.includes("://duckduckgo.com")) continue;

      results.push({
        title: decodeEntities(linkMatch[2]),
        url: rawHref,
        snippet: decodeEntities(snipMatch ? snipMatch[1] : "")
      });
      if (results.length >= 15) break;
    }

    const payload = Buffer.from(JSON.stringify({ ok: true, results }), "utf8");
    setCached(cacheKey, payload, "application/json");
    res.setHeader("Content-Type", "application/json");
    res.send(payload);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message, results: [] });
  }
});

// --- Multi-Core RAM-Cached Proxy with Sitelock Bypass & Full Web Support ---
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
  "google-analytics.com",
  "privacy-mgmt.com",
  "adsrvr.org",
  "timeprince.com",
  "succeedscene.com"
];

function isBlockedAd(urlStr) {
  const lower = String(urlStr || "").toLowerCase();
  return AD_DOMAINS.some(d => lower.includes(d));
}

function resolveAndProxy(rawUrl, baseUrl, proxyPrefix, proxyHost) {
  if (!rawUrl) return rawUrl;
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("javascript:") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:") ||
    trimmed.startsWith("#") ||
    trimmed.includes("/browse?url=") ||
    trimmed.includes("/browse?shield=")
  ) {
    return rawUrl;
  }
  try {
    const abs = new URL(trimmed, baseUrl).href;
    if (proxyHost && abs.includes(proxyHost)) return rawUrl;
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

  if (blockAds && isBlockedAd(targetUrl)) {
    return res.status(200).set("Content-Type", "application/javascript").send("/* blocked */");
  }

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
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const parsedTarget = new URL(targetUrl);
    let spoofReferer = parsedTarget.origin + "/";
    if (parsedTarget.hostname.includes("crazygames.com")) {
      spoofReferer = "https://crazygames.com";
    }

    const fetchOptions = {
      method: req.method,
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": req.headers["accept"] || "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": spoofReferer,
        "Origin": new URL(spoofReferer).origin
      }
    };

    if (req.method !== "GET" && req.method !== "HEAD") {
      const ct = req.headers["content-type"] || "";
      if (ct.includes("application/json") && req.body) {
        fetchOptions.headers["Content-Type"] = "application/json";
        fetchOptions.body = JSON.stringify(req.body);
      } else if (req.body && typeof req.body === "object" && Object.keys(req.body).length > 0) {
        fetchOptions.headers["Content-Type"] = "application/x-www-form-urlencoded";
        fetchOptions.body = new URLSearchParams(req.body).toString();
      }
    }

    const response = await fetch(targetUrl, fetchOptions);
    clearTimeout(timeout);

    const contentType = response.headers.get("content-type") || "text/html";
    res.setHeader("Content-Type", contentType);
    res.removeHeader("X-Frame-Options");
    res.removeHeader("Content-Security-Policy");
    res.removeHeader("Cross-Origin-Embedder-Policy");
    res.removeHeader("Cross-Origin-Opener-Policy");

    const finalUrl = response.url || targetUrl;
    const parsedOrigin = new URL(finalUrl).origin;
    const proxyHost = req.get("host");
    const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
    const proxyPrefix = `${proto}://${proxyHost}/browse?shield=${blockAds ? "1" : "0"}&url=`;

    if (contentType.includes("text/html")) {
      let html = await response.text();

      // Strip <base> tags so relative paths don't break when history.replaceState runs
      html = html.replace(/<base[^>]*>/gi, "");

      let adBlockPayload = "";
      if (blockAds) {
        html = html.replace(
          /<(?:script|link)[^>]+(?:src|href)=["'][^"']*(doubleclick|googlesyndication|googleadservices|googletagmanager|google-analytics|adnxs|criteo|taboola|outbrain|pubmatic|amazon-adsystem|mgid|moatads|scorecardresearch|privacy-mgmt|adsrvr|timeprince|succeedscene)[^"']*["'][^>]*>(?:<\/script>)?/gi,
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

      html = html.replace(
        /(<(?:script|link|img|source|iframe|video|audio)\b[^>]*?\b(?:src|href)=["'])([^"']+)(["'])/gi,
        (match, prefix, urlVal, quote) => {
          return prefix + resolveAndProxy(urlVal, finalUrl, proxyPrefix, proxyHost) + quote;
        }
      );
      const runtimeShim = `
        ${adBlockPayload}
        <script>
          (function() {
            var PROXY = ${JSON.stringify(proxyPrefix)};
            var ORIG_URL = ${JSON.stringify(finalUrl)};
            var ORIG_ORIGIN = ${JSON.stringify(parsedOrigin)};
            var SPOOF_REF = ${JSON.stringify(spoofReferer)};
            var PROXY_HOST = ${JSON.stringify(proxyHost)};

            // Store the active target origin so fallback routing works after path spoofing
            try {
              document.cookie = "__nova_target=" + encodeURIComponent(ORIG_ORIGIN) + "; path=/; SameSite=None; Secure";
            } catch (e) {}

            function notifyParent() {
              try {
                if (window.parent && window.parent !== window) {
                  window.parent.postMessage({
                    type: "nova-nav",
                    url: ORIG_URL,
                    title: document.title || ORIG_URL
                  }, "*");
                }
              } catch (e) {}
            }
            window.addEventListener("DOMContentLoaded", notifyParent);
            window.addEventListener("load", notifyParent);
            setTimeout(notifyParent, 400);

            try {
              Object.defineProperty(document, "referrer", {
                get: function() { return SPOOF_REF; }
              });
            } catch (e) {}

            window.open = function(u) {
              if (u) location.href = toProxy(u);
              return null;
            };

            function toProxy(u) {
              try {
                if (!u || typeof u !== "string") return u;
                if (u.startsWith("data:") || u.startsWith("blob:") || u.startsWith("javascript:") || u.startsWith("#")) return u;
                if (u.includes("/browse?url=") || u.includes("/browse?shield=")) return u;
                var abs = new URL(u, ORIG_URL).href;
                if (PROXY_HOST && abs.includes(PROXY_HOST)) return u;
                if (abs.startsWith("http://") || abs.startsWith("https://")) {
                  return PROXY + encodeURIComponent(abs);
                }
              } catch (e) {}
              return u;
            }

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
              try { Object.defineProperty(window, "localStorage", { value: fakeStorage }); } catch (err) {}
              try { Object.defineProperty(window, "sessionStorage", { value: fakeStorage }); } catch (err) {}
            }

            if (navigator.serviceWorker) {
              try {
                navigator.serviceWorker.register = function() {
                  return Promise.resolve({ scope: "/" });
                };
              } catch (e) {}
            }

            var origPush = history.pushState;
            var origReplace = history.replaceState;

            // Spoof initial pathname so SPA routers (Next.js/React) see "/" instead of "/browse"
            try {
              var parsedOrig = new URL(ORIG_URL);
              var targetPath = parsedOrig.pathname + parsedOrig.search + parsedOrig.hash;
              origReplace.call(history, history.state, "", targetPath);
            } catch (e) {}

            function handleStateChange(origFn, state, title, url) {
              if (!url) return origFn.call(history, state, title, url);
              try {
                var abs = new URL(String(url), ORIG_URL).href;
                ORIG_URL = abs;
                var nextParsed = new URL(abs);
                document.cookie = "__nova_target=" + encodeURIComponent(nextParsed.origin) + "; path=/; SameSite=None; Secure";
                notifyParent();
                return origFn.call(history, state, title, nextParsed.pathname + nextParsed.search + nextParsed.hash);
              } catch (e) {
                return origFn.call(history, state, title, url);
              }
            }

            history.pushState = function(state, title, url) {
              try {
                return handleStateChange(origPush, state, title, url);
              } catch (e) {}
            };
            history.replaceState = function(state, title, url) {
              try {
                return handleStateChange(origReplace, state, title, url);
              } catch (e) {}
            };

            var origCreate = document.createElement;
            document.createElement = function(tag) {
              var el = origCreate.call(document, tag);
              var lower = String(tag).toLowerCase();
              if (lower === "script" || lower === "link" || lower === "img" || lower === "iframe") {
                var proto =
                  lower === "link" ? HTMLLinkElement.prototype :
                  lower === "script" ? HTMLScriptElement.prototype :
                  lower === "iframe" ? HTMLIFrameElement.prototype : HTMLImageElement.prototype;
                var prop = lower === "link" ? "href" : "src";
                var desc = Object.getOwnPropertyDescriptor(proto, prop);
                if (desc && desc.set) {
                  Object.defineProperty(el, prop, {
                    get: desc.get,
                    set: function(val) {
                      desc.set.call(this, toProxy(val));
                    }
                  });
                }
              }
              return el;
            };

            var origFetch = window.fetch;
            window.fetch = function(input, init) {
              if (typeof input === "string") {
                input = toProxy(input);
              } else if (input && input.url) {
                input = new Request(toProxy(input.url), input);
              }
              return origFetch.call(this, input, init);
            };

            var origOpen = XMLHttpRequest.prototype.open;
            XMLHttpRequest.prototype.open = function(method, url) {
              arguments[1] = toProxy(url);
              return origOpen.apply(this, arguments);
            };

            document.addEventListener("click", function(e) {
              var a = e.target.closest("a[href]");
              if (!a) return;
              var rawHref = a.getAttribute("href");
              if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("javascript:")) return;
              e.preventDefault();
              var abs = new URL(rawHref, ORIG_URL).href;
              location.href = (abs.includes("/browse?url=") || abs.includes("/browse?shield=")) ? abs : PROXY + encodeURIComponent(abs);
            }, true);

            document.addEventListener("submit", function(e) {
              var form = e.target;
              if (!form) return;
              var rawAction = form.getAttribute("action") || ORIG_URL;
              if (rawAction.includes("/browse?url=") || rawAction.includes("/browse?shield=")) return;
              e.preventDefault();
              var absAction = new URL(rawAction, ORIG_URL).href;
              var method = (form.method || "GET").toUpperCase();
              var fd = new FormData(form);
              if (method === "GET") {
                var params = new URLSearchParams(fd).toString();
                var target = absAction + (absAction.includes("?") ? "&" : "?") + params;
                location.href = PROXY + encodeURIComponent(target);
              } else {
                form.action = PROXY + encodeURIComponent(absAction);
                form.submit();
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

    if (contentType.includes("text/css")) {
      let css = await response.text();
      css = css.replace(/url\((['"]?)([^'")]+)\1\)/gi, (m, q, u) => {
        return `url(${q}${resolveAndProxy(u, finalUrl, proxyPrefix, proxyHost)}${q})`;
      });
      const cssBuf = Buffer.from(css, "utf8");
      if (req.method === "GET") setCached(cacheKey, cssBuf, contentType);
      return res.send(cssBuf);
    }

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

// --- Fallback Catch-All for Unproxied SPA Assets & API Calls ---
app.use((req, res) => {
  const ref = req.headers["referer"] || "";
  const match = ref.match(/[?&]url=([^&]+)/);
  if (match) {
    try {
      const origin = new URL(decodeURIComponent(match[1])).origin;
      const forwardUrl = origin + req.originalUrl;
      return res.redirect(307, `/browse?url=${encodeURIComponent(forwardUrl)}`);
    } catch (e) {}
  }

  const cookieHeader = req.headers["cookie"] || "";
  const cookieMatch = cookieHeader.match(/(?:^|;\s*)__nova_target=([^;]+)/);
  if (cookieMatch) {
    try {
      const origin = decodeURIComponent(cookieMatch[1]);
      if (origin.startsWith("http")) {
        const forwardUrl = origin + req.originalUrl;
        return res.redirect(307, `/browse?url=${encodeURIComponent(forwardUrl)}`);
      }
    } catch (e) {}
  }

  res.status(404).send("Not found");
});

const PORT = process.env.PORT || 3010;
app.listen(PORT, () => console.log(`Worker ${process.pid} listening on port ${PORT}`));
