import { randomUUID, createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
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
  const roomId = (key) => "room-" + str(key, 36);
  function act(op, x, me) {
    const dropPhoto = (row) => {
      if (row?.photo?.startsWith("/api/ruvi/photo/"))
        db.prepare(
          "DELETE FROM records WHERE id=? AND owner=? AND kind='image'",
        ).run("img-" + row.photo.split("/").pop(), me);
    };
    const follow = () => read("follow-" + me)?.authors || [];
    const summary = () => {
      const posts = list("post", 400),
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
        stats,
        places: list("place"),
        posts,
        comments: list("comment", 600),
      };
    };
    if (op === "feed") return summary();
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
        "DELETE FROM records WHERE id=? OR (kind=? AND json_extract(data,?)=?)",
      ).run(row.id, "comment", "$.post", row.id);
      return summary();
    }
    if (["post", "place", "comment"].includes(op)) {
      const name = str(x.name, 32),
        text = str(
          x.text || "",
          700,
          op !== "post" || x.type !== "review" || !x.photo,
        );
      if (op === "comment") {
        const post = id(x.post);
        need(read(post)?.kind === "post", 404);
        save(op, randomUUID(), me, { name, text, post });
      } else {
        const image = photo(x.photo),
          key = randomUUID();
        if (image) save("image", "img-" + key, me, { image });
        const item = {
          name,
          text,
          photo: image ? "/api/ruvi/photo/" + key : "",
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
        } else
          save("post", key, me, {
            ...item,
            type: "collection",
            places: ids(x.places),
          });
      }
      return summary();
    }
    if (op === "share") {
      const key = randomUUID();
      save("share", "share-" + key, me, {
        places: ids(x.places, 8),
        car: !!x.car,
        back: !!x.back,
      });
      return { key };
    }
    if (op === "shared") {
      const s = read("share-" + str(x.key, 36));
      need(s, 404);
      return { places: s.places, car: s.car, back: s.back };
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
        need(body.length < 450000, 413);
      }
      const input = JSON.parse(body);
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
