const encoder = new TextEncoder();
const MAX_PAGE_SIZE = 100;
const MAX_CONTENT_LENGTH = 120_000;
const MAX_COMMENT_LENGTH = 5_000;
const DEFAULT_ORIGINS = ["https://grit36.com", "https://www.grit36.com", "http://localhost:8000", "http://127.0.0.1:8000"];

function response(data: unknown, status = 200, origin = "") {
  return new Response(JSON.stringify(data), { status, headers: {
    ...(origin ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {}),
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-blog-session",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store, max-age=0",
    "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff"
  } });
}
function base64Url(bytes: Uint8Array) {
  let binary = ""; bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
}
async function signedSession(secret: string) {
  const payload = base64Url(encoder.encode(JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000, scope: "blog-admin" })));
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  return `${payload}.${base64Url(signature)}`;
}
async function validSession(token: string, secret: string) {
  try {
    const [payload, signature, extra] = token.split("."); if (!payload || !signature || extra) return false;
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("HMAC", key, fromBase64Url(signature), encoder.encode(payload))) return false;
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    return data.scope === "blog-admin" && Number(data.exp) > Date.now();
  } catch { return false; }
}
async function sha256(value: string) { return base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))); }
function constantTimeEqual(left: string, right: string) {
  let difference = left.length ^ right.length; const max = Math.max(left.length, right.length);
  for (let index = 0; index < max; index++) difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  return difference === 0;
}
function adminHeaders(serviceKey: string) { return { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" }; }
function getServiceKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    return String(secretKeys.default || Object.values(secretKeys)[0] || "");
  } catch { return ""; }
}
async function databaseRequest(path: string, serviceKey: string, init: RequestInit = {}) {
  const projectUrl = Deno.env.get("SUPABASE_URL"); if (!projectUrl) throw new Error("Supabase URL is not available in the function environment.");
  const headers = new Headers(adminHeaders(serviceKey)); new Headers(init.headers || {}).forEach((value, key) => headers.set(key, value));
  const result = await fetch(`${projectUrl}/rest/v1/${path}`, { ...init, headers });
  if (!result.ok) throw new Error("The database request failed.");
  if (result.status === 204) return null;
  return await result.json();
}
async function rateLimitCall(name: string, ipHash: string, serviceKey: string) {
  return await databaseRequest(`rpc/${name}`, serviceKey, { method: "POST", body: JSON.stringify({ p_ip_hash: ipHash }) });
}
function numberInRange(value: unknown, fallback: number, min: number, max: number) {
  const parsed = Number(value); return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.floor(parsed))) : fallback;
}
async function queryPosts(isPublic: boolean | null, input: Record<string, unknown>, serviceKey: string) {
  const offset = numberInRange(input.offset, 0, 0, 10_000_000), limit = numberInRange(input.limit, 50, 1, MAX_PAGE_SIZE);
  const query = typeof input.query === "string" ? input.query.trim().toLocaleLowerCase() : "";
  const params = new URLSearchParams({ select: "id,title,content,category,is_public,published_at,created_at,updated_at", order: "published_at.desc,created_at.desc", limit: String(query ? 5000 : limit), offset: String(query ? 0 : offset) });
  if (isPublic === true) params.set("is_public", "eq.true");
  if (isPublic === false) params.set("is_public", "eq.false");
  if (typeof input.category === "string" && input.category.trim()) params.set("category", `eq.${input.category.trim()}`);
  const rows = await databaseRequest(`blog_posts?${params.toString()}`, serviceKey);
  if (!query) return rows;
  const matched = rows.filter((post: Record<string, unknown>) => `${post.title || ""}\n${post.category || ""}\n${post.content || ""}`.toLocaleLowerCase().includes(query));
  return matched.slice(offset, offset + limit);
}

