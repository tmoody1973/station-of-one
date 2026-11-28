// Listener requests (decision 017): what the public form may send, checked at the door.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRequest } from "../../requests/src/validate.mjs";

test("a topic in words", () => {
  assert.deepEqual(checkRequest("  tabs   vs spaces ", ""), { ok: true, value: { kind: "topic", topic: "tabs vs spaces", link: null } });
});

test("topic length is bounded", () => {
  assert.equal(checkRequest("hi", "").ok, false);
  assert.equal(checkRequest("x".repeat(121), "").ok, false);
  assert.equal(checkRequest("x".repeat(120), "").ok, true);
});

test("control characters are flattened", () => {
  assert.equal(checkRequest("tabs\u0000\nvs\tspaces", "").value.topic, "tabs vs spaces");
});

test("a Hacker News thread link, normalized", () => {
  const r = checkRequest("", "https://news.ycombinator.com/item?id=50653667&p=2");
  assert.deepEqual(r, { ok: true, value: { kind: "link", topic: null, link: "https://news.ycombinator.com/item?id=50653667" } });
});

test("a Reddit thread link, normalized", () => {
  const r = checkRequest("which is better", "https://old.reddit.com/r/programming/comments/1abcde/some_title/?utm=x");
  assert.deepEqual(r, { ok: true, value: { kind: "link", topic: "which is better", link: "https://www.reddit.com/r/programming/comments/1abcde/" } });
});

test("links anywhere else are refused", () => {
  for (const bad of ["https://example.com/item?id=1", "http://news.ycombinator.com/item?id=1", "https://news.ycombinator.com/user?id=pg",
                     "https://evil.reddit.com.example.com/r/a/comments/abcd/", "https://www.reddit.com/r/programming/", "javascript:alert(1)",
                     "https://www.reddit.com/user/someone/comments/abcd/"]) {
    assert.equal(checkRequest("", bad).ok, false, bad);
  }
});

test("nothing sent is refused", () => {
  assert.equal(checkRequest("", "").ok, false);
  assert.equal(checkRequest(null, undefined).ok, false);
});
