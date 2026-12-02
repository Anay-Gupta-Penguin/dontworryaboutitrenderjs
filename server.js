const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");

const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Readable } = require("stream");

const app = express();
const DB_FILE = path.join(__dirname, "users.json");

app.set("trust proxy", 1);
app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// --- Server-Side User & Bookmark Storage ---
function readUsers() {
  try {
    if (!fs.existsSync(DB_FILE)) return {};
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch (e) {
    return {};
  }
}

function writeUsers(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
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

// --- Fast IPv4 Streaming Ad-Blocking Proxy with Storage Shim & SPA Fetch/XHR Interception ---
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

app.get("/", (req, res) => {
  res.send("Nova Utopia Proxy Ready");
});

app.all("/browse", async (req, res) => {
  const targetUrl = req.query.url;
  const blockAds = req.query.shield !== "0";
  if (!targetUrl) return res.status(400).send("Missing ?url=");

  if (blockAds && AD_DOMAINS.some(d => targetUrl.toLowerCase().includes(d))) {
    return res.status(204).send("");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const fetchOptions = {
      method: req.method,
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36",
        "Accept": req.headers["accept"] || "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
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

    if (contentType.includes("text/html")) {
      let html = await response.text();
      const finalUrl = response.url || targetUrl;
      const parsedOrigin = new URL(finalUrl).origin;
      const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
      const proxyPrefix = `${proto}://${req.get("host")}/browse?shield=${blockAds ? "1" : "0"}&url=`;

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

      const linkInterceptor = `
        <base href="${finalUrl}">
        ${adBlockPayload}
        <script>
          (function() {
            // Prevent React/Next.js crashes when storage is restricted in iframes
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

            // Route SPA background fetch() API calls through proxy to bypass CORS
            var origFetch = window.fetch;
            window.fetch = function(input, init) {
              if (typeof input === "string") {
                input = toProxy(input);
              } else if (input && input.url) {
                input = new Request(toProxy(input.url), input);
              }
              return origFetch.call(this, input, init);
            };

            // Route XMLHttpRequest calls through proxy
            var origOpen = XMLHttpRequest.prototype.open;
            XMLHttpRequest.prototype.open = function(method, url) {
              arguments[1] = toProxy(url);
              return origOpen.apply(this, arguments);
            };

            // Keep clicked links inside proxy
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
        ? html.replace("<head>", `<head>${linkInterceptor}`)
        : linkInterceptor + html;

      return res.send(html);
    }

    // Stream images, CSS, JSON, and fonts immediately without buffering
    if (response.body) {
      Readable.fromWeb(response.body).pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    clearTimeout(timeout);
    res.status(504).send("Page timed out or failed: " + err.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Proxy running on port " + PORT));
