const COOKIE = "itw_session";
const ITERATIONS = 310000;
const SESSION_DAYS = 7;
const ALLOWED_ORIGINS = new Set(["https://itworldkl.com", "https://www.itworldkl.com"]);
const encoder = new TextEncoder();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers
    }
  });
}
function html(title, body) {
  return new Response("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + title + " | ITWORLDKL</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#0d141c;color:#edf3f8;font:15px/1.5 system-ui,sans-serif}.card{width:min(100%,440px);padding:28px;border:1px solid #304152;border-radius:18px;background:#17222e}h1{margin:12px 0 4px;font-size:27px}.muted{color:#a5b4c3;font-size:13px;margin:0 0 20px}.brand{color:#9fc5e2;font-size:12px;font-weight:800;letter-spacing:1.5px}label{display:block;margin:14px 0 6px;font-size:12px;font-weight:700}input{width:100%;padding:12px;border:1px solid #344656;border-radius:9px;background:#101923;color:#fff;font:inherit}button,.btn{display:block;width:100%;margin-top:18px;padding:12px;border:0;border-radius:9px;background:#3978a5;color:#fff;font-weight:700;text-align:center;text-decoration:none;cursor:pointer}.links{display:flex;justify-content:space-between;margin-top:18px;font-size:12px}a{color:#9fc5e2;text-decoration:none}.notice{display:none;color:#ffd18b;font-size:12px;margin-top:12px}.notice.show{display:block}.row{padding:12px 0;border-bottom:1px solid #304152}.row span{display:block;color:#9aabba;font-size:11px}</style></head><body>" + body + "</body></html>", {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "same-origin",
      "x-frame-options": "DENY",
      "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    }
  });
}
function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromBase64url(value) {
  let s = value.replace(/-/g, "+").replace(/_/g, "/");
  s += "===".slice((s.length + 3) % 4);
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
async function sha256(value) {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}
async function derivePassword(password, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  return base64url(new Uint8Array(await crypto.subtle.deriveBits({
    name: "PBKDF2", hash: "SHA-256", salt: fromBase64url(salt), iterations: ITERATIONS
  }, key, 256)));
}
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function getCookie(request) {
  const cookie = request.headers.get("Cookie") || "";
  for (const part of cookie.split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === COOKIE) return part.slice(index + 1).trim();
  }
  return "";
}
function sessionCookie(token) {
  return COOKIE + "=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + (SESSION_DAYS * 86400);
}
function originAllowed(request) {
  return ALLOWED_ORIGINS.has(request.headers.get("Origin") || "");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[char]);
}
function authPage(register) {
  const title = register ? "Create your account" : "Welcome back";
  const fields = register
    ? '<label>Full name</label><input name="full_name" minlength="2" maxlength="80" required><label>Email</label><input name="email" type="email" maxlength="254" required><label>Password (12+ characters)</label><input id="pw" name="password" type="password" minlength="12" maxlength="128" required><label>Confirm password</label><input id="confirm" type="password" minlength="12" maxlength="128" required>'
    : '<label>Email</label><input name="email" type="email" maxlength="254" required><label>Password</label><input name="password" type="password" maxlength="128" required>';
  const endpoint = register ? "/user/register" : "/user/login";
  const switcher = register ? '<a href="/user/login">Sign in</a>' : '<a href="/user/register">Create account</a>';
  let script = 'const f=document.querySelector("form"),n=document.querySelector(".notice");f.addEventListener("submit",async e=>{e.preventDefault();';
  if (register) script += 'if(document.querySelector("#pw").value!==document.querySelector("#confirm").value){n.textContent="Passwords do not match";n.classList.add("show");return;}';
  script += 'try{const d=Object.fromEntries(new FormData(f));delete d.confirm;const r=await fetch("' + endpoint + '",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(d)});const x=await r.json();if(!r.ok)throw Error(x.error||"Request failed");location.href="/profile/";}catch(x){n.textContent=x.message;n.classList.add("show");}});';
  const body = '<main class="card"><div class="brand">ITWORLDKL · ONE ACCOUNT</div><h1>' + title + '</h1><p class="muted">One account for services across itworldkl.com.</p><form>' + fields + '<button>' + (register ? "Create account" : "Sign in") + '</button></form><div class="notice" role="alert"></div><div class="links">' + switcher + '<a href="/">Main site</a></div></main><script>' + script + '</script>';
  return html(title, body);
}
async function getUser(request, env) {
  const token = getCookie(request);
  if (token.length < 32 || token.length > 100) return null;
  const now = new Date().toISOString();
  const user = await env.DB.prepare(
    "SELECT u.id,u.uuid,u.email,u.full_name,u.is_active,u.created_at,s.session_token_hash " +
    "FROM sessions s JOIN users u ON u.id=s.user_id " +
    "WHERE s.session_token_hash=? AND s.expires_at>? AND s.revoked_at IS NULL AND u.is_active=1 LIMIT 1"
  ).bind(await sha256(token), now).first();
  return user || null;
}
async function createSession(userId, request, env) {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const ip = request.headers.get("CF-Connecting-IP") || null;
  const agent = (request.headers.get("User-Agent") || "").slice(0, 512) || null;
  await env.DB.prepare(
    "INSERT INTO sessions(session_token_hash,user_id,ip_address,user_agent,expires_at) VALUES(?,?,?,?,?)"
  ).bind(await sha256(token), userId, ip, agent, new Date(Date.now() + SESSION_DAYS * 86400000).toISOString()).run();
  return token;
}
async function register(request, env) {
  if (!originAllowed(request)) return json({ error: "Request origin rejected" }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const name = typeof body.full_name === "string" ? body.full_name.trim() : (typeof body.display_name === "string" ? body.display_name.trim() : "");
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (name.length < 2 || name.length > 80) return json({ error: "Full name must be 2–80 characters" }, 400);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email" }, 400);
  if (password.length < 12 || password.length > 128) return json({ error: "Password must be 12–128 characters" }, 400);
  const salt = base64url(crypto.getRandomValues(new Uint8Array(16)));
  const digest = await derivePassword(password, salt);
  let result;
  try {
    result = await env.DB.prepare(
      "INSERT INTO users(uuid,email,password_hash,full_name) VALUES(?,?,?,?)"
    ).bind(crypto.randomUUID(), email, salt + "." + digest, name).run();
  } catch {
    return json({ error: "An account with this email may already exist" }, 409);
  }
  const userId = Number(result.meta?.last_row_id);
  const token = await createSession(userId, request, env);
  return json({ ok: true, user: { id: userId, email, display_name: name, full_name: name } }, 201, { "set-cookie": sessionCookie(token) });
}
async function login(request, env) {
  if (!originAllowed(request)) return json({ error: "Request origin rejected" }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length > 128) {
    return json({ error: "Email or password is incorrect" }, 400);
  }
  const user = await env.DB.prepare(
    "SELECT id,email,full_name,password_hash,is_active FROM users WHERE email=? COLLATE NOCASE LIMIT 1"
  ).bind(email).first();
  const stored = typeof user?.password_hash === "string" ? user.password_hash.split(".") : [];
  const candidate = stored.length === 2 ? await derivePassword(password, stored[0]) : await derivePassword(password, "dGVzdC1kdW1teS1zYWx0");
  if (!user || Number(user.is_active) !== 1 || stored.length !== 2 || !safeEqual(candidate, stored[1])) {
    return json({ error: "Email or password is incorrect" }, 401);
  }
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE users SET last_login_at=?,updated_at=? WHERE id=?").bind(now, now, user.id).run();
  const token = await createSession(user.id, request, env);
  const access = await env.DB.prepare(
    "SELECT role FROM user_platform_access WHERE user_id=? AND platform_key='admin' LIMIT 1"
  ).bind(user.id).first();
  return json({ ok: true, user: { id: user.id, email: user.email, display_name: user.full_name, full_name: user.full_name, role: access?.role || "user" } }, 200, { "set-cookie": sessionCookie(token) });
}
async function logout(request, env) {
  if (!originAllowed(request)) return json({ error: "Request origin rejected" }, 403);
  const token = getCookie(request);
  if (token) {
    await env.DB.prepare("UPDATE sessions SET revoked_at=? WHERE session_token_hash=? AND revoked_at IS NULL")
      .bind(new Date().toISOString(), await sha256(token)).run();
  }
  return json({ ok: true }, 200, { "set-cookie": COOKIE + "=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
}
async function requireAdmin(request, env) {
  const user = await getUser(request, env);
  if (!user) return { error: json({ error: "Authentication required" }, 401) };
  const access = await env.DB.prepare(
    "SELECT role FROM user_platform_access WHERE user_id=? AND platform_key='admin' LIMIT 1"
  ).bind(user.id).first();
  if (access?.role !== "admin") return { error: json({ error: "Administrator access required" }, 403) };
  return { user };
}
async function adminRequest(request, env, url) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;
  const path = url.pathname.replace(/\/+$/, "");
  if (request.method === "GET" && path === "/user/admin/me") {
    return json({ authenticated: true, admin: true, user: { id: auth.user.id, email: auth.user.email, full_name: auth.user.full_name } });
  }
  if (request.method === "GET" && path === "/user/admin/users") {
    const result = await env.DB.prepare(
      "SELECT u.id,u.uuid,u.email,u.full_name,u.is_active,u.email_verified,u.created_at,u.last_login_at,COALESCE(a.role,'user') AS role " +
      "FROM users u LEFT JOIN user_platform_access a ON a.user_id=u.id AND a.platform_key='admin' ORDER BY u.created_at DESC LIMIT 500"
    ).all();
    return json({ users: (result.results || []).map(u => ({ ...u, name: u.full_name, status: Number(u.is_active) === 1 ? "Active" : "Inactive", date: u.created_at?.slice(0, 10) || "" })) });
  }
  const match = path.match(/^\/user\/admin\/users\/(\d+)$/);
  if (request.method === "PATCH" && match) {
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
    const id = Number(match[1]);
    const target = await env.DB.prepare("SELECT id FROM users WHERE id=?").bind(id).first();
    if (!target) return json({ error: "User not found" }, 404);
    const name = typeof body.full_name === "string" ? body.full_name.trim() : null;
    const active = typeof body.is_active === "boolean" ? (body.is_active ? 1 : 0) : null;
    const role = ["user", "editor", "admin"].includes(body.role) ? body.role : null;
    if (name !== null && (name.length < 2 || name.length > 80)) return json({ error: "Full name must be 2–80 characters" }, 400);
    if (name !== null) await env.DB.prepare("UPDATE users SET full_name=?,updated_at=? WHERE id=?").bind(name, new Date().toISOString(), id).run();
    if (active !== null) {
      await env.DB.prepare("UPDATE users SET is_active=?,updated_at=? WHERE id=?").bind(active, new Date().toISOString(), id).run();
      if (!active) await env.DB.prepare("UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL").bind(new Date().toISOString(), id).run();
    }
    if (role !== null) {
      if (role === "user") {
        await env.DB.prepare("DELETE FROM user_platform_access WHERE user_id=? AND platform_key='admin'").bind(id).run();
      } else {
        await env.DB.prepare(
          "INSERT INTO user_platform_access(user_id,platform_key,role) VALUES(?,'admin',?) ON CONFLICT(user_id,platform_key) DO UPDATE SET role=excluded.role"
        ).bind(id, role).run();
      }
    }
    await env.DB.prepare("INSERT INTO audit_logs(actor_user_id,action,target_type,target_id,ip_address) VALUES(?,?,?,?,?)")
      .bind(auth.user.id, "admin.user.update", "user", String(id), request.headers.get("CF-Connecting-IP") || null).run();
    return json({ ok: true });
  }
  return json({ error: "Not found" }, 404);
}
async function profilePage(user, env) {
  const access = await env.DB.prepare("SELECT role FROM user_platform_access WHERE user_id=? AND platform_key='admin' LIMIT 1").bind(user.id).first();
  const body = '<main class="card"><div class="brand">ITWORLDKL · YOUR ACCOUNT</div><h1>Welcome, ' + escapeHtml(user.full_name) + '</h1><p class="muted">Your central ITWORLDKL profile.</p><div class="row"><span>Full name</span><b>' + escapeHtml(user.full_name) + '</b></div><div class="row"><span>Email</span><b>' + escapeHtml(user.email) + '</b></div><div class="row"><span>Member since</span><b>' + escapeHtml(user.created_at.slice(0, 10)) + '</b></div>' + (access?.role === "admin" ? '<a class="btn" href="/admin/">Admin dashboard</a>' : '') + '<a class="btn" href="/">Main site</a><form id="out"><button>Log out</button></form></main><script>document.querySelector("#out").addEventListener("submit",async e=>{e.preventDefault();const r=await fetch("/user/logout",{method:"POST",credentials:"same-origin"});if(r.ok)location.href="/user/login";});</script>';
  return html("Profile", body);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (!env.DB) return json({ error: "Central identity database unavailable" }, 503);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "https://itworldkl.com", "access-control-allow-methods": "GET, POST, PATCH, OPTIONS", "access-control-allow-headers": "Content-Type", "vary": "Origin" } });
    if (request.method === "GET" && path === "/health") return json({ status: "ok", service: "itworldkl-auth", database: "central-identity" });
    try {
      if (path.startsWith("/user/admin/")) return await adminRequest(request, env, url);
      if (request.method === "GET" && (path === "/user" || path === "/user/login" || path === "/user/register")) {
        const current = await getUser(request, env);
        if (current) return Response.redirect(new URL("/profile/", url), 302);
        return authPage(path === "/user/register");
      }
      if (request.method === "POST" && path === "/user/register") return await register(request, env);
      if (request.method === "POST" && path === "/user/login") return await login(request, env);
      if (request.method === "POST" && path === "/user/logout") return await logout(request, env);
      if (request.method === "GET" && path === "/user/me") {
        const current = await getUser(request, env);
        if (!current) return json({ authenticated: false }, 401);
        const access = await env.DB.prepare("SELECT role FROM user_platform_access WHERE user_id=? AND platform_key='admin' LIMIT 1").bind(current.id).first();
        return json({ authenticated: true, user: { id: current.id, email: current.email, display_name: current.full_name, full_name: current.full_name, role: access?.role || "user" } });
      }
      if (request.method === "GET" && (path === "/profile" || path === "/profile/settings")) {
        const current = await getUser(request, env);
        return current ? await profilePage(current, env) : Response.redirect(new URL("/user/login?next=%2Fprofile%2F", url), 302);
      }
      return json({ error: "Not found" }, 404);
    } catch (error) {
      return json({ error: "Authentication service error", detail: error instanceof Error ? error.message : "Unknown error" }, 500);
    }
  }
};