const FEEDS = {
  MY: { source: "BERNAMA", url: "https://www.bernama.com/en/rssfeed.php/" },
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
  headers.set("access-control-allow-methods", "GET, OPTIONS");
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
  const upstream = await fetch("https://open-rates.currencyfreaks.com/rates", {
    headers: { accept: "application/json" },
    cf: { cacheTtl: 21600, cacheEverything: true }
  });
  if (!upstream.ok) throw new Error("Currency rates upstream returned " + upstream.status);
  const data = await upstream.json();
  const usdRates = data && data.rates;
  const myrPerUsd = Number(usdRates && usdRates.MYR);
  if (!usdRates || !Number.isFinite(myrPerUsd) || myrPerUsd <= 0) throw new Error("Currency rates payload is missing MYR");
  const rates = {};
  for (const code of ["USD", "SGD", "MMK"]) {
    const value = Number(usdRates[code]);
    if (Number.isFinite(value) && value > 0) rates[code] = value / myrPerUsd;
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
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsFor(request) });
    if (request.method !== "GET") return jsonResponse(request, { error: "Method not allowed" }, 405, { allow: "GET, OPTIONS" });
    if (url.pathname === "/health") return jsonResponse(request, { status: "ok", service: "itworldkl-api", timestamp: new Date().toISOString() });
    try {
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
