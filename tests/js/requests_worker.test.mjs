// The listener-requests Worker (decision 017), with stand-ins for KV, the rate limiter and Turnstile's siteverify.
import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../../requests/src/index.mjs";

const SITE_HOST = "patient-mountain-3400.fly.storage.tigris.dev";

function env({ limited = false, human = true, host = SITE_HOST, count = 0 } = {}) {
  const kv = new Map();
  if (count) kv.set(`count:${new Date().toISOString().slice(0, 10)}`, String(count));
  globalThis.fetch = async (url) => {
    assert.equal(String(url), "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    return new Response(JSON.stringify({ success: human, hostname: host }));
  };
  return {
    kv,
    TURNSTILE_SECRET: "s", READ_TOKEN: "read-token-123",
    LIMIT: { limit: async () => ({ success: !limited }) },
    REQUESTS: {
      get: async (k) => kv.get(k) ?? null,
      put: async (k, v) => { kv.set(k, v); },
      list: async ({ prefix }) => ({ keys: [...kv.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
    },
  };
}

function post(fields) {
  const body = new FormData();
  for (const [k, v] of Object.entries({ "cf-turnstile-response": "tok", ...fields })) body.append(k, v);
  return new Request("https://requests.example/request", { method: "POST", body, headers: { "CF-Connecting-IP": "203.0.113.7" } });
}

const asked = (res) => new URL(res.headers.get("Location")).hash.replace("#asked-", "");

test("a good request is stored and the listener goes back to the page", async () => {
  const e = env();
  const res = await worker.fetch(post({ topic: "tabs vs spaces" }), e);
  assert.equal(res.status, 303);
  assert.equal(asked(res), "ok");
  assert.equal(res.headers.get("Location"), `https://${SITE_HOST}/shows/the-table/ask/index.html#asked-ok`);
  const stored = [...e.kv.entries()].filter(([k]) => k.startsWith("req:")).map(([, v]) => JSON.parse(v));
  assert.equal(stored.length, 1);
  assert.equal(stored[0].topic, "tabs vs spaces");
  assert.equal(stored[0].kind, "topic");
  assert.ok(!("ip" in stored[0]));  // no address is stored
});

test("a failed bot check is refused", async () => {
  const e = env({ human: false });
  assert.equal(asked(await worker.fetch(post({ topic: "tabs vs spaces" }), e)), "bot");
  assert.equal([...e.kv.keys()].filter((k) => k.startsWith("req:")).length, 0);
});

test("a token minted for another site is refused", async () => {
  assert.equal(asked(await worker.fetch(post({ topic: "tabs vs spaces" }), env({ host: "evil.example" }))), "bot");
});

test("too many sends from one address are refused", async () => {
  assert.equal(asked(await worker.fetch(post({ topic: "tabs vs spaces" }), env({ limited: true }))), "slow");
});

test("the daily cap holds", async () => {
  assert.equal(asked(await worker.fetch(post({ topic: "tabs vs spaces" }), env({ count: 50 }))), "full");
});

test("a link outside HN and Reddit is refused", async () => {
  assert.equal(asked(await worker.fetch(post({ link: "https://example.com/x" }), env())), "bad");
});

test("reading the requests needs the secret", async () => {
  const e = env();
  await worker.fetch(post({ topic: "tabs vs spaces" }), e);
  assert.equal((await worker.fetch(new Request("https://requests.example/requests"), e)).status, 401);
  assert.equal((await worker.fetch(new Request("https://requests.example/requests", { headers: { Authorization: "Bearer wrong" } }), e)).status, 401);
  const ok = await worker.fetch(new Request("https://requests.example/requests", { headers: { Authorization: "Bearer read-token-123" } }), e);
  assert.equal(ok.status, 200);
  const { requests } = await ok.json();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].topic, "tabs vs spaces");
});

test("anything else is not found", async () => {
  assert.equal((await worker.fetch(new Request("https://requests.example/"), env())).status, 404);
});
