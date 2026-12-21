const FEEDS = {
  MY: { source: "Google News · Malaysia", url: "https://news.google.com/rss/search?q=Malaysia&hl=en-MY&gl=MY&ceid=MY:en" },
  MM: { source: "Myanmar Now", url: "https://myanmar-now.org/en/feed/" }
};

const ALLOWED_ORIGINS = new Set([
  "https://itworldkl.com", "https://www.itworldkl.com",
  "http://localhost:8000", "http://127.0.0.1:8000"
]);
const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "public, max-age=300, s-maxage=900, stale-while-revalidate=1800",
  "x-content-type-options": "nosniff"
};

function corsFor(request) {
  const origin = request.headers.get("Origin") || "";
  const headers = new Headers();
  if (ALLOWED_ORIGINS.has(origin)) {
    headers.set("access-control-allow-origin", origin);
    headers.set("vary", "Origin");
  }
  headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
  headers.set("access-control-allow-headers", "Accept, Content-Type");
  headers.set("access-control-max-age", "86400");
  return headers;
}
function jsonResponse(request, payload, status = 200, extraHeaders = {}) {
  const headers = corsFor(request);
  for (const [key, value] of Object.entries(JSON_HEADERS)) headers.set(key, value);
  for (const [key, value] of Object.entries(extraHeaders)) headers.set(key, value);
  return new Response(JSON.stringify(payload), { status, headers });
}
function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ");
}
function plainText(value) {
  return decodeXml(value.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}
function tagValue(block, names) {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
    const match = block.match(new RegExp("<" + escaped + "\\b[^>]*>([\\s\\S]*?)<\\/" + escaped + "\\s*>", "i"));
    if (match) return plainText(match[1]);
  }
  return "";
}
function parseFeed(xml) {
  const blocks = [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)];
  const items = [];
  for (const match of blocks.slice(0, 12)) {
    const block = match[2];
    const title = tagValue(block, ["title"]);
    let url = tagValue(block, ["link"]);
    if (!url) {
      const atomLink = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?\s*>/i);
      if (atomLink) url = decodeXml(atomLink[1]).trim();
    }
    if (!title || !url) continue;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:") continue;
      const published = tagValue(block, ["pubDate", "published", "updated", "dc:date"]);
      const date = published ? new Date(published) : null;
      items.push({
        title: title.slice(0, 240), url: parsed.href,
        publishedAt: date && !Number.isNaN(date.valueOf()) ? date.toISOString() : null
      });
    } catch { /* Ignore malformed publisher entries. */ }
  }
  return items;
}
async function getRates(request) {
  const upstream = await fetch("https://open-rates.currencyfreaks.com/rates?base=MYR", {
    headers: { accept: "application/json" },
    cf: { cacheTtl: 21600, cacheEverything: true }
  });
  if (!upstream.ok) throw new Error("Currency rates upstream returned " + upstream.status);
  const data = await upstream.json();
  const usdRates = data && data.rates;
  if (!usdRates || data.base !== "MYR") throw new Error("Currency rates payload must use MYR as its base");
  const rates = {};
  for (const code of ["USD", "SGD", "MMK"]) {
    const value = Number(usdRates[code]);
    if (Number.isFinite(value) && value > 0) rates[code] = value;
  }
  if (Object.keys(rates).length !== 3) throw new Error("Currency rates payload is missing a requested currency");
  return jsonResponse(request, {
    base: "MYR", rates,
    asOf: typeof data.date === "string" ? data.date : null,
    provider: "CurrencyFreaks Open Rates",
    source: "https://currencyfreaks.com/open-rates-api",
    disclaimer: "Daily indicative reference rates; not bank cash, remittance or executable market quotes."
  }, 200, { "cache-control": "public, max-age=1800, s-maxage=21600, stale-while-revalidate=3600" });
}
async function getNews(request, region) {
  const feed = FEEDS[region];
  const upstream = await fetch(feed.url, {
    headers: {
      accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      "user-agent": "ITWORLDKL-NewsReader/1.0 (+https://itworldkl.com)"
    },
    cf: { cacheTtl: 600, cacheEverything: true }
  });
  if (!upstream.ok) throw new Error(feed.source + " RSS returned " + upstream.status);
  const xml = await upstream.text();
  if (!xml || !/<(rss|feed|rdf:RDF)\b/i.test(xml)) throw new Error(feed.source + " returned an unrecognised feed");
  const items = parseFeed(xml).slice(0, 5);
  if (!items.length) throw new Error(feed.source + " feed contained no usable stories");
  return jsonResponse(request, { region, source: feed.source, updatedAt: new Date().toISOString(), items });
}


