// server.js — Nova Utopia: accounts + search + Scramjet proxy, all on one port
import http from "node:http";
import path from "node:path";
import dns from "node:dns";
import express from "express";
import { fileURLToPath } from "node:url";
import { bootstrap } from "@mercuryworkshop/proxy-bootstrap";
import { createAuth } from "./auth.js";

dns.setDefaultResultOrder("ipv4first");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const auth = createAuth(path.join(__dirname, "users.json"));
const PORT = process.env.PORT || 3010;

// Downloads Scramjet + transport from npm at startup (needs internet access)
const { routeRequest, routeUpgrade } = await bootstrap();

const app = express();
app.set("trust proxy", 1);

// 1) Scramjet's own routes (/sw.js, /bootstrap-init.js, /scram/*, /controller/*, ...)
app.use((req, res, next) => {
  if (routeRequest(req, res)) return;
  next();
});

app.use(express.json({ limit: "1mb" }));

// --- tiny login throttle (per IP) ---
const attempts = new Map();
function throttled(req, res) {
  const ip = req.ip || "x";
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 30) {
    res.status(429).json({ ok: false, error: "Too many attempts. Try again in a few minutes." });
    return true;
  }
  list.push(now);
  attempts.set(ip, list);
  return false;
}
setInterval(() => attempts.clear(), 60 * 60 * 1000).unref();

const reply = (res, [status, body]) => res.status(status).json(body);

app.post("/api/signup", (req, res) => { if (!throttled(req, res)) reply(res, auth.signup(req.body.username, req.body.password)); });
app.post("/api/signin", (req, res) => { if (!throttled(req, res)) reply(res, auth.signin(req.body.username, req.body.password)); });
app.post("/api/session", (req, res) => reply(res, auth.session(req.body.username, req.body.token)));
app.post("/api/sync", (req, res) => reply(res, auth.sync(req.body.username, req.body.token, req.body.bookmarks, req.body.lightMode)));

// --- Live web search (DuckDuckGo HTML) ---
const searchCache = new Map();
app.get("/api/search", async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 300);
  if (!q) return res.status(400).json({ ok: false, results: [] });

  const key = q.toLowerCase();
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.t < 10 * 60 * 1000) return res.json(hit.data);

  try {
    const ddg = await fetch("https://html.duckduckgo.com/html/", {
      method: "POST",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept-Language": "en-US,en;q=0.9"
      },
      body: new URLSearchParams({ q }).toString(),
      signal: AbortSignal.timeout(10000)
    });
    const html = await ddg.text();
    const decode = (s) =>
      String(s || "").replace(/<[^>]*>/g, "").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

    const results = [];
    for (const block of html.split(/class="result\s+results_links/i).slice(1)) {
      const link = block.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      const snip = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/i) || block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/div>/i);
      if (!link) continue;
      let href = link[1].replace(/&amp;/g, "&");
      if (href.includes("uddg=")) {
        try { href = new URL(href, "https://html.duckduckgo.com").searchParams.get("uddg") || href; } catch (e) {}
      }
      if (!/^https?:\/\//.test(href) || href.includes("//duckduckgo.com") || href.includes("//html.duckduckgo.com")) continue;
      results.push({ title: decode(link[2]), url: href, snippet: decode(snip ? snip[1] : "") });
      if (results.length >= 15) break;
    }

    const data = { ok: true, results };
    if (searchCache.size > 500) searchCache.clear();
    searchCache.set(key, { t: Date.now(), data });
    res.json(data);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message, results: [] });
  }
});

// --- Frontend ---
app.use(express.static(path.join(__dirname, "public")));

const server = http.createServer(app);
server.on("upgrade", (req, socket, head) => {
  if (routeUpgrade(req, socket, head)) return; // Scramjet's Wisp tunnel at /wisp/
  socket.destroy();
});

server.listen(PORT, () => console.log(`Nova Utopia listening on port ${PORT}`));
