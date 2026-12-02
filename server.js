<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Nova Browser</title>
  <style>
    :root {
      --bg: #050807;
      --bg-grad:
        radial-gradient(ellipse 80% 50% at 50% -10%, rgba(16, 185, 129, 0.22) 0%, transparent 65%),
        radial-gradient(circle at 85% 85%, rgba(6, 78, 59, 0.25) 0%, transparent 50%),
        #050807;
      --tab-strip: #030504;
      --surface: rgba(11, 18, 15, 0.92);
      --card: rgba(15, 24, 20, 0.82);
      --card-hover: rgba(22, 36, 30, 0.95);
      --text: #ecfdf5;
      --subtext: #86efac;
      --muted: #6b8f80;
      --border: rgba(52, 211, 153, 0.16);
      --border-strong: rgba(52, 211, 153, 0.35);
      --accent: #10b981;
      --accent-bright: #34d399;
      --accent-glow: rgba(16, 185, 129, 0.32);
      --shield-bg: rgba(16, 185, 129, 0.14);
      --shield-text: #34d399;
      --danger: #fb7185;
    }

    body.light {
      --bg: #eef7f3;
      --bg-grad:
        radial-gradient(ellipse 80% 50% at 50% -10%, rgba(16, 185, 129, 0.22) 0%, transparent 65%),
        #eef7f3;
      --tab-strip: #d8ebe3;
      --surface: rgba(255, 255, 255, 0.92);
      --card: rgba(255, 255, 255, 0.9);
      --card-hover: #ffffff;
      --text: #06281e;
      --subtext: #047857;
      --muted: #4b7265;
      --border: rgba(5, 150, 105, 0.16);
      --border-strong: rgba(5, 150, 105, 0.35);
      --accent: #059669;
      --accent-bright: #10b981;
      --accent-glow: rgba(5, 150, 105, 0.22);
      --shield-bg: #d1fae5;
      --shield-text: #065f46;
      --danger: #e11d48;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }

    html, body {
      height: 100%;
      overflow: hidden;
      background: var(--bg);
      background-image: var(--bg-grad);
      color: var(--text);
      display: flex;
      flex-direction: column;
    }

    /* Firefox-Style Floating Pill Tab Bar */
    .tab-bar {
      height: 40px;
      background: var(--tab-strip);
      display: flex;
      align-items: center;
      padding: 4px 8px 0;
      gap: 6px;
      overflow-x: auto;
      scrollbar-width: none;
      flex-shrink: 0;
      border-bottom: 1px solid var(--border);
    }
    .tab-bar::-webkit-scrollbar { display: none; }

    .browser-tab {
      height: 32px;
      min-width: 110px;
      max-width: 195px;
      padding: 0 10px;
      border-radius: 10px 10px 0 0;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid transparent;
      border-bottom: none;
      color: var(--muted);
      display: flex;
      align-items: center;
      gap: 7px;
      cursor: pointer;
      user-select: none;
      flex-shrink: 0;
      transition: background 0.14s ease, color 0.14s ease;
    }
    .browser-tab:hover { background: rgba(52, 211, 153, 0.08); color: var(--text); }
    .browser-tab.active {
      background: var(--surface);
      border-color: var(--border-strong);
      color: var(--text);
      box-shadow: 0 -2px 12px rgba(16, 185, 129, 0.12);
    }

    .tab-fav {
      width: 15px;
      height: 15px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 800;
      color: var(--accent-bright);
      flex-shrink: 0;
    }
    .tab-fav img { width: 14px; height: 14px; border-radius: 3px; }

    .tab-title {
      flex: 1;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .tab-close {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: none;
      background: transparent;
      color: var(--muted);
      font-size: 11px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }
    .tab-close:hover { background: rgba(251, 113, 133, 0.2); color: var(--danger); }

    .new-tab-btn {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--text);
      font-size: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }
    .new-tab-btn:hover { background: var(--card); border-color: var(--border-strong); }

    /* Navigation Toolbar */
    .nav-bar {
      height: 48px;
      background: var(--surface);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 0 10px;
      flex-shrink: 0;
    }

    .icon-btn {
      width: 32px;
      height: 32px;
      border: 1px solid transparent;
      background: transparent;
      border-radius: 9px;
      font-size: 14px;
      cursor: pointer;
      color: var(--text);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: background 0.14s ease, border-color 0.14s ease;
    }
    .icon-btn:hover { background: var(--card); border-color: var(--border); }
    .icon-btn:disabled { opacity: 0.35; cursor: default; }

    .omnibox {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(0, 0, 0, 0.38);
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 0 13px;
      height: 34px;
      transition: border-color 0.18s ease, box-shadow 0.18s ease;
    }
    body.light .omnibox { background: rgba(255, 255, 255, 0.95); }
    .omnibox:focus-within { border-color: var(--accent-bright); box-shadow: 0 0 16px rgba(16, 185, 129, 0.18); }

    .lock-icon { font-size: 12px; color: var(--accent-bright); flex-shrink: 0; }
    #nav-url {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      color: var(--text);
      font-size: 13px;
      outline: none;
    }

    .arcade-pill {
      background: rgba(16, 185, 129, 0.16);
      color: var(--accent-bright);
      border: 1px solid var(--border-strong);
      padding: 5px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .arcade-pill:hover { background: rgba(16, 185, 129, 0.28); }

    .shield-pill {
      background: var(--shield-bg);
      color: var(--shield-text);
      border: 1px solid var(--border-strong);
      padding: 5px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.4px;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
    }

    /* Slide-Over History Drawer */
    .history-drawer {
      position: fixed;
      top: 88px;
      right: 12px;
      width: 320px;
      max-width: calc(100vw - 24px);
      max-height: calc(100vh - 104px);
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-radius: 20px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.75);
      backdrop-filter: blur(20px);
      z-index: 900;
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .hist-head {
      padding: 14px 16px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .hist-head h3 { font-size: 14px; font-weight: 700; }
    .hist-clear { font-size: 11px; font-weight: 700; color: var(--danger); background: transparent; border: none; cursor: pointer; }
    .hist-list { overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
    .hist-item { padding: 9px 11px; border-radius: 12px; cursor: pointer; display: flex; flex-direction: column; gap: 2px; }
    .hist-item:hover { background: var(--card-hover); }
    .hist-title { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .hist-sub { font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    /* Glassmorphic Modals */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(2, 5, 4, 0.84);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      z-index: 1000;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .modal-card {
      position: relative;
      width: 100%;
      max-width: 390px;
      background: var(--card);
      border: 1px solid var(--border-strong);
      border-radius: 26px;
      padding: 30px 24px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.7), 0 0 40px rgba(16, 185, 129, 0.12);
      backdrop-filter: blur(20px);
    }
    .modal-close-x {
      position: absolute;
      top: 16px;
      right: 16px;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 1px solid var(--border);
      background: rgba(0, 0, 0, 0.35);
      color: var(--muted);
      font-size: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .logo-badge {
      width: 52px;
      height: 52px;
      border-radius: 16px;
      background: linear-gradient(135deg, #10b981, #047857);
      color: #ecfdf5;
      font-size: 24px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 14px;
      box-shadow: 0 0 28px var(--accent-glow);
      border: 1px solid rgba(167, 243, 208, 0.4);
    }
    .modal-card h2 { font-size: 22px; font-weight: 700; text-align: center; letter-spacing: -0.4px; margin-bottom: 4px; }
    .modal-sub { font-size: 13px; color: var(--muted); text-align: center; margin-bottom: 20px; }

    .tabs {
      display: flex;
      background: rgba(0, 0, 0, 0.35);
      border-radius: 14px;
      padding: 4px;
      margin-bottom: 18px;
      border: 1px solid var(--border);
    }
    .tab-btn {
      flex: 1;
      padding: 8px;
      border: none;
      background: transparent;
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
      border-radius: 10px;
      cursor: pointer;
    }
    .tab-btn.active { background: linear-gradient(135deg, #10b981, #059669); color: #02140e; font-weight: 700; }

    .field { margin-bottom: 14px; }
    .field label {
      display: block;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: var(--muted);
      margin-bottom: 6px;
    }
    .field input, .field select {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: 14px;
      font-size: 14px;
      background: rgba(0, 0, 0, 0.35);
      color: var(--text);
      outline: none;
    }
    body.light .field input, body.light .field select { background: rgba(255, 255, 255, 0.9); }

    .err-msg { color: var(--danger); font-size: 12px; text-align: center; min-height: 18px; margin-bottom: 10px; }

    .primary-btn {
      width: 100%;
      padding: 12px;
      border: none;
      background: linear-gradient(135deg, #10b981, #059669);
      color: #02140e;
      font-size: 14px;
      font-weight: 800;
      border-radius: 14px;
      cursor: pointer;
      margin-bottom: 10px;
    }
    .secondary-btn {
      width: 100%;
      padding: 10px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
      border-radius: 14px;
      cursor: pointer;
    }
    .btn-row { display: flex; gap: 8px; margin-top: 6px; }
    .btn-row button { margin-bottom: 0; }

    /* Viewport */
    .viewport { flex: 1; position: relative; width: 100%; overflow: hidden; }

    /* Home Dashboard */
    #home-view {
      height: 100%;
      overflow-y: auto;
      padding: 20px 18px 44px;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .home-header {
      width: 100%;
      max-width: 680px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 28px;
    }
    .theme-pill {
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--card);
      color: var(--text);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .profile-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 5px 13px 5px 6px;
      border-radius: 999px;
      border: 1px solid var(--border-strong);
      background: var(--card);
      cursor: pointer;
    }
    .avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: linear-gradient(135deg, #10b981, #047857);
      color: #02140e;
      font-size: 13px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      text-transform: uppercase;
    }
    .profile-name { font-size: 13px; font-weight: 600; }

    .brand-tag { font-size: 11px; font-weight: 800; letter-spacing: 3px; text-transform: uppercase; color: var(--accent-bright); margin-bottom: 6px; }
    .hero-clock {
      font-size: 46px;
      font-weight: 800;
      letter-spacing: -1.5px;
      background: linear-gradient(180deg, var(--text) 20%, var(--subtext) 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      margin-bottom: 4px;
    }
    .hero-greet { font-size: 14px; color: var(--muted); margin-bottom: 24px; }

    .hero-search {
      width: 100%;
      max-width: 580px;
      display: flex;
      gap: 8px;
      background: var(--card);
      border: 1px solid var(--border-strong);
      padding: 6px 6px 6px 20px;
      border-radius: 999px;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45), 0 0 28px rgba(16, 185, 129, 0.14);
      margin-bottom: 34px;
    }
    .hero-search input { flex: 1; border: none; background: transparent; color: var(--text); font-size: 15px; outline: none; }
    .hero-search button {
      padding: 10px 22px;
      border: none;
      border-radius: 999px;
      background: linear-gradient(135deg, #10b981, #059669);
      color: #02140e;
      font-size: 14px;
      font-weight: 800;
      cursor: pointer;
    }

    .bm-header {
      width: 100%;
      max-width: 680px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 14px;
    }
    .bm-header h3 { font-size: 12px; text-transform: uppercase; letter-spacing: 1.2px; color: var(--muted); }
    .add-bm-btn {
      padding: 6px 13px;
      border-radius: 999px;
      border: 1px solid var(--border-strong);
      background: var(--card);
      color: var(--accent-bright);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }

    .bm-grid {
      width: 100%;
      max-width: 680px;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
      gap: 12px;
    }
    .bm-card {
      position: relative;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 18px 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      cursor: pointer;
    }
    .bm-card:hover { background: var(--card-hover); border-color: var(--border-strong); transform: translateY(-2px); }
    .bm-icon {
      width: 42px;
      height: 42px;
      border-radius: 14px;
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 10px;
    }
    .bm-icon img { width: 24px; height: 24px; }
    .bm-title { font-size: 13px; font-weight: 600; color: var(--text); width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bm-domain { font-size: 11px; color: var(--muted); margin-top: 2px; width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .bm-actions { position: absolute; top: 7px; right: 7px; display: flex; gap: 4px; }
    .bm-mini-btn {
      width: 22px;
      height: 22px;
      border-radius: 7px;
      border: 1px solid var(--border);
      background: rgba(0, 0, 0, 0.5);
      color: var(--muted);
      font-size: 11px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    /* CDN Game Arcade View */
    #arcade-view {
      display: none;
      height: 100%;
      overflow-y: auto;
      padding: 22px 18px 48px;
    }
    .arcade-wrap { max-width: 820px; margin: 0 auto; }
    .arcade-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 18px;
    }
    .arcade-title-group h2 { font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
    .arcade-title-group p { font-size: 12px; color: var(--muted); }

    .arcade-controls {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .arcade-search {
      flex: 1;
      min-width: 200px;
      padding: 10px 16px;
      border-radius: 999px;
      border: 1px solid var(--border-strong);
      background: var(--card);
      color: var(--text);
      font-size: 13px;
      outline: none;
    }
    .cat-bar {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding-bottom: 6px;
      margin-bottom: 18px;
      scrollbar-width: none;
    }
    .cat-bar::-webkit-scrollbar { display: none; }
    .cat-pill {
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--card);
      color: var(--muted);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
    }
    .cat-pill.active {
      background: linear-gradient(135deg, #10b981, #059669);
      color: #02140e;
      border-color: transparent;
    }

    .games-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
      gap: 14px;
    }
    .game-card {
      position: relative;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 20px;
      overflow: hidden;
      cursor: pointer;
      transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
      display: flex;
      flex-direction: column;
    }
    .game-card:hover {
      transform: translateY(-3px);
      border-color: var(--accent-bright);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45), 0 0 20px rgba(16, 185, 129, 0.15);
    }
    .game-thumb {
      width: 100%;
      height: 118px;
      object-fit: cover;
      background: rgba(0, 0, 0, 0.4);
      display: block;
    }
    .game-info { padding: 12px; }
    .game-name { font-size: 14px; font-weight: 700; color: var(--text); margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .game-cat {
      display: inline-block;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--shield-bg);
      color: var(--accent-bright);
    }

    /* Live Web Search Results View */
    #search-view {
      display: none;
      height: 100%;
      overflow-y: auto;
      padding: 18px;
      background: var(--bg);
    }
    .sr-wrap { max-width: 640px; margin: 0 auto; }
    .sr-header-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
      font-size: 13px;
      color: var(--muted);
    }
    .sr-actions { display: flex; gap: 8px; }
    .sr-pill-btn {
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid var(--border-strong);
      background: var(--card);
      color: var(--accent-bright);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .sr-pill-btn:hover { background: var(--card-hover); }

    .sr-item {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 15px 16px;
      margin-bottom: 10px;
      cursor: pointer;
    }
    .sr-item:hover { background: var(--card-hover); border-color: var(--border-strong); }
    .sr-item-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .sr-title { color: var(--accent-bright); font-size: 16px; font-weight: 700; margin-bottom: 4px; }
    .sr-direct-btn {
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: rgba(0, 0, 0, 0.3);
      color: var(--subtext);
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
      flex-shrink: 0;
      cursor: pointer;
    }
    .sr-direct-btn:hover { border-color: var(--accent-bright); color: var(--text); }
    .sr-url { color: var(--muted); font-size: 12px; margin-bottom: 6px; word-break: break-all; }
    .sr-snip { color: var(--text); opacity: 0.85; font-size: 13px; line-height: 1.45; }

    /* Frame Banner & Multi-Tab Frames Container */
    #frame-banner {
      display: none;
      background: var(--surface);
      color: var(--muted);
      padding: 5px 12px;
      font-size: 12px;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }
    .banner-center { flex: 1; text-align: center; }
    #frame-banner .fs-btn {
      margin-left: 8px;
      padding: 3px 10px;
      border: 1px solid var(--accent-bright);
      background: transparent;
      color: var(--accent-bright);
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    .banner-close {
      width: 22px;
      height: 22px;
      border: 1px solid var(--border);
      background: var(--card);
      color: var(--muted);
      border-radius: 50%;
      font-size: 11px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    #frames-container { width: 100%; height: 100%; display: none; }
    #frames-container iframe { width: 100%; height: 100%; border: none; background: #fff; display: none; }
  </style>
</head>
<body>

  <!-- Optional Sign-In Modal -->
  <div class="modal-backdrop" id="auth-modal">
    <div class="modal-card">
      <button class="modal-close-x" onclick="closeAuthModal()" title="Close">&#10005;</button>
      <div class="logo-badge">N</div>
      <h2>Nova UTOPIA</h2>
      <p class="modal-sub">Sign in to sync your shortcuts &amp; theme across devices</p>

      <div class="tabs">
        <button class="tab-btn active" id="tab-in" onclick="setAuthTab('in')">Sign In</button>
        <button class="tab-btn" id="tab-up" onclick="setAuthTab('up')">Create Account</button>
      </div>

      <div class="field">
        <label>Username (lowercase only)</label>
        <input type="text" id="in-user" placeholder="enter lowercase username..." autocomplete="username" autocapitalize="none" spellcheck="false" style="text-transform: lowercase;" oninput="this.value = this.value.toLowerCase().replace(/\s+/g, '')">
      </div>
      <div class="field">
        <label>Password</label>
        <input type="password" id="in-pass" placeholder="enter password..." onkeydown="if(event.key==='Enter') doAuth()">
      </div>

      <div class="err-msg" id="auth-err"></div>

      <button class="primary-btn" id="auth-submit-btn" onclick="doAuth()">Sign In</button>
      <button class="secondary-btn" onclick="signOutToGuest()">Sign Out / Guest Mode</button>
    </div>
  </div>

  <!-- Add / Edit Bookmark Modal -->
  <div class="modal-backdrop" id="bm-modal">
    <div class="modal-card">
      <h2 id="bm-modal-title">Add Shortcut</h2>
      <p class="modal-sub">Pin a site to your Utopia dashboard</p>

      <div class="field">
        <label>Name</label>
        <input type="text" id="bm-name-input" placeholder="e.g. YouTube, Wikipedia">
      </div>
      <div class="field">
        <label>Website URL</label>
        <input type="text" id="bm-url-input" placeholder="https://example.com" onkeydown="if(event.key==='Enter') saveBmModal()">
      </div>

      <div class="btn-row">
        <button class="secondary-btn" onclick="closeBmModal()">Cancel</button>
        <button class="primary-btn" onclick="saveBmModal()">Save Shortcut</button>
      </div>
    </div>
  </div>

  <!-- Add Custom CDN Game Modal -->
  <div class="modal-backdrop" id="game-modal">
    <div class="modal-card">
      <h2>Add CDN Game</h2>
      <p class="modal-sub">Stream any HTML5/WebGL game straight from a CDN</p>

      <div class="field">
        <label>Game Title</label>
        <input type="text" id="gm-title" placeholder="e.g. Slope, Retro Bowl, 2048">
      </div>
      <div class="field">
        <label>Category</label>
        <select id="gm-cat">
          <option value="Arcade">Arcade</option>
          <option value="Action">Action</option>
          <option value="Puzzle">Puzzle</option>
          <option value="Driving">Driving</option>
          <option value="Sports">Sports</option>
        </select>
      </div>
      <div class="field">
        <label>CDN Game URL</label>
        <input type="text" id="gm-url" placeholder="https://cdn.jsdelivr.net/gh/...">
      </div>
      <div class="field">
        <label>Cover Image CDN URL (Optional)</label>
        <input type="text" id="gm-thumb" placeholder="https://.../cover.png">
      </div>

      <div class="btn-row">
        <button class="secondary-btn" onclick="closeGameModal()">Cancel</button>
        <button class="primary-btn" onclick="saveCustomGame()">Add to Arcade</button>
      </div>
    </div>
  </div>

  <!-- Firefox-Style Top Tab Strip -->
  <div class="tab-bar" id="tab-bar"></div>

  <!-- Navigation Bar -->
  <div class="nav-bar">
    <button class="icon-btn" id="btn-back" onclick="goBack()" title="Back">&#8592;</button>
    <button class="icon-btn" id="btn-fwd" onclick="goForward()" title="Forward">&#8594;</button>
    <button class="icon-btn" onclick="reloadPage()" title="Reload">&#8635;</button>
    <button class="icon-btn" onclick="goHome()" title="Home">&#127968;</button>
    <div class="omnibox">
      <span class="lock-icon">&#128274;</span>
      <input type="text" id="nav-url" placeholder="Search the web or enter address" onfocus="this.select()" onkeydown="if(event.key==='Enter') handleInput(this.value)">
    </div>
    <button class="icon-btn" id="bm-star" onclick="starCurrentPage()" title="Bookmark This Page">&#9734;</button>
    <button class="icon-btn" onclick="toggleHistoryDrawer()" title="Browsing History">&#128339;</button>
    <button class="arcade-pill" onclick="openArcade()" title="CDN Game Arcade">&#127918; Arcade</button>
    <div class="shield-pill" id="shield-btn" onclick="toggleShield()">&#128737; ON</div>
  </div>

  <!-- Slide-Over History Panel -->
  <div class="history-drawer" id="history-drawer">
    <div class="hist-head">
      <h3>History</h3>
      <button class="hist-clear" onclick="clearHistory()">Clear All</button>
    </div>
    <div class="hist-list" id="hist-list"></div>
  </div>

  <!-- Dismissible Proxy Banner -->
  <div id="frame-banner">
    <div class="banner-center">
      Nova Multi-Core Proxy &amp; Sitelock Shield Active.
      <button class="fs-btn" onclick="openDirect()">Open Fullscreen</button>
    </div>
    <button class="banner-close" onclick="dismissBanner()" title="Dismiss">&#10005;</button>
  </div>

  <div class="viewport">
    <!-- Home Dashboard -->
    <div id="home-view">
      <div class="home-header">
        <button class="theme-pill" id="theme-btn" onclick="toggleTheme()">&#9728;&#65039; Light</button>
        <div class="profile-pill" onclick="openAccountMenu()" title="Sign In or Switch Account">
          <div class="avatar" id="avatar-letter">G</div>
          <span class="profile-name" id="profile-label">Sign In / Guest</span>
          <span style="font-size:11px;color:var(--muted);">&#9662;</span>
        </div>
      </div>

      <div class="brand-tag">NOVA // UTOPIA</div>
      <div class="hero-clock" id="clock">12:00</div>
      <div class="hero-greet" id="greeting">Welcome to Nova Utopia</div>

      <div class="hero-search">
        <input type="text" id="home-search" placeholder="Search the web or enter URL..." onkeydown="if(event.key==='Enter') handleInput(this.value)">
        <button onclick="handleInput(document.getElementById('home-search').value)">Go</button>
      </div>

      <div class="bm-header">
        <h3>Quick Access</h3>
        <button class="add-bm-btn" onclick="openBmModal(-1)">+ Add Shortcut</button>
      </div>
      <div class="bm-grid" id="bm-grid"></div>
    </div>

    <!-- CDN Game Arcade -->
    <div id="arcade-view">
      <div class="arcade-wrap">
        <div class="arcade-top">
          <div class="arcade-title-group">
            <h2>Nova CDN Arcade</h2>
            <p>Instant cloud-streamed HTML5 &amp; WebGL games — zero downloads</p>
          </div>
          <button class="add-bm-btn" onclick="openGameModal()">+ Add CDN Game</button>
        </div>

        <div class="arcade-controls">
          <input type="text" class="arcade-search" id="arcade-search-input" placeholder="Filter games by title..." oninput="renderArcade()">
        </div>

        <div class="cat-bar" id="arcade-cats"></div>
        <div class="games-grid" id="games-grid"></div>
      </div>
    </div>

    <!-- Live Web Search Results -->
    <div id="search-view">
      <div class="sr-wrap" id="sr-list"></div>
    </div>

    <!-- Independent Iframes for Each Open Tab -->
    <div id="frames-container"></div>
  </div>

  <script>
    const PROXY_BASE = "https://nova.antgupta.duckdns.org/browse";
    const API_BASE   = "https://nova.antgupta.duckdns.org/api";

    const starterBookmarks = [
      { title: "Wikipedia", url: "https://en.m.wikipedia.org" },
      { title: "DuckDuckGo", url: "https://html.duckduckgo.com/html/" },
      { title: "Archive.org", url: "https://archive.org" },
      { title: "Hacker News", url: "https://news.ycombinator.com" }
    ];

    let authTab = "in";
    let currentUser = "guest";
    let shieldOn = true;
    let lightMode = false;
    let bannerDismissed = false;
    let editingBmIndex = -1;
    let bookmarks = [...starterBookmarks];

    /* CDN Game Arcade State */
    let serverGames = [];
    let customGames = [];
    let selectedGameCat = "All";

    try {
      const savedCustom = JSON.parse(localStorage.getItem("nova_custom_games") || "[]");
      if (Array.isArray(savedCustom)) customGames = savedCustom;
    } catch (e) {}

    async function loadCdnGames() {
      try {
        const res = await fetch(API_BASE + "/games");
        const data = await res.json();
        if (data.ok && Array.isArray(data.games)) {
          serverGames = data.games;
          renderArcade();
        }
      } catch (e) {}
    }

    function openArcade() {
      const tab = getActiveTab();
      if (!tab) return;
      tab.mode = "arcade";
      tab.url = "";
      tab.title = "Nova Arcade";
      tab.stack.push({ mode: "arcade" });
      tab.stackIndex = tab.stack.length - 1;
      renderTabBar();
      syncViewportToActiveTab();
      renderArcade();
    }

    function openGameModal() {
      document.getElementById("gm-title").value = "";
      document.getElementById("gm-url").value = "";
      document.getElementById("gm-thumb").value = "";
      document.getElementById("game-modal").style.display = "flex";
    }

    function closeGameModal() {
      document.getElementById("game-modal").style.display = "none";
    }

    function saveCustomGame() {
      const title = document.getElementById("gm-title").value.trim();
      const category = document.getElementById("gm-cat").value;
      let url = document.getElementById("gm-url").value.trim();
      const thumb = document.getElementById("gm-thumb").value.trim();
      if (!title || !url) return;
      if (!url.startsWith("http://") && !url.startsWith("https://")) url = "https://" + url;

      customGames.unshift({
        id: "custom-" + Date.now(),
        title,
        category,
        url,
        thumb: thumb || "https://www.google.com/s2/favicons?sz=128&domain=" + encodeURIComponent(new URL(url).hostname),
        direct: false,
        custom: true
      });
      try { localStorage.setItem("nova_custom_games", JSON.stringify(customGames)); } catch (e) {}
      closeGameModal();
      renderArcade();
    }

    function launchCdnGame(url, title, direct) {
      createTab();
      openUrl(url, title, false, !!direct);
    }

    function renderArcade() {
      const allGames = [...customGames, ...serverGames];
      const cats = ["All", ...new Set(allGames.map(g => g.category || "Arcade"))];

      const catBar = document.getElementById("arcade-cats");
      catBar.innerHTML = cats.map(c => `
        <button class="cat-pill ${selectedGameCat === c ? "active" : ""}" onclick="selectedGameCat='${escapeAttr(c)}'; renderArcade()">${escapeHtml(c)}</button>
      `).join("");

      const query = (document.getElementById("arcade-search-input").value || "").trim().toLowerCase();
      const filtered = allGames.filter(g => {
        const matchCat = selectedGameCat === "All" || (g.category || "Arcade") === selectedGameCat;
        const matchQ = !query || g.title.toLowerCase().includes(query);
        return matchCat && matchQ;
      });

      const grid = document.getElementById("games-grid");
      if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:32px;">No games match your filter.</div>`;
        return;
      }

      grid.innerHTML = filtered.map(g => `
        <div class="game-card" onclick="launchCdnGame('${escapeAttr(g.url)}', '${escapeAttr(g.title)}', ${!!g.direct})">
          <img class="game-thumb" src="${escapeAttr(g.thumb || "")}" alt="${escapeAttr(g.title)}" onerror="this.src='https://www.google.com/s2/favicons?sz=128&domain=github.com'">
          <div class="game-info">
            <div class="game-name">${escapeHtml(g.title)}</div>
            <span class="game-cat">${escapeHtml(g.category || "Arcade")}</span>
          </div>
        </div>
      `).join("");
    }

    /* Multi-Tab & Global Browsing History State */
    let tabs = [];
    let activeTabId = null;
    let tabCounter = 1;
    let browsingHistory = [];

    try {
      const savedHist = JSON.parse(localStorage.getItem("nova_history") || "[]");
      if (Array.isArray(savedHist)) browsingHistory = savedHist;
    } catch (e) {}

    function recordHistory(url, title) {
      if (!url || !url.startsWith("http")) return;
      const cleanTitle = title || url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
      if (browsingHistory.length > 0 && browsingHistory[0].url === url) {
        browsingHistory[0].title = cleanTitle;
      } else {
        browsingHistory.unshift({ url, title: cleanTitle, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
        if (browsingHistory.length > 100) browsingHistory.pop();
      }
      try { localStorage.setItem("nova_history", JSON.stringify(browsingHistory)); } catch (e) {}
      renderHistoryDrawer();
    }

    function toggleHistoryDrawer() {
      const drawer = document.getElementById("history-drawer");
      const open = drawer.style.display === "flex";
      drawer.style.display = open ? "none" : "flex";
      if (!open) renderHistoryDrawer();
    }

    function clearHistory() {
      browsingHistory = [];
      try { localStorage.removeItem("nova_history"); } catch (e) {}
      renderHistoryDrawer();
    }

    function renderHistoryDrawer() {
      const list = document.getElementById("hist-list");
      if (browsingHistory.length === 0) {
        list.innerHTML = `<div style="padding:18px;text-align:center;font-size:12px;color:var(--muted);">No browsing history yet</div>`;
        return;
      }
      list.innerHTML = browsingHistory.map(h => `
        <div class="hist-item" onclick="document.getElementById('history-drawer').style.display='none'; openUrl('${escapeAttr(h.url)}', '${escapeAttr(h.title)}')">
          <div class="hist-title">${escapeHtml(h.title)}</div>
          <div class="hist-sub">${escapeHtml(h.time)} &bull; ${escapeHtml(h.url)}</div>
        </div>
      `).join("");
    }

    /* Tab Management */
    function getActiveTab() {
      return tabs.find(t => t.id === activeTabId) || tabs[0];
    }

    function createTab(initialUrl = "", initialTitle = "New Tab") {
      const id = "tab-" + (tabCounter++);
      const frame = document.createElement("iframe");
      frame.id = "frame-" + id;
      frame.setAttribute("allow", "fullscreen; gamepad; clipboard-read; clipboard-write");
      document.getElementById("frames-container").appendChild(frame);

      const tab = {
        id,
        title: initialTitle,
        url: "",
        direct: false,
        mode: "home",
        searchQuery: "",
        stack: [],
        stackIndex: -1
      };
      tabs.push(tab);
      switchTab(id);
      if (initialUrl) openUrl(initialUrl, initialTitle);
    }

    function switchTab(id) {
      activeTabId = id;
      renderTabBar();
      syncViewportToActiveTab();
    }

    function closeTab(id, e) {
      if (e) e.stopPropagation();
      const idx = tabs.findIndex(t => t.id === id);
      if (idx === -1) return;

      const frame = document.getElementById("frame-" + id);
      if (frame) frame.remove();
      tabs.splice(idx, 1);

      if (tabs.length === 0) {
        createTab();
      } else if (activeTabId === id) {
        const nextTab = tabs[Math.max(0, idx - 1)];
        switchTab(nextTab.id);
      } else {
        renderTabBar();
      }
    }

    function renderTabBar() {
      const bar = document.getElementById("tab-bar");
      bar.innerHTML = "";

      tabs.forEach(tab => {
        const el = document.createElement("div");
        el.className = "browser-tab" + (tab.id === activeTabId ? " active" : "");
        el.onclick = () => switchTab(tab.id);

        let favHtml = `<span class="tab-fav">${tab.mode === "arcade" ? "&#127918;" : "N"}</span>`;
        if (tab.url && tab.url.startsWith("http")) {
          try {
            const domain = new URL(tab.url).hostname;
            const iconUrl = "https://www.google.com/s2/favicons?sz=32&domain=" + encodeURIComponent(domain);
            favHtml = `<span class="tab-fav"><img src="${iconUrl}" alt=""></span>`;
          } catch (e) {}
        }

        el.innerHTML = `
          ${favHtml}
          <span class="tab-title">${escapeHtml(tab.title || "New Tab")}</span>
          <button class="tab-close" title="Close Tab" onclick="closeTab('${tab.id}', event)">&#10005;</button>
        `;
        bar.appendChild(el);
      });

      const addBtn = document.createElement("button");
      addBtn.className = "new-tab-btn";
      addBtn.title = "New Tab";
      addBtn.innerHTML = "+";
      addBtn.onclick = () => createTab();
      bar.appendChild(addBtn);
    }

    function syncViewportToActiveTab() {
      const tab = getActiveTab();
      if (!tab) return;

      document.getElementById("home-view").style.display = "none";
      document.getElementById("arcade-view").style.display = "none";
      document.getElementById("search-view").style.display = "none";
      document.getElementById("frames-container").style.display = "none";
      document.getElementById("frame-banner").style.display = "none";

      document.querySelectorAll("#frames-container iframe").forEach(f => {
        f.style.display = "none";
      });

      document.getElementById("btn-back").disabled = tab.stackIndex <= 0;
      document.getElementById("btn-fwd").disabled = tab.stackIndex >= tab.stack.length - 1;

      if (tab.mode === "home") {
        document.getElementById("nav-url").value = "";
        document.getElementById("home-view").style.display = "flex";
        renderBookmarks();
      } else if (tab.mode === "arcade") {
        document.getElementById("nav-url").value = "nova://arcade";
        document.getElementById("arcade-view").style.display = "block";
      } else if (tab.mode === "search") {
        document.getElementById("nav-url").value = tab.searchQuery;
        document.getElementById("search-view").style.display = "block";
      } else if (tab.mode === "web") {
        document.getElementById("nav-url").value = tab.url;
        if (!bannerDismissed) document.getElementById("frame-banner").style.display = "flex";
        document.getElementById("frames-container").style.display = "block";
        const activeFrame = document.getElementById("frame-" + tab.id);
        if (activeFrame) activeFrame.style.display = "block";
      }
      updateStar();
    }

    /* Receive real-time URL & title updates from proxied pages */
    window.addEventListener("message", (event) => {
      if (!event.data || event.data.type !== "nova-nav") return;
      const frames = document.querySelectorAll("#frames-container iframe");
      for (const frame of frames) {
        if (frame.contentWindow === event.source) {
          const tabId = frame.id.replace("frame-", "");
          const tab = tabs.find(t => t.id === tabId);
          if (tab && event.data.url) {
            tab.url = event.data.url;
            if (event.data.title) tab.title = event.data.title;
            recordHistory(tab.url, tab.title);
            renderTabBar();
            if (tab.id === activeTabId) {
              document.getElementById("nav-url").value = tab.url;
              updateStar();
            }
          }
          break;
        }
      }
    });

    /* Persistent Session Memory */
    function saveSession(user, token) {
      const payload = JSON.stringify({ user, token });
      try { document.cookie = "nova_sess=" + encodeURIComponent(payload) + "; max-age=2592000; path=/; SameSite=Lax"; } catch (e) {}
      try { localStorage.setItem("nova_sess", payload); } catch (e) {}
    }

    function readSession() {
      try {
        const match = document.cookie.match(/(?:^|;\s*)nova_sess=([^;]+)/);
        if (match) return JSON.parse(decodeURIComponent(match[1]));
      } catch (e) {}
      try {
        const raw = localStorage.getItem("nova_sess");
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return null;
    }

    function clearSession() {
      try { document.cookie = "nova_sess=; max-age=0; path=/"; } catch (e) {}
      try { localStorage.removeItem("nova_sess"); } catch (e) {}
    }

    /* Clock */
    function updateClock() {
      const now = new Date();
      let h = now.getHours();
      const m = String(now.getMinutes()).padStart(2, "0");
      const ampm = h >= 12 ? "PM" : "AM";
      h = h % 12 || 12;
      document.getElementById("clock").textContent = h + ":" + m + " " + ampm;
    }
    setInterval(updateClock, 10000);
    updateClock();

    /* Server-Backed Accounts */
    function normalizeUser(raw) {
      return String(raw || "").trim().toLowerCase().replace(/\s+/g, "");
    }

    function setAuthTab(mode) {
      authTab = mode;
      document.getElementById("tab-in").classList.toggle("active", mode === "in");
      document.getElementById("tab-up").classList.toggle("active", mode === "up");
      document.getElementById("auth-submit-btn").textContent = mode === "in" ? "Sign In" : "Create Account";
      document.getElementById("auth-err").textContent = "";
    }

    function closeAuthModal() {
      document.getElementById("auth-modal").style.display = "none";
      document.getElementById("auth-err").textContent = "";
    }

    async function doAuth() {
      const inputEl = document.getElementById("in-user");
      const username = normalizeUser(inputEl.value);
      inputEl.value = username;
      const password = document.getElementById("in-pass").value;
      const err = document.getElementById("auth-err");
      const btn = document.getElementById("auth-submit-btn");

      if (!username || !password) {
        err.textContent = "Enter both username and password.";
        return;
      }

      btn.disabled = true;
      err.textContent = "Connecting to server...";

      try {
        const endpoint = authTab === "up" ? "/signup" : "/signin";
        const res = await fetch(API_BASE + endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (!data.ok) {
          err.textContent = data.error || "Authentication failed.";
          return;
        }

        currentUser = data.user;
        lightMode = !!data.lightMode;
        bookmarks = Array.isArray(data.bookmarks) ? data.bookmarks : [...starterBookmarks];
        if (data.token) saveSession(data.user, data.token);

        closeAuthModal();
        document.getElementById("in-pass").value = "";
        applyTheme();
        renderBookmarks();
      } catch (e) {
        err.textContent = "Network error: " + e.message;
      } finally {
        btn.disabled = false;
      }
    }

    function signOutToGuest() {
      clearSession();
      currentUser = "guest";
      lightMode = false;
      bookmarks = [...starterBookmarks];
      closeAuthModal();
      document.getElementById("in-pass").value = "";
      applyTheme();
      renderBookmarks();
    }

    function openAccountMenu() {
      document.getElementById("auth-err").textContent = "";
      document.getElementById("auth-modal").style.display = "flex";
    }

    function syncToServer() {
      if (!currentUser || currentUser === "guest") return;
      fetch(API_BASE + "/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: currentUser, bookmarks, lightMode })
      }).catch(() => {});
    }

    /* Theme */
    function applyTheme() {
      document.body.classList.toggle("light", lightMode);
      document.getElementById("theme-btn").innerHTML = lightMode ? "&#127769; Shadow" : "&#9728;&#65039; Light";
    }
    function toggleTheme() {
      lightMode = !lightMode;
      applyTheme();
      syncToServer();
    }

    /* Bookmarks */
    function openBmModal(index, prefillTitle = "", prefillUrl = "") {
      editingBmIndex = index;
      document.getElementById("bm-modal-title").textContent = index >= 0 ? "Edit Shortcut" : "Add Shortcut";
      if (index >= 0) {
        document.getElementById("bm-name-input").value = bookmarks[index].title;
        document.getElementById("bm-url-input").value = bookmarks[index].url;
      } else {
        document.getElementById("bm-name-input").value = prefillTitle;
        document.getElementById("bm-url-input").value = prefillUrl;
      }
      document.getElementById("bm-modal").style.display = "flex";
    }

    function closeBmModal() {
      document.getElementById("bm-modal").style.display = "none";
    }

    function saveBmModal() {
      const title = document.getElementById("bm-name-input").value.trim();
      let url = document.getElementById("bm-url-input").value.trim();
      if (!title || !url) return;
      if (!url.startsWith("http://") && !url.startsWith("https://")) url = "https://" + url;

      if (editingBmIndex >= 0) bookmarks[editingBmIndex] = { title, url };
      else bookmarks.push({ title, url });

      syncToServer();
      closeBmModal();
      updateStar();
      renderBookmarks();
    }

    function starCurrentPage() {
      const tab = getActiveTab();
      if (!tab || !tab.url) {
        openBmModal(-1);
        return;
      }
      const idx = bookmarks.findIndex(b => b.url === tab.url);
      if (idx >= 0) {
        bookmarks.splice(idx, 1);
        syncToServer();
        updateStar();
        renderBookmarks();
      } else {
        openBmModal(-1, tab.title, tab.url);
      }
    }

    function updateStar() {
      const tab = getActiveTab();
      const star = document.getElementById("bm-star");
      const saved = tab && tab.url && bookmarks.some(b => b.url === tab.url);
      star.innerHTML = saved ? "&#9733;" : "&#9734;";
      star.style.color = saved ? "#34d399" : "var(--text)";
    }

    function renderBookmarks() {
      const isGuest = !currentUser || currentUser === "guest";
      document.getElementById("profile-label").textContent = isGuest ? "Sign In / Guest" : currentUser;
      document.getElementById("avatar-letter").textContent = isGuest ? "G" : currentUser.charAt(0).toUpperCase();
      document.getElementById("greeting").textContent = isGuest ? "Welcome to Nova Utopia" : "Welcome back, " + currentUser;

      const grid = document.getElementById("bm-grid");
      grid.innerHTML = "";

      bookmarks.forEach((bm, idx) => {
        let domain = "";
        try { domain = new URL(bm.url).hostname.replace(/^www\./, ""); } catch (e) { domain = bm.url; }
        const favicon = "https://www.google.com/s2/favicons?sz=64&domain=" + encodeURIComponent(domain);

        const card = document.createElement("div");
        card.className = "bm-card";
        card.onclick = () => openUrl(bm.url, bm.title);

        card.innerHTML = `
          <div class="bm-actions">
            <button class="bm-mini-btn" title="Edit" onclick="event.stopPropagation(); openBmModal(${idx})">&#9998;</button>
            <button class="bm-mini-btn" title="Delete" onclick="event.stopPropagation(); deleteBm(${idx})">&#10005;</button>
          </div>
          <div class="bm-icon"><img src="${favicon}" alt=""></div>
          <div class="bm-title">${escapeHtml(bm.title)}</div>
          <div class="bm-domain">${escapeHtml(domain)}</div>
        `;
        grid.appendChild(card);
      });
    }

    function deleteBm(idx) {
      bookmarks.splice(idx, 1);
      syncToServer();
      updateStar();
      renderBookmarks();
    }

    /* Navigation, Live Web Search & Web Browsing */
    function dismissBanner() {
      bannerDismissed = true;
      document.getElementById("frame-banner").style.display = "none";
    }

    function buildProxyUrl(url) {
      return PROXY_BASE + "?shield=" + (shieldOn ? "1" : "0") + "&url=" + encodeURIComponent(url);
    }

    function openExternal(url) {
      window.open(url, "_blank", "noopener") || (location.href = url);
    }

    function handleInput(raw) {
      const q = raw.trim();
      if (!q) return;
      if (q === "nova://arcade") openArcade();
      else if (q.startsWith("http://") || q.startsWith("https://")) openUrl(q);
      else if (q.includes(".") && !q.includes(" ")) openUrl("https://" + q);
      else runSearch(q);
    }

    async function runSearch(query, fromHistoryStack = false) {
      const tab = getActiveTab();
      if (!tab) return;

      tab.mode = "search";
      tab.url = "";
      tab.searchQuery = query;
      tab.title = "Search: " + query;

      if (!fromHistoryStack) {
        tab.stack = tab.stack.slice(0, tab.stackIndex + 1);
        tab.stack.push({ mode: "search", query });
        tab.stackIndex = tab.stack.length - 1;
      }

      renderTabBar();
      syncViewportToActiveTab();

      const list = document.getElementById("sr-list");
      const ddgWebUrl = "https://duckduckgo.com/?q=" + encodeURIComponent(query);
      const ddgProxyUrl = "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query);

      list.innerHTML = `<div class="sr-header-bar"><span>Searching the web for "<b>${escapeHtml(query)}</b>"...</span></div>`;

      try {
        const res = await fetch(API_BASE + "/search?q=" + encodeURIComponent(query));
        const data = await res.json();
        const items = data.results || [];

        let html = `
          <div class="sr-header-bar">
            <span>Web Results for "<b>${escapeHtml(query)}</b>"</span>
            <div class="sr-actions">
              <button class="sr-pill-btn" onclick="openUrl('${escapeAttr(ddgProxyUrl)}', 'DDG: ${escapeAttr(query)}')">Full Page via Proxy</button>
              <button class="sr-pill-btn" onclick="openExternal('${escapeAttr(ddgWebUrl)}')">Open in Browser &#8599;</button>
            </div>
          </div>
        `;

        if (items.length === 0) {
          html += `<div style="font-size:13px;color:var(--muted);">No instant results found. Try <b>Full Page via Proxy</b> or <b>Open in Browser</b> above.</div>`;
        } else {
          items.forEach(item => {
            html += `
              <div class="sr-item" onclick="openUrl('${escapeAttr(item.url)}', '${escapeAttr(item.title)}')">
                <div class="sr-item-head">
                  <div class="sr-title">${escapeHtml(item.title)}</div>
                  <button class="sr-direct-btn" title="Open directly in browser" onclick="event.stopPropagation(); openExternal('${escapeAttr(item.url)}')">Browser &#8599;</button>
                </div>
                <div class="sr-url">${escapeHtml(item.url)}</div>
                <div class="sr-snip">${escapeHtml(item.snippet)}</div>
              </div>`;
          });
        }
        list.innerHTML = html;
      } catch (e) {
        list.innerHTML = `
          <div class="sr-header-bar">
            <span>Could not fetch instant results.</span>
            <div class="sr-actions">
              <button class="sr-pill-btn" onclick="openUrl('${escapeAttr(ddgProxyUrl)}', 'DDG: ${escapeAttr(query)}')">Search via Proxy</button>
              <button class="sr-pill-btn" onclick="openExternal('${escapeAttr(ddgWebUrl)}')">Open in Browser &#8599;</button>
            </div>
          </div>`;
      }
    }

    function openUrl(url, title, fromHistoryStack = false, directCdn = false) {
      const tab = getActiveTab();
      if (!tab) return;

      const cleanTitle = title || url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
      tab.mode = "web";
      tab.url = url;
      tab.title = cleanTitle;
      tab.direct = directCdn;

      if (!fromHistoryStack) {
        tab.stack = tab.stack.slice(0, tab.stackIndex + 1);
        tab.stack.push({ mode: "web", url, title: cleanTitle, direct: directCdn });
        tab.stackIndex = tab.stack.length - 1;
      }

      const frame = document.getElementById("frame-" + tab.id);
      if (frame) frame.src = directCdn ? url : buildProxyUrl(url);

      recordHistory(url, cleanTitle);
      renderTabBar();
      syncViewportToActiveTab();
    }

    function openDirect() {
      const tab = getActiveTab();
      if (tab && tab.url) location.href = tab.url;
    }

    function goHome() {
      const tab = getActiveTab();
      if (!tab) return;
      tab.mode = "home";
      tab.url = "";
      tab.title = "New Tab";
      tab.stack.push({ mode: "home" });
      tab.stackIndex = tab.stack.length - 1;

      const frame = document.getElementById("frame-" + tab.id);
      if (frame) frame.src = "about:blank";

      renderTabBar();
      syncViewportToActiveTab();
    }

    function goBack() {
      const tab = getActiveTab();
      if (!tab) return;
      if (tab.stackIndex > 0) {
        tab.stackIndex--;
        const entry = tab.stack[tab.stackIndex];
        if (entry.mode === "home") {
          tab.mode = "home";
          tab.url = "";
          tab.title = "New Tab";
          renderTabBar();
          syncViewportToActiveTab();
        } else if (entry.mode === "arcade") {
          tab.mode = "arcade";
          tab.url = "";
          tab.title = "Nova Arcade";
          renderTabBar();
          syncViewportToActiveTab();
          renderArcade();
        } else if (entry.mode === "search") {
          runSearch(entry.query, true);
        } else {
          openUrl(entry.url, entry.title, true, !!entry.direct);
        }
      } else {
        goHome();
      }
    }

    function goForward() {
      const tab = getActiveTab();
      if (!tab || tab.stackIndex >= tab.stack.length - 1) return;
      tab.stackIndex++;
      const entry = tab.stack[tab.stackIndex];
      if (entry.mode === "home") {
        tab.mode = "home";
        tab.url = "";
        tab.title = "New Tab";
        renderTabBar();
        syncViewportToActiveTab();
      } else if (entry.mode === "arcade") {
        tab.mode = "arcade";
        tab.url = "";
        tab.title = "Nova Arcade";
        renderTabBar();
        syncViewportToActiveTab();
        renderArcade();
      } else if (entry.mode === "search") {
        runSearch(entry.query, true);
      } else {
        openUrl(entry.url, entry.title, true, !!entry.direct);
      }
    }

    function reloadPage() {
      const tab = getActiveTab();
      if (tab && tab.mode === "web" && tab.url) {
        const frame = document.getElementById("frame-" + tab.id);
        if (frame) frame.src = tab.direct ? tab.url : buildProxyUrl(tab.url);
      }
    }

    function toggleShield() {
      shieldOn = !shieldOn;
      const btn = document.getElementById("shield-btn");
      if (shieldOn) {
        btn.innerHTML = "&#128737; ON";
        btn.style.background = "var(--shield-bg)";
        btn.style.color = "var(--shield-text)";
      } else {
        btn.innerHTML = "&#128737; OFF";
        btn.style.background = "rgba(251,113,133,0.15)";
        btn.style.color = "var(--danger)";
      }
      reloadPage();
    }

    function escapeHtml(s) { return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
    function escapeAttr(s) { return String(s || "").replace(/'/g, "\\'").replace(/"/g, "&quot;"); }

    (async function init() {
      createTab();
      loadCdnGames();
      const saved = readSession();
      if (saved && saved.user && saved.token) {
        try {
          const res = await fetch(API_BASE + "/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: saved.user, token: saved.token })
          });
          const data = await res.json();
          if (data.ok) {
            currentUser = data.user;
            lightMode = !!data.lightMode;
            bookmarks = Array.isArray(data.bookmarks) ? data.bookmarks : [...starterBookmarks];
            applyTheme();
            renderBookmarks();
          } else {
            clearSession();
          }
        } catch (e) {}
      }
    })();
  </script>
</body>
</html>
