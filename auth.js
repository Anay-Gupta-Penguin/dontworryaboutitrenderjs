// auth.js — accounts, bookmarks, sessions (no external dependencies)
import fs from "node:fs";
import crypto from "node:crypto";

const STARTER_BOOKMARKS = [
  { title: "Wikipedia", url: "https://en.m.wikipedia.org" },
  { title: "DuckDuckGo", url: "https://html.duckduckgo.com/html/" },
  { title: "Archive.org", url: "https://archive.org" },
  { title: "Hacker News", url: "https://news.ycombinator.com" }
];

export function createAuth(dbFile) {
  function readUsers() {
    try {
      if (!fs.existsSync(dbFile)) return {};
      return JSON.parse(fs.readFileSync(dbFile, "utf8"));
    } catch (e) {
      return {};
    }
  }

  function writeUsers(data) {
    const tmp = dbFile + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, dbFile);
  }

  const cleanUser = (raw) => String(raw || "").trim().toLowerCase().replace(/\s+/g, "");
  const sha256 = (p) => crypto.createHash("sha256").update(String(p)).digest("hex");

  function safeEq(a, b) {
    const x = Buffer.from(String(a));
    const y = Buffer.from(String(b));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
  }

  function hashPassword(pass) {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(String(pass), salt, 64).toString("hex");
    return { salt, hash };
  }

  function checkPassword(record, pass) {
    if (record.salt && record.hash) {
      const h = crypto.scryptSync(String(pass), record.salt, 64).toString("hex");
      return safeEq(h, record.hash);
    }
    if (record.pass) return safeEq(sha256(pass), record.pass); // old accounts
    return false;
  }

  const newToken = () => crypto.randomBytes(32).toString("hex");

  function publicView(user, record, token) {
    return {
      ok: true,
      user,
      token,
      lightMode: !!record.lightMode,
      bookmarks: record.bookmarks || []
    };
  }

  // Old accounts used the password hash itself as the token. Keep those sessions valid until next sign-in.
  function tokenOk(record, token) {
    const t = String(token || "");
    if (!t) return false;
    if (record.token && safeEq(t, record.token)) return true;
    if (!record.token && record.pass && safeEq(t, record.pass)) return true;
    return false;
  }

  function signup(username, password) {
    const user = cleanUser(username);
    if (!user || !password) return [400, { ok: false, error: "Username and password required." }];
    if (user.length > 32 || String(password).length > 200) return [400, { ok: false, error: "Username or password too long." }];
    const users = readUsers();
    if (users[user]) return [409, { ok: false, error: "Username taken." }];
    const { salt, hash } = hashPassword(password);
    const token = newToken();
    users[user] = { salt, hash, token, lightMode: false, bookmarks: STARTER_BOOKMARKS.map((b) => ({ ...b })) };
    writeUsers(users);
    return [200, publicView(user, users[user], token)];
  }

  function signin(username, password) {
    const user = cleanUser(username);
    if (!user || !password) return [400, { ok: false, error: "Username and password required." }];
    const users = readUsers();
    const record = users[user];
    if (!record) return [404, { ok: false, error: "Account does not exist." }];
    if (!checkPassword(record, password)) return [401, { ok: false, error: "Wrong password." }];

    let changed = false;
    if (!record.salt) { // upgrade old sha256 account to salted scrypt
      const { salt, hash } = hashPassword(password);
      record.salt = salt;
      record.hash = hash;
      delete record.pass;
      changed = true;
    }
    if (!record.token) { record.token = newToken(); changed = true; }
    if (changed) writeUsers(users);
    return [200, publicView(user, record, record.token)];
  }

  function session(username, token) {
    const user = cleanUser(username);
    if (!user || !token) return [400, { ok: false }];
    const record = readUsers()[user];
    if (!record || !tokenOk(record, token)) return [401, { ok: false }];
    return [200, publicView(user, record, String(token))];
  }

  function sync(username, token, bookmarks, lightMode) {
    const user = cleanUser(username);
    if (!user || user === "guest") return [200, { ok: true }];
    const users = readUsers();
    const record = users[user];
    if (!record) return [404, { ok: false }];
    if (!tokenOk(record, token)) return [401, { ok: false }];
    if (Array.isArray(bookmarks)) {
      record.bookmarks = bookmarks
        .filter((b) => b && typeof b.url === "string")
        .slice(0, 200)
        .map((b) => ({ title: String(b.title || "").slice(0, 100), url: b.url.slice(0, 2000) }));
    }
    if (typeof lightMode === "boolean") record.lightMode = lightMode;
    writeUsers(users);
    return [200, { ok: true }];
  }

  return { signup, signin, session, sync };
}
