const cluster = require("cluster");
const os = require("os");
const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");

const numCPUs = os.cpus().length;

if (cluster.isPrimary) {
  console.log(`Nova Utopia Primary PID ${process.pid} spawning ${numCPUs} worker cores...`);
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }
  cluster.on("exit", (worker) => {
    console.log(`Worker ${worker.process.pid} died, respawning...`);
    cluster.fork();
  });
  return;
}

const http = require("http");
const express = require("express");
const { WebSocketServer } = require("ws");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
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

// --- Per-Worker In-Memory LRU Asset Cache ---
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

function setCached(key, buffer, contentType, finalUrl = "") {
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
    finalUrl,
    size,
    expires: Date.now() + CACHE_TTL_MS
  });
  currentCacheBytes += size;
}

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
// --- Live Web Search API ---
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
    const ddgRes = await fetch("https://html.duckduckgo.com/html/", {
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
          const parsed = new URL(rawHref, "https://html.duckduckgo.com");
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

// --- Ad-Block Filter ---
const AD_DOMAINS = [
  "doubleclick.net", "googlesyndication.com", "googleadservices.com",
  "adnxs.com", "criteo.com", "taboola.com", "outbrain.com",
  "pubmatic.com", "rubiconproject.com", "amazon-adsystem.com",
  "mgid.com", "moatads.com", "scorecardresearch.com",
  "googletagmanager.com", "google-analytics.com", "privacy-mgmt.com",
  "adsrvr.org", "timeprince.com", "succeedscene.com"
];

function isBlockedAd(urlStr) {
  const lower = String(urlStr || "").toLowerCase();
  return AD_DOMAINS.some(d => lower.includes(d));
}

// --- Binary Multiplexed Frame Encoder/Decoder ---
function packFrame(metaObj, bodyBuffer = Buffer.alloc(0)) {
  const metaBuf = Buffer.from(JSON.stringify(metaObj), "utf8");
  const headerLen = Buffer.alloc(4);
  headerLen.writeUInt32BE(metaBuf.length, 0);
  return Buffer.concat([headerLen, metaBuf, bodyBuffer]);
}

function unpackFrame(buf) {
  const metaLen = buf.readUInt32BE(0);
  const meta = JSON.parse(buf.subarray(4, 4 + metaLen).toString("utf8"));
  const body = buf.subarray(4 + metaLen);
  return { meta, body };
}

// --- Multiplexed WebSocket Relay (/tunnel) ---
const wss = new WebSocketServer({ server, path: "/tunnel" });

wss.on("connection", (ws) => {
  ws.on("message", async (rawData, isBinary) => {
    if (!isBinary) return;
    let frame;
    try {
      frame = unpackFrame(Buffer.from(rawData));
    } catch (e) {
      return;
    }

    const { id, url, method = "GET", headers = {}, shield = true } = frame.meta;
    if (!id || !url) return;

    if (shield && isBlockedAd(url)) {
      const blocked = packFrame(
        { id, status: 200, headers: { "content-type": "application/javascript" }, finalUrl: url },
        Buffer.from("/* blocked */", "utf8")
      );
      if (ws.readyState === 1) ws.send(blocked);
      return;
    }

    const cacheKey = `ws:${shield ? "1" : "0"}:${url}`;
    if (method === "GET") {
      const hit = getCached(cacheKey);
      if (hit) {
        const cachedFrame = packFrame(
          {
            id,
            status: 200,
            headers: { "content-type": hit.contentType, "x-nova-cache": "HIT" },
            finalUrl: hit.finalUrl || url
          },
          hit.buffer
        );
        if (ws.readyState === 1) ws.send(cachedFrame);
        return;
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const parsedTarget = new URL(url);
      let spoofReferer = parsedTarget.origin + "/";
      if (parsedTarget.hostname.includes("crazygames.com")) {
        spoofReferer = "https://crazygames.com";
      }

      const cleanHeaders = {
        "User-Agent": headers["user-agent"] || "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": headers["accept"] || "*/*",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": spoofReferer,
        "Origin": new URL(spoofReferer).origin
      };
      if (headers["content-type"]) cleanHeaders["Content-Type"] = headers["content-type"];
      if (headers["cookie"]) cleanHeaders["Cookie"] = headers["cookie"];

      const fetchOpts = {
        method,
        signal: controller.signal,
        redirect: "follow",
        headers: cleanHeaders
      };

      if (method !== "GET" && method !== "HEAD" && frame.body.length > 0) {
        fetchOpts.body = frame.body;
      }

      const upstream = await fetch(url, fetchOpts);
      clearTimeout(timeout);

      const resHeaders = {};
      upstream.headers.forEach((val, key) => {
        const lower = key.toLowerCase();
        if (
          lower !== "x-frame-options" &&
          lower !== "content-security-policy" &&
          lower !== "content-security-policy-report-only" &&
          lower !== "cross-origin-embedder-policy" &&
          lower !== "cross-origin-opener-policy" &&
          lower !== "content-encoding" &&
          lower !== "content-length" &&
          lower !== "transfer-encoding"
        ) {
          resHeaders[lower] = val;
        }
      });

      const bodyBuf = Buffer.from(await upstream.arrayBuffer());
      const finalUrl = upstream.url || url;
      const contentType = resHeaders["content-type"] || "application/octet-stream";

      if (method === "GET" && upstream.ok) {
        setCached(cacheKey, bodyBuf, contentType, finalUrl);
      }

      const reply = packFrame(
        { id, status: upstream.status, headers: resHeaders, finalUrl },
        bodyBuf
      );
      if (ws.readyState === 1) ws.send(reply);
    } catch (err) {
      clearTimeout(timeout);
      const errReply = packFrame(
        { id, status: 502, headers: { "content-type": "text/plain" }, finalUrl: url },
        Buffer.from("Tunnel upstream error: " + err.message, "utf8")
      );
      if (ws.readyState === 1) ws.send(errReply);
    }
  });
});

app.get("/", (req, res) => {
  res.send(`Nova Utopia OCI Ampere Worker ${process.pid} Ready (WebSocket Tunnel + RAM Cache: ${(currentCacheBytes / 1024 / 1024).toFixed(1)} MB)`);
});

const PORT = process.env.PORT || 3010;
server.listen(PORT, () => console.log(`Worker ${process.pid} listening on port ${PORT}`));
