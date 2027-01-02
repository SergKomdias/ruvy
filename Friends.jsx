import { Invitation, readInvitation } from "./Invites";
import { ChatCircleDots, CaretDown } from "@phosphor-icons/react";
import React, { useState, useRef, useEffect } from "react";
import {
  MapPin,
  Copy,
  Eye,
  EyeSlash,
  NavigationArrow,
} from "@phosphor-icons/react";
import { Marker } from "maplibre-gl";
import { tr } from "./locale";
import { Identity } from "./Rewards";
import { call } from "./explore";

export function useFriends(ready, panel, look, toast, open) {
  const [notice, notify] = useState("");
  const previous = useRef(null);
  useEffect(() => {
    if (!ready) return;
    const handle = () => {
      if (readInvitation(location.href)) open("Друзья");
    };
    handle();
    window.addEventListener("hashchange", handle);
    return () => window.removeEventListener("hashchange", handle);
  }, [ready]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(""), 3600);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  const [data, D] = useState({ friends: [] }),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  const [hidden, H] = useState(() =>
    JSON.parse(localStorage.getItem("ruvi-invisible") || "[]"),
  );
  const [clock, tick] = useState(Date.now),
    [active, A] = useState({});
  const sharing = useRef({}),
    seq = useRef(0),
    last = useRef(Promise.resolve()),
    history = useRef("");
  function hide(id) {
    const v = hidden.includes(id)
      ? hidden.filter((x) => x !== id)
      : [...hidden, id];
    H(v);
    localStorage.setItem("ruvi-invisible", JSON.stringify(v));
  }
  function send(action, body = {}, quiet = false) {
    const n = ++seq.current;
    if (!quiet) {
      B(true);
      E("");
    }
    const task = last.current.then(() => {
      if (
        action === "position" &&
        (sharing.current[body.id] !== body.end ||
          document.hidden ||
          Date.now() >= body.end)
      )
        return null;
      return call("friends", { action, ...body }, AbortSignal.timeout(10000));
    });
    last.current = task.catch(() => {});
    return task
      .then((result) => {
        if (result && n === seq.current) {
          const accepted = result.friends.filter((f) => f.status === "friend");
          const added = accepted.find(
            (f) => previous.current && !previous.current.has(f.id),
          );
          previous.current = new Set(accepted.map((f) => f.id));
          if (added) {
            const msg = tr("Новый друг") + " · " + added.name;
            notify(msg);
            toast(msg);
          }
          for (const f of result.friends)
            if (f.limited && sharing.current[f.id]) {
              delete sharing.current[f.id];
              A({ ...sharing.current });
            }
          D(result);
          tick(Date.now());
        }
        return result;
      })
      .catch((err) => {
        if (!quiet)
          E(
            ["username", "register"].includes(action) && err.message === "409"
              ? "Этот юзернейм уже занят"
              : action === "request"
                ? "Проверьте код, юзернейм или список заявок"
                : "Данные недоступны",
          );
        return null;
      })
      .finally(() => {
        if (!quiet) B(false);
      });
  }
  function stop(id, remove = false) {
    delete sharing.current[id];
    A({ ...sharing.current });
    return send(remove ? "remove" : "stop", { id });
  }
  function refreshPosition(id) {
    const end = sharing.current[id];
    if (!end || end <= Date.now()) return;
    const fail = () => {
      if (sharing.current[id] === end) {
        stop(id);
        E("Геопозиция недоступна. Проверьте разрешение и HTTPS.");
      }
    };
    if (!navigator.geolocation || !window.isSecureContext) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (sharing.current[id] !== end || document.hidden || Date.now() >= end)
          return;
        const xy = [coords.longitude, coords.latitude].map(
          (n) => Math.round(n * 1000) / 1000,
        );
        send("position", { id, end, xy }, true).then((v) => {
          if (!v && sharing.current[id] === end) {
            delete sharing.current[id];
            A({ ...sharing.current });
            E("Данные недоступны");
          }
        });
      },
      fail,
      { timeout: 10000, maximumAge: 15000 },
    );
  }
  function start(id) {
    E("");
    sharing.current[id] = Date.now() + 900000;
    A({ ...sharing.current });
    refreshPosition(id);
  }
  useEffect(() => {
    if (!ready) return;
    send("list", {}, true);
    const check = setInterval(() => {
      tick(Date.now());
      if (!document.hidden) send("list", {}, true);
    }, 12000);
    const publish = setInterval(() => {
      for (const [id, end] of Object.entries(sharing.current))
        if (end <= Date.now()) stop(id);
        else if (!document.hidden) refreshPosition(id);
    }, 30000);
    function leave() {
      for (const id of Object.keys(sharing.current)) {
        delete sharing.current[id];
        fetch("/api/ruvi/friends", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "stop", id }),
          keepalive: true,
        }).catch(() => {});
      }
      A({});
    }
    const visibility = () => {
      if (document.hidden) leave();
      else send("list", {}, true);
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    return () => {
      clearInterval(check);
      clearInterval(publish);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
    };
  }, [ready]);
  useEffect(() => {
    if (panel === "Друзья" && ready) send("list");
  }, [panel, ready]);
  useEffect(() => {
    if (!data.code) return;
    const k = JSON.stringify([data.name, look]);
    if (history.current !== k) {
      history.current = k;
      send("style", { name: data.name, look }, true);
    }
  }, [data.code, data.name, look]);
  useEffect(() => {
    const expiry = Math.min(
      ...data.friends
        .map((f) => f.position?.until || Infinity)
        .filter((t) => t > clock),
    );
    if (!Number.isFinite(expiry)) return;
    const timer = setTimeout(
      () => tick(Date.now()),
      Math.max(5, expiry - Date.now() + 1),
    );
    return () => clearTimeout(timer);
  }, [data, clock]);
  const visible = data.friends.filter(
    (f) =>
      f.status === "friend" &&
      f.position?.until > clock &&
      !hidden.includes("*") &&
      !hidden.includes(f.id),
  );
  return {
    data,
    notice,
    send,
    stop,
    start,
    error,
    busy,
    visible,
    hidden,
    hide,
    active,
    clock,
  };
}
export function Friends({ x }) {
  const { data, send, stop, start, error, busy, hidden, hide, active, clock } =
    x.social;
  const [name, N] = useState(data.name || x.profile.name || ""),
    [username, U] = useState(null),
    [filter, F] = useState(""),
    [expanded, Z] = useState(null);
  const value = username ?? data.username ?? "";
  const valid = !value || /^[A-Za-z][A-Za-z0-9_]{2,23}$/.test(value);
  const handle = (
    <div className="handleEdit">
      <div className="friendCode">
        <input
          placeholder={tr("@юзернейм")}
          aria-label={tr("Юзернейм")}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={25}
          value={value ? "@" + value : ""}
          onChange={(e) => U(e.target.value.trim().replace(/^@/, ""))}
        />
        {data.code && (
          <button
            className="pill yellow"
            disabled={!valid || value === (data.username || "") || busy}
            onClick={async () => {
              if (await send("username", { username: value })) U(null);
            }}
          >
            {tr(value || !data.username ? "Сохранить" : "Удалить")}
          </button>
        )}
      </div>
      <small className={valid ? "" : "redText"}>
        {tr(
          "От 3 до 24 символов. Начните с латинской буквы, можно добавить цифры и подчёркивания.",
        )}
      </small>
    </div>
  );
  const sorted = data.friends
    .filter((f) =>
      (f.name + " @" + f.username).toLowerCase().includes(filter.toLowerCase()),
    )
    .sort(
      (a, b) =>
        ["received", "friend", "sent"].indexOf(a.status) -
          ["received", "friend", "sent"].indexOf(b.status) ||
        a.name.localeCompare(b.name),
    );
  const toggle = (id) => (
    <button
      className="pill"
      aria-pressed={!hidden.includes(id)}
      onClick={() => hide(id)}
    >
      {hidden.includes(id) ? <EyeSlash /> : <Eye />}
      {tr(
        id === "*"
          ? hidden.includes(id)
            ? "Показать друзей на карте"
            : "Скрыть всех с карты"
          : hidden.includes(id)
            ? "Показать на карте"
            : "Скрыть с карты",
      )}
    </button>
  );
  return (
    <div className="friendPane">
      {error && <p role="alert">{tr(error)}</p>}
      {!data.code ? (
        <>
          <p>
            {tr(
              "Выберите имя для друзей. Они увидят его и оформление профиля. Геопозиция по умолчанию скрыта.",
            )}
          </p>
          <input
            placeholder={tr("Имя для друзей")}
            aria-label={tr("Имя для друзей")}
            value={name}
            maxLength={32}
            onChange={(e) => N(e.target.value)}
          />
          {handle}
          <button
            disabled={!name.trim() || !valid || busy}
            className="primary yellow"
            onClick={() =>
              send("register", {
                name,
                username: value,
                look: x.rewards.look,
              }).then((result) => {
                if (result) U(null);
              })
            }
          >
            {tr("Получить код дружбы")}
          </button>
        </>
      ) : (
        <>
          {handle}
          <Invitation x={x} />
          {x.social.notice && <div className="joined">{x.social.notice}</div>}
          <div className="friendTop">
            <b>
              {tr("Друзья")} ·{" "}
              {data.friends.filter((f) => f.status === "friend").length}
            </b>
            {toggle("*")}
          </div>
          {data.friends.length > 3 && (
            <input
              placeholder={tr("Поиск")}
              value={filter}
              onChange={(e) => F(e.target.value)}
            />
          )}
          {!data.friends.length && (
            <small>
              {tr("Добавьте друзей по юзернейму, коду, QR или ссылке")}
            </small>
          )}
          {sorted.map((f) => {
            const sharing = active[f.id] > clock || f.sharing;
            return (
              <section className="friendItem" key={f.id}>
                <div className="friendCompact">
                  <button
                    className="friendSummary"
                    onClick={() => Z(expanded === f.id ? null : f.id)}
                    aria-expanded={expanded === f.id}
                  >
                    <Identity
                      compact
                      name={f.name}
                      look={f.look}
                      subtitle={
                        f.username && (
                          <small className="userTag">@{f.username}</small>
                        )
                      }
                    />
                    <CaretDown />
                  </button>
                  {f.status === "friend" && (
                    <button
                      aria-label={tr("Написать") + " " + f.name}
                      className="round yellow"
                      onClick={() => x.messageFriend(f.id)}
                    >
                      <ChatCircleDots weight="fill" />
                    </button>
                  )}
                </div>
                {sharing && <small>{tr("Вы делитесь позицией")}</small>}
                {(expanded === f.id || f.status !== "friend") && (
                  <>
                    {f.limited ? (
                      <small>{tr("Отправка сообщений недоступна")}</small>
                    ) : f.status === "friend" ? (
                      <>
                        <small>
                          {tr(
                            "Только выбранный друг увидит примерную позицию на 15 минут. При сворачивании приложения показ прекратится. Последняя метка исчезнет в течение 70 секунд.",
                          )}
                        </small>
                        <div className="wrap">
                          <button
                            className={"pill " + (sharing ? "yellow" : "")}
                            onClick={() => (sharing ? stop(f.id) : start(f.id))}
                          >
                            <NavigationArrow />
                            {tr(
                              sharing
                                ? "Прекратить показ"
                                : "Поделиться на 15 мин",
                            )}
                          </button>
                          {toggle(f.id)}
                        </div>
                        {sharing && (
                          <small>
                            {tr(
                              f.sharing
                                ? "Вы делитесь позицией"
                                : "Определяем позицию",
                            )}
                          </small>
                        )}
                        {x.social.visible.some((v) => v.id === f.id) && (
                          <button
                            className="row"
                            onClick={() => {
                              x.open("Мир");
                              requestAnimationFrame(() => {
                                x.api.current.resize();
                                x.api.current.easeTo({
                                  center: f.position.xy,
                                  zoom: 15,
                                  duration: 650,
                                });
                              });
                            }}
                          >
                            <MapPin />
                            {tr("Перейти к другу")}
                          </button>
                        )}
                      </>
                    ) : f.status === "received" ? (
                      <button
                        className="pill yellow"
                        onClick={() => send("accept", { id: f.id })}
                      >
                        {tr("Принять заявку")}
                      </button>
                    ) : (
                      <p>{tr("Заявка отправлена")}</p>
                    )}
                    <button
                      className="removeFriend"
                      onClick={() => stop(f.id, true)}
                    >
                      {tr(
                        f.status === "friend"
                          ? "Удалить из друзей"
                          : f.status === "sent"
                            ? "Отменить заявку"
                            : "Отклонить",
                      )}
                    </button>
                  </>
                )}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
export function FriendPins({ map, social }) {
  const key = JSON.stringify(social.visible);
  useEffect(() => {
    if (!map) return;
    const markers = social.visible.map((f) => {
      const el = document.createElement("div");
      el.className = "friendPin";
      el.textContent = f.name;
      el.title = tr("Примерная позиция");
      return new Marker({ element: el, anchor: "bottom" })
        .setLngLat(f.position.xy)
        .addTo(map);
    });
    return () => markers.forEach((m) => m.remove());
  }, [map, key]);
  return null;
}
