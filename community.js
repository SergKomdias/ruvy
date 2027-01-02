import { externalReviews } from "./reviewSources.js";
import { createPresence } from "./presenceService.js";
import { chatService } from "./chatService.js";
import { friendService } from "./friendService.js";
import { randomUUID, createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { discoverHidden } from "./hiddenSources.js";
import initialHidden from "./hidden.json" with { type: "json" };
import { cityFeed } from "./cityFeed.js";
const need = (ok, status = 400) => {
  if (!ok) throw Object.assign(Error(), { status });
};
function str(x, n = 100, required = true) {
  need(
    typeof x === "string" &&
      x.length <= n &&
      (!required || x.trim().length > 0),
  );
  return x.trim();
}
const id = (x) => str(String(x ?? ""), 90);
function ids(a, max = 16) {
  need(Array.isArray(a) && a.length && a.length <= max);
  return [...new Set(a.map(id))];
}
function photo(x) {
  if (!x) return "";
  need(
    typeof x === "string" &&
      x.length <= 430000 &&
      /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(x),
  );
  return x;
}
function author(token) {
  return createHash("sha256").update(token).digest("hex").slice(0, 24);
}
export function communityHandler(path) {
  if (!path) {
    const folder = join(homedir(), ".ruvi");
    mkdirSync(folder, { recursive: true });
    path = join(folder, "community.sqlite");
  }
  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA busy_timeout=3000;CREATE TABLE IF NOT EXISTS records (kind TEXT, id TEXT PRIMARY KEY, owner TEXT, updated INTEGER, data TEXT);CREATE INDEX IF NOT EXISTS feed ON records(kind,updated)",
  );
  const chats = chatService(db, need);
  const friends = friendService(db, need);
  const presence = createPresence(db, need);
  const save = (kind, key, user, data) =>
    db
      .prepare("INSERT OR REPLACE INTO records VALUES (?,?,?,?,?)")
      .run(kind, key, user, Date.now(), JSON.stringify(data));
  const read = (key) => {
    const row = db.prepare("SELECT * FROM records WHERE id=?").get(key);
    return (
      row && {
        ...JSON.parse(row.data),
        id: key,
        owner: row.owner,
        kind: row.kind,
        at: row.updated,
      }
    );
  };
  const list = (kind, limit = 250) =>
    db
      .prepare(
        "SELECT id FROM records WHERE kind=? ORDER BY updated DESC LIMIT ?",
      )
      .all(kind, limit)
      .map((r) => read(r.id));
  let refreshing;
  async function hiddenPlaces() {
    const saved = read("discovery-kyiv");
    const items = saved?.items || initialHidden;
    if (saved && Date.now() - saved.at < 24 * 3600000) return items;
    if (!refreshing)
      refreshing = discoverHidden(items)
        .then((result) => {
          save("discovery", "discovery-kyiv", "system", { items: result });
          return result;
        })
        .catch(() => items)
        .finally(() => {
          refreshing = null;
        });
    return refreshing;
  }
  const roomId = (key) => "room-" + str(key, 36);
  // One trust contribution per independent reviewer, even after many trips.
  function reputation(owner) {
    const row = db
      .prepare(
        "SELECT count(*) n,avg(score) score FROM (SELECT avg(json_extract(data,'$.score')) score FROM records WHERE kind='assessment' AND json_extract(data,'$.creator')=? GROUP BY owner)",
      )
      .get(owner);
    return {
      count: row.n,
      score: row.n ? Number(row.score.toFixed(1)) : null,
      trusted: row.n >= 3 && row.score >= 4,
    };
  }
  function act(op, x, me) {
    if (op === "activity") return presence.signal(me, x);
    if (op === "chat") {
      const result = chats.act(me, x);
      if (["block", "manage", "leave", "destroy"].includes(x.action))
        presence.refresh(null, x.id);
      if (x.action === "block") presence.refresh(me);
      if (x.action === "block" && x.on) friends(me, { action: "list" });
      if (x.action === "read")
        for (const member of result.members)
          member.trust = reputation(member.id);
      return result;
    }
    if (op === "friends") {
      const privacy = x.action === "privacy";
      const data = friends(me, privacy ? { action: "list" } : x);
      if (privacy) presence.setHidden(me, x.hidden);
      return { ...data, hidePresence: presence.isHidden(me) };
    }
    const dropPhoto = (row) => {
      for (const path of row?.photos || [row?.photo])
        if (path?.startsWith("/api/ruvi/photo/"))
          db.prepare(
            "DELETE FROM records WHERE id=? AND owner=? AND kind='image'",
          ).run("img-" + path.split("/").pop(), me);
    };
    const helpful = (row) => {
      const votes = db
        .prepare(
          "SELECT owner FROM records WHERE kind='helpful' AND json_extract(data,'$.review')=?",
        )
        .all(row.id);
      return {
        ...row,
        helpful: votes.length,
        voted: votes.some((v) => v.owner === me),
      };
    };
    if (op === "reviewList") {
      const key = id(x.place);
      return db
        .prepare(
          "SELECT id FROM records WHERE kind='post' AND json_extract(data,'$.type')='review' AND json_extract(data,'$.place')=? ORDER BY updated DESC",
        )
        .all(key)
        .map((r) => helpful(read(r.id)));
    }
    if (op === "helpful") {
      const review = id(x.review);
      const row = read(review);
      need(row?.type === "review" && row.owner !== me, 403);
      const key = "helpful-" + author(me + ":" + review);
      if (x.on) save("helpful", key, me, { review });
      else db.prepare("DELETE FROM records WHERE id=?").run(key);
      return helpful(row);
    }
    const follow = () => read("follow-" + me)?.authors || [];
    const summary = () => {
      const cache = new Map();
      function enrich(p) {
        if (!cache.has(p.owner)) cache.set(p.owner, reputation(p.owner));
        const own = read("assessment-" + author(me + ":" + p.id));
        return { ...p, trust: cache.get(p.owner), answers: own?.answers };
      }
      const posts = list("post", 400).map(enrich),
        reviews = posts.filter((p) => p.type === "review"),
        stats = {};
      for (const r of reviews) {
        if (!Object.hasOwn(stats, r.place))
          Object.defineProperty(stats, r.place, {
            value: { total: 0, count: 0 },
            enumerable: true,
          });
        const a = stats[r.place];
        a.total += r.rating;
        a.count++;
      }
      return {
        me,
        following: follow(),
        trust: reputation(me),
        stats,
        places: list("place").map(enrich),
        posts,
        comments: list("comment", 600),
      };
    };
    if (op === "feed") return summary();
    if (op === "assess") {
      const p = read(id(x.id));
      need(
        p &&
          (p.kind === "place" ||
            p.kind === "share" ||
            (p.kind === "post" && p.type === "collection")),
        404,
      );
      need(p.owner !== me, 403);
      need(
        Array.isArray(x.answers) &&
          x.answers.length === 3 &&
          x.answers.every((n) => Number.isInteger(n) && n >= 1 && n <= 5),
      );
      const [exists, accurate, interesting] = x.answers;
      save("assessment", "assessment-" + author(me + ":" + p.id), me, {
        creator: p.owner,
        target: p.id,
        answers: x.answers,
        score: 0.5 * exists + 0.3 * accurate + 0.2 * interesting,
      });
      return summary();
    }
    if (op === "follow") {
      const who = id(x.author);
      need(who !== me && /^[a-f0-9]{24}$/.test(who));
      const set = new Set(follow());
      if (x.on) set.add(who);
      else set.delete(who);
      save("follow", "follow-" + me, me, { authors: [...set] });
      return summary();
    }
    if (op === "remove") {
      const row = read(id(x.id));
      need(
        row &&
          row.owner === me &&
          ["post", "comment", "place"].includes(row.kind),
        403,
      );
      dropPhoto(row);
      db.prepare(
        "DELETE FROM records WHERE kind='helpful' AND json_extract(data,'$.review')=?",
      ).run(row.id);
      db.prepare(
        "DELETE FROM records WHERE id=? OR (kind=? AND json_extract(data,?)=?)",
      ).run(row.id, "comment", "$.post", row.id);
      return summary();
    }
    if (["post", "place", "comment"].includes(op)) {
      const name = str(x.name, 32),
        text = str(
          x.text || "",
          700,
          op !== "post" ||
            x.type !== "review" ||
            !(x.photo || x.photos?.length),
        );
      if (op === "comment") {
        const post = id(x.post);
        need(read(post)?.kind === "post", 404);
        save(op, randomUUID(), me, { name, text, post });
      } else {
        const key = randomUUID();
        const files = x.photos ?? (x.photo ? [x.photo] : []);
        need(
          Array.isArray(files) &&
            files.length <= (op === "post" && x.type === "review" ? 6 : 1),
        );
        const photos = files.map((file) => {
          const image = photo(file);
          need(image);
          const imageId = randomUUID();
          save("image", "img-" + imageId, me, { image });
          return "/api/ruvi/photo/" + imageId;
        });
        const item = {
          name,
          text,
          photo: photos[0] || "",
          ...(photos.length ? { photos } : {}),
        };
        if (op === "place") {
          const [lng, lat] = x.xy || [];
          need(
            Number.isFinite(lng) &&
              Number.isFinite(lat) &&
              lng > 30 &&
              lng < 31 &&
              lat > 50 &&
              lat < 51 &&
              Number.isInteger(x.category) &&
              x.category >= 1 &&
              x.category <= 9,
          );
          save("place", "user-" + key, me, {
            ...item,
            title: str(x.title),
            address: str(x.address, 160),
            xy: [lng, lat],
            category: x.category,
          });
        } else if (x.type === "review") {
          need(Number.isInteger(x.rating) && x.rating > 0 && x.rating <= 5);
          const place = id(x.place);
          const reviewId = "review-" + author(me + ":" + place);
          dropPhoto(read(reviewId));
          save("post", reviewId, me, {
            ...item,
            type: "review",
            rating: x.rating,
            place,
          });
        } else {
          const places = ids(x.places, x.tour ? 6 : 16);
          let tour;
          if (x.tour) {
            need(
              places.length >= 2 &&
                places.length === x.places.length &&
                Array.isArray(x.tour.notes) &&
                x.tour.notes.length === places.length,
            );
            tour = {
              title: str(x.tour.title, 90),
              notes: x.tour.notes.map((note) => str(note, 500)),
            };
          }
          save("post", key, me, {
            ...item,
            type: "collection",
            places,
            tour,
          });
        }
      }
      return summary();
    }
    if (op === "share") {
      const key = randomUUID();
      const source = x.source ? read(id(x.source)) : null;
      if (source)
        need(
          (source.kind === "post" && source.type === "collection") ||
            source.kind === "share",
        );
      const ordered = ids(x.places, 8);
      if (source)
        need(
          ordered.every((v, i) => v === source.places[i]) &&
            (!source.tour || ordered.length === source.places.length),
        );
      save("share", "share-" + key, me, {
        source: source?.id,
        tour: source?.tour,
        name: source?.name || str(x.name || "Гость", 60),
        places: ids(x.places, 8),
        car: !!x.car,
        back: !!x.back,
      });
      return { key };
    }
    if (op === "shared") {
      const s = read("share-" + str(x.key, 36));
      need(s, 404);
      if (!x.details) return { places: s.places, car: s.car, back: s.back };
      const original = read(s.source || s.id) || s;
      return {
        places: s.places,
        car: s.car,
        back: s.back,
        id: original.id,
        owner: original.owner,
        name: s.name,
        trust: reputation(original.owner),
        tour: s.tour,
        answers: read("assessment-" + author(me + ":" + original.id))?.answers,
      };
    }
    if (op === "create" || op === "room" || op === "join" || op === "vote") {
      const key = op === "create" ? randomUUID() : str(x.key, 36),
        rid = roomId(key);
      const room =
        op === "create"
          ? {
              places: ids(x.places),
              members: {},
              created: Date.now(),
              owner: me,
            }
          : read(rid);
      need(room && Date.now() - room.created < 7 * 86400000, 404);
      if (op === "create" || op === "join") {
        need(Object.keys(room.members).length < 20 || room.members[me]);
        room.members[me] ??= {};
      }
      const votes = room.members[me];
      if (op === "vote") {
        const place = id(x.place);
        need(
          votes && room.places.includes(place) && typeof x.vote === "boolean",
        );
        votes[place] = x.vote;
      }
      if (op !== "room")
        save("room", rid, room.owner, {
          members: room.members,
          created: room.created,
          places: room.places,
        });
      const members = Object.values(room.members);
      return {
        key,
        places: room.places,
        votes,
        people: members.length,
        done: members.filter(
          (v) => Object.keys(v).length === room.places.length,
        ).length,
        matches:
          members.length > 1
            ? room.places.filter((p) => members.every((v) => v[p] === true))
            : [],
      };
    }
    need(false, 404);
  }
  const rates = new Map();
  return async (req, res) => {
    const json = (status, data) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      const op = req.url.split("?")[0].slice(1);
      if (
        op === "presence" ||
        op.startsWith("attachment/") ||
        op.startsWith("avatar/")
      ) {
        const session = req.headers.cookie?.match(
          /(?:^|; *)ruviUser=([0-9a-f-]{36})(?:;|$)/,
        )?.[1];
        need(session && req.method === "GET", 403);
        if (op === "presence") {
          const chat = new URL(req.url, "http://localhost").searchParams.get(
            "chat",
          );
          return presence.connect(author(session), chat, res);
        }
        if (op.startsWith("avatar/"))
          return chats.avatar(author(session), op.slice(7), res);
        return chats.media(author(session), op.slice(11), req, res);
      }
      if (op === "hidden") return json(200, await hiddenPlaces());
      if (op.startsWith("photo/")) {
        const img = read("img-" + op.slice(6));
        need(img?.image, 404);
        res.writeHead(200, {
          "Content-Type": "image/jpeg",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private,no-store",
        });
        res.end(Buffer.from(img.image.split(",")[1], "base64"));
        return;
      }
      if (["safety", "events", "weather"].includes(op))
        return json(200, await cityFeed(op));
      need(
        req.method === "POST" &&
          req.headers["content-type"]?.startsWith("application/json") &&
          (!req.headers.origin ||
            new URL(req.headers.origin).host === req.headers.host),
        403,
      );
      const addr = req.socket.remoteAddress;
      let rate = rates.get(addr);
      if (!rate || rate.until < Date.now()) {
        rate = { until: Date.now() + 60000, n: 0 };
        rates.set(addr, rate);
      }
      need(++rate.n <= 200, 429);
      let token = req.headers.cookie?.match(
        /(?:^|; *)ruviUser=([0-9a-f-]{36})(?:;|$)/,
      )?.[1];
      if (!token) {
        token = randomUUID();
        res.setHeader(
          "Set-Cookie",
          "ruviUser=" +
            token +
            "; HttpOnly; Path=/api/ruvi; SameSite=Lax; Max-Age=31536000" +
            (req.socket.encrypted ||
            req.headers["x-forwarded-proto"] === "https"
              ? "; Secure"
              : ""),
        );
      }
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        need(
          body.length <
            (op === "chat" ? 22500000 : op === "post" ? 2650000 : 450000),
          413,
        );
      }
      const input = JSON.parse(body);
      if (op === "externalReviews") {
        const place = id(input.place);
        return json(
          200,
          await externalReviews(
            place,
            ["uk", "ru", "en"].includes(input.lang) ? input.lang : "uk",
          ),
        );
      }
      let result;
      db.exec("BEGIN");
      try {
        result = act(op, input, author(token));
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      json(200, result);
    } catch (error) {
      json(error.status || 503, { error: true });
    }
  };
}
