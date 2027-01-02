import React, { useState, useRef, useEffect } from "react";
import {
  ImageSquare,
  ChartBar,
  MapPin,
  CalendarDots,
  ArrowClockwise,
  Crop,
  PaperPlaneRight,
  Plus,
  Check,
  X,
  VideoCamera,
} from "@phosphor-icons/react";
import { tr } from "./locale";
import { call, kyiv } from "./explore";
import { picture } from "./catalogue";
function readFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
export function MediaEditor({ file, send, busy }) {
  const canvas = useRef(),
    [image, I] = useState(),
    [url, U] = useState(""),
    [caption, C] = useState(""),
    [turn, R] = useState(0),
    [square, S] = useState(false),
    [light, L] = useState(100),
    [filter, F] = useState(0),
    [zoom, Z] = useState(1),
    [err, E] = useState(false);
  const video = file.type.startsWith("video/");
  useEffect(() => {
    let valid = true;
    const src = URL.createObjectURL(file);
    U(src);
    if (!video) {
      const img = new Image();
      img.onload = () => {
        if (valid) I(img);
      };
      img.onerror = () => E(true);
      img.src = src;
    }
    return () => {
      valid = false;
      URL.revokeObjectURL(src);
    };
  }, [file]);
  useEffect(() => {
    if (!image) return;
    const c = canvas.current,
      w = image.naturalWidth,
      h = image.naturalHeight,
      scale = Math.min(1, 1600 / (square ? Math.min(w, h) : Math.max(w, h)));
    c.width = Math.round(scale * (square ? Math.min(w, h) : turn % 2 ? h : w));
    c.height = Math.round(scale * (square ? Math.min(w, h) : turn % 2 ? w : h));
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((turn * Math.PI) / 2);
    ctx.scale(scale * zoom, scale * zoom);
    ctx.filter =
      "brightness(" +
      light +
      "%) " +
      [
        "saturate(1)",
        "grayscale(1)",
        "sepia(.45) saturate(1.4)",
        "contrast(1.12) saturate(1.65)",
      ][filter];
    ctx.drawImage(image, -w / 2, -h / 2);
  }, [image, turn, square, light, filter, zoom]);
  return (
    <>
      <h3>{tr(video ? "Видео" : "Редактор фото")}</h3>
      {video ? (
        <video controls playsInline src={url} />
      ) : (
        <>
          <canvas ref={canvas} />
          <div className="wrap">
            <button
              className="round"
              aria-label={tr("Повернуть")}
              onClick={() => R((turn + 1) % 4)}
            >
              <ArrowClockwise />
            </button>
            <button
              className={"round " + (square ? "yellow" : "")}
              aria-label={tr("Квадрат")}
              onClick={() => S(!square)}
            >
              <Crop />
            </button>
            {["Оригинал", "Ч/Б", "Тепло", "Ярко"].map((name, i) => (
              <button
                className={"pill " + (i === filter ? "yellow" : "")}
                key={name}
                onClick={() => F(i)}
              >
                {tr(name)}
              </button>
            ))}
          </div>
          <label>
            {tr("Яркость")}
            <input
              type="range"
              min="45"
              max="165"
              value={light}
              onChange={(e) => L(+e.target.value)}
            />
          </label>
          <label>
            {tr("Масштаб")}
            <input
              type="range"
              min="1"
              max="3"
              step=".05"
              value={zoom}
              onChange={(e) => Z(+e.target.value)}
            />
          </label>
        </>
      )}
      <input
        placeholder={tr("Подпись")}
        value={caption}
        onChange={(e) => C(e.target.value)}
        maxLength={4000}
      />
      {err && <p>{tr("Не удалось открыть файл")}</p>}
      <button
        className="primary yellow"
        disabled={busy || (!video && !image)}
        onClick={async () => {
          try {
            await send({
              media: video
                ? await readFile(file)
                : canvas.current.toDataURL("image/jpeg", 0.88),
              text: caption,
            });
          } catch {
            E(true);
          }
        }}
      >
        <PaperPlaneRight />
        {tr("Отправить")}
      </button>
    </>
  );
}
export function Attach({ x, send, close, busy, first = "menu" }) {
  const [mode, M] = useState(first),
    [file, setFile] = useState(),
    [error, E] = useState(""),
    [q, Q] = useState(""),
    [question, T] = useState(""),
    [multi, B] = useState(false),
    [options, O] = useState(["", ""]),
    [selected, S] = useState([]),
    [date, D] = useState(""),
    [address, A] = useState(""),
    [events, V] = useState();
  const input = useRef();
  useEffect(() => {
    if (mode === "event")
      call("events")
        .then((v) => V(v.data.filter((e) => e.date >= kyiv())))
        .catch(() => V([]));
  }, [mode]);
  const choices = options.map((v) => v.trim()).filter(Boolean);
  const places = mode === "place" || mode === "where";
  const list = places
    ? (q ? Array.from(x.byId.values()) : x.available)
        .filter(
          (p) =>
            !p.restricted &&
            (!q ||
              (p.name + " " + p.address)
                .toLowerCase()
                .includes(q.toLowerCase())),
        )
        .slice(0, 32)
    : [];
  const linked = (p) => ({ name: p.name, id: String(p.id) });
  const select = (p) => {
    if (mode === "place") return send({ place: linked(p) });
    S(
      selected.some((o) => o.id === p.id)
        ? selected.filter((o) => o.id !== p.id)
        : [...selected, p].slice(0, 10),
    );
  };
  return (
    <div className="chatTools">
      <button
        className="round dismissTool"
        aria-label={tr("Закрыть")}
        onClick={close}
      >
        <X />
      </button>
      {mode === "menu" && (
        <>
          <h3>{tr("Вложение")}</h3>
          <div className="toolGrid">
            {[
              [ImageSquare, "Фото", "image"],
              [VideoCamera, "Видео", "video"],
              [MapPin, "Место", "place"],
              [CalendarDots, "Событие", "event"],
              [ChartBar, "Опрос", "poll"],
              [MapPin, "Куда пойдём?", "where"],
            ].map(([Icon, label, key]) => (
              <button
                disabled={busy}
                key={key}
                onClick={() => {
                  if (["image", "video"].includes(key)) {
                    input.current.accept =
                      key === "image" ? "image/*" : "video/mp4,video/webm";
                    input.current.click();
                  } else M(key);
                }}
              >
                <Icon weight="duotone" />
                {tr(label)}
              </button>
            ))}
          </div>
          <input
            ref={input}
            type="file"
            hidden
            onChange={(e) => {
              const f = e.target.files[0];
              e.target.value = "";
              if (!f) return;
              if (
                f.size > 16 * 1024 * 1024 ||
                (!f.type.startsWith("image/") &&
                  !["video/mp4", "video/webm"].includes(f.type))
              ) {
                E("Фото, MP4 или WebM до 16 МБ");
                return;
              }
              E("");
              setFile(f);
              M("media");
            }}
          />
        </>
      )}
      {error && <small>{tr(error)}</small>}
      {mode === "media" && <MediaEditor file={file} busy={busy} send={send} />}
      {mode === "event" && (
        <>
          <h3>{tr("Событие")}</h3>
          <input
            placeholder={tr("Название встречи")}
            value={question}
            onChange={(e) => T(e.target.value)}
            maxLength={150}
          />
          <input
            type="datetime-local"
            aria-label={tr("Дата и время")}
            value={date}
            onChange={(e) => D(e.target.value)}
          />
          <input
            placeholder={tr("Где встречаемся?")}
            value={address}
            onChange={(e) => A(e.target.value)}
            maxLength={180}
          />
          <button
            className="primary yellow"
            disabled={!date || !question.trim() || busy}
            onClick={() =>
              send({ event: { name: question, date, place: address } })
            }
          >
            {tr("Отправить")}
          </button>
          <h3>{tr("Ближайшие события")}</h3>
          {!events ? (
            <p>{tr("Загрузка…")}</p>
          ) : !events.length ? (
            <small>{tr("Нет результатов в загруженной выборке")}</small>
          ) : (
            events.map((e) => (
              <button
                className="pickRow"
                disabled={busy}
                key={e.url + e.date}
                onClick={() => send({ event: e })}
              >
                <CalendarDots />
                <span>
                  {e.name}
                  <small>
                    {e.date} · {e.place}
                  </small>
                </span>
              </button>
            ))
          )}
        </>
      )}
      {mode === "poll" && (
        <>
          <h3>{tr("Опрос")}</h3>
          <input
            placeholder={tr("Вопрос")}
            value={question}
            maxLength={180}
            onChange={(e) => T(e.target.value)}
          />
          {options.map((s, i) => (
            <input
              key={i}
              value={s}
              onChange={(e) =>
                O(options.map((o, j) => (i === j ? e.target.value : o)))
              }
              maxLength={110}
              placeholder={tr("Вариант") + " " + (i + 1)}
            />
          ))}
          {options.length < 10 && (
            <button className="pill" onClick={() => O([...options, ""])}>
              <Plus />
              {tr("Вариант")}
            </button>
          )}
        </>
      )}
      {mode === "where" && (
        <>
          <h3>{tr("Куда пойдём?")}</h3>
          <div className="wrap">
            {selected.map((p) => (
              <button
                className="pill yellow"
                key={p.id}
                onClick={() => select(p)}
              >
                {p.name}
                <X />
              </button>
            ))}
          </div>
        </>
      )}
      {["poll", "where"].includes(mode) && (
        <>
          <label className="multiCheck">
            <input type="checkbox" checked={multi} onChange={() => B(!multi)} />
            {tr("Несколько ответов")}
          </label>
          <button
            className="primary yellow"
            disabled={
              busy ||
              (places
                ? selected.length < 2
                : !question.trim() ||
                  choices.length < 2 ||
                  new Set(choices.map((s) => s.toLowerCase())).size !==
                    choices.length)
            }
            onClick={() =>
              send({
                poll: {
                  question: places ? tr("Куда пойдём?") : question,
                  options: places ? selected.map(linked) : choices,
                  multi,
                  places,
                },
              })
            }
          >
            {tr("Отправить опрос")}
          </button>
        </>
      )}
      {places && (
        <>
          {mode === "place" && <h3>{tr("Место")}</h3>}
          <input
            placeholder={tr("Поиск мест")}
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          {list.map((p) => (
            <button
              className="pickRow"
              disabled={busy}
              key={p.id}
              onClick={() => select(p)}
            >
              <img loading="lazy" src={picture(p)} />
              <span>
                {p.name}
                <small>{p.address}</small>
              </span>
              {selected.some((o) => o.id === p.id) && <Check />}
            </button>
          ))}
        </>
      )}
    </div>
  );
}
