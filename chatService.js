import { toggleReaction } from "./reactionList.js";
import { saveAvatar } from "./avatarStore.js";
import apple from "./apple.json" with { type: "json" };
import { randomUUID } from "node:crypto";
export function chatService(db, need) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS chatPrefs(chat TEXT,person TEXT,muted INTEGER DEFAULT 0,silenced INTEGER DEFAULT 0,noVoice INTEGER DEFAULT 0,PRIMARY KEY(chat,person));
 CREATE TABLE IF NOT EXISTS groupInfo(chat TEXT PRIMARY KEY,description TEXT DEFAULT '',noVoice INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS blocks(person TEXT,other TEXT,PRIMARY KEY(person,other));
 CREATE TABLE IF NOT EXISTS chats (id TEXT PRIMARY KEY, title TEXT, admin TEXT, direct TEXT UNIQUE, updated INTEGER);
 CREATE TABLE IF NOT EXISTS members (chat TEXT, person TEXT, seen INTEGER DEFAULT 0, PRIMARY KEY(chat,person));
 CREATE INDEX IF NOT EXISTS personChats ON members(person);
 CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, chat TEXT, sender TEXT, sent INTEGER, body TEXT);
 CREATE INDEX IF NOT EXISTS threadMessages ON messages(chat,id);
 CREATE TABLE IF NOT EXISTS uploads (id TEXT PRIMARY KEY, chat TEXT, mime TEXT, bytes BLOB);
 `);
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const many = (sql, ...args) => db.prepare(sql).all(...args);
  function text(value, max = 4000, required = true) {
    need(
      typeof value === "string" &&
        value.length <= max &&
        (!required || value.trim()),
    );
    return value.trim();
  }
  function person(id) {
    const row = one(
      "SELECT id,name,look,username FROM contacts LEFT JOIN handles ON person=id WHERE id=?",
      id,
    );
    need(row, 404);
    return { ...row, look: JSON.parse(row.look) };
  }
  const friend = (me, id) =>
    !!one(
      "SELECT 1 FROM friendship WHERE accepted=1 AND ((sender=? AND recipient=?) OR (recipient=? AND sender=?))",
      me,
      id,
      me,
      id,
    );
  const blocked = (a, b) =>
    !!one("SELECT 1 FROM blocks WHERE person=? AND other=?", a, b);
  const prefs = (id, me) =>
    one("SELECT * FROM chatPrefs WHERE chat=? AND person=?", id, me) || {};
  const info = (id) => one("SELECT * FROM groupInfo WHERE chat=?", id) || {};
  function access(me, id) {
    const row = one(
      "SELECT chats.* FROM chats JOIN members ON chat=chats.id WHERE chats.id=? AND person=?",
      id,
      me,
    );
    need(row, 403);
    return row;
  }
  function describe(chat, me) {
    const members = many(
      "SELECT person,seen FROM members WHERE chat=?",
      chat.id,
    ).map((m) => {
      const { silenced, noVoice } = prefs(chat.id, m.person);
      return {
        ...person(m.person),
        seen: m.seen,
        silenced: !!silenced,
        noVoice: !!noVoice,
      };
    });
    const other = members.find((x) => x.id !== me);
    const last = one(
      "SELECT * FROM messages WHERE chat=? ORDER BY id DESC LIMIT 1",
      chat.id,
    );
    const unread = one(
      "SELECT count(*) AS n FROM messages WHERE chat=? AND sender<>? AND id>(SELECT seen FROM members WHERE chat=? AND person=?)",
      chat.id,
      me,
      chat.id,
      me,
    ).n;
    return {
      id: chat.id,
      admin: chat.admin,
      title: chat.direct ? other.name : chat.title,
      group: !chat.direct,
      members,
      look: chat.direct
        ? other.look
        : {
            ...members.find((m) => m.id === chat.admin)?.look,
            avatar: one(
              "SELECT '/api/ruvi/avatar/' || id AS url FROM avatars WHERE owner=?",
              chat.id,
            )?.url,
          },
      updated: chat.updated,
      unread,
      last:
        last &&
        ((b) => ({
          text: b.text?.slice(0, 120),
          poll: b.poll && { question: b.poll.question },
          event: b.event && { name: b.event.name },
          place: b.place,
          media: b.media && { mime: b.media.mime },
        }))(JSON.parse(last.body)),
      muted: !!prefs(chat.id, me).muted,
      description: info(chat.id).description || "",
      noVoice: !!info(chat.id).noVoice,
      blocked: !!chat.direct && blocked(me, other.id),
      canVoice: !info(chat.id).noVoice && !prefs(chat.id, me).noVoice,
      canSend: chat.direct
        ? friend(me, other.id) &&
          !blocked(me, other.id) &&
          !blocked(other.id, me)
        : !prefs(chat.id, me).silenced,
    };
  }
  function media(me, id, req, res) {
    const file = one(
      "SELECT chat,mime,length(bytes) size FROM uploads WHERE id=?",
      id,
    );
    need(file, 404);
    access(me, file.chat);
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const start = range ? Number(range[1]) : 0,
      end = range?.[2] ? Math.min(file.size - 1, +range[2]) : file.size - 1;
    need(start <= end, 416);
    const bytes = one(
      "SELECT substr(bytes,?,?) data FROM uploads WHERE id=?",
      start + 1,
      end - start + 1,
      id,
    ).data;
    res.writeHead(range ? 206 : 200, {
      "Content-Type": file.mime,
      "Content-Length": bytes.length,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      ...(range
        ? { "Content-Range": `bytes ${start}-${end}/${file.size}` }
        : {}),
    });
    res.end(bytes);
  }
  function act(me, x) {
    const op = x.action || "list",
      now = Date.now();
    if (op === "unread")
      return one(
        "SELECT count(*) n FROM messages m JOIN members u ON m.chat=u.chat WHERE u.person=? AND m.sender<>? AND m.id>u.seen AND NOT EXISTS(SELECT 1 FROM chatPrefs p WHERE p.person=u.person AND p.chat=u.chat AND p.muted=1)",
        me,
        me,
      );
    if (op === "list")
      return many(
        "SELECT chats.* FROM chats JOIN members ON chat=chats.id WHERE person=? ORDER BY updated DESC",
        me,
      ).map((c) => describe(c, me));
    person(me);
    if (op === "create") {
      need(
        Array.isArray(x.people) && x.people.length > 0 && x.people.length <= 31,
      );
      const peers = [...new Set(x.people.map((v) => text(v, 24)))];
      need(
        peers.every((p) => friend(me, p)),
        403,
      );
      const group = !!x.group;
      need(group || peers.length === 1);
      if (group)
        need(
          peers.every((p) => !blocked(me, p) && !blocked(p, me)),
          403,
        );
      const direct = group ? null : [me, ...peers].sort().join(":");
      const existing =
        direct && one("SELECT id FROM chats WHERE direct=?", direct);
      if (existing) return existing;
      const id = randomUUID();
      run(
        "INSERT INTO chats VALUES (?,?,?,?,?)",
        id,
        group ? text(x.title, 60) : "",
        me,
        direct,
        now,
      );
      for (const p of [me, ...peers])
        run("INSERT INTO members(chat,person) VALUES(?,?)", id, p);
      return { id };
    }
    const id = text(x.id, 36),
      chat = access(me, id);
    if (op === "photos")
      return many(
        "SELECT json_extract(body,'$.media.file') file FROM messages WHERE chat=? AND json_extract(body,'$.media.mime')='image/jpeg' ORDER BY id DESC",
        id,
      );
    if (op === "read") {
      const limit = Math.max(
        50,
        Number.isSafeInteger(x.limit) ? Math.min(1000, x.limit) : 50,
      );
      const rows = many(
        "SELECT * FROM messages WHERE chat=? ORDER BY id DESC LIMIT ?",
        id,
        limit + 1,
      );
      const more = rows.length > limit && limit < 1000;
      if (rows.length > limit) rows.pop();
      if (rows.length && x.markSeen !== false)
        run(
          "UPDATE members SET seen=max(seen,?) WHERE person=? AND chat=?",
          rows[0].id,
          me,
          id,
        );
      return {
        ...describe(chat, me),
        more,
        messages: rows
          .reverse()
          .map(({ body, ...row }) => ({ ...row, ...JSON.parse(body) })),
      };
    }
    if (op === "mute") {
      run(
        "INSERT INTO chatPrefs(chat,person,muted) VALUES(?,?,?) ON CONFLICT(chat,person) DO UPDATE SET muted=excluded.muted",
        id,
        me,
        +!!x.on,
      );
      return { ok: true };
    }
    if (op === "block") {
      need(chat.direct);
      const other = chat.direct.split(":").find((v) => v !== me);
      run(
        x.on
          ? "INSERT OR IGNORE INTO blocks VALUES(?,?)"
          : "DELETE FROM blocks WHERE person=? AND other=?",
        me,
        other,
      );
      return { ok: true };
    }
    if (op === "destroy") {
      need(chat.direct || chat.admin === me, 403);
      for (const table of [
        "uploads",
        "messages",
        "members",
        "chatPrefs",
        "groupInfo",
      ])
        run("DELETE FROM " + table + " WHERE chat=?", id);
      run("DELETE FROM avatars WHERE owner=?", id);
      run("DELETE FROM chats WHERE id=?", id);
      return { ok: true };
    }
    if (op === "leave") {
      need(!chat.direct);
      run("DELETE FROM members WHERE person=? AND chat=?", me, id);
      if (chat.admin === me) {
        const next = one("SELECT person FROM members WHERE chat=? LIMIT 1", id);
        if (next) run("UPDATE chats SET admin=? WHERE id=?", next.person, id);
        else {
          run("DELETE FROM uploads WHERE chat=?", id);
          run("DELETE FROM messages WHERE chat=?", id);
          run("DELETE FROM avatars WHERE owner=?", id);
          run("DELETE FROM chats WHERE id=?", id);
        }
      }
      return { ok: true };
    }
    if (op === "manage") {
      need(!chat.direct && chat.admin === me, 403);
      if (Object.hasOwn(x, "avatar")) saveAvatar(db, need, id, x.avatar);
      if (x.description !== undefined || typeof x.noVoice === "boolean") {
        const current = info(id);
        run(
          "INSERT OR REPLACE INTO groupInfo VALUES(?,?,?)",
          id,
          text(x.description ?? current.description ?? "", 500, false),
          +(x.noVoice ?? current.noVoice ?? 0),
        );
      }
      if (x.target) {
        need(
          x.target !== me &&
            one(
              "SELECT 1 FROM members WHERE chat=? AND person=?",
              id,
              text(x.target, 24),
            ),
        );
        const prev = prefs(id, x.target);
        run(
          "INSERT OR REPLACE INTO chatPrefs VALUES(?,?,?,?,?)",
          id,
          x.target,
          prev.muted || 0,
          +!!(x.silenced ?? prev.silenced),
          +!!(x.voiceOff ?? prev.noVoice),
        );
      }
      if (x.title)
        run("UPDATE chats SET title=? WHERE id=?", text(x.title, 60), id);
      if (x.add) {
        need(
          friend(me, text(x.add, 24)) &&
            !blocked(me, x.add) &&
            !blocked(x.add, me) &&
            one("SELECT count(*) n FROM members WHERE chat=?", id).n < 32,
          403,
        );
        run(
          "INSERT OR IGNORE INTO members(chat,person) VALUES(?,?)",
          id,
          x.add,
        );
      }
      if (x.remove) {
        need(x.remove !== me);
        run(
          "DELETE FROM members WHERE person=? AND chat=?",
          text(x.remove, 24),
          id,
        );
      }
      return { ok: true };
    }
    if (op === "send" || op === "edit") {
      need(!prefs(id, me).silenced, 403);
      if (typeof x.media === "string" && x.media.startsWith("data:audio/"))
        need(!info(id).noVoice && !prefs(id, me).noVoice, 403);
    }
    if (chat.direct && op !== "delete") {
      const other = chat.direct.split(":").find((p) => p !== me);
      need(!blocked(other, me) && !blocked(me, other), 403);
    }
    if (chat.direct && op !== "delete")
      need(
        friend(
          me,
          chat.direct.split(":").find((p) => p !== me),
        ),
        403,
      );
    let sentId;
    if (op === "send") {
      const body = {
        text: text(x.text || "", 4000, false),
        reactions: {},
        votes: {},
      };
      if (x.reply) {
        need(
          Number.isInteger(x.reply) &&
            one("SELECT 1 FROM messages WHERE chat=? AND id=?", id, x.reply),
        );
        body.reply = x.reply;
      }
      need([x.poll, x.event, x.place, x.media].filter(Boolean).length <= 1);
      const place = (p) => ({
        id: text(String(p.id), 90),
        name: text(p.name, 160),
      });
      if (x.place) body.place = place(x.place);
      if (x.event) {
        const e = x.event;
        need(/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d$/.test(e.date));
        if (e.url) need(/^https:\/\/concert\.ua\/uk\/event\//.test(e.url));
        body.event = {
          name: text(e.name, 180),
          date: text(e.date, 16),
          place: text(e.place || "", 200, false),
          url: text(e.url || "", 500, false),
        };
      }
      if (x.poll) {
        const p = x.poll;
        need(
          Array.isArray(p.options) &&
            p.options.length >= 2 &&
            p.options.length <= 10,
        );
        const options = p.options.map((o) =>
          p.places ? place(o) : text(o, 110),
        );
        need(
          new Set(options.map((o) => (p.places ? o.id : o.toLowerCase())))
            .size === options.length,
        );
        body.poll = {
          question: text(p.question, 180),
          multi: !!p.multi,
          places: !!p.places,
          options,
        };
      }
      if (x.media) {
        const m =
          typeof x.media === "string" &&
          x.media.match(
            /^data:(image\/jpeg|video\/mp4|video\/webm|audio\/webm|audio\/mp4);base64,([A-Za-z0-9+/]+=*)$/,
          );
        need(m);
        const bytes = Buffer.from(m[2], "base64");
        need(bytes.length <= 16 * 1024 * 1024 && bytes.length > 12, 413);
        need(
          m[1] === "image/jpeg"
            ? bytes.readUInt16BE() === 0xffd8
            : m[1].endsWith("/webm")
              ? bytes.readUInt32BE() === 0x1a45dfa3
              : bytes.toString("ascii", 4, 8) === "ftyp",
        );
        const file = randomUUID();
        run("INSERT INTO uploads VALUES(?,?,?,?)", file, id, m[1], bytes);
        body.media = { file, mime: m[1] };
      }
      need(body.text || body.media || body.poll || body.place || body.event);
      sentId = run(
        "INSERT INTO messages(chat,sender,sent,body) VALUES(?,?,?,?)",
        id,
        me,
        now,
        JSON.stringify(body),
      ).lastInsertRowid;
    } else {
      need(Number.isInteger(x.message));
      const row = one(
        "SELECT * FROM messages WHERE id=? AND chat=?",
        x.message,
        id,
      );
      need(row, 404);
      const body = JSON.parse(row.body);
      if (op === "delete") {
        need(row.sender === me || (!chat.direct && chat.admin === me), 403);
        if (body.media) run("DELETE FROM uploads WHERE id=?", body.media.file);
        run("DELETE FROM messages WHERE id=?", row.id);
      } else {
        if (op === "edit") {
          need(row.sender === me, 403);
          body.text = text(
            x.text,
            4000,
            !body.media && !body.place && !body.event && !body.poll,
          );
          body.edited = now;
        } else if (op === "react") {
          need(
            typeof x.icon === "string" &&
              (Object.hasOwn(apple, x.icon) ||
                [
                  "heart",
                  "like",
                  "fire",
                  "laugh",
                  "star",
                  "badge1",
                  "badge2",
                  "badge3",
                  "badge4",
                ].includes(x.icon)),
          );
          need(toggleReaction(body.reactions, me, x.icon));
        } else if (op === "vote") {
          const poll = body.poll,
            choices = poll?.options.length || (body.event ? 3 : 0);
          need(
            !body.closed &&
              Number.isInteger(x.choice) &&
              x.choice >= 0 &&
              x.choice < choices,
          );
          const votes = body.votes[me] || [];
          body.votes[me] = votes.includes(x.choice)
            ? votes.filter((i) => i !== x.choice)
            : poll?.multi
              ? [...votes, x.choice]
              : [x.choice];
        } else if (op === "close") {
          need((body.event || body.poll) && row.sender === me, 403);
          body.closed = true;
        } else need(false);
        run(
          "UPDATE messages SET body=? WHERE id=?",
          JSON.stringify(body),
          row.id,
        );
      }
    }
    run("UPDATE chats SET updated=? WHERE id=?", now, id);
    return { ok: true, sentId };
  }
  function avatar(me, id, res) {
    const image = one("SELECT owner,bytes FROM avatars WHERE id=?", id);
    need(image, 404);
    const owner = image.owner;
    need(
      owner === me ||
        friend(me, owner) ||
        one(
          "SELECT 1 FROM members a JOIN members b ON a.chat=b.chat WHERE a.person=? AND (b.person=? OR a.chat=?)",
          me,
          owner,
          owner,
        ),
      403,
    );
    res.writeHead(200, {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(image.bytes);
  }
  return { act, media, avatar };
}
