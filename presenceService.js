import { randomUUID } from "node:crypto";

// A visible tab owns one stream. Only the last visit survives a restart.
export function createPresence(db, need) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS lastVisits(person TEXT PRIMARY KEY, at INTEGER)",
  );
  db.exec("CREATE TABLE IF NOT EXISTS hiddenPresence(person TEXT PRIMARY KEY)");
  const hidden = db.prepare("SELECT 1 FROM hiddenPresence WHERE person=?");
  function isHidden(me) {
    return !!hidden.get(me);
  }
  function setHidden(me, value) {
    need(typeof value === "boolean");
    db.prepare(
      value
        ? "INSERT OR IGNORE INTO hiddenPresence VALUES(?)"
        : "DELETE FROM hiddenPresence WHERE person=?",
    ).run(me);
    refresh(me);
  }
  const visit = db.prepare("INSERT OR REPLACE INTO lastVisits VALUES(?,?)");
  const rows =
    db.prepare(`SELECT m.person id,v.at lastSeen,h.person hidden FROM members mine
 JOIN members m ON m.chat=mine.chat LEFT JOIN lastVisits v ON v.person=m.person
 LEFT JOIN hiddenPresence h ON h.person=m.person
 WHERE mine.chat=? AND mine.person=? AND NOT EXISTS
 (SELECT 1 FROM blocks WHERE (person=mine.person AND other=m.person) OR (person=m.person AND other=mine.person))`);
  const allowed =
    db.prepare(`SELECT c.direct,coalesce(p.silenced,0) silenced,coalesce(p.noVoice,0) OR coalesce(g.noVoice,0) voiceOff
 FROM members m JOIN chats c ON c.id=m.chat LEFT JOIN chatPrefs p ON p.person=m.person AND p.chat=m.chat
 LEFT JOIN groupInfo g ON g.chat=m.chat WHERE m.chat=? AND m.person=?`);
  const tabs = new Map(),
    online = new Map();
  function update(tab) {
    if (!tab.chat) return;
    const people = rows.all(tab.chat, tab.me);
    if (!people.length) {
      tab.res.end();
      return;
    }
    tab.members = new Set(people.map((p) => p.id));
    const privateViewer = people.some((p) => p.id === tab.me && p.hidden);
    const data = people.map((p) => {
      const sessions = online.get(p.id);
      if (privateViewer || p.hidden) {
        const age = sessions ? 0 : Date.now() - (p.lastSeen ?? 0);
        const approximate =
          age < 3 * 86400000
            ? "recent"
            : age < 7 * 86400000
              ? "week"
              : age < 30 * 86400000
                ? "month"
                : "long";
        return { id: p.id, approximate };
      }
      const actions = sessions
        ? [...sessions]
            .filter((s) => s.chat === tab.chat)
            .map((s) => s.activity)
        : [];
      return {
        id: p.id,
        online: !!sessions,
        lastSeen: sessions ? null : p.lastSeen,
        activity: actions.includes("voice")
          ? "voice"
          : actions.includes("typing")
            ? "typing"
            : "",
      };
    });
    const value = JSON.stringify(data);
    if (value !== tab.last) {
      tab.last = value;
      tab.res.write("data: " + value + "\n\n");
    }
  }
  function refresh(person, chat) {
    for (const t of tabs.values())
      if (t.chat && (t.chat === chat || (!chat && t.members?.has(person))))
        update(t);
  }
  function connect(me, chat, res) {
    need(db.prepare("SELECT 1 FROM contacts WHERE id=?").get(me), 403);
    if (chat) need(allowed.get(chat, me), 403);
    const token = randomUUID(),
      tab = { token, me, chat, res, activity: "", seq: 0 };
    tabs.set(token, tab);
    if (!online.has(me)) online.set(me, new Set());
    online.get(me).add(tab);
    visit.run(me, Date.now());
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    });
    res.write("retry: 2000\nevent: ready\ndata: " + token + "\n\n");
    const interval = setInterval(() => {
      if (res.destroyed) return;
      res.write(": ping\n\n");
      visit.run(me, Date.now());
      update(tab);
    }, 15000);
    res.on("close", () => {
      clearInterval(interval);
      clearTimeout(tab.timer);
      tabs.delete(token);
      const sessions = online.get(me);
      sessions.delete(tab);
      if (!sessions.size) {
        online.delete(me);
        visit.run(me, Date.now());
      }
      refresh(me);
    });
    update(tab);
    refresh(me);
  }
  function signal(me, x) {
    const tab = tabs.get(x.token);
    need(tab && tab.me === me && tab.chat && tab.chat === x.id, 403);
    need(
      ["", "typing", "voice"].includes(x.activity) &&
        Number.isSafeInteger(x.seq),
    );
    if (x.seq <= tab.seq) return { ok: true };
    const perm = allowed.get(tab.chat, me);
    need(
      perm && !perm.silenced && !(x.activity === "voice" && perm.voiceOff),
      403,
    );
    tab.seq = x.seq;
    clearTimeout(tab.timer);
    tab.activity = x.activity;
    if (x.activity)
      tab.timer = setTimeout(() => {
        tab.activity = "";
        refresh(null, tab.chat);
      }, 6500);
    refresh(null, tab.chat);
    return { ok: true };
  }
  return { connect, signal, refresh, isHidden, setHidden };
}
