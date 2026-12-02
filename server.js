const express = require("express");
const app = express();

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  next();
});

// Known ad & tracker domains to block on the server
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
  "scorecardresearch.com"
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

  try {
    const response = await fetch(targetUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"
      }
    });

    const contentType = response.headers.get("content-type") || "text/html";
    res.setHeader("Content-Type", contentType);
    res.removeHeader("X-Frame-Options");
    res.removeHeader("Content-Security-Policy");

    if (contentType.includes("text/html")) {
      let html = await response.text();

      let adBlockPayload = "";
      if (blockAds) {
        // Strip external ad scripts before sending HTML to the phone
        html = html.replace(
          /<script[^>]+src=["'][^"']*(doubleclick|googlesyndication|adnxs|criteo|taboola|outbrain|pubmatic|amazon-adsystem|mgid)[^"']*["'][^>]*><\/script>/gi,
          ""
        );

        // Inject CSS + runtime observer to hide remaining ad slots & popups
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
            setInterval(function() {
              document.querySelectorAll('ins.adsbygoogle,[id*="google_ads"],[id*="div-gpt-ad"],.taboola,.OUTBRAIN').forEach(function(el) {
                el.style.setProperty('display', 'none', 'important');
              });
            }, 800);
          </script>
        `;
      }

      const inject = `<base href="${targetUrl}">${adBlockPayload}`;
      html = html.includes("<head>")
        ? html.replace("<head>", `<head>${inject}`)
        : inject + html;

      return res.send(html);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    res.send(buffer);
  } catch (err) {
    res.status(500).send("Could not load page: " + err.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Proxy running on port " + PORT));
