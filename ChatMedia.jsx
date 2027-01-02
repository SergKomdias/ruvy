import React, { useState, useRef, useEffect } from "react";
import {
  Microphone,
  Stop,
  Trash,
  Play,
  Pause,
  TextT,
} from "@phosphor-icons/react";
import emojiRegex from "emoji-regex";
import apple from "./apple.json";
import sheet from "emoji-datasource-apple/img/apple/sheets/32.png";
import { Jewel } from "./ArtName";
import { tr } from "./locale";

const reactions = {
  heart: "❤️",
  like: "👍",
  fire: "🔥",
  laugh: "😂",
  star: "⭐",
};
export function badges(x) {
  return [7, 4, 6, 0].flatMap((v, i) =>
    x.rewards.earned[v] ? ["badge" + (i + 1)] : [],
  );
}
// Keep emoji and badges atomic for caret movement, backspace and insertion.
function flatten(node) {
  if (node.nodeType === 3) return node.data;
  if (node.dataset?.value) return node.dataset.value;
  if (node.nodeName === "BR") return "\n";
  return Array.from(node.childNodes, flatten).join("");
}
export const MessageField = React.forwardRef(function MessageField(
  { value, change, onKeyDown },
  ref,
) {
  const box = useRef(),
    saved = useRef([value.length, value.length]),
    composing = useRef(false);
  function remember() {
    const s = window.getSelection(),
      el = box.current;
    if (
      !s.rangeCount ||
      !el.contains(s.anchorNode) ||
      !el.contains(s.focusNode)
    )
      return;
    const range = s.getRangeAt(0),
      before = range.cloneRange();
    before.selectNodeContents(el);
    before.setEnd(range.startContainer, range.startOffset);
    const a = flatten(before.cloneContents()).length;
    saved.current = [a, a + flatten(range.cloneContents()).length];
  }
  function render(text) {
    const el = box.current,
      frag = document.createDocumentFragment();
    for (const [i, v] of text.split(pattern).entries()) {
      if (!v) continue;
      const n = apple[v.replaceAll("\uFE0F", "")];
      if (!(i % 2) || (!v.startsWith(":ruvi") && n === undefined)) {
        frag.append(v);
        continue;
      }
      const node = document.createElement("i");
      node.dataset.value = v;
      node.contentEditable = "false";
      if (v.startsWith(":ruvi")) node.className = "gem gem" + v[5];
      else {
        node.className = "appleIcon";
        node.style.backgroundImage = "url(" + sheet + ")";
        node.style.backgroundPosition = position(n);
      }
      frag.append(node);
    }
    el.replaceChildren(frag);
    if (document.activeElement !== el) return;
    let at = saved.current[1];
    for (const node of el.childNodes) {
      const size = flatten(node).length;
      if (at <= size) {
        const s = window.getSelection();
        if (node.nodeType === 3) s.collapse(node, at);
        else
          s.collapse(
            el,
            Array.prototype.indexOf.call(el.childNodes, node) + (at ? 1 : 0),
          );
        break;
      }
      at -= size;
    }
  }
  function insert(v) {
    const [a, b] = saved.current;
    const next = value.slice(0, a) + v + value.slice(b);
    if (next.length > 4000) return;
    saved.current = [a + v.length, a + v.length];
    change(next);
  }
  function sync() {
    if (composing.current) return;
    remember();
    const raw = flatten(box.current);
    const next = raw === "\n" ? "" : raw.slice(0, 4000);
    change(next);
    if (raw !== next || next.split(pattern).length > 1) render(next);
  }
  React.useImperativeHandle(ref, () => ({
    focus: () => box.current.focus(),
    insert,
  }));
  React.useLayoutEffect(() => {
    if (value !== flatten(box.current)) {
      saved.current = [value.length, value.length];
      render(value);
    }
  }, [value]);
  return (
    <div
      className="draftBox"
      role="textbox"
      aria-label={tr("Сообщение")}
      data-placeholder={tr("Сообщение")}
      contentEditable="plaintext-only"
      ref={box}
      onInput={sync}
      onBlur={remember}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={() => {
        composing.current = false;
        sync();
      }}
      onKeyDown={(e) => {
        onKeyDown(e);
        if (
          e.key === "Enter" &&
          !e.defaultPrevented &&
          !e.nativeEvent.isComposing
        ) {
          e.preventDefault();
          remember();
          insert("\n");
        }
      }}
    />
  );
});

