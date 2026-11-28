// ONE 1.0 FM listener requests, "Ask the Table" (decision 017). A separate Worker, so the hourly build trigger stays private.
// Public:  POST /request  from the form on The Table's show page: bot check, rate limit, door check, daily cap, stored 7 days.
// Private: GET  /requests for the 7 am build, read through the Sprites gateway with the READ_TOKEN secret.
import { checkRequest } from "./validate.mjs";

const SITE_HOST = "patient-mountain-3400.fly.storage.tigris.dev";
const BACK = `https://${SITE_HOST}/shows/the-table/ask/index.html`;
const DAY_CAP = 50;
const KEEP_S = 7 * 24 * 3600;

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (request.method === "POST" && pathname === "/request") return receive(request, env);
    if (request.method === "GET" && pathname === "/requests") return list(request, env);
    return new Response("Not found", { status: 404 });
  },
};

const back = (status) => new Response(null, { status: 303, headers: { Location: `${BACK}#asked-${status}` } });

async function receive(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (!(await env.LIMIT.limit({ key: ip || "unknown" })).success) return back("slow");
  const form = await request.formData().catch(() => null);
  if (!form) return back("bad");
  if (!(await human(env.TURNSTILE_SECRET, form.get("cf-turnstile-response"), ip))) return back("bot");
  const checked = checkRequest(form.get("topic"), form.get("link"));
  if (!checked.ok) return back("bad");
  const now = new Date().toISOString();
  const countKey = `count:${now.slice(0, 10)}`;
  const count = Number((await env.REQUESTS.get(countKey)) || 0);  // ponytail: KV is eventually consistent, so the cap is approximate
  if (count >= DAY_CAP) return back("full");
  await env.REQUESTS.put(countKey, String(count + 1), { expirationTtl: 2 * 24 * 3600 });
  const id = `req:${now}:${crypto.randomUUID().slice(0, 8)}`;
  await env.REQUESTS.put(id, JSON.stringify({ id, ...checked.value, at: now }), { expirationTtl: KEEP_S });
  return back("ok");
}

async function human(secret, token, ip) {  // Turnstile siteverify: valid, unexpired, and minted for our site
  if (!token || typeof token !== "string" || token.length > 2048) return false;
  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  try {
    const r = await (await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body })).json();
    return r.success === true && r.hostname === SITE_HOST;
  } catch {
    return false;
  }
}

function sameSecret(a, b) {  // compare without stopping early, so timing says nothing about the secret
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function list(request, env) {
  const given = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!sameSecret(given, env.READ_TOKEN)) return new Response("Unauthorized", { status: 401 });
  const { keys } = await env.REQUESTS.list({ prefix: "req:" });  // ponytail: one page (1,000 keys); the cap keeps a week under 350
  const requests = (await Promise.all(keys.map((k) => env.REQUESTS.get(k.name)))).filter(Boolean).map((v) => JSON.parse(v));
  return Response.json({ requests });
}
