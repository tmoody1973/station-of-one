// What a listener may send (decision 017): a topic in words (3-120 characters), a link to one Hacker News or
// Reddit thread, or both. Links are reduced to the thread's canonical address; anything else is refused at the door.
const REDDIT_HOSTS = new Set(["reddit.com", "www.reddit.com", "old.reddit.com"]);
const REDDIT_THREAD = /^\/r\/(\w{2,21})\/comments\/([a-z0-9]{4,10})(\/|$)/i;

function thread(link) {
  let u;
  try { u = new URL(link); } catch { return null; }
  if (u.protocol !== "https:") return null;
  if (u.hostname === "news.ycombinator.com") {
    const id = u.searchParams.get("id") || "";
    return u.pathname === "/item" && /^\d{1,10}$/.test(id) ? `https://news.ycombinator.com/item?id=${id}` : null;
  }
  const m = REDDIT_HOSTS.has(u.hostname) && u.pathname.match(REDDIT_THREAD);
  return m ? `https://www.reddit.com/r/${m[1]}/comments/${m[2].toLowerCase()}/` : null;
}

export function checkRequest(topic, link) {
  const words = String(topic ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  const raw = String(link ?? "").trim();
  if (words.length > 120) return { ok: false, why: "topic" };
  if (raw) {
    const canonical = thread(raw);
    if (!canonical) return { ok: false, why: "link" };
    return { ok: true, value: { kind: "link", topic: words || null, link: canonical } };
  }
  if (words.length < 3) return { ok: false, why: "topic" };
  return { ok: true, value: { kind: "topic", topic: words, link: null } };
}