Deno.serve(async request => {
  const origin = request.headers.get("origin") || "";
  const allowedOrigins = (Deno.env.get("BLOG_ALLOWED_ORIGINS") || DEFAULT_ORIGINS.join(",")).split(",").map(item => item.trim()).filter(Boolean);
  if (origin && !allowedOrigins.includes(origin)) return response({ error: "This site is not allowed to use the blog API." }, 403);
  if (request.method === "OPTIONS") return response({}, 200, origin);
  if (request.method !== "POST") return response({ error: "Method not allowed." }, 405, origin);
  const serviceKey = getServiceKey(), pinSecret = Deno.env.get("BLOG_ADMIN_PIN"), sessionSecret = Deno.env.get("BLOG_SESSION_SECRET");
  if (!serviceKey || !pinSecret || !sessionSecret) return response({ error: "The blog server is not fully configured." }, 503, origin);
  try {
    const input = await request.json(), action = String(input.action || "");
    if (action === "unlock") {
      const pin = String(input.pin || ""); if (!/^\d{4}$/.test(pin)) return response({ error: "Enter the 4-digit PIN." }, 400, origin);
      const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
      const ipHash = await sha256(`${ip}|${sessionSecret}`), allowed = await rateLimitCall("blog_pin_attempt_allowed", ipHash, serviceKey);
      if (!allowed) return response({ error: "Too many attempts. Try again in 15 minutes." }, 429, origin);
      if (!constantTimeEqual(pin, pinSecret)) { await rateLimitCall("blog_pin_record_failure", ipHash, serviceKey); return response({ error: "The PIN is incorrect." }, 401, origin); }
      await rateLimitCall("blog_pin_clear_attempts", ipHash, serviceKey);
      return response({ session: await signedSession(sessionSecret) }, 200, origin);
    }
    if (action === "public_posts") return response({ posts: await queryPosts(true, input, serviceKey) }, 200, origin);
    if (action === "public_comments") {
      const postId = String(input.post_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(postId)) return response({ error: "Choose a valid post." }, 400, origin);
      const posts = await databaseRequest(`blog_posts?select=id,is_public&id=eq.${postId}&limit=1`, serviceKey);
      if (!posts?.[0]?.is_public) return response({ error: "Comments are not available for this post." }, 404, origin);
      const comments = await databaseRequest(`blog_comments?select=id,post_id,author_name,content,published_at,created_at,updated_at&post_id=eq.${postId}&is_public=eq.true&order=published_at.asc,created_at.asc&limit=200`, serviceKey);
      return response({ comments }, 200, origin);
    }
    if (action === "create_comment") {
      const postId = String(input.post_id || ""), authorName = typeof input.author_name === "string" ? input.author_name.trim() : "Guest", content = typeof input.content === "string" ? input.content.trim() : "";
      if (!/^[0-9a-f-]{36}$/i.test(postId) || !content || content.length > MAX_COMMENT_LENGTH || authorName.length > 80) return response({ error: "Check the comment and name, then try again." }, 400, origin);
      const posts = await databaseRequest(`blog_posts?select=id,is_public&id=eq.${postId}&limit=1`, serviceKey);
      if (!posts?.[0]?.is_public) return response({ error: "Comments are only open on public posts." }, 404, origin);
      const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
      const ipHash = await sha256(`${ip}|${sessionSecret}`);
      if (!await rateLimitCall("blog_comment_allowed", ipHash, serviceKey)) return response({ error: "Too many comments. Please try again later." }, 429, origin);
      const rows = await databaseRequest("blog_comments", serviceKey, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ post_id: postId, author_name: authorName || "Guest", content, is_public: true }) });
      return response({ comment: rows?.[0] || null }, 201, origin);
    }
    const session = request.headers.get("x-blog-session") || String(input.session || "");
    if (!await validSession(session, sessionSecret)) return response({ error: "Your private session expired. Enter the PIN again." }, 401, origin);
    if (action === "private_posts") return response({ posts: await queryPosts(null, input, serviceKey) }, 200, origin);
    if (action === "private_comments" || action === "create_private_comment") {
      const postId = String(input.post_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(postId)) return response({ error: "Choose a valid post." }, 400, origin);
      if (action === "private_comments") {
        const comments = await databaseRequest(`blog_comments?select=id,post_id,author_name,content,published_at,created_at,updated_at&post_id=eq.${postId}&order=published_at.asc,created_at.asc&limit=200`, serviceKey);
        return response({ comments }, 200, origin);
      }
      const posts = await databaseRequest(`blog_posts?select=id,is_public&id=eq.${postId}&limit=1`, serviceKey);
      if (!posts?.length) return response({ error: "Post not found." }, 404, origin);
      const content = typeof input.content === "string" ? input.content.trim() : "", authorName = typeof input.author_name === "string" ? input.author_name.trim() : "Author";
      if (!content || content.length > MAX_COMMENT_LENGTH || authorName.length > 80) return response({ error: "Check the comment and name." }, 400, origin);
      const rows = await databaseRequest("blog_comments", serviceKey, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ post_id: postId, author_name: authorName || "Author", content, is_public: posts[0].is_public }) });
      return response({ comment: rows?.[0] || null }, 201, origin);
    }
    if (action === "edit_post") {
      const id = String(input.id || ""), content = typeof input.content === "string" ? input.content.trim() : "", title = typeof input.title === "string" ? input.title.trim() : "", category = typeof input.category === "string" ? input.category.trim() : "";
      if (!/^[0-9a-f-]{36}$/i.test(id) || !content || content.length > MAX_CONTENT_LENGTH || title.length > 250 || category.length > 80) return response({ error: "Check the post fields and try again." }, 400, origin);
      const rows = await databaseRequest(`blog_posts?id=eq.${id}`, serviceKey, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ title: title || null, content, category: category || null }) });
      if (!rows?.length) return response({ error: "Post not found." }, 404, origin);
      return response({ post: rows[0] }, 200, origin);
    }
    if (action === "edit_comment") {
      const id = String(input.id || ""), content = typeof input.content === "string" ? input.content.trim() : "", authorName = typeof input.author_name === "string" ? input.author_name.trim() : "Guest";
      if (!/^[0-9a-f-]{36}$/i.test(id) || !content || content.length > MAX_COMMENT_LENGTH || authorName.length > 80) return response({ error: "Check the comment and name, then try again." }, 400, origin);
      const rows = await databaseRequest(`blog_comments?id=eq.${id}`, serviceKey, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ author_name: authorName || "Guest", content }) });
      if (!rows?.length) return response({ error: "Comment not found." }, 404, origin);
      return response({ comment: rows[0] }, 200, origin);
    }
    if (action === "create_post") {
      const content = typeof input.content === "string" ? input.content.trim() : "", title = typeof input.title === "string" ? input.title.trim() : "", category = typeof input.category === "string" ? input.category.trim() : "";
      const published = input.published_at ? new Date(String(input.published_at)) : new Date();
      if (!content || content.length > MAX_CONTENT_LENGTH) return response({ error: "Post text is required and must be under 120,000 characters." }, 400, origin);
      if (title.length > 250 || category.length > 80) return response({ error: "The title or category is too long." }, 400, origin);
      if (Number.isNaN(published.getTime())) return response({ error: "Choose a valid date and time." }, 400, origin);
      const rows = await databaseRequest("blog_posts", serviceKey, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ title: title || null, content, category: category || null, is_public: input.is_public === true, published_at: published.toISOString() }) });
      return response({ post: rows?.[0] || null }, 201, origin);
    }
    return response({ error: "Unknown blog action." }, 400, origin);
  } catch (error) {
    console.error("blog-api request failed", error instanceof Error ? error.message : "unknown error");
    return response({ error: "The request could not be completed. Please try again." }, 500, origin);
  }
});
