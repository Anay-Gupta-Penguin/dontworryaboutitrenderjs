const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const DB_FILE = path.join(__dirname, "users.json");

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
  if (!user || !pass) {
    return res.status(400).json({ ok: false, error: "Username and password required." });
  }

  const users = readUsers();
  if (users[user]) {
    return res.status(409).json({ ok: false, error: "Username taken." });
  }

  users[user] = {
    pass: hashPass(pass),
    lightMode: false,
    bookmarks: [
      { title: "Wikipedia", url: "https://en.m.wikipedia.org" },
      { title: "DuckDuckGo", url: "https://html.duckduckgo.com/html/" },
      { title: "Archive.org", url: "https://archive.org" },
      { title: "Hacker News", url: "https://news.ycombinator.com" }
    ]
  };
  writeUsers(users);
  res.json({ ok: true, user, lightMode: false, bookmarks: users[user].bookmarks });
});

app.post("/api/signin", (req, res) => {
  const user = cleanUser(req.body.username);
  const pass = req.body.password;
  if (!user || !pass) {
    return res.status(400).json({ ok: false, error: "Username and password required." });
  }

  const users = readUsers();
  const record = users[user];
  if (!record) {
    return res.status(404).json({ ok: false, error: "Account does not exist." });
  }
  if (record.pass !== hashPass(pass)) {
    return res.status(401).json({ ok: false, error: "Wrong password." });
  }

  res.json({
    ok: true,
    user,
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

// --- Fast Ad-Blocking Web Proxy ---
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
  res.send("Mini Browser Proxy & Ad Blocker Running");
});

app.get("/browse", async (req, res) => {
  const targetUrl = req.query.url;
  const blockAds = req.query.shield !== "0";
  if (!targetUrl) return res.status(400).send("Missing ?url=");

  if (blockAds && AD_DOMAINS.some(d => targetUrl.toLowerCase().includes(d))) {
    return res.status(204).send("");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9"
      }
    });
    clearTimeout(timeout);

    const contentType = response.headers.get("content-type") || "text/html";
    res.setHeader("Content-Type", contentType);
    res.removeHeader("X-Frame-Options");
    res.removeHeader("Content-Security-Policy");

    if (contentType.includes("text/html")) {
      let html = await response.text();
      const finalUrl = response.url || targetUrl;

      let adBlockPayload = "";
      if (blockAds) {
        // Strip external ad & analytics scripts before sending HTML to phone
        html = html.replace(
          /<script[^>]+src=["'][^"']*(doubleclick|googlesyndication|googleadservices|googletagmanager|google-analytics|adnxs|criteo|taboola|outbrain|pubmatic|amazon-adsystem|mgid|moatads|scorecardresearch)[^"']*["'][^>]*><\/script>/gi,
          ""
        );

        // Zero-CPU CSS hiding + lightweight MutationObserver instead of polling setInterval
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
          <script>
            window.open = function() { return null; };
            new MutationObserver(function(muts) {
              for (var i = 0; i < muts.length; i++) {
                var nodes = muts[i].addedNodes;
                for (var j = 0; j < nodes.length; j++) {
                  var el = nodes[j];
                  if (el.nodeType === 1 && el.matches && el.matches('ins.adsbygoogle,[id*="google_ads"],[id*="div-gpt-ad"],.taboola,.OUTBRAIN')) {
                    el.remove();
                  }
                }
              }
            }).observe(document.documentElement, { childList: true, subtree: true });
          </script>
        `;
      }

      const inject = `<base href="${finalUrl}">${adBlockPayload}`;
      html = html.includes("<head>")
        ? html.replace("<head>", `<head>${inject}`)
        : inject + html;

      return res.send(html);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    res.send(buffer);
  } catch (err) {
    clearTimeout(timeout);
    res.status(504).send("Page took too long or failed to load: " + err.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Proxy running on port " + PORT));
