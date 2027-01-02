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
  return { a: client(), b: client(), c: client(), url };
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

import {
  classify,
  discoveryTopics,
  migratePreferences,
  treeLabels,
} from "./preferences.js";
import {
  yardEntry,
  yards,
  mosaics,
  miniatures,
  discoverHidden,
} from "./hiddenSources.js";
import snapshot from "./hidden.json" with { type: "json" };

test("Imported locations use existing topics and keep game preferences", () => {
  const records = [
    ...snapshot,
    { id: "k1", hiddenGroup: "yard", name: "Дворик" },
  ];
  for (const row of records) {
    const topics = discoveryTopics(row);
    const labels = classify({ ...row, ...topics });
    assert.ok(!topics.interests.includes(23));
    assert.ok(!Object.values(labels).includes("Скрытые места"));
    assert.ok(!Object.values(labels).includes("Другие места"), row.name);
    assert.ok(topics.categories.includes(9));
  }
  assert.ok(!treeLabels[9].includes("Скрытые места"));
  assert.deepEqual(
    migratePreferences("profile", { likes: [23, 24, 3] }).likes,
    [24, 3],
  );
  assert.deepEqual(
    migratePreferences("tree-choices", {
      "9/Скрытые места": 1,
      "7/Дворики": 1,
    }),
    { "7/Дворики": 1 },
  );
});
test("Kyivmaps rejects closed, commercial and non-local courtyards", () => {
  const html =
    '<h1>Дворик з аркою</h1><div data-lat="50.45" data-lng="30.52"></div><div class="addr"><span>Хорива</span></div><div class="short-desc">Стара арка</div><meta property="og:image" content="https://f.kyivmaps.com/location/test.jpg">';
  assert.equal(yardEntry("dvorik-test", html).hiddenGroup, "yard");
  for (const term of ["закритий", "кафе", "приватний", "туристичний"])
    assert.equal(
      yardEntry("dvorik-test", html.replace("Стара", term)),
      undefined,
    );
  assert.equal(
    yardEntry("dvorik-test", html.replace("50.45", "50.71")),
    undefined,
  );
  assert.deepEqual(
    yards(
      "<loc>https://kyivmaps.com/places/dvorik-test</loc><loc>https://kyivmaps.com/places/dvorik-na-horiva</loc><loc>https://other.org/places/dvorik-fake</loc>",
    ),
    ["dvorik-test"],
  );
});
test("Archive and miniatures require a trusted matching record", () => {
  assert.equal(
    mosaics({
      mosaics: [
        { id: 574, lat: 50.45, lng: 30.52 },
        { id: 574, lat: 30, lng: 50 },
        { id: 63, lat: 50.45, lng: 30.52 },
      ],
    }).length,
    1,
  );
  assert.equal(
    miniatures(
      '<a class="w-picture-wrapper" href="/kyiv-tram"><img data-fallback-url="//res2.weblium.site/res/example"></a>',
    )[0].id,
    "pn10988988082",
  );
  assert.deepEqual(
    miniatures(
      '<a class="w-picture-wrapper" href="/kyiv-tram"><img data-fallback-url="//fake.test/res/test"></a>',
    ),
    [],
  );
});
test("Local snapshot has unique ids, photos and descriptions in three languages", async () => {
  assert.equal(new Set(snapshot.map((p) => p.id)).size, snapshot.length);
  for (const p of snapshot) {
    assert.ok(
      p.photo.startsWith("https://") && p.source.startsWith("https://"),
    );
    assert.ok(p.notes.ru && p.notes.uk && p.notes.en);
  }
  await assert.rejects(
    discoverHidden(snapshot, async () => {
      throw Error("offline");
    }),
  );
});

