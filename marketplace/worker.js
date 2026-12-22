const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "x-content-type-options": "nosniff", "cache-control": "no-store" };
const CURRENCIES = new Set(["MYR", "MMK", "SGD", "USD"]);
const CONDITIONS = new Set(["new", "like_new", "good", "fair", "parts"]);
const MAX_LIMIT = 40;
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extra } });
const clean = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();

async function sessionUser(request, env) {
  // Fail closed: AUTH must be a private service binding to the central ITWORLDKL
  // session verifier. Never trust user IDs or roles supplied by the browser.
  if (!env.AUTH || typeof env.AUTH.fetch !== "function") return null;
  const cookie = request.headers.get("Cookie");
  if (!cookie) return null;
  const response = await env.AUTH.fetch("https://auth.internal/internal/verify", {
    method: "POST",
    headers: { "content-type": "application/json", "cookie": cookie, "accept": "application/json" },
    body: JSON.stringify({ audience: "marketplace" })
  });
  if (!response.ok) return null;
  const result = await response.json().catch(() => null);
  const userId = result?.authenticated === true && typeof result.user?.id === "string" ? result.user.id : "";
  return userId ? { id: userId, role: typeof result.user.role === "string" ? result.user.role : "user" } : null;
}
function requireDb(env) { return env.DB && typeof env.DB.prepare === "function"; }
function listingSelect() {
  return `SELECT l.id,l.title,l.description,l.price_minor,l.currency,l.condition,l.location_text,l.view_count,l.created_at,l.published_at,c.slug AS category_slug,c.name_en AS category_name FROM marketplace_listings l JOIN marketplace_categories c ON c.id=l.category_id WHERE l.status='active' AND l.deleted_at IS NULL`;
}
async function withImages(env, rows) {
  if (!rows.length) return [];
  const ids = rows.map(row => row.id);
  const placeholders = ids.map(() => "?").join(",");
  const result = await env.DB.prepare(`SELECT listing_id,id,r2_key,alt_text,sort_order FROM marketplace_listing_images WHERE listing_id IN (${placeholders}) ORDER BY sort_order`).bind(...ids).all();
  const byListing = new Map();
  for (const image of result.results || []) {
    const list = byListing.get(image.listing_id) || [];
    const base = (env.MEDIA_BASE_URL || "").replace(/\/$/, "");
    list.push({ id: image.id, url: base && /^[a-zA-Z0-9/_-]+$/.test(image.r2_key) ? base + "/" + image.r2_key : null, alt_text: image.alt_text });
    byListing.set(image.listing_id, list);
  }
  return rows.map(row => ({ ...row, images: byListing.get(row.id) || [] }));
}
async function categories(env) {
  const result = await env.DB.prepare("SELECT id,slug,name_en,name_mm,parent_id FROM marketplace_categories WHERE is_active=1 ORDER BY sort_order,name_en").all();
  return json({ items: result.results || [] });
}
async function browse(request, env, url) {
  const p = url.searchParams;
  const where = ["l.status='active'", "l.deleted_at IS NULL", "c.is_active=1"];
  const values = [];
  const q = clean(p.get("q"), 100);
  if (q) { where.push("(l.title LIKE ? ESCAPE '\\' OR l.description LIKE ? ESCAPE '\\')"); const term = "%" + q.replace(/[\\%_]/g, "\\$&") + "%"; values.push(term, term); }
  const category = clean(p.get("category"), 80);
  if (category) { where.push("c.slug=?"); values.push(category); }
  const location = clean(p.get("location"), 100);
  if (location) { where.push("l.location_text LIKE ?"); values.push("%" + location + "%"); }
  const currency = clean(p.get("currency"), 3).toUpperCase();
  if (currency && CURRENCIES.has(currency)) { where.push("l.currency=?"); values.push(currency); }
  const condition = clean(p.get("condition"), 20);
  if (condition && CONDITIONS.has(condition)) { where.push("l.condition=?"); values.push(condition); }
  for (const [param, op] of [["minPrice", ">="], ["maxPrice", "<="]]) {
    const raw = p.get(param);
    if (raw !== null && raw !== "" && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw))) { where.push("l.price_minor" + op + "?"); values.push(Number(raw)); }
  }
  const sort = p.get("sort");
  const order = sort === "price_asc" ? "l.price_minor ASC,l.id ASC" : sort === "price_desc" ? "l.price_minor DESC,l.id DESC" : "l.published_at DESC,l.id DESC";
  const limitRaw = Number(p.get("limit") || 18);
  const limit = Number.isInteger(limitRaw) ? Math.min(MAX_LIMIT, Math.max(1, limitRaw)) : 18;
  const cursor = p.get("cursor");
  if (cursor) {
    const split = cursor.indexOf("~");
    const key = split >= 0 ? cursor.slice(0, split) : "";
    const listingId = split >= 0 ? cursor.slice(split + 1) : "";
    if (key && listingId) {
      if (sort === "price_asc" && /^\\d+$/.test(key)) { where.push("(l.price_minor>? OR (l.price_minor=? AND l.id>?))"); values.push(Number(key), Number(key), listingId); }
      else if (sort === "price_desc" && /^\\d+$/.test(key)) { where.push("(l.price_minor<? OR (l.price_minor=? AND l.id<?))"); values.push(Number(key), Number(key), listingId); }
      else if (sort !== "price_asc" && sort !== "price_desc") { where.push("(l.published_at<? OR (l.published_at=? AND l.id<?))"); values.push(key, key, listingId); }
    }
  }
  const rows = await env.DB.prepare(listingSelect().replace("WHERE l.status='active' AND l.deleted_at IS NULL", "WHERE " + where.join(" AND ")) + " ORDER BY " + order + " LIMIT ?").bind(...values, limit + 1).all();
  const hasMore = (rows.results || []).length > limit;
  const page = (rows.results || []).slice(0, limit);
  const items = await withImages(env, page);
  const last = page[page.length - 1];
  const cursorKey = sort === "price_asc" || sort === "price_desc" ? String(last?.price_minor ?? "") : (last?.published_at || "");
  return json({ items, nextCursor: hasMore && last ? cursorKey + "~" + last.id : null });
}
async function detail(env, listingId) {
  const row = await env.DB.prepare(listingSelect() + " AND l.id=?").bind(listingId).first();
  if (!row) return null;
  const [item] = await withImages(env, [row]);
  return item;
}
async function createListing(request, env, user) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "A JSON request body is required" }, 400);
  const title = clean(body.title, 120), description = clean(body.description, 10000);
  const location = clean(body.location_text, 120), currency = clean(body.currency, 3).toUpperCase();
  const condition = clean(body.condition, 20), categorySlug = clean(body.category, 80);
  const price = Number(body.price_minor);
  if (title.length < 3 || description.length < 10 || !location || !Number.isSafeInteger(price) || price < 0 || !CURRENCIES.has(currency) || !CONDITIONS.has(condition) || !categorySlug) return json({ error: "Please provide a valid title, description, price, currency, condition, category and location." }, 400);
  const category = await env.DB.prepare("SELECT id FROM marketplace_categories WHERE slug=? AND is_active=1").bind(categorySlug).first();
  if (!category) return json({ error: "Category not found" }, 400);
  const listingId = id();
  await env.DB.prepare("INSERT INTO marketplace_listings (id,seller_user_id,category_id,title,description,price_minor,currency,condition,location_text,status) VALUES (?,?,?,?,?,?,?,?,?,'draft')").bind(listingId,user.id,category.id,title,description,price,currency,condition,location).run();
  return json({ item: { id: listingId, status: "draft" } }, 201);
}
async function updateListing(request, env, user, listingId) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "A JSON request body is required" }, 400);
  const current = await env.DB.prepare("SELECT * FROM marketplace_listings WHERE id=? AND seller_user_id=? AND deleted_at IS NULL").bind(listingId,user.id).first();
  if (!current) return json({ error: "Listing not found" }, 404);
  if (!["draft","active","paused"].includes(current.status)) return json({ error: "This listing can no longer be edited" }, 409);
  const title = body.title === undefined ? current.title : clean(body.title,120);
  const description = body.description === undefined ? current.description : clean(body.description,10000);
  const location = body.location_text === undefined ? current.location_text : clean(body.location_text,120);
  const price = body.price_minor === undefined ? current.price_minor : Number(body.price_minor);
  const currency = body.currency === undefined ? current.currency : clean(body.currency,3).toUpperCase();
  const condition = body.condition === undefined ? current.condition : clean(body.condition,20);
  if (title.length<3||description.length<10||!location||!Number.isSafeInteger(price)||price<0||!CURRENCIES.has(currency)||!CONDITIONS.has(condition)) return json({error:"Invalid listing fields"},400);
  await env.DB.prepare("UPDATE marketplace_listings SET title=?,description=?,location_text=?,price_minor=?,currency=?,condition=?,updated_at=? WHERE id=? AND seller_user_id=?").bind(title,description,location,price,currency,condition,now(),listingId,user.id).run();
  return json({ok:true});
}
async function myListings(env,user) {
  const rows = await env.DB.prepare("SELECT id,title,price_minor,currency,condition,location_text,status,created_at,updated_at FROM marketplace_listings WHERE seller_user_id=? AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 100").bind(user.id).all();
  return json({items:rows.results||[]});
}
async function saveListing(env,user,listingId,remove=false) {
  const listing = await env.DB.prepare("SELECT id FROM marketplace_listings WHERE id=? AND status='active' AND deleted_at IS NULL").bind(listingId).first();
  if (!listing) return json({error:"Listing not found"},404);
  if (remove) await env.DB.prepare("DELETE FROM marketplace_saved_listings WHERE user_id=? AND listing_id=?").bind(user.id,listingId).run();
  else await env.DB.prepare("INSERT OR IGNORE INTO marketplace_saved_listings (user_id,listing_id) VALUES (?,?)").bind(user.id,listingId).run();
  return json({ok:true});
}
async function savedListings(env,user) {
  const rows=await env.DB.prepare(listingSelect().replace("WHERE l.status='active' AND l.deleted_at IS NULL","JOIN marketplace_saved_listings s ON s.listing_id=l.id WHERE l.status='active' AND l.deleted_at IS NULL AND s.user_id=?")+" ORDER BY s.created_at DESC LIMIT 100").bind(user.id).all();
  return json({items:await withImages(env,rows.results||[])});
}
async function startConversation(env,user,listingId) {
  const listing=await env.DB.prepare("SELECT id,seller_user_id FROM marketplace_listings WHERE id=? AND status='active' AND deleted_at IS NULL").bind(listingId).first();
  if(!listing)return json({error:"Listing not found"},404);
  if(listing.seller_user_id===user.id)return json({error:"You cannot message yourself"},400);
  let conversation=await env.DB.prepare("SELECT id FROM marketplace_conversations WHERE listing_id=? AND buyer_user_id=?").bind(listingId,user.id).first();
  if(!conversation){const conversationId=id();await env.DB.prepare("INSERT INTO marketplace_conversations (id,listing_id,buyer_user_id,seller_user_id) VALUES (?,?,?,?)").bind(conversationId,listingId,user.id,listing.seller_user_id).run();conversation={id:conversationId};}
  return json({conversationId:conversation.id},201);
}
async function conversations(env,user) {
  const rows=await env.DB.prepare("SELECT c.id,c.listing_id,c.buyer_user_id,c.seller_user_id,c.updated_at,l.title,(SELECT body FROM marketplace_messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message FROM marketplace_conversations c JOIN marketplace_listings l ON l.id=c.listing_id WHERE c.buyer_user_id=? OR c.seller_user_id=? ORDER BY c.updated_at DESC LIMIT 100").bind(user.id,user.id).all();
  return json({items:rows.results||[]});
}
async function messages(env,user,conversationId) {
  const conversation=await env.DB.prepare("SELECT id FROM marketplace_conversations WHERE id=? AND (buyer_user_id=? OR seller_user_id=?)").bind(conversationId,user.id,user.id).first();
  if(!conversation)return json({error:"Conversation not found"},404);
  const rows=await env.DB.prepare("SELECT id,sender_user_id,body,created_at,read_at FROM marketplace_messages WHERE conversation_id=? ORDER BY created_at ASC LIMIT 200").bind(conversationId).all();
  return json({items:rows.results||[]});
}
async function sendMessage(request,env,user,conversationId) {
  const conversation=await env.DB.prepare("SELECT id FROM marketplace_conversations WHERE id=? AND (buyer_user_id=? OR seller_user_id=?)").bind(conversationId,user.id,user.id).first();
  if(!conversation)return json({error:"Conversation not found"},404);
  const body=await request.json().catch(()=>null), message=clean(body?.body,3000);
  if(!message)return json({error:"Message must contain 1–3000 characters"},400);
  const messageId=id(), timestamp=now();
  await env.DB.prepare("INSERT INTO marketplace_messages (id,conversation_id,sender_user_id,body,created_at) VALUES (?,?,?,?,?)").bind(messageId,conversationId,user.id,message,timestamp).run();
  await env.DB.prepare("UPDATE marketplace_conversations SET updated_at=? WHERE id=?").bind(timestamp,conversationId).run();
  return json({id:messageId,created_at:timestamp},201);
}
async function reportListing(request,env,user) {
  const body=await request.json().catch(()=>null);
  const listingId=clean(body?.listing_id,36), reportedUserId=clean(body?.reported_user_id,128);
  const reason=clean(body?.reason,32), details=clean(body?.details,2000);
  const allowed=new Set(["spam","fraud_suspected","prohibited_item","misleading","harassment","other"]);
  if((!listingId&&!reportedUserId)||!allowed.has(reason))return json({error:"Provide a listing or user and a valid report reason"},400);
  if(listingId){const listing=await env.DB.prepare("SELECT id FROM marketplace_listings WHERE id=? AND status='active' AND deleted_at IS NULL").bind(listingId).first();if(!listing)return json({error:"Listing not found"},404);}
  const reportId=id();
  await env.DB.prepare("INSERT INTO marketplace_reports (id,reporter_user_id,listing_id,reported_user_id,reason,details) VALUES (?,?,?,?,?,?)").bind(reportId,user.id,listingId||null,reportedUserId||null,reason,details).run();
  return json({ok:true,id:reportId},201);
}
async function adminQueue(env,user) {
  if(user.role!=="admin"&&user.role!=="moderator")return json({error:"Moderator access required"},403);
  const rows=await env.DB.prepare("SELECT l.id,l.title,l.description,l.price_minor,l.currency,l.condition,l.location_text,l.created_at,c.name_en AS category_name FROM marketplace_listings l JOIN marketplace_categories c ON c.id=l.category_id WHERE l.status='pending' AND l.deleted_at IS NULL ORDER BY l.created_at ASC LIMIT 100").all();
  return json({items:rows.results||[]});
}
async function moderateListing(request,env,user,listingId) {
  if(user.role!=="admin"&&user.role!=="moderator")return json({error:"Moderator access required"},403);
  const body=await request.json().catch(()=>null), action=clean(body?.action,16), note=clean(body?.note,1000);
  if(!["approve","reject"].includes(action))return json({error:"Action must be approve or reject"},400);
  const status=action==="approve"?"active":"rejected", timestamp=now();
  const result=await env.DB.prepare("UPDATE marketplace_listings SET status=?,moderation_note=?,published_at=?,updated_at=? WHERE id=? AND status='pending' AND deleted_at IS NULL").bind(status,note,timestamp,timestamp,listingId).run();
  return result.meta.changes?json({ok:true,status}):json({error:"Pending listing not found"},404);
}
export default {
  async fetch(request,env) {
    const url=new URL(request.url), path=url.pathname.replace(/\/$/,"")||"/";
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{...JSON_HEADERS,"access-control-allow-methods":"GET,POST,PATCH,PUT,DELETE,OPTIONS","access-control-allow-headers":"Accept,Content-Type"}});
    if(!path.startsWith("/api/marketplace"))return json({error:"Not found"},404);
    if(!requireDb(env))return json({error:"Marketplace database is not configured"},503);
    try {
      const route=path.slice("/api/marketplace".length)||"/";
      if(request.method==="GET"&&route==="/categories")return await categories(env);
      if(request.method==="GET"&&route==="/listings")return await browse(request,env,url);
      const detailMatch=route.match(/^\/listings\/([a-f0-9-]{36})$/i);
      if(request.method==="GET"&&detailMatch){const item=await detail(env,detailMatch[1]);if(!item)return json({error:"Listing not found"},404);await env.DB.prepare("UPDATE marketplace_listings SET view_count=view_count+1 WHERE id=?").bind(item.id).run();return json({item});}
      const user=await sessionUser(request,env);
      if(!user)return json({error:"Sign in with your ITWORLDKL account to continue",loginUrl:"/user/login?returnTo=%2Fmarketplace%2F"},401);
      if(request.method==="POST"&&route==="/listings")return await createListing(request,env,user);
      if(request.method==="GET"&&route==="/me/listings")return await myListings(env,user);
      if(request.method==="GET"&&route==="/me/saved")return await savedListings(env,user);
      const listingMatch=route.match(/^\/listings\/([a-f0-9-]{36})(?:\/(publish|pause|mark-sold|save|conversations))?$/i);
      if(listingMatch){const listingId=listingMatch[1],action=listingMatch[2]||"";
        if(request.method==="PATCH"&&!action)return await updateListing(request,env,user,listingId);
        if(request.method==="DELETE"&&!action){const result=await env.DB.prepare("UPDATE marketplace_listings SET status='removed',deleted_at=?,updated_at=? WHERE id=? AND seller_user_id=? AND deleted_at IS NULL").bind(now(),now(),listingId,user.id).run();return result.meta.changes?json({ok:true}):json({error:"Listing not found"},404);}
        if(request.method==="POST"&&["publish","pause","mark-sold"].includes(action)){const next=action==="publish"?"pending":action==="pause"?"paused":"sold";const allowed=action==="publish"?"draft,paused":action==="pause"?"active":"active,paused";const result=await env.DB.prepare("UPDATE marketplace_listings SET status=?,updated_at=? WHERE id=? AND seller_user_id=? AND status IN ("+allowed.split(",").map(()=>"?").join(",")+") AND deleted_at IS NULL").bind(next,now(),listingId,user.id,...allowed.split(",")).run();return result.meta.changes?json({ok:true,status:next}):json({error:"Listing not found or invalid state transition"},409);}
        if(action==="save"&&request.method==="PUT")return await saveListing(env,user,listingId,false);
        if(action==="save"&&request.method==="DELETE")return await saveListing(env,user,listingId,true);
        if(action==="conversations"&&request.method==="POST")return await startConversation(env,user,listingId);
      }
      if(request.method==="POST"&&route==="/reports")return await reportListing(request,env,user);
      if(request.method==="GET"&&route==="/admin/listings/pending")return await adminQueue(env,user);
      const moderationMatch=route.match(/^\\/admin\\/listings\\/([a-f0-9-]{36})\\/moderate$/i);
      if(request.method==="POST"&&moderationMatch)return await moderateListing(request,env,user,moderationMatch[1]);
      if(request.method==="GET"&&route==="/conversations")return await conversations(env,user);
      const conversationMatch=route.match(/^\/conversations\/([a-f0-9-]{36})\/messages$/i);
      if(conversationMatch){if(request.method==="GET")return await messages(env,user,conversationMatch[1]);if(request.method==="POST")return await sendMessage(request,env,user,conversationMatch[1]);}
      return json({error:"Not found"},404);
    } catch(error) {
      console.error("Marketplace API error",error);
      return json({error:"Marketplace request could not be completed"},500);
    }
  }
};