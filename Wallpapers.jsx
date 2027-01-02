import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { getMany, set, del } from "idb-keyval";
import {
  ImageSquare,
  ArrowLeft,
  Check,
  CaretRight,
  Camera,
  ChatsCircle,
} from "@phosphor-icons/react";
import { tr } from "./locale";
import "./wallpapers.css";

const presets = {
  auto: "Авто",
  meadow: "Луг",
  night: "Полночь",
  dawn: "Рассвет",
  lagoon: "Лагуна",
  lilac: "Сирень",
  honey: "Мёд",
  slate: "Графит",
};
const standard = { kind: "auto", dim: 0, pattern: true };
const globalKey = "ruvy-wall:all";
const keyFor = (id) => (id ? "ruvy-wall:chat:" + id : globalKey);
const changed = "ruvy-wall-change";

function useSettings(id) {
  const [data, update] = useState(null);
  useEffect(() => {
    let version = 0;
    const keys = id ? [globalKey, keyFor(id)] : [globalKey];
    async function load() {
      const current = ++version;
      try {
        const [common, custom] = await getMany(keys);
        if (current === version) update({ common: common || standard, custom });
      } catch {
        if (current === version) update({ error: true });
      }
    }
    function refresh(e) {
      if (keys.includes(e.detail)) load();
    }
    load();
    window.addEventListener(changed, refresh);
    const channel =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel(changed)
        : null;
    if (channel)
      channel.onmessage = (e) => {
        if (keys.includes(e.data)) load();
      };
    return () => {
      version++;
      window.removeEventListener(changed, refresh);
      channel?.close();
    };
  }, [id]);
  return data;
}

function usePhoto(blob) {
  const [src, S] = useState("");
  useLayoutEffect(() => {
    if (!blob) {
      S("");
      return;
    }
    const url = URL.createObjectURL(blob);
    S(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return src;
}
function surface(w, src) {
  return {
    "data-wall": w.kind,
    "data-pattern": w.pattern,
    style: {
      "--shade": w.dim / 100,
      "--photo": w.kind === "photo" && src ? 'url("' + src + '")' : undefined,
    },
  };
}
export function useWallpaper(id) {
  const data = useSettings(id);
  const w = data?.custom || data?.common || standard;
  return surface(w, usePhoto(w.photo));
}
export function WallpaperButton({ id }) {
  const [open, O] = useState(false);
  const title = tr(id ? "Фон этого чата" : "Фон чатов");
  return (
    <>
      <button type="button" className="row wallEntry" onClick={() => O(true)}>
        <ImageSquare />
        {title}
        <CaretRight />
      </button>
      {open &&
        createPortal(
          <Editor title={title} id={id} close={() => O(false)} />,
          document.querySelector("main"),
        )}
    </>
  );
}

async function preparePhoto(file) {
  const image = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 1920 / Math.max(image.width, image.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(image.width * ratio));
    c.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(image, 0, 0, c.width, c.height);
    return await new Promise((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject()), "image/jpeg", 0.88),
    );
  } finally {
    image.close();
  }
}

function Editor({ title, id, close }) {
  const ref = useRef(),
    file = useRef();
  const data = useSettings(id);
  const [draft, D] = useState(),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [newPhoto, P] = useState();
  const saved = id ? data?.custom : data?.common;
  const choice = draft === undefined ? saved : draft;
  const inherit = !!id && !choice;
  const current = choice || data?.common || standard;
  const photo = newPhoto || saved?.photo;
  const src = usePhoto(photo),
    commonSrc = usePhoto(id ? data?.common?.photo : null);
  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  async function selectFile(e) {
    const image = e.target.files[0];
    e.target.value = "";
    if (!image) return;
    B(true);
    E("");
    try {
      const blob = await preparePhoto(image);
      P(blob);
      D({ kind: "photo", photo: blob, dim: 15, pattern: false });
    } catch {
      E("Не удалось открыть фото");
    } finally {
      B(false);
    }
  }
  async function save() {
    B(true);
    E("");
    try {
      const key = keyFor(id);
      if (inherit) await del(key);
      else await set(key, current);
      window.dispatchEvent(new CustomEvent(changed, { detail: key }));
      if (typeof BroadcastChannel === "function") {
        const channel = new BroadcastChannel(changed);
        channel.postMessage(key);
        channel.close();
      }
      close();
    } catch {
      E("Не удалось сохранить");
      B(false);
    }
  }
  const options = Object.entries(presets).map(([kind, label]) => ({
    kind,
    label,
    wall: { kind, pattern: true, dim: 0 },
  }));
  if (id)
    options.unshift({
      kind: "inherit",
      label: "Общий",
      wall: data?.common || standard,
    });
  if (photo)
    options.push({
      kind: "photo",
      label: "Моё фото",
      wall: {
        kind: "photo",
        photo,
        pattern: false,
        dim: choice?.kind === "photo" ? choice.dim : 15,
      },
    });
  return (
    <dialog
      className="wallEditor"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!busy) close();
      }}
    >
      <header>
        <button
          className="round"
          aria-label={tr("Назад")}
          onClick={close}
          disabled={busy}
        >
          <ArrowLeft />
        </button>
        <h2>{title}</h2>
      </header>
      {data?.error ? (
        <p role="alert">{tr("Данные недоступны")}</p>
      ) : !data ? (
        <p>{tr("Загрузка")}</p>
      ) : (
        <>
          <div
            className="wallPreview"
            {...surface(current, inherit ? commonSrc : src)}
          >
            <div className="bubble">{tr("Куда пойдём?")}</div>
            <div className="mine">
              <div className="bubble">{tr("Давай в парк!")}</div>
            </div>
          </div>
          <div className="wallScroll">
            <div className="wallOptions">
              {options.map(({ kind, label, wall }) => {
                const active = inherit
                  ? kind === "inherit"
                  : kind === current.kind;
                return (
                  <button
                    key={kind}
                    aria-pressed={active}
                    disabled={busy}
                    onClick={() => {
                      E("");
                      D(kind === "inherit" ? null : wall);
                    }}
                  >
                    <span
                      {...surface(wall, kind === "inherit" ? commonSrc : src)}
                    >
                      {kind === "inherit" && <ChatsCircle weight="fill" />}
                      {active && (
                        <i>
                          <Check weight="bold" />
                        </i>
                      )}
                    </span>
                    {tr(label)}
                  </button>
                );
              })}
            </div>
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              onChange={selectFile}
            />
            <button
              className="row"
              disabled={busy}
              onClick={() => file.current.click()}
            >
              <Camera />
              {tr("Выбрать фото")}
            </button>
            {!inherit && (
              <div className="wallControls">
                <button
                  role="switch"
                  aria-checked={current.pattern}
                  className="row privacyToggle"
                  onClick={() => D({ ...current, pattern: !current.pattern })}
                >
                  {tr("Узор")}
                  <span />
                </button>
                <label>
                  {tr("Затемнение")}
                  <input
                    type="range"
                    min="0"
                    max="80"
                    value={current.dim}
                    onChange={(e) => D({ ...current, dim: +e.target.value })}
                  />
                  <output>{current.dim}%</output>
                </label>
              </div>
            )}
            <p>
              {tr(
                id
                  ? "Этот фон виден только вам на этом устройстве."
                  : "Для всех чатов на этом устройстве, кроме тех, где выбран отдельный фон.",
              )}
            </p>
          </div>
          <footer>
            {error && <small role="alert">{tr(error)}</small>}
            <button className="primary yellow" disabled={busy} onClick={save}>
              {tr("Применить")}
            </button>
          </footer>
        </>
      )}
    </dialog>
  );
}
