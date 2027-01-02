import React, { useEffect, useRef, useState, useCallback } from "react";
import { tr, language } from "./locale";
import { call } from "./explore";

export function usePresence(enabled, room) {
  const id = room && !room.startsWith("demo-") ? room : "";
  const [snapshot, S] = useState(null);
  const signal = useRef(null);
  const activity = useCallback((kind) => signal.current?.(kind), [id]);
  useEffect(() => {
    if (!enabled) return;
    let stream,
      token,
      seq = 0,
      state = "",
      idle,
      renew;
    function send() {
      if (!token || !id) return;
      call(
        "activity",
        { id, token, seq: ++seq, activity: state },
        AbortSignal.timeout(5000),
      ).catch(() => {});
    }
    function change(kind) {
      clearTimeout(idle);
      if (kind === "typing") idle = setTimeout(() => change(""), 3500);
      if (state === kind) return;
      state = kind;
      clearInterval(renew);
      send();
      if (kind) renew = setInterval(send, 3000);
    }
    signal.current = change;
    function disconnect() {
      stream?.close();
      stream = null;
      token = null;
      if (state === "typing") change("");
      S(null);
    }
    function sync() {
      if (document.hidden) return disconnect();
      if (stream) return;
      const source = new EventSource(
        "/api/ruvi/presence" + (id ? "?chat=" + encodeURIComponent(id) : ""),
      );
      stream = source;
      source.addEventListener("ready", (e) => {
        if (source !== stream) return;
        token = e.data;
        if (state) send();
      });
      source.onmessage = (e) => {
        if (stream === source) S({ id, people: JSON.parse(e.data) });
      };
      source.onerror = () => {
        if (stream === source) {
          token = null;
          S(null);
        }
      };
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", disconnect);
    window.addEventListener("pageshow", sync);
    window.addEventListener("online", sync);
    window.addEventListener("offline", disconnect);
    return () => {
      signal.current = null;
      disconnect();
      clearInterval(renew);
      clearTimeout(idle);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", disconnect);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", disconnect);
    };
  }, [enabled, id]);
  return { activity, people: snapshot?.id === id ? snapshot.people : null };
}
const approximateLabels = {
  recent: "Был(а) недавно",
  week: "Был(а) на этой неделе",
  month: "Был(а) в этом месяце",
  long: "Был(а) давно",
};
export function onlineSummary(people, me) {
  if (!people || people.some((p) => p.id === me && p.approximate)) return "";
  return " · " + tr("В сети") + " " + people.filter((p) => p.online).length;
}
function lastVisit(at) {
  if (!at) return tr("не в сети");
  const date = new Date(at),
    today = new Date(),
    yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const day =
    date.toDateString() === today.toDateString()
      ? tr("сегодня")
      : date.toDateString() === yesterday.toDateString()
        ? tr("вчера")
        : date.toLocaleDateString(language, {
            day: "numeric",
            month: "short",
            ...(date.getFullYear() === today.getFullYear()
              ? {}
              : { year: "numeric" }),
          });
  return (
    tr("Был(а)") +
    " " +
    day +
    " " +
    (language === "en" ? "at" : language === "uk" ? "о" : "в") +
    " " +
    date.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" })
  );
}
export function MemberStatus({ people, id }) {
  const p = people?.find((v) => v.id === id);
  if (!p?.online) return null;
  return (
    <div className="liveLine">
      <span>
        <i className="liveDot" />
        <small>
          {tr(
            p.activity === "voice"
              ? "записывает голосовое"
              : p.activity === "typing"
                ? "печатает"
                : "в сети",
          )}
        </small>
      </span>
    </div>
  );
}
export function PresenceLine({ room, me, people }) {
  if (!people || room.demo) return null;
  const peer = people.find((p) => p.id !== me);
  if (!room.group && (!peer || room.blocked || !room.canSend)) return null;
  const other = people.filter((p) => p.id !== me && p.activity);
  const describe = (kind) => {
    const names = other
      .filter((p) => p.activity === kind)
      .map((p) => room.members.find((m) => m.id === p.id)?.name)
      .filter(Boolean);
    if (!names.length) return "";
    const verb =
      kind === "voice"
        ? names.length > 1
          ? "записывают голосовые"
          : "записывает голосовое"
        : names.length > 1
          ? "печатают"
          : "печатает";
    return (room.group ? names.join(", ") + " " : "") + tr(verb);
  };
  const action = [describe("typing"), describe("voice")]
    .filter(Boolean)
    .join(", ");
  const count = people.filter((p) => p.online).length;
  const value =
    action ||
    (room.group
      ? tr("Участники") +
        " · " +
        room.members.length +
        onlineSummary(people, me)
      : peer.approximate
        ? tr(approximateLabels[peer.approximate])
        : peer.online
          ? tr("в сети")
          : lastVisit(peer.lastSeen));
  return (
    <div className="liveLine" title={value} aria-live="polite">
      <span key={value}>
        {action ? (
          <i
            className={
              other.some((p) => p.activity === "voice") ? "levels" : "dots"
            }
          >
            <i />
            <i />
            <i />
          </i>
        ) : (room.group ? count : peer.online) ? (
          <i className="liveDot" />
        ) : null}
        <small>{value}</small>
      </span>
    </div>
  );
}