const position = (n) =>
  ((Math.floor(n / 62) * 34 + 1) / 2076) * 100 +
  "% " +
  (((n % 62) * 34 + 1) / 2076) * 100 +
  "%";
function Emoji({ value }) {
  const n = apple[value.replaceAll("\uFE0F", "")];
  if (n === undefined) return value;
  return (
    <i
      className="appleIcon"
      role="img"
      aria-label={value}
      style={{
        backgroundImage: "url(" + sheet + ")",
        backgroundPosition: position(n),
      }}
    />
  );
}
export function Reaction({ id }) {
  if (Object.hasOwn(apple, id)) return <Emoji value={id} />;
  return reactions[id] ? (
    <Emoji value={reactions[id]} />
  ) : (
    <Jewel type={Number(id.at(-1))} />
  );
}
const pattern = new RegExp("(:ruvi[1-4]:|" + emojiRegex().source + ")", "g");
export function Rich({ value }) {
  return String(value || "")
    .split(pattern)
    .map((v, i) =>
      i % 2 ? (
        v.startsWith(":ruvi") ? (
          <Jewel key={i} type={v[5]} />
        ) : (
          <Emoji key={i} value={v} />
        )
      ) : (
        v
      ),
    );
}
const choices = Object.keys(apple);
export function Picker({ open, x, pick }) {
  const [retained, retain] = useState(false);
  useEffect(() => {
    if (open) {
      retain(true);
      return;
    }
    if (!retained) return;
    const timer = setTimeout(() => retain(false), 350);
    return () => clearTimeout(timer);
  }, [open, retained]);
  return (
    <section
      className="emojiSlide"
      data-open={open}
      aria-hidden={!open}
      inert={!open}
    >
      <div>{(open || retained) && <EmojiGrid x={x} pick={pick} />}</div>
    </section>
  );
}
function EmojiGrid({ x, pick }) {
  const [limit, L] = useState(96);
  return (
    <section
      className="emojiTray"
      onScroll={(e) => {
        const b = e.currentTarget;
        if (b.scrollHeight - b.scrollTop - b.clientHeight < 150)
          L((v) => Math.min(v + 96, choices.length));
      }}
    >
      {badges(x).map((k) => (
        <button
          key={k}
          aria-label={tr("Бейдж") + " " + k.at(-1)}
          onClick={() => pick(":ruvi" + k.at(-1) + ":")}
        >
          <Reaction id={k} />
        </button>
      ))}
      {choices.slice(0, limit).map((v) => (
        <button key={v} onClick={() => pick(v)}>
          <Emoji value={v} />
        </button>
      ))}
    </section>
  );
}
function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
export function Recorder({ send, fail, busy, activity }) {
  const ref = useRef(),
    [time, T] = useState(null);
  function stop(cancel) {
    const rec = ref.current;
    if (!rec) return;
    rec.cancel = cancel;
    activity("");
    clearInterval(rec.timer);
    if (rec.state === "recording") rec.stop();
    rec.stream.getTracks().forEach((t) => t.stop());
    ref.current = null;
  }
  useEffect(() => {
    return () => {
      stop(true);
    };
  }, []);
  async function start(e) {
    const button = e.currentTarget;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!button.isConnected || ref.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const mimeType = ["audio/webm", "audio/mp4"].find((m) =>
        MediaRecorder.isTypeSupported(m),
      );
      if (!mimeType) throw Error();
      const rec = new MediaRecorder(stream, {
          mimeType,
          audioBitsPerSecond: 48000,
        }),
        chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        if (ref.current === rec) {
          ref.current = null;
          activity("");
        }
        clearInterval(rec.timer);
        stream.getTracks().forEach((t) => t.stop());
        if (rec.cancel) return;
        T(null);
        try {
          const media = await dataUrl(new Blob(chunks, { type: mimeType }));
          await send({ media });
        } catch {
          fail("Не удалось сохранить");
        }
      };
      rec.start();
      activity("voice");
      ref.current = rec;
      T(0);
      let s = 0;
      rec.timer = setInterval(() => {
        T(++s);
        if (s >= 120) stop(false);
      }, 1000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      fail("Нет доступа к микрофону");
    }
  }
  return time === null ? (
    <button
      type="button"
      disabled={busy}
      className="round yellow"
      aria-label={tr("Голосовое сообщение")}
      onClick={start}
    >
      <Microphone />
    </button>
  ) : (
    <aside className="recordingBar">
      <button
        type="button"
        className="round"
        onClick={() => {
          stop(true);
          T(null);
        }}
        aria-label={tr("Отмена")}
      >
        <Trash />
      </button>
      <b>
        {tr("Запись")} {clock(time)}
      </b>
      <button type="button" className="pill yellow" onClick={() => stop(false)}>
        <Stop weight="fill" />
        {tr("Отправить")}
      </button>
    </aside>
  );
}
function clock(t) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}
async function decode(src) {
  const c = new AudioContext({ sampleRate: 16000 });
  try {
    return await c.decodeAudioData(await (await fetch(src)).arrayBuffer());
  } finally {
    await c.close();
  }
}
async function transcript(src) {
  const buf = await decode(src);
  if (buf.duration > 125) throw Error();
  const samples = buf.getChannelData(0),
    bytes = new ArrayBuffer(44 + samples.length * 2),
    v = new DataView(bytes);
  for (const [i, t] of [
    [0, "RIFF"],
    [8, "WAVEfmt "],
    [36, "data"],
  ])
    for (let j = 0; j < t.length; j++) v.setUint8(i + j, t.charCodeAt(j));
  for (const [i, n] of [
    [4, bytes.byteLength - 8],
    [16, 16],
    [24, buf.sampleRate],
    [28, buf.sampleRate * 2],
    [40, bytes.byteLength - 44],
  ])
    v.setUint32(i, n, true);
  for (const [i, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    v.setUint16(i, n, true);
  samples.forEach((n, i) =>
    v.setInt16(44 + 2 * i, Math.min(1, Math.max(-1, n)) * 32767, true),
  );
  const audio = (await dataUrl(new Blob([bytes]))).split(",")[1];
  const res = await fetch("/api/chat/transcribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ audio }),
  });
  if (!res.ok) throw Error(String(res.status));
  return (await res.json()).reply;
}
export function Voice({ src }) {
  const ref = useRef(),
    [playing, P] = useState(false),
    [duration, D] = useState(0),
    [time, T] = useState(0),
    [words, W] = useState(""),
    [busy, B] = useState(false),
    [bars, H] = useState([]);
  useEffect(() => {
    let ok = true;
    decode(src)
      .then((b) => {
        if (!ok) return;
        D(b.duration);
        const a = b.getChannelData(0),
          step = Math.max(1, Math.floor(a.length / 32));
        H(
          Array.from({ length: 32 }, (_, i) => {
            let peak = 0;
            for (let j = i * step; j < (i + 1) * step; j += 8)
              peak = Math.max(peak, Math.abs(a[j] || 0));
            return Math.max(3, Math.sqrt(peak) * 30);
          }),
        );
      })
      .catch(() => {});
    return () => {
      ok = false;
    };
  }, [src]);
  return (
    <>
      <div className="voiceNote">
        <audio
          ref={ref}
          src={src}
          onPlay={() => P(true)}
          onPause={() => P(false)}
          onTimeUpdate={(e) => T(e.target.currentTime)}
        />
        <button
          aria-label={tr("Воспроизведение")}
          className="round yellow"
          onClick={() =>
            playing
              ? ref.current.pause()
              : ref.current.play().catch(() => W(tr("Данные недоступны")))
          }
        >
          {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
        </button>
        <button
          className="soundBars"
          aria-label={tr("Перемотать")}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            ref.current.currentTime =
              (duration * (e.clientX - rect.left)) / rect.width;
          }}
        >
          {bars.map((v, i) => (
            <i
              key={i}
              style={{
                height: v,
                opacity: (i * duration) / 32 <= time ? 1 : 0.36,
              }}
            />
          ))}
        </button>
        <small>{clock(time || duration)}</small>
        <button
          disabled={busy}
          aria-label={tr("Расшифровать")}
          onClick={async () => {
            if (words) return W("");
            if (!confirm(tr("Передать запись в Gemini для расшифровки?")))
              return;
            B(true);
            try {
              W(await transcript(src));
            } catch (e) {
              W(
                tr(
                  e.message === "503"
                    ? "Для расшифровки нужен ключ Gemini"
                    : "Не удалось распознать речь",
                ),
              );
            } finally {
              B(false);
            }
          }}
        >
          <TextT />
        </button>
      </div>
      {busy && tr("Загрузка…")}
      {words && <div className="voiceText">{words}</div>}
    </>
  );
}