test("Friendship requires acceptance and location sharing is per recipient and revocable", async (t) => {
  const { a, b, c } = await session(t);
  const reg = (name) => ({ action: "register", name, look: { wall: 1 } });
  const alice = await a("friends", reg("Alice"));
  const bob = await b("friends", reg("Bob"));
  await c("friends", reg("C"));
  const req = await a("friends", { action: "request", code: bob.code });
  const toBob = req.friends[0].id;
  const fromAlice = (await b("friends")).friends[0].id;
  const pos = {
    action: "position",
    id: toBob,
    end: Date.now() + 899000,
    xy: [30.52962, 50.45128],
  };
  await a("friends", pos, 403);
  await a("friends", { action: "accept", id: toBob }, 403);
  const result = await b("friends", { action: "accept", id: fromAlice });
  assert.equal(result.friends[0].position, undefined);
  assert.equal(result.friends[0].look.wall, 1);
  await c("friends", { action: "request", code: alice.code });
  const third = (await a("friends")).friends.find(
    (f) => f.status === "received",
  );
  await a("friends", { action: "accept", id: third.id });
  await a("friends", { ...pos, end: Date.now() - 1 }, 400);
  await a("friends", pos);
  const p = (await b("friends")).friends[0].position;
  assert.deepEqual(p.xy, [30.53, 50.451]);
  assert.ok(p.until - p.at <= 70000);
  assert.equal((await c("friends")).friends[0].position, undefined);
  assert.equal(
    (await a("friends")).friends.find((f) => f.id === toBob).position,
    undefined,
  );
  assert.ok(!JSON.stringify(await c("feed")).includes("30.53"));
  await a("friends", { action: "stop", id: toBob });
  assert.equal((await b("friends")).friends[0].position, undefined);
  await a("friends", pos);
  await b("friends", { action: "remove", id: fromAlice });
  await a("friends", pos, 403);
  assert.equal((await b("friends")).friends.length, 0);
});

test("Single use invitations, permanent short codes and private chat membership", async (t) => {
  const { a, b, c } = await session(t);
  const register = (api, name) => api("friends", { action: "register", name });
  const alice = await register(a, "Alice"),
    bob = await register(b, "Bob");
  await register(c, "Carol");
  assert.match(alice.code, /^(?=.*[A-Z])(?=.*[0-9])[A-Z0-9]{5}$/);
  assert.notEqual(alice.code, bob.code);
  assert.equal((await register(a, "Alice2")).code, alice.code);
  const { invite } = await a("friends", { action: "invite" });
  const accept = { action: "joinInvite", token: invite };
  assert.equal(
    (await b("friends", { ...accept, action: "previewInvite" })).inviter,
    "Alice2",
  );
  const aid = (await b("friends", accept)).friends[0].id;
  await c("friends", accept, 404);
  const bid = (await a("friends")).friends[0].id;
  const { id } = await a("chat", { action: "create", people: [bid] });
  assert.equal((await b("chat", { action: "create", people: [aid] })).id, id);
  await c("chat", { action: "read", id }, 403);
  await c("chat", { action: "send", id, text: "no" }, 403);
  await a("chat", { action: "send", id, text: "hello" });
  assert.equal((await b("chat", { action: "unread" })).n, 1);
  const read = () => b("chat", { action: "read", id });
  const message = (await read()).messages[0].id;
  assert.equal((await b("chat", { action: "unread" })).n, 0);
  await b("chat", { id, action: "edit", message, text: "no" }, 403);
  await b("chat", { id, action: "delete", message }, 403);
  await a("chat", { id, action: "edit", message, text: "tomorrow?" });
  await b("chat", { id, action: "react", message, icon: "heart" });
  const edited = (await read()).messages[0];
  assert.equal(edited.text, "tomorrow?");
  assert.equal(edited.reactions[bid], "heart");
  await b("chat", { action: "send", id, text: "ok", reply: message });
  await a("chat", { action: "delete", message, id });
  assert.equal((await read()).messages.length, 1);
});