async function getShouts(request, env) {
  if (!env?.DB) return jsonResponse(request, { error: "Shoutbox database is not configured" }, 503, { "cache-control": "no-store" });
  const rows = await env.DB.prepare(
    "SELECT id, author, message, created_at AS createdAt FROM shout_messages WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 50"
  ).all();
  return jsonResponse(request, { items: (rows.results || []).reverse() }, 200, { "cache-control": "no-store" });
}
async function postShout(request, env) {
  if (!env?.DB) return jsonResponse(request, { error: "Shoutbox database is not configured" }, 503, { "cache-control": "no-store" });
  let body;
  try { body = await request.json(); } catch { return jsonResponse(request, { error: "A JSON body is required" }, 400, { "cache-control": "no-store" }); }
  const message = typeof body?.message === "string" ? body.message.trim().replace(/\\s+/g, " ") : "";
  const author = typeof body?.author === "string" ? body.author.trim().replace(/\\s+/g, " ").slice(0, 32) : "Guest";
  if (!message || message.length > 120) return jsonResponse(request, { error: "Message must contain 1–120 characters" }, 400, { "cache-control": "no-store" });
  if (/https?:\\/\\//i.test(message)) return jsonResponse(request, { error: "Links are not allowed in shoutbox messages" }, 400, { "cache-control": "no-store" });
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const ipHash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM shout_messages WHERE ip_hash = ? AND created_at >= datetime('now', '-1 minute')"
  ).bind(ipHash).first();
  if ((recent?.total || 0) >= 5) return jsonResponse(request, { error: "Please wait before sending another message" }, 429, { "cache-control": "no-store" });
  const result = await env.DB.prepare(
    "INSERT INTO shout_messages (author, message, ip_hash) VALUES (?, ?, ?)"
  ).bind(author || "Guest", message, ipHash).run();
  const item = await env.DB.prepare(
    "SELECT id, author, message, created_at AS createdAt FROM shout_messages WHERE id = ?"
  ).bind(result.meta.last_row_id).first();
  return jsonResponse(request, { item }, 201, { "cache-control": "no-store" });
}

async function getLive(request, env) {
  const title = typeof env?.LIVE_TITLE === "string" && env.LIVE_TITLE.trim()
    ? env.LIVE_TITLE.trim().slice(0, 80)
    : "ITWORLDKL Live";
  const rawUrl = typeof env?.LIVE_HLS_URL === "string" ? env.LIVE_HLS_URL.trim() : "";
  if (!rawUrl) {
    return jsonResponse(request, {
      configured: false,
      status: "offline",
      title,
      message: "Live broadcast is not configured yet."
    }, 200, { "cache-control": "no-store" });
  }
  let streamUrl;
  try {
    streamUrl = new URL(rawUrl);
  } catch {
    return jsonResponse(request, { configured: false, status: "offline", title, message: "The live stream URL is invalid." }, 503, { "cache-control": "no-store" });
  }
  if (streamUrl.protocol !== "https:" || !/\.m3u8$/i.test(streamUrl.pathname) || streamUrl.username || streamUrl.password) {
    return jsonResponse(request, { configured: false, status: "offline", title, message: "Configure a public HTTPS HLS (.m3u8) manifest URL." }, 503, { "cache-control": "no-store" });
  }
  return jsonResponse(request, {
    configured: true,
    status: "configured",
    title,
    format: "HLS",
    playbackUrl: streamUrl.href,
    message: "A stream source is configured. Playback availability depends on the broadcaster."
  }, 200, { "cache-control": "no-store" });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsFor(request) });
    if (!["GET", "POST"].includes(request.method)) return jsonResponse(request, { error: "Method not allowed" }, 405, { allow: "GET, POST, OPTIONS" });
    if (url.pathname === "/health") return jsonResponse(request, { status: "ok", service: "itworldkl-api", timestamp: new Date().toISOString() });
    try {
      if (url.pathname === "/api/live") return await getLive(request, env);
      if (url.pathname === "/api/shouts") return request.method === "POST" ? await postShout(request, env) : await getShouts(request, env);
      if (url.pathname === "/api/rates") return await getRates(request);
      if (url.pathname === "/api/news") {
        const region = (url.searchParams.get("region") || "").toUpperCase();
        if (!Object.prototype.hasOwnProperty.call(FEEDS, region)) return jsonResponse(request, { error: "region must be MY or MM" }, 400);
        return await getNews(request, region);
      }
      return jsonResponse(request, { error: "Not found" }, 404);
    } catch (error) {
      return jsonResponse(request, {
        error: "Upstream data is temporarily unavailable",
        detail: error instanceof Error ? error.message : "Unknown upstream error"
      }, 502, { "cache-control": "no-store" });
    }
  }
};
