import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Star,
  ThumbsUp,
  X,
  ArrowSquareOut,
  ChatCircle,
} from "@phosphor-icons/react";
import { compress, call } from "./explore";
import { language, tr } from "./locale";
import "./reviews.css";

const filesOf = (p) => p?.photos || (p?.photo ? [p.photo] : []);
export function Photos({ photos, remove }) {
  const [index, I] = useState(0),
    viewer = useRef();
  if (!photos?.length) return null;
  return (
    <div className="reviewPhotos">
      {photos.map((src, i) => (
        <div key={i}>
          <button
            type="button"
            aria-label={tr("Фото") + " " + (i + 1)}
            onClick={() => {
              I(i);
              viewer.current.showModal();
            }}
          >
            <img loading="lazy" src={src} alt="" />
          </button>
          {remove && (
            <button
              type="button"
              aria-label={tr("Удалить") + " " + (i + 1)}
              onClick={() => remove(i)}
            >
              <X />
            </button>
          )}
        </div>
      ))}
      <dialog
        ref={viewer}
        className="reviewViewer"
        onClick={(e) => {
          if (e.target === viewer.current) viewer.current.close();
        }}
      >
        <button
          type="button"
          aria-label={tr("Закрыть")}
          onClick={() => viewer.current.close()}
        >
          <X />
        </button>
        <img src={photos[index]} alt="" />
        {photos.length > 1 && (
          <div>
            {photos.map((s, i) => (
              <button
                type="button"
                key={i}
                className={"pill " + (i === index ? "yellow" : "")}
                onClick={() => I(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </dialog>
    </div>
  );
}
function scrollToForm(node) {
  const tray = node.closest("aside");
  if (!tray) return;
  tray.scrollTo({
    top:
      tray.scrollTop +
      node.getBoundingClientRect().top -
      tray.getBoundingClientRect().top -
      (tray.querySelector(".title")?.offsetHeight || 0) -
      6,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}
export function VisitForm({ x, p, opened, close, publishOnly = false }) {
  const entry = !publishOnly && x.diary.find((d) => d.id === p.id),
    box = useRef();
  const [text, T] = useState(entry?.text || ""),
    [rating, R] = useState(entry?.rating || 0),
    [photos, P] = useState(filesOf(entry)),
    [publicly, Share] = useState(publishOnly),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [name, N] = useState(x.nickname || x.profile.name?.slice(0, 32) || "");
  useEffect(() => {
    if (!opened) return;
    const timer = setTimeout(
      () => scrollToForm(box.current),
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 230,
    );
    return () => clearTimeout(timer);
  }, [opened]);
  async function pick(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (!files.length) return;
    if (files.length + photos.length > 6) return E("Можно добавить до 6 фото");
    B(true);
    E("");
    try {
      const result = [];
      for (const file of files) result.push(await compress(file));
      P((old) => [...old, ...result]);
    } catch {
      E("Выберите другое фото");
    } finally {
      B(false);
    }
  }
  async function save(remove) {
    B(true);
    E("");
    try {
      if (!publishOnly) {
        const rows = x.diary.filter((d) => d.id !== p.id);
        if (!remove)
          rows.unshift({
            id: p.id,
            name: p.name,
            xy: p.xy,
            category: p.category,
            at: entry?.at || Date.now(),
            text,
            rating,
            photos,
            photo: photos[0] || "",
          });
        await x.saveDiary(rows);
      }
      if (publicly && !remove) {
        const data = await call("post", {
          type: "review",
          name: name.trim(),
          text,
          rating,
          photos,
          place: p.id,
        });
        x.update(data);
        x.alias(name.trim());
        localStorage.setItem("ruvi-alias", name.trim());
      }
      if (remove || publishOnly) {
        T("");
        R(0);
        P([]);
      }
      Share(publishOnly);
      close();
      x.toast(
        tr(
          remove
            ? "Запись удалена"
            : publicly
              ? "Отзыв опубликован"
              : "Посещение сохранено",
        ),
      );
    } catch {
      E("Не удалось сохранить");
    } finally {
      B(false);
    }
  }
  return (
    <section
      className={"visitFold" + (opened ? " open" : "")}
      inert={!opened}
      ref={box}
    >
      <div>
        <div className="journeyItem visitForm">
          <div className="visitHeading">
            <b>{tr("Ваш отзыв")}</b>
            <button aria-label={tr("Закрыть")} onClick={close}>
              <X />
            </button>
          </div>
          <div className="stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                aria-label={String(n)}
                aria-pressed={n === rating}
                onClick={() => R(n)}
              >
                <Star size={30} weight={n <= rating ? "fill" : "regular"} />
              </button>
            ))}
          </div>
          <textarea
            value={text}
            onChange={(e) => T(e.target.value)}
            placeholder={tr("Впечатления")}
            maxLength={700}
          />
          <Photos
            photos={photos}
            remove={busy ? null : (i) => P(photos.filter((_, j) => i !== j))}
          />
          {photos.length < 6 && (
            <label className="photoPick">
              <Camera />
              {tr("Добавить фото")} · {photos.length}/6
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={busy}
                onChange={pick}
              />
            </label>
          )}
          {!publishOnly && (
            <label className="publicCheck">
              <input
                type="checkbox"
                checked={publicly}
                onChange={(e) => Share(e.target.checked)}
              />
              {tr("Опубликовать отзыв в ruvy")}
            </label>
          )}
          {publicly ? (
            <>
              <input
                value={name}
                onChange={(e) => N(e.target.value)}
                maxLength={32}
                placeholder={tr("Публичный псевдоним")}
              />
              <small>
                {tr(
                  "Псевдоним, текст и фото будут видны всем. Новый отзыв заменит предыдущий.",
                )}
              </small>
            </>
          ) : (
            <small>{tr("Личная запись на этом устройстве")}</small>
          )}
          {error && <small role="alert">{tr(error)}</small>}
          <button
            className="primary yellow"
            disabled={
              busy ||
              (publicly &&
                (!name.trim() || !rating || (!text.trim() && !photos.length)))
            }
            onClick={() => save(false)}
          >
            {tr(busy ? "Загрузка…" : publicly ? "Опубликовать" : "Сохранить")}
          </button>
          {entry && (
            <button className="row" disabled={busy} onClick={() => save(true)}>
              {tr("Удалить запись")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

const orders = [
  "Сначала полезные",
  "Сначала новые",
  "Сначала старые",
  "Высокие оценки",
  "Низкие оценки",
];
function External({ r }) {
  return (
    <article className="journeyItem externalReview">
      <div className="reviewBy">
        {r.avatar && <img src={r.avatar} alt="" referrerPolicy="no-referrer" />}
        {r.authorUrl ? (
          <a target="_blank" rel="noreferrer" href={r.authorUrl}>
            {r.name}
          </a>
        ) : (
          <b>{r.name}</b>
        )}
        {r.rating && (
          <span>
            <Star weight="fill" />
            {r.rating}/5
          </span>
        )}
      </div>
      {r.at > 0 && <small>{new Date(r.at).toLocaleDateString(language)}</small>}
      <div>{r.text}</div>
      {r.excerpt && <p>{r.excerpt}</p>}
      <a className="reviewCredit" target="_blank" rel="noreferrer" href={r.url}>
        {r.source}
        <ArrowSquareOut />
      </a>
    </article>
  );
}
export function Reviews({ x, p, Post }) {
  const [sort, S] = useState(0),
    [stars, R] = useState(0),
    [pictures, P] = useState(false),
    [opened, O] = useState(false),
    [source, F] = useState(""),
    [sources, A] = useState(null),
    [local, L] = useState(null),
    [problem, E] = useState(false),
    [q, Q] = useState(""),
    [limit, M] = useState(20);
  useEffect(() => {
    let active = true;
    call("externalReviews", { place: p.id, lang: language })
      .then((v) => {
        if (active) A(v);
      })
      .catch(() => {
        if (active) {
          A([]);
          E(true);
        }
      });
    return () => {
      active = false;
    };
  }, [p.id, language]);
  useEffect(() => {
    let active = true;
    call("reviewList", { place: p.id })
      .then((v) => {
        if (active) L(v);
      })
      .catch(() => {
        if (active) E(true);
      });
    return () => {
      active = false;
    };
  }, [p.id, x.feed.posts]);
  useEffect(() => M(20), [sort, stars, pictures, source, q]);
  const own = local ?? x.feed.posts.filter((r) => r.place === String(p.id));
  const all = [...own, ...(sources || []).flatMap((s) => s.reviews)];
  const filtered = all.filter(
    (r) =>
      (!source || (r.source || "ruvy") === source) &&
      (!stars || Math.round(r.rating) === stars) &&
      (!pictures || filesOf(r).length) &&
      (!q ||
        [r.text, r.name, r.excerpt]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase())),
  );
  filtered.sort((a, b) => {
    if (sort === 0) return (b.helpful || 0) - (a.helpful || 0) || b.at - a.at;
    if (sort < 3) return (a.at - b.at) * (sort === 1 ? -1 : 1);
    if (!a.rating || !b.rating) return Number(!!b.rating) - Number(!!a.rating);
    return (a.rating - b.rating) * (sort === 3 ? -1 : 1) || b.at - a.at;
  });
  async function vote(r) {
    try {
      const next = await call("helpful", { review: r.id, on: !r.voted });
      L((old) => (old || own).map((v) => (v.id === r.id ? next : v)));
    } catch {
      E(true);
    }
  }
  return (
    <section className="reviews">
      <h3>{p.name}</h3>
      <div className="ratingSources">
        <div>
          <b>ruvy</b>
          <span>
            <Star weight="fill" />
            {own.length
              ? (own.reduce((v, r) => v + r.rating, 0) / own.length).toFixed(1)
              : "–"}{" "}
            · {own.length}
          </span>
        </div>
        {sources === null ? (
          <small>{tr("Загрузка…")}</small>
        ) : (
          sources.map((s) => (
            <a key={s.source} href={s.url} target="_blank" rel="noreferrer">
              <b>
                {s.source}
                <ArrowSquareOut />
              </b>
              <span>
                <Star weight="fill" />
                {s.rating?.toFixed(1)} · {s.count}
              </span>
            </a>
          ))
        )}
      </div>
      {sources?.length > 0 && (
        <small>
          {tr(
            "Оценки источников показаны отдельно. Ниже только доступные отзывы.",
          )}
        </small>
      )}
      <button className="primary yellow" onClick={() => O(!opened)}>
        <ChatCircle />
        {tr("Написать отзыв")}
      </button>
      <VisitForm
        x={x}
        p={p}
        publishOnly
        opened={opened}
        close={() => O(false)}
      />
      <div className="reviewSort">
        <select
          aria-label={tr("Сортировка")}
          value={sort}
          onChange={(e) => S(+e.target.value)}
        >
          {orders.map((s, i) => (
            <option key={s} value={i}>
              {tr(s)}
            </option>
          ))}
        </select>
        <select
          aria-label={tr("Источник")}
          value={source}
          onChange={(e) => F(e.target.value)}
        >
          <option value="">{tr("Все источники")}</option>
          <option>ruvy</option>
          {sources
            ?.filter((s) => s.reviews.length)
            .map((s) => (
              <option key={s.source}>{s.source}</option>
            ))}
        </select>
      </div>
      <div className="reviewFilters">
        {[0, 5, 4, 3, 2, 1].map((n) => (
          <button
            className={"pill " + (stars === n ? "yellow" : "")}
            key={n}
            aria-pressed={stars === n}
            onClick={() => R(stars === n ? 0 : n)}
          >
            {n || tr("Все")}
            {!!n && <Star weight="fill" />}
          </button>
        ))}
        <button
          className={"pill " + (pictures ? "yellow" : "")}
          aria-pressed={pictures}
          onClick={() => P(!pictures)}
        >
          <Camera />
          {tr("С фото")}
        </button>
      </div>
      <input
        type="search"
        placeholder={tr("Поиск по отзывам")}
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
      {problem && <p>{tr("Данные недоступны")}</p>}
      {filtered.slice(0, limit).map((r) =>
        r.source ? (
          <External key={r.id} r={r} />
        ) : (
          <div key={r.id}>
            <Post x={x} p={r} />
            {r.owner !== x.feed.me && (
              <button
                className={"pill " + (r.voted ? "yellow" : "")}
                aria-pressed={!!r.voted}
                onClick={() => vote(r)}
              >
                <ThumbsUp />
                {tr("Полезно")} · {r.helpful || 0}
              </button>
            )}
          </div>
        ),
      )}
      {filtered.length > limit && (
        <button className="row" onClick={() => M(limit + 20)}>
          {tr("Показать ещё")}
        </button>
      )}
      {!filtered.length && sources !== null && (
        <p>{tr(all.length ? "Ничего не найдено" : "Пока нет отзывов")}</p>
      )}
    </section>
  );
}
