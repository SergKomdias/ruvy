import React, { useEffect, useState, useRef } from "react";
import {
  QrCode,
  Scan,
  ShareNetwork,
  Copy,
  Check,
  X,
  Camera,
  ImageSquare,
} from "@phosphor-icons/react";
import { tr } from "./locale";
import { call } from "./explore";

const tokenPattern = /^[0-9a-f]{40}$/;
export function readInvitation(value) {
  try {
    const link = new URL(value);
    const key = new URLSearchParams(link.hash.slice(1)).get("friend");
    if (link.origin === location.origin && tokenPattern.test(key)) return key;
  } catch {}
  return "";
}
function ScanCode({ done, close }) {
  const camera = useRef(),
    [error, E] = useState("");
  async function decode(source, w, h) {
    const size = Math.min(1, 850 / Math.max(w, h)),
      canvas = document.createElement("canvas");
    canvas.width = Math.round(size * w);
    canvas.height = Math.round(size * h);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const { default: jsQR } = await import("jsqr");
    const result = jsQR(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width,
      canvas.height,
    );
    if (!result) return false;
    const token = readInvitation(result.data);
    if (token) {
      done(token);
      return true;
    }
    E("Нужен QR-код с этого сервера ruvy");
    return false;
  }
  useEffect(() => {
    let stream,
      cancelled = false,
      timer;
    async function run() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = camera.current;
        video.srcObject = stream;
        await video.play();
        async function frame() {
          if (cancelled) return;
          if (
            video.readyState >= 2 &&
            (await decode(video, video.videoWidth, video.videoHeight))
          )
            return;
          if (!cancelled) timer = setTimeout(frame, 220);
        }
        await frame();
      } catch {
        if (!cancelled) E("Камера недоступна. Загрузите QR-код из галереи.");
      }
    }
    run();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return (
    <div className="scanBox">
      <video muted playsInline ref={camera} />
      {error && <small>{tr(error)}</small>}
      <label className="pill">
        <ImageSquare />
        {tr("Из галереи")}
        <input
          hidden
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const f = e.target.files[0];
            if (!f) return;
            try {
              const img = await createImageBitmap(f);
              const found = await decode(img, img.width, img.height);
              img.close();
              if (!found) E("Нужен QR-код с этого сервера ruvy");
            } catch {
              E("Данные недоступны");
            }
          }}
        />
      </label>
      <button className="round" onClick={close} aria-label={tr("Закрыть")}>
        <X />
      </button>
    </div>
  );
}
export function Invitation({ x }) {
  const { data, send, busy } = x.social;
  const [panel, P] = useState(""),
    [url, U] = useState(""),
    [qr, Q] = useState(""),
    [token, T] = useState(() => readInvitation(location.href)),
    [who, W] = useState(""),
    [error, E] = useState(""),
    [copied, C] = useState(false),
    [code, K] = useState("");
  const link = (key) => location.origin + location.pathname + "#friend=" + key;
  useEffect(() => {
    let alive = true;
    call("friends", { action: "invite" })
      .then((r) => {
        if (alive) U(link(r.invite));
      })
      .catch(() => E("Данные недоступны"));
    return () => {
      alive = false;
    };
  }, [
    data.friends
      .filter((f) => f.status === "friend")
      .map((f) => f.id)
      .sort()
      .join(","),
  ]);
  useEffect(() => {
    if (url)
      import("qrcode")
        .then((lib) =>
          lib.default.toDataURL(url, {
            width: 360,
            margin: 3,
            errorCorrectionLevel: "M",
          }),
        )
        .then(Q)
        .catch(() => E("Данные недоступны"));
  }, [url]);
  useEffect(() => {
    if (!token) return;
    let alive = true;
    W("");
    E("");
    call("friends", { action: "previewInvite", token })
      .then((r) => {
        if (alive) W(r.inviter);
      })
      .catch(() => {
        if (alive) E("Приглашение недействительно или уже использовано");
      });
    return () => {
      alive = false;
    };
  }, [token]);
  useEffect(() => {
    function readHash() {
      T(readInvitation(location.href));
    }
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);
  function clear() {
    T("");
    W("");
    E("");
    if (readInvitation(location.href))
      history.replaceState(null, "", location.pathname + location.search);
  }
  async function copy(s) {
    try {
      await navigator.clipboard.writeText(s);
      C(true);
      setTimeout(() => C(false), 1800);
    } catch {
      P("qr");
    }
  }
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "ruvy",
          text: tr("Добавить в друзья"),
          url,
        });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    await copy(url);
  }
  return (
    <>
      {token && (
        <div className="joinBox">
          <b>{who || tr(error || "Загрузка…")}</b>
          {who && (
            <button
              className="pill yellow"
              disabled={busy}
              onClick={async () => {
                if (await send("joinInvite", { token })) clear();
                else E("Приглашение недействительно или уже использовано");
              }}
            >
              {tr("Добавить в друзья")}
            </button>
          )}
          <button className="round" aria-label={tr("Закрыть")} onClick={clear}>
            <X />
          </button>
        </div>
      )}
      <section className="inviteBox">
        <button className="shortCode" onClick={() => copy(data.code)}>
          <span>{tr("Мой код")}</span>
          <b>{data.code}</b>
          {copied ? <Check /> : <Copy />}
        </button>
        <div className="inviteActions">
          <button
            onClick={() => P(panel === "qr" ? "" : "qr")}
            aria-pressed={panel === "qr"}
          >
            <QrCode />
            {tr("Мой QR")}
          </button>
          <button
            onClick={() => P(panel === "scan" ? "" : "scan")}
            aria-pressed={panel === "scan"}
          >
            <Scan />
            {tr("Сканировать")}
          </button>
          <button onClick={share} disabled={!url}>
            <ShareNetwork />
            {tr("Поделиться")}
          </button>
        </div>
      </section>
      {copied && <small>{tr("Скопировано")}</small>}
      {panel === "qr" && (
        <div className="myQR">
          {qr && <img src={qr} alt="QR" />}
          <small>
            {tr("Одно приглашение на 24 часа. Передавайте только знакомым.")}
          </small>
          <input
            readOnly
            aria-label={tr("Ссылка")}
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <button className="pill" onClick={() => copy(url)}>
            <Copy />
            {tr("Скопировать")}
          </button>
        </div>
      )}
      {panel === "scan" && (
        <ScanCode
          done={(key) => {
            P("");
            T(key);
          }}
          close={() => P("")}
        />
      )}
      {error && !token && <small>{tr(error)}</small>}
      {["localhost", "127.0.0.1"].includes(location.hostname) && (
        <small>
          {tr(
            "Локальная ссылка работает только на этом компьютере. Для телефона нужен общий адрес ruvy.",
          )}
        </small>
      )}
      <form
        className="friendCode"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await send("request", { code })) K("");
        }}
      >
        <input
          aria-label={tr("Код или @юзернейм")}
          placeholder={tr("Код или @юзернейм")}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={25}
          value={code}
          onChange={(e) => K(e.target.value.trim())}
        />
        <button
          className="pill yellow"
          disabled={busy || code.replace(/^@/, "").length < 3}
        >
          {tr("Добавить")}
        </button>
      </form>
    </>
  );
}