test("Group polls allow several answers, closing freezes votes and removed members lose access", async (t) => {
  const { a, b, c } = await session(t);
  for (const user of [a, b, c])
    await user("friends", { action: "register", name: "test" });
  for (const user of [b, c]) {
    const { invite } = await a("friends", { action: "invite" });
    await user("friends", { action: "joinInvite", token: invite });
  }
  const people = (await a("friends")).friends.map((f) => f.id);
  const { id } = await a("chat", {
    action: "create",
    group: true,
    title: "Walk",
    people,
  });
  await b("chat", { action: "manage", id, title: "hijack" }, 403);
  await a("chat", {
    id,
    action: "send",
    poll: {
      question: "Where?",
      multi: true,
      places: true,
      options: [
        { id: "a", name: "park" },
        { id: "b", name: "cinema" },
      ],
    },
  });
  const read = () => a("chat", { action: "read", id });
  const message = (await read()).messages[0].id;
  for (const choice of [0, 1])
    await b("chat", { id, message, action: "vote", choice });
  assert.deepEqual(Object.values((await read()).messages[0].votes), [[0, 1]]);
  await a("chat", { id, message, action: "close" });
  await c("chat", { id, message, action: "vote", choice: 0 }, 400);
  await c("chat", {
    id,
    action: "send",
    event: { date: "2027-06-07T13:50", name: "Walk", place: "Podil" },
  });
  const event = (await read()).messages.at(-1);
  await b("chat", { id, action: "vote", message: event.id, choice: 0 });
  await b("chat", { id, action: "vote", message: event.id, choice: 1 });
  assert.deepEqual(Object.values((await read()).messages.at(-1).votes), [[1]]);
  await b("chat", { id, action: "leave" });
  await b("chat", { id, action: "read" }, 403);
  assert.equal((await read()).members.length, 2);
});
test("Voice, mute, block and delete permissions are enforced on the server", async (t) => {
  const { a, b } = await session(t);
  for (const user of [a, b])
    await user("friends", { action: "register", name: "test" });
  const { invite } = await a("friends", { action: "invite" });
  await b("friends", { action: "joinInvite", token: invite });
  const target = (await a("friends")).friends[0].id;
  const media =
    "data:audio/webm;base64," +
    Buffer.concat([Buffer.from("1a45dfa3", "hex"), Buffer.alloc(19)]).toString(
      "base64",
    );
  for (const group of [false, true]) {
    const { id } = await a("chat", {
      action: "create",
      people: [target],
      group,
      title: "Trip",
    });
    const run = (u, action, p = {}, status = 200) =>
      u("chat", { id, action, ...p }, status);
    await run(b, "mute", { on: true });
    await run(a, "send", { text: "hello" });
    assert.equal((await b("chat", { action: "unread" })).n, 0);
    if (group) {
      await run(b, "destroy", {}, 403);
      await run(a, "manage", { noVoice: true, description: "Saturday" });
      await run(b, "send", { media }, 403);
      await run(a, "manage", { noVoice: false });
      await run(a, "manage", { target, voiceOff: true });
      await run(b, "send", { media }, 403);
      await run(a, "manage", { target, silenced: true, voiceOff: false });
      await run(b, "send", { text: "test" }, 403);
      await run(a, "manage", { target, silenced: false });
    } else {
      const position = {
        action: "position",
        id: target,
        xy: [30.52, 50.45],
        end: Date.now() + 30000,
      };
      await a("friends", position);
      await run(a, "block", { on: true });
      await a("friends", position, 403);
      assert.equal((await b("friends")).friends[0].position, undefined);
      await run(b, "send", { media }, 403);
      await run(a, "block", { on: false });
    }
    await run(b, "send", { media });
    assert.equal(
      (await run(a, "read")).messages.at(-1).media.mime,
      "audio/webm",
    );
    await run(a, "destroy");
    await run(b, "read", {}, 403);
  }
});
test("Guided tours preserve notes on sharing and count one trust score per independent reviewer", async (t) => {
  const { a, b, c } = await session(t);
  const tour = { title: "Kyiv", notes: ["Look up", "Turn right"] };
  const {
    posts: [p],
  } = await a("post", {
    type: "collection",
    text: "Tour",
    places: ["1", "2"],
    tour,
    name: "Alex",
  });
  const share = await a("share", { source: p.id, places: p.places });
  const copy = await b("shared", { ...share, details: true });
  assert.deepEqual(copy.tour, tour);
  assert.equal(copy.id, p.id);
  await a("assess", { id: p.id, answers: [5, 5, 5] }, 403);
  await b("assess", { id: p.id, answers: [5, 5, 5] });
  await b("assess", { id: p.id, answers: [3, 3, 3] });
  const result = await c("assess", { id: p.id, answers: [5, 5, 5] });
  assert.deepEqual(result.posts[0].trust, {
    count: 2,
    score: 4,
    trusted: false,
  });
});
test("Reviews accept six images, preserve votes, reject excess files and remove old photos", async (t) => {
  const { a, b, url } = await session(t);
  const photo = "data:image/jpeg;base64,/9j/2Q==";
  const post = {
    type: "review",
    place: 0,
    rating: 5,
    name: "Аня",
    photos: Array(6).fill(photo),
  };
  const {
    posts: [first],
  } = await a("post", post);
  assert.equal(new Set(first.photos).size, 6);
  const path = (src) => url + src.replace("/api/ruvi", "");
  for (const src of first.photos)
    assert.equal((await fetch(path(src))).status, 200);
  await a("post", { ...post, photos: Array(7).fill(photo) }, 400);
  await a("helpful", { review: first.id, on: true }, 403);
  for (let i = 0; i < 2; i++)
    await b("helpful", { review: first.id, on: true });
  const [review] = await b("reviewList", { place: 0 });
  assert.equal(review.helpful, 1);
  assert.equal(review.voted, true);
  const {
    posts: [second],
  } = await a("post", { ...post, photos: [photo, photo] });
  assert.equal(second.id, first.id);
  for (const src of first.photos)
    assert.equal((await fetch(path(src))).status, 404);
  await a("remove", { id: second.id });
  for (const src of second.photos)
    assert.equal((await fetch(path(src))).status, 404);
  assert.deepEqual(await b("reviewList", { place: 0 }), []);
});
test("External source summaries never create individual reviews", async () => {
  const { parseReviews } = await import("./reviewSources.js");
  const stats = parseReviews(
    '<div class="stat-review">12</div><div class="stat-rating">4.2</div>',
    "https://kyivmaps.com/ua/places/test",
  );
  assert.equal(stats.count, 12);
  assert.deepEqual(stats.reviews, []);
  const one = parseReviews(
    '<article class="js-review-item"><header class="comment-header"><h3>Test</h3><span class="rating-points">4/5</span><time datetime="2026-12-01"></time></header><div class="js-review-body">Test</div><button data-review-id="12"></button></article>',
    "https://wanderpoi.com.ua/uk/pois/test/reviews",
  );
  assert.equal(one.reviews[0].rating, 4);
});
test("Read receipts, multiple reactions, group photos and avatars respect membership", async (t) => {
  const { a, b, c } = await session(t);
  const avatar =
    "data:image/jpeg;base64," +
    Buffer.concat([Buffer.from("ffd8ff", "hex"), Buffer.alloc(64)]).toString(
      "base64",
    );
  for (const user of [a, b, c])
    await user("friends", { action: "register", name: "Test" });
  const { invite } = await a("friends", { action: "invite" });
  await b("friends", { action: "joinInvite", token: invite });
  await b("friends", { action: "style", name: "Test", look: { avatar } });
  const peer = (await a("friends")).friends[0];
  assert.ok(peer.look.avatar.startsWith("/api/ruvi/avatar/"));
  for (const group of [false, true]) {
    const { id } = await a("chat", {
      action: "create",
      group,
      title: "Walk",
      people: [peer.id],
    });
    const call = (user, action, props = {}, code = 200) =>
      user("chat", { id, action, ...props }, code);
    const { sentId: message } = await call(a, "send", { text: "hi" });
    await call(b, "read", { markSeen: false });
    const seen = async () =>
      (await call(a, "read")).members.find((m) => m.id === peer.id).seen;
    assert.ok((await seen()) < message);
    await call(b, "read");
    assert.equal(await seen(), message);
    for (const icon of ["like", "fire", "heart"])
      await call(b, "react", { message, icon });
    await call(b, "react", { message, icon: "star" }, 400);
    await call(b, "react", { message, icon: "fire" });
    assert.deepEqual((await call(a, "read")).messages[0].reactions[peer.id], [
      "like",
      "heart",
    ]);
    if (group) {
      await call(b, "manage", { avatar }, 403);
      await call(a, "manage", { avatar });
      assert.ok(
        (await call(b, "read")).look.avatar.startsWith("/api/ruvi/avatar/"),
      );
      await call(a, "manage", { avatar: null });
      assert.equal((await call(b, "read")).look.avatar, undefined);
      await call(b, "send", { media: avatar });
      assert.equal((await call(a, "photos")).length, 1);
      await call(c, "photos", {}, 403);
    }
  }
});
test("Presence is scoped to members, orders activity updates and counts tabs once", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { EventEmitter } = await import("node:events");
  const { createPresence } = await import("./presenceService.js");
  const { friendService } = await import("./friendService.js");
  const { chatService } = await import("./chatService.js");
  const db = new DatabaseSync(":memory:");
  const check = (ok) => assert.ok(ok);
  friendService(db, check);
  chatService(db, check);
  const presence = createPresence(db, check);
  db.exec(
    "INSERT INTO contacts(id) VALUES ('a'), ('b'), ('c'); INSERT INTO chats(id) VALUES ('group'); INSERT INTO members(chat,person) VALUES ('group','a'), ('group','b')",
  );
  const streams = [];
  t.after(() => {
    for (const stream of streams) stream.end();
    db.close();
  });
  function connect(id, room = "group") {
    const s = new EventEmitter();
    streams.push(s);
    s.writeHead = () => {};
    s.write = (chunk) => {
      if (chunk.includes("event: ready"))
        s.token = chunk.split("data: ")[1].trim();
      else if (chunk.startsWith("data: "))
        s.people = JSON.parse(chunk.slice(6));
    };
    s.end = () => {
      if (!s.destroyed) {
        s.destroyed = true;
        s.emit("close");
      }
    };
    presence.connect(id, room, s);
    return s;
  }
  assert.throws(() => connect("c"));
  const a = connect("a"),
    b = connect("b"),
    tab = connect("b", null);
  const other = () => a.people.find((p) => p.id === "b");
  assert.equal(a.people.length, 2);
  const update = (seq, activity, owner = "b") =>
    presence.signal(owner, { seq, activity, token: b.token, id: "group" });
  assert.throws(() => update(1, "typing", "a"));
  update(1, "typing");
  assert.equal(other().activity, "typing");
  update(3, "voice");
  update(2, "");
  assert.equal(other().activity, "voice");
  presence.setHidden("b", true);
  assert.deepEqual(other(), { id: "b", approximate: "recent" });
  assert.deepEqual(
    b.people.find((p) => p.id === "a"),
    { id: "a", approximate: "recent" },
  );
  update(4, "typing");
  assert.deepEqual(other(), { id: "b", approximate: "recent" });
  assert.equal(createPresence(db, check).isHidden("b"), true);
  presence.setHidden("b", false);
  assert.equal(other().online, true);
  b.end();
  assert.equal(other().online, true);
  assert.equal(other().activity, "");
  tab.end();
  assert.equal(other().online, false);
  assert.ok(other().lastSeen);
  db.exec("INSERT INTO blocks VALUES('b','a')");
  presence.refresh(null, "group");
  assert.equal(other(), undefined);
});
test("Unique usernames support friend requests and groups follow the current owner's style", async (t) => {
  const { a, b, c } = await session(t);
  const look = { wall: 1, ring: 1, nick: 1, badge: 1 };
  const initial = await a("friends", {
    action: "register",
    name: "Alice",
    look,
    username: "Alice_01",
  });
  await b("friends", { action: "register", name: "B" });
  await c("friends", { action: "register", name: "C" });
  await c("friends", { action: "username", username: "ALICE_01" }, 409);
  await c("friends", { action: "username", username: "invalid handle" }, 400);
  const pending = await b("friends", { action: "request", code: "@alice_01" });
  assert.equal(pending.friends[0].username, "Alice_01");
  const id = (await a("friends")).friends[0].id;
  await a("friends", { action: "accept", id });
  const group = await a("chat", {
    action: "create",
    group: true,
    title: "Trip",
    people: [id],
  });
  const read = () => b("chat", { action: "read", id: group.id });
  assert.deepEqual((await read()).look, look);
  await a("friends", {
    action: "style",
    name: "Alice",
    look: { ...look, wall: 3 },
  });
  assert.equal((await read()).look.wall, 3);
  await a("friends", { action: "username", username: "NewName" });
  await c("friends", { action: "request", code: "alice_01" }, 404);
  await c("friends", { action: "request", code: "NEWNAME" });
  assert.equal((await a("friends")).code, initial.code);
  await a("chat", { action: "leave", id: group.id });
  assert.equal((await read()).look.wall, 0);
});
