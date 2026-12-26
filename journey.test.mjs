import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { communityHandler } from "./community.js";
import { isOpen, dayPlan } from "./explore.js";

test("Kyiv opening hours cover arrival, whole visit and overnight", () => {
  const now = new Date("2026-01-05T18:00:00Z");
  assert.equal(isOpen("Пн 20:00–21:00", 20, 40, now), true);
  assert.equal(isOpen("Пн 20:00–21:00", 20, 41, now), false);
  assert.equal(isOpen("Пн 22:00–02:00", 300, 50, now), true);
  assert.equal(isOpen("Пн 22:00–02:00", 300, 61, now), false);
  assert.equal(isOpen("Уточнить", 5, 15, now), null);
});
test("Day plan respects group price, time, and restrictions", () => {
  const place = {
    id: "a",
    xy: [30.52, 50.45],
    time: 60,
    cost: 200,
    hours: "24/7",
    tags: [],
  };
  const options = [
    { ...place, restricted: true, id: "b" },
    place,
    { ...place, id: "c", xy: [30.53, 50.45] },
  ];
  const plan = dayPlan(options, place.xy, 500, 2, 240);
  assert.deepEqual(
    plan.stops.map((x) => x.p.id),
    ["a"],
  );
  assert.equal(plan.cost, 400);
  assert.equal(dayPlan(options, place.xy, 500, 2, 59).stops.length, 0);
});
async function session(t) {
  const server = createServer(communityHandler(":memory:"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  function client() {
    let cookie = "";
    return async (op, data = {}, expected = 200) => {
      const r = await fetch(url + "/" + op, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify(data),
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      assert.equal(r.status, expected, op);
      return r.json();
    };
  }
  return { a: client(), b: client(), url };
}
test("Room requires unanimity and shared trips omit origin", async (t) => {
  const { a, b } = await session(t);
  const { key } = await a("create", { places: ["p", "q"] });
  const vote = { key, place: "p", vote: true };
  assert.deepEqual((await a("vote", vote)).matches, []);
  await b("vote", vote, 400);
  assert.deepEqual((await b("join", { key })).votes, {});
  assert.deepEqual((await b("vote", vote)).matches, ["p"]);
  await b("vote", { ...vote, vote: false });
  assert.deepEqual((await a("room", { key })).matches, []);
  const share = await a("share", {
    places: ["p"],
    origin: [30, 50],
    car: true,
  });
  assert.deepEqual(await b("shared", share), {
    places: ["p"],
    car: true,
    back: false,
  });
});
test("Reviews replace photos, allow replies and protect ownership", async (t) => {
  const { a, b, url } = await session(t);
  const review = {
    type: "review",
    place: "p",
    name: "Alex",
    rating: 5,
    text: "ok",
    photo: "data:image/jpeg;base64,/9j/2Q==",
  };
  const feed = await a("post", review);
  const post = feed.posts[0];
  const status = async (p) =>
    (await fetch(url + p.photo.replace("/api/ruvi", ""))).status;
  assert.equal(await status(post), 200);
  await b("remove", { id: post.id }, 403);
  await b("comment", { post: post.id, name: "B", text: "Thanks" });
  assert.deepEqual(
    (await b("follow", { author: feed.me, on: true })).following,
    [feed.me],
  );
  const updated = await a("post", { ...review, rating: 4 });
  assert.deepEqual(updated.stats.p, { total: 4, count: 1 });
  assert.equal(await status(post), 404);
  assert.equal(updated.comments.length, 1);
  await a("remove", { id: post.id });
  assert.equal((await b("feed")).comments.length, 0);
  assert.equal(await status(updated.posts[0]), 404);
});
