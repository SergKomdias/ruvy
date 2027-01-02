import { saveAvatar } from "./avatarStore.js";
import { randomBytes, randomInt } from "node:crypto";

// Only identities and mutual consent persist. Short-lived fixes stay in memory.
export function friendService(db, need) {
  db.exec(`CREATE TABLE IF NOT EXISTS avatars(owner TEXT PRIMARY KEY,id TEXT UNIQUE,bytes BLOB);
 CREATE TABLE IF NOT EXISTS handles(person TEXT PRIMARY KEY, username TEXT UNIQUE COLLATE NOCASE);
 CREATE TABLE IF NOT EXISTS contacts (id TEXT PRIMARY KEY,code TEXT UNIQUE,name TEXT,look TEXT);
 CREATE TABLE IF NOT EXISTS friendship (sender TEXT,recipient TEXT,accepted INTEGER,PRIMARY KEY(sender,recipient));`);
  db.exec(
    "CREATE TABLE IF NOT EXISTS friendInvites(token TEXT PRIMARY KEY,creator TEXT,until INTEGER)",
  );
  function newCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (let i = 0; i < 100; i++) {
      const code = Array.from(
        { length: 5 },
        () => chars[randomInt(chars.length)],
      ).join("");
      if (
        /[A-Z]/.test(code) &&
        /[0-9]/.test(code) &&
        !db.prepare("SELECT 1 FROM contacts WHERE code=?").get(code)
      )
        return code;
    }
    throw Error("Code space unavailable");
  }
  for (const row of db
    .prepare("SELECT id FROM contacts WHERE length(code)<>5")
    .all())
    db.prepare("UPDATE contacts SET code=? WHERE id=? AND length(code)<>5").run(
      newCode(),
      row.id,
    );
  const positions = new Map();
  const blocked = (a, b) =>
    !!db
      .prepare(
        "SELECT 1 FROM blocks WHERE (person=? AND other=?) OR (person=? AND other=?)",
      )
      .get(a, b, b, a);
  const prune = () => {
    for (const [k, p] of positions)
      if (p.until <= Date.now()) positions.delete(k);
  };
  setInterval(prune, 15000).unref();
  const key = (a, b) => a + ":" + b;
  return function friends(me, x) {
    prune();
    const action = x.action || "list";
    const get = (id) => db.prepare("SELECT * FROM contacts WHERE id=?").get(id);
    let self = get(me);
    if (action === "register" || action === "style") {
      need(typeof x.name === "string" && x.name.trim() && x.name.length <= 60);
      const style = Object.fromEntries(
        ["nick", "badge", "wall", "ring"].map((k) => [
          k,
          Number.isInteger(x.look?.[k]) && x.look[k] >= 1 && x.look[k] <= 4
            ? x.look[k]
            : 0,
        ]),
      );
      need(action === "register" || self, 403);
      if (x.look?.avatar)
        style.avatar = saveAvatar(db, need, me, x.look.avatar);
      else if (self && JSON.parse(self.look).avatar)
        saveAvatar(db, need, me, null);
      db.prepare(
        "INSERT INTO contacts VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,look=excluded.look",
      ).run(me, self?.code || newCode(), x.name.trim(), JSON.stringify(style));
      self = get(me);
    }
    if (!self) {
      need(action === "list", 403);
      return { friends: [] };
    }
    const handle = (id) =>
      db.prepare("SELECT username FROM handles WHERE person=?").get(id)
        ?.username || "";
    if (action === "username" || (action === "register" && x.username)) {
      need(typeof x.username === "string");
      const username = x.username.trim().replace(/^@/, "");
      if (username) {
        need(/^[a-zA-Z][a-zA-Z0-9_]{2,23}$/.test(username));
        need(
          !db
            .prepare("SELECT 1 FROM handles WHERE username=? AND person<>?")
            .get(username, me),
          409,
        );
        db.prepare(
          "INSERT INTO handles VALUES(?,?) ON CONFLICT(person) DO UPDATE SET username=excluded.username",
        ).run(me, username);
      } else db.prepare("DELETE FROM handles WHERE person=?").run(me);
    }
    let invite, inviter;
    if (action === "invite") {
      db.prepare("DELETE FROM friendInvites WHERE until<=?").run(Date.now());
      invite = db
        .prepare("SELECT token FROM friendInvites WHERE creator=?")
        .get(me)?.token;
      if (!invite) {
        invite = randomBytes(20).toString("hex");
        db.prepare("INSERT INTO friendInvites VALUES(?,?,?)").run(
          invite,
          me,
          Date.now() + 86400000,
        );
      }
    } else if (action === "previewInvite" || action === "joinInvite") {
      need(typeof x.token === "string" && /^[a-f0-9]{40}$/.test(x.token));
      const from = db
        .prepare("SELECT creator FROM friendInvites WHERE token=? AND until>?")
        .get(x.token, Date.now())?.creator;
      need(from && from !== me && !blocked(me, from), 404);
      inviter = get(from).name;
      if (action === "joinInvite") {
        db.prepare("DELETE FROM friendInvites WHERE token=?").run(x.token);
        db.prepare(
          "DELETE FROM friendship WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",
        ).run(me, from, from, me);
        db.prepare("INSERT INTO friendship VALUES(?,?,1)").run(from, me);
      }
    } else if (action === "request") {
      need(typeof x.code === "string");
      const key = x.code.trim();
      const codeId =
        !key.startsWith("@") &&
        db
          .prepare("SELECT id FROM contacts WHERE code=?")
          .get(key.replace(/[\s-]/g, "").toUpperCase())?.id;
      const other =
        codeId ||
        db
          .prepare("SELECT person FROM handles WHERE username=?")
          .get(key.replace(/^@/, ""))?.person;
      need(other && other !== me && !blocked(me, other), 404);
      need(
        !db
          .prepare(
            "SELECT 1 FROM friendship WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",
          )
          .get(me, other, other, me),
        409,
      );
      db.prepare("INSERT INTO friendship VALUES(?,?,0)").run(me, other);
    } else if (["accept", "remove", "position", "stop"].includes(action)) {
      const id = x.id;
      need(typeof id === "string" && /^[a-f0-9]{24}$/.test(id) && me !== id);
      const edge = db
        .prepare(
          "SELECT * FROM friendship WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",
        )
        .get(me, id, id, me);
      need(edge, 403);
      if (action === "accept") {
        need(edge.recipient === me && !edge.accepted, 403);
        db.prepare(
          "UPDATE friendship SET accepted=1 WHERE sender=? AND recipient=?",
        ).run(id, me);
      } else if (action === "remove") {
        db.prepare("DELETE FROM friendship WHERE sender=? AND recipient=?").run(
          edge.sender,
          edge.recipient,
        );
        db.prepare(
          "DELETE FROM friendInvites WHERE creator=? OR creator=?",
        ).run(me, id);
        positions.delete(key(me, id));
        positions.delete(key(id, me));
      } else if (action === "stop") positions.delete(key(me, id));
      else {
        need(edge.accepted && !blocked(me, id), 403);
        need(
          Array.isArray(x.xy) &&
            x.xy.length === 2 &&
            x.xy.every(
              (v, i) => Number.isFinite(v) && Math.abs(v) <= (i ? 90 : 180),
            ),
        );
        const now = Date.now();
        need(Number.isFinite(x.end) && x.end > now && x.end <= now + 905000);
        positions.set(key(me, id), {
          xy: x.xy.map((n) => Math.round(n * 1000) / 1000),
          until: Math.min(x.end, now + 70000),
          at: now,
        });
      }
    } else need(["register", "style", "list", "username"].includes(action));
    const rows = db
      .prepare("SELECT * FROM friendship WHERE sender=? OR recipient=?")
      .all(me, me);
    return {
      invite,
      inviter,
      code: self.code,
      username: handle(me),
      name: self.name,
      friends: rows.map((r) => {
        const id = r.sender === me ? r.recipient : r.sender,
          other = get(id),
          limited = blocked(me, id);
        if (limited) {
          positions.delete(key(me, id));
          positions.delete(key(id, me));
        }
        return {
          id,
          name: other.name,
          username: handle(id),
          limited,
          look: JSON.parse(other.look),
          status: r.accepted ? "friend" : r.sender === me ? "sent" : "received",
          position: r.accepted ? positions.get(key(id, me)) : undefined,
          sharing: r.accepted && positions.has(key(me, id)),
        };
      }),
    };
  };
}
