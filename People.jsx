import React, { useEffect, useState, useRef } from "react";
import {
  Heart,
  X,
  UsersThree,
  ShareNetwork,
  ArrowRight,
  Plus,
  ChatCircle,
  MapPin,
  Star,
} from "@phosphor-icons/react";
import { tr } from "./locale";
import { picture, formatPrice } from "./catalogue";
import { cats, directions } from "./places";
import { call, featureLink, kyiv } from "./explore";
import { Photo, Stars, PlaceRow, Chips } from "./Journey";
function LinkBox({ url }) {
  const [copied, C] = useState(false);
  return (
    <>
      <input
        aria-label={tr("Ссылка")}
        value={url}
        readOnly
        onClick={(e) => e.target.select()}
      />
      <button
        className="row"
        onClick={async () => {
          try {
            if (navigator.share) {
              await navigator.share({ title: "ruvi.", url });
              return;
            }
            await navigator.clipboard.writeText(url);
            C(true);
          } catch {
            C(false);
          }
        }}
      >
        <ShareNetwork />
        {tr(copied ? "Скопировано" : "Поделиться")}
      </button>
      {/localhost|127\.0\.0\.1/.test(url) && (
        <small>
          {tr(
            "Локальная ссылка работает на этом компьютере. Для друзей откройте приложение по общему адресу сервера.",
          )}
        </small>
      )}
    </>
  );
}
function paths(x, ids) {
  return ids.map((id) => x.byId.get(String(id))).filter(Boolean);
}
function Actions({ items, x, car = false, back = false }) {
  const places = items.filter((p) => !p.restricted).slice(0, 6);
  if (!places.length) return null;
  return (
    <div className="wrap">
      <button
        className="pill yellow"
        onClick={() => x.openRoute(places, back, car)}
      >
        {tr("Маршрут")} · {places.length}
      </button>
      <button
        className="pill"
        onClick={() => x.shareTrip({ items: places, car, back })}
      >
        <ShareNetwork />
        {tr("Поделиться")}
      </button>
    </div>
  );
}
export function ShareRoute({ x, receive, code }) {
  const [result, R] = useState(null);
  useEffect(() => {
    let active = true;
    const task = receive
      ? call("shared", { key: code })
      : call("share", {
          places: x.share.items.map((p) => p.id),
          car: x.share.car,
          back: x.share.back,
        });
    task.then((v) => active && R(v)).catch(() => active && R(false));
    return () => {
      active = false;
    };
  }, []);
  if (!result)
    return <p>{tr(result === false ? "Данные недоступны" : "Загрузка…")}</p>;
  const items = receive ? paths(x, result.places) : x.share.items;
  return (
    <>
      <p>
        {tr(
          "Передаются только остановки и режим движения. Старт выбирает получатель.",
        )}
      </p>
      {!receive && <LinkBox url={featureLink("trip", result.key)} />}
      {items.map((p) => (
        <PlaceRow key={p.id} x={x} p={p} />
      ))}
      {receive && items.length !== result.places.length ? (
        <p>{tr("Часть мест больше недоступна")}</p>
      ) : (
        <button
          className="primary yellow"
          onClick={() =>
            x.openRoute(
              items,
              receive ? result.back : x.share.back,
              receive ? result.car : x.share.car,
            )
          }
        >
          {tr("Маршрут")}
        </button>
      )}
    </>
  );
}
function Deck({ p, onVote, x, disabled }) {
  const start = useRef(),
    [dx, D] = useState(0);
  return (
    <>
      <div
        className="deck"
        style={{
          transform: "translateX(" + dx + "px) rotate(" + dx / 25 + "deg)",
        }}
        onPointerDown={(e) => {
          start.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (start.current !== undefined) D(e.clientX - start.current);
        }}
        onPointerUp={(e) => {
          const delta = e.clientX - start.current;
          start.current = undefined;
          D(0);
          if (Math.abs(delta) > 65 && !disabled) onVote(delta > 0);
        }}
        onPointerCancel={() => {
          start.current = undefined;
          D(0);
        }}
      >
        <img draggable="false" src={picture(p)} alt="" />
        <div>
          <small>
            {tr(p.kind)} · {tr(formatPrice(p))}
            {!p.photo ? " · " + tr("фото категории") : ""}
          </small>
          <h2>{p.name}</h2>
        </div>
      </div>
      <div className="deckActions">
        <button
          className="round"
          aria-label={tr("Пропустить")}
          disabled={disabled}
          onClick={() => onVote(false)}
        >
          <X />
        </button>
        <button className="pill" onClick={() => x.card(p)}>
          {tr("Подробнее")}
        </button>
        <button
          disabled={disabled}
          className="round yellow"
          aria-label={tr("Нравится")}
          onClick={() => onVote(true)}
        >
          <Heart weight="fill" />
        </button>
      </div>
    </>
  );
}
export function Swipe({ x }) {
  const candidates = x.eligible.filter(
    (p) => p.photo && !p.restricted && !Object.hasOwn(x.swipes, p.id),
  );
  const p = candidates[0];
  return (
    <>
      <p>
        {tr(
          "Вправо — нравится, влево — пропустить. Ваш выбор влияет на подборки.",
        )}
      </p>
      {p ? (
        <Deck key={p.id} p={p} x={x} onVote={(yes) => x.vote(p, yes)} />
      ) : (
        <p>{tr("Нет подходящих мест")}</p>
      )}
      {Object.keys(x.swipes).length > 0 && (
        <button className="row" onClick={x.resetVotes}>
          {tr("Сбросить свайпы")}
        </button>
      )}
    </>
  );
}
export function Room({ x }) {
  const [state, S] = useState(null),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [invite, I] = useState("");
  const key = x.room;
  const actions = useRef(0),
    running = useRef(false);
  async function run(op, extra = {}, silent = false) {
    if (silent && running.current) return;
    running.current = true;
    const seq = ++actions.current;
    if (!silent) B(true);
    try {
      const v = await call(op, { key, ...extra });
      if (seq === actions.current) {
        S(v);
        x.join(v.key);
        E("");
      }
    } catch {
      if (seq === actions.current) E("Данные недоступны");
    } finally {
      if (seq === actions.current) {
        running.current = false;
        B(false);
      }
    }
  }
  useEffect(() => {
    if (!key) return;
    run("room");
    const timer = setInterval(() => {
      if (!document.hidden) run("room", {}, true);
    }, 4500);
    return () => clearInterval(timer);
  }, [key]);
  const pool = x.eligible.filter(
    (p) => p.photo && !p.restricted && !String(p.id).startsWith("osm"),
  );
  const deck = [
    ...new Set(
      [
        ...pool.filter((p) => p.categories.includes(x.cat)).slice(0, 3),
        ...cats.slice(1).map((_, i) => pool.find((p) => p.category === i + 1)),
        ...pool,
      ].filter(Boolean),
    ),
  ].slice(0, 8);
  const matches = state ? paths(x, state.matches) : [];
  const next =
    state?.votes && state.places.find((id) => !Object.hasOwn(state.votes, id));
  return (
    <>
      {error && <p>{tr(error)}</p>}
      {!key ? (
        <>
          <p>
            {tr(
              "Отправьте ссылку друзьям. Голосуйте по отдельности. Совпадения появятся, когда все участники выберут одно и то же место.",
            )}
          </p>
          <button
            className="primary yellow"
            disabled={busy || !deck.length}
            onClick={() => run("create", { places: deck.map((p) => p.id) })}
          >
            {tr("Создать комнату")} · {deck.length}
          </button>
          <input
            placeholder={tr("Код комнаты или ссылка")}
            value={invite}
            onChange={(e) => I(e.target.value)}
          />
          <button
            className="row"
            disabled={!invite.trim()}
            onClick={() =>
              x.join(invite.trim().split("room=").pop().split("&")[0])
            }
          >
            {tr("Открыть комнату")}
          </button>
        </>
      ) : (
        <>
          {state && (
            <>
              <h3>
                {tr("Проголосовали")} · {state.done}/{state.people}
              </h3>
              {!state.votes ? (
                <button className="primary yellow" onClick={() => run("join")}>
                  {tr("Присоединиться")}
                </button>
              ) : next && x.byId.has(next) ? (
                <Deck
                  key={next}
                  p={x.byId.get(next)}
                  disabled={busy}
                  x={x}
                  onVote={(vote) => run("vote", { place: next, vote })}
                />
              ) : next ? (
                <button
                  className="row"
                  onClick={() => run("vote", { place: next, vote: false })}
                >
                  {tr("Пропустить")}
                </button>
              ) : (
                <p>{tr("Ваши голоса сохранены")}</p>
              )}
              <h3>
                {tr("Совпадения")} · {matches.length}
              </h3>
              {matches.map((p) => (
                <PlaceRow key={p.id} p={p} x={x} />
              ))}
              <Actions items={matches} x={x} />
              <LinkBox url={featureLink("room", key)} />
              <small>{tr("Комната действует 7 дней")}</small>
            </>
          )}
          <button
            className="row"
            onClick={() => {
              actions.current++;
              x.join(null);
              S(null);
              E("");
              window.history.replaceState(null, "", location.pathname);
            }}
          >
            {tr("Другие комнаты")}
          </button>
        </>
      )}
    </>
  );
}
function Alias({ x }) {
  return (
    <>
      <input
        required
        value={x.nickname}
        placeholder={tr("Публичный псевдоним")}
        maxLength={32}
        onChange={(e) => {
          x.alias(e.target.value);
          localStorage.setItem("ruvi-alias", e.target.value);
        }}
      />
      <small>
        {tr(
          "Видно всем на этом сервере. Управление публикациями привязано к этому браузеру.",
        )}
      </small>
    </>
  );
}
function Composer({ x, place, review, post, done }) {
  const [text, T] = useState(""),
    [image, P] = useState(""),
    [rating, R] = useState(0),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [cat, C] = useState(1),
    [title, N] = useState(""),
    [address, A] = useState(""),
    [ids, S] = useState([]),
    [q, Q] = useState(""),
    [xy, L] = useState(() => x.api.current?.getCenter().toArray() || []);
  const pool = x.available
    .filter(
      (p) => !p.restricted && p.name.toLowerCase().includes(q.toLowerCase()),
    )
    .sort(
      (a, b) => Number(x.saved.includes(b.id)) - Number(x.saved.includes(a.id)),
    )
    .slice(0, 12);
  const collection = !review && !place && !post;
  async function submit(e) {
    e.preventDefault();
    B(true);
    E("");
    try {
      const data = await call(post ? "comment" : place ? "place" : "post", {
        text,
        name: x.nickname,
        photo: image,
        title,
        address,
        xy,
        category: cat,
        type: review ? "review" : "collection",
        rating,
        place: review?.id,
        places: ids,
        post: post?.id,
      });
      x.update(data);
      T("");
      P("");
      R(0);
      done?.();
    } catch {
      E("Проверьте поля и подключение");
    } finally {
      B(false);
    }
  }
  return (
    <form className="composer" onSubmit={submit}>
      <Alias x={x} />
      {place && (
        <>
          <input
            required
            maxLength={100}
            value={title}
            placeholder={tr("Название")}
            onChange={(e) => N(e.target.value)}
          />
          <input
            maxLength={160}
            required
            placeholder={tr("Адрес")}
            value={address}
            onChange={(e) => A(e.target.value)}
          />
          <select value={cat} onChange={(e) => C(+e.target.value)}>
            {cats.slice(1).map(([name], i) => (
              <option value={i + 1} key={name}>
                {tr(name)}
              </option>
            ))}
          </select>
          <small>
            {tr("Координаты центра карты. Уточните точку перед публикацией.")}
          </small>
          <div className="journeyFields">
            {["Долгота", "Широта"].map((n, i) => (
              <label key={n}>
                {tr(n)}
                <input
                  type="number"
                  step="any"
                  required
                  value={xy[i] ?? ""}
                  onChange={(e) =>
                    L(xy.map((v, j) => (j === i ? +e.target.value : v)))
                  }
                />
              </label>
            ))}
          </div>
        </>
      )}
      {review && <Stars rating={rating} change={R} />}
      <textarea
        placeholder={tr(
          post
            ? "Комментарий"
            : collection
              ? "О чём подборка?"
              : review
                ? "Впечатления"
                : "Описание",
        )}
        value={text}
        onChange={(e) => T(e.target.value)}
        maxLength={700}
        required={!review || !image}
      />
      {!post && (
        <>
          <Photo onPhoto={P} />
          {image && <img src={image} alt="" />}
        </>
      )}
      {collection && (
        <>
          <input
            placeholder={tr("Поиск")}
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          <small>
            {tr("Выбрано")} · {ids.length}/16
          </small>
          <div className="collectionChoices">
            {pool.map((p) => (
              <button
                key={p.id}
                type="button"
                className={"row " + (ids.includes(p.id) ? "yellow" : "")}
                onClick={() =>
                  S(
                    ids.includes(p.id)
                      ? ids.filter((id) => id !== p.id)
                      : [...ids, p.id].slice(0, 16),
                  )
                }
              >
                {p.name}
              </button>
            ))}
          </div>
        </>
      )}
      {error && <p>{tr(error)}</p>}
      <button
        className="primary yellow"
        disabled={
          busy ||
          !x.nickname.trim() ||
          (review && !rating) ||
          (collection && !ids.length)
        }
      >
        {tr("Опубликовать")}
      </button>
    </form>
  );
}
export function Publish({ x, place }) {
  return <Composer x={x} place={place} done={() => x.go("Сообщество")} />;
}
function Post({ x, p }) {
  const [expanded, toggle] = useState(false),
    [error, E] = useState(false),
    [del, confirm] = useState(false);
  const mine = p.owner === x.feed.me,
    following = x.feed.following.includes(p.owner);
  const comments = x.feed.comments.filter((c) => c.post === p.id);
  const items =
    p.type === "collection" ? paths(x, p.places) : paths(x, [p.place || p.id]);
  async function send(op, body) {
    try {
      x.update(await call(op, body));
    } catch {
      E(true);
    }
  }
  return (
    <article className="journeyItem">
      <div className="byline">
        <b>{p.name}</b>
        <small>{kyiv(new Date(p.at)).slice(0, 10)}</small>
        {!mine && (
          <button
            onClick={() => send("follow", { author: p.owner, on: !following })}
          >
            {tr(following ? "Отписаться" : "Подписаться")}
          </button>
        )}
      </div>
      {p.rating && (
        <b>
          <Star weight="fill" /> {p.rating}/5
        </b>
      )}
      {p.photo && <img src={p.photo} alt="" />}
      <div>{p.text}</div>
      {items.map((place) => (
        <PlaceRow p={place} key={place.id} x={x} />
      ))}
      {p.type === "collection" && <Actions items={items} x={x} />}
      {p.kind === "post" && (
        <button className="row" onClick={() => toggle(!expanded)}>
          <ChatCircle />
          {tr("Комментарии")} · {comments.length}
        </button>
      )}
      {expanded && (
        <>
          {comments
            .slice()
            .reverse()
            .map((c) => (
              <p key={c.id}>
                <b>{c.name}</b> {c.text}{" "}
                {c.owner === x.feed.me && (
                  <button onClick={() => send("remove", { id: c.id })}>
                    {tr("Удалить")}
                  </button>
                )}
              </p>
            ))}
          <Composer x={x} post={p} />
        </>
      )}
      {mine && (
        <button
          onClick={() => (del ? send("remove", { id: p.id }) : confirm(true))}
        >
          {tr(del ? "Подтвердить удаление" : "Удалить")}
        </button>
      )}
      {error && <small>{tr("Данные недоступны")}</small>}
    </article>
  );
}
export function Discussion({ x }) {
  const p = x.target;
  if (!p) return null;
  return (
    <>
      <h3>{p.name}</h3>
      <Composer x={x} review={p} />
      {x.feed.posts
        .filter((item) => item.place === String(p.id))
        .map((item) => (
          <Post x={x} key={item.id} p={item} />
        ))}
    </>
  );
}
export function People({ x }) {
  const [filter, F] = useState(0);
  useEffect(() => {
    x.refresh();
  }, []);
  const all = [...x.feed.posts, ...x.feed.places]
    .sort((a, b) => b.at - a.at)
    .filter(
      (p) =>
        !filter ||
        (filter === 1
          ? x.feed.following.includes(p.owner)
          : filter === 2
            ? p.type === "collection"
            : p.owner === x.feed.me),
    );
  return (
    <>
      <div className="wrap">
        <button className="pill yellow" onClick={() => x.go("Новая подборка")}>
          <Plus />
          {tr("Новая подборка")}
        </button>
        <button className="pill" onClick={() => x.go("Добавить место")}>
          <MapPin />
          {tr("Добавить место")}
        </button>
      </div>
      <Chips
        values={["Лента", "Подписки", "Подборки", "Мои"]}
        value={filter}
        onChange={F}
      />
      {x.offline ? (
        <button className="row" onClick={x.refresh}>
          {tr("Данные недоступны")} · {tr("Повторить")}
        </button>
      ) : !all.length ? (
        <p>{tr("Здесь появятся публикации и отзывы участников.")}</p>
      ) : (
        all.map((p) => <Post p={p} x={x} key={p.id} />)
      )}
    </>
  );
}
