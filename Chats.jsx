import { moveDraft } from "./sendMotion";
import { WallpaperButton, useWallpaper } from "./Wallpapers";
import { PresenceLine, MemberStatus, onlineSummary } from "./Presence";
import { MessageStatus } from "./MessageStatus";
import { AvatarPicker } from "./AvatarPicker";
import { SharedPhotos } from "./SharedPhotos";
import React, { useState, useRef, useEffect } from "react";
import {
  Bell,
  BellSlash,
  Prohibit,
  LockOpen,
  ChatCircleDots,
  Plus,
  ArrowLeft,
  UsersThree,
  UserPlus,
  MagnifyingGlass,
  PaperPlaneRight,
  Paperclip,
  MapPin,
  CalendarDots,
  Heart,
  ThumbsUp,
  Fire,
  Smiley,
  Star,
  DotsThree,
  ArrowBendUpLeft,
  PencilSimple,
  Trash,
  Check,
  X,
  Copy,
  CheckCircle,
  ChartBar,
  ChatsCircle,
  SignOut,
} from "@phosphor-icons/react";
import { tr, language } from "./locale";
import { call } from "./explore";
import { AuthorTrust } from "./Trust";
import { ScrollingTitle } from "./ArtName";
import { Identity } from "./Rewards";
import { picture } from "./catalogue";
import {
  MessageField,
  badges,
  Reaction,
  Rich,
  Recorder,
  Voice,
  Picker,
} from "./ChatMedia";
import { demos, demoAction } from "./demoChats";
import { Attach } from "./ChatTools";

const request = (action, props = {}) =>
  call("chat", { action, ...props }, AbortSignal.timeout(45000));
const shortTime = (t) =>
  new Date(t).toLocaleTimeString(language, {
    hour: "2-digit",
    minute: "2-digit",
  });
const icons = {
  heart: Heart,
  like: ThumbsUp,
  fire: Fire,
  laugh: Smiley,
  star: Star,
};
const iconNames = {
  heart: "Сердце",
  like: "Нравится",
  fire: "Огонь",
  laugh: "Смех",
  star: "Звезда",
};
export function useUnread(ready, page, id) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!ready || (id && page === "Чаты")) return;
    let alive = true;
    async function poll() {
      if (document.hidden) return;
      try {
        const v = await request("unread");
        if (alive) setCount(v.n);
      } catch {}
    }
    poll();
    const timer = setInterval(poll, 9000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [ready, page, id]);
  return count;
}
const label = (m) =>
  m.text ||
  m.poll?.question ||
  m.event?.name ||
  m.place?.name ||
  tr(
    m.media?.mime.startsWith("audio")
      ? "Голосовое сообщение"
      : m.media?.mime.startsWith("video")
        ? "Видео"
        : "Фото",
  );
function FriendLine({ f, onClick, chosen }) {
  return (
    <button className="contactLine" onClick={onClick}>
      <Identity compact name={f.name} look={f.look} />
      {chosen ? <CheckCircle weight="fill" /> : <Plus />}
    </button>
  );
}
function Inbox({ x }) {
  const [rooms, R] = useState([]),
    [q, Q] = useState(""),
    [create, C] = useState(false),
    [title, T] = useState(""),
    [people, P] = useState([]),
    [error, E] = useState(false),
    [busy, B] = useState(false),
    [filter, F] = useState(0);
  const friends = x.social.data.friends.filter((f) => f.status === "friend");
  const code = x.social.data.code;
  useEffect(() => {
    let alive = true;
    async function refresh() {
      if (document.hidden) return;
      try {
        const rows = [
          ...(await request("list")),
          ...(await demos(x.rewards.look)),
        ];
        if (alive) {
          R(rows);
          E(false);
        }
      } catch {
        if (alive) E(true);
      }
    }
    refresh();
    const timer = setInterval(refresh, 4000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [code, x.rewards.look]);
  async function createRoom(ids, group = false) {
    if (busy) return;
    B(true);
    try {
      const r = await request("create", { people: ids, group, title });
      x.setChatId(r.id);
    } catch {
      E(true);
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    if (x.direct) {
      createRoom([x.direct]);
      x.setDirect(null);
    }
  }, [x.direct]);
  const matches = (s) => s.toLowerCase().includes(q.trim().toLowerCase());
  const rows = rooms.filter(
    (c) =>
      (matches(c.title) ||
        (!c.group &&
          c.members.some(
            (m) =>
              m.id !== x.feed.me && m.username && matches("@" + m.username),
          ))) &&
      (!filter || c.group === (filter === 2)),
  );
  function start() {
    C(!create);
    Q("");
    P([]);
    T("");
  }
  return (
    <div className="inbox">
      <div className="boxTitle">
        <h1>{tr(create ? "Новая группа" : "Чаты")}</h1>
        <button
          className="round"
          aria-label={tr("Друзья")}
          onClick={() => x.open("Друзья")}
        >
          <UserPlus />
        </button>
        <button className="pill yellow" onClick={start}>
          {create ? <X /> : <UsersThree />}
          {tr(create ? "Отмена" : "Группа")}
        </button>
      </div>
      <label className="chatSearch">
        <MagnifyingGlass />
        <input
          placeholder={tr("Поиск")}
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
      </label>
      {error && <p>{tr("Данные недоступны")}</p>}
      {create ? (
        <>
          <input
            className="groupTitle"
            placeholder={tr("Название группы")}
            maxLength={60}
            value={title}
            onChange={(e) => T(e.target.value)}
          />
          <button
            disabled={busy || !title.trim() || !people.length}
            className="primary yellow"
            onClick={() => createRoom(people, true)}
          >
            {tr("Создать группу")} · {people.length}
          </button>
        </>
      ) : (
        <>
          <div className="chatTabs">
            {["Все", "Личные", "Группы"].map((v, i) => (
              <button key={v} onClick={() => F(i)} aria-pressed={filter === i}>
                {tr(v)}
              </button>
            ))}
          </div>
          {rows.map((c) => (
            <button
              className="threadRow"
              key={c.id}
              onClick={() => x.setChatId(c.id)}
            >
              <Identity
                name={c.title}
                look={{ avatar: c.look?.avatar, ring: c.look?.ring }}
                compact
              />
              <div>
                <strong>
                  {c.group ? <ScrollingTitle name={c.title} /> : c.title}{" "}
                  {c.demo && <em className="demoTag">{tr("Демо")}</em>}
                </strong>
                <small>
                  {c.last ? (
                    <Rich value={label(c.last)} />
                  ) : (
                    tr(c.group ? "Группа" : "Личный чат")
                  )}
                </small>
              </div>
              <span>
                <time>{shortTime(c.updated)}</time>
                {!c.muted && c.unread > 0 && <b>{c.unread}</b>}
              </span>
            </button>
          ))}
          {!rows.length && (
            <div className="chatEmpty">
              <ChatsCircle weight="duotone" />
              <b>
                {tr(
                  q
                    ? "Ничего не найдено"
                    : filter === 2
                      ? "Создайте группу"
                      : "С кем пойдём?",
                )}
              </b>
              <p>
                {tr(
                  "Обсудите планы, предложите место и выберите время встречи.",
                )}
              </p>
              <button className="pill yellow" onClick={() => x.open("Друзья")}>
                <UserPlus />
                {tr("Пригласить друга")}
              </button>
            </div>
          )}
        </>
      )}
      {(create || filter !== 2) &&
        friends.some(
          (f) => matches(f.name) || (!!f.username && matches("@" + f.username)),
        ) && <h3>{tr(create ? "Участники" : "Начать переписку")}</h3>}
      {(create || filter !== 2) &&
        friends
          .filter(
            (f) =>
              matches(f.name) || (!!f.username && matches("@" + f.username)),
          )
          .map((f) => (
            <FriendLine
              key={f.id}
              f={f}
              chosen={people.includes(f.id)}
              onClick={() =>
                create
                  ? P(
                      people.includes(f.id)
                        ? people.filter((v) => v !== f.id)
                        : [...people, f.id].slice(0, 31),
                    )
                  : createRoom([f.id])
              }
            />
          ))}
      {create && !friends.length && (
        <button className="row" onClick={() => x.open("Друзья")}>
          {tr("Пригласить друга")}
        </button>
      )}
    </div>
  );
}
function Ballot({ m, x, owner, run }) {
  const options = m.poll?.options || ["Иду", "Возможно", "Не иду"].map(tr);
  const mine = m.votes[x.feed.me] || [],
    votes = Object.values(m.votes).filter((arr) => arr.length);
  return (
    <div className="ballot">
      {m.event ? (
        <>
          <b>
            <CalendarDots />
            {m.event.name}
          </b>
          <small>
            {m.event.date.replace("T", " ")} · {m.event.place}
          </small>
          {m.event.url && (
            <a href={m.event.url} target="_blank" rel="noreferrer">
              Concert.ua
            </a>
          )}
        </>
      ) : (
        <b>
          <ChartBar />
          {m.poll.question}
        </b>
      )}
      <small>
        {tr(
          m.closed
            ? "Голосование завершено"
            : m.poll?.multi
              ? "Несколько ответов"
              : "Один ответ",
        )}{" "}
        · {votes.length}
      </small>
      {options.map((o, i) => {
        const count = votes.filter((v) => v.includes(i)).length,
          place = m.poll?.places && x.byId.get(o.id);
        return (
          <div key={i}>
            <button
              disabled={!!m.closed}
              aria-pressed={mine.includes(i)}
              className="ballotOption"
              onClick={() => run("vote", { message: m.id, choice: i })}
            >
              <i
                style={{
                  width:
                    (votes.length ? (count / votes.length) * 100 : 0) + "%",
                }}
              />
              {mine.includes(i) && <Check />}
              <span>{o.name || o}</span>
              <strong>{count}</strong>
            </button>
            {place && (
              <button className="viewPlace" onClick={() => x.card(place)}>
                <MapPin />
                {tr("Открыть карточку")}
              </button>
            )}
          </div>
        );
      })}
      {owner && !m.closed && (
        <button
          className="viewPlace"
          onClick={() => run("close", { message: m.id })}
        >
          {tr("Завершить опрос")}
        </button>
      )}
    </div>
  );
}
function Bubble({ x, m, room, run, action, menu, reply, edit, profile }) {
  const me = x.feed.me,
    owner = me === m.sender,
    p = room.members.find((v) => v.id === m.sender),
    place = m.place && x.byId.get(m.place.id),
    quoted = m.reply && room.messages.find((v) => v.id === m.reply);
  const [allReactions, AllReactions] = useState(false);
  const counts = Object.values(m.reactions).flat();
  const mine = [m.reactions[me] ?? []].flat();
  const [full, Full] = useState(false);
  const kBlocked = (k) => k.startsWith("badge") && !badges(x).includes(k);
  const react = (icon) => {
    if (kBlocked(icon) && !mine.includes(icon)) return;
    if (mine.length >= 3 && !mine.includes(icon)) {
      Full(true);
      action(m.id);
      return;
    }
    Full(false);
    action(null);
    run("react", { message: m.id, icon });
  };
  return (
    <div className={"messageRow " + (owner ? "mine" : "")} id={"msg" + m.id}>
      {!owner && p && (
        <button
          className="senderAvatar"
          aria-label={p.name}
          onClick={() => profile(p.id)}
        >
          <Identity
            compact
            name={p.name}
            look={{ avatar: p.look?.avatar, ring: p.look?.ring }}
          />
        </button>
      )}
      <article
        className="bubble"
        onContextMenu={(e) => {
          e.preventDefault();
          if (!m.pending) action(m.id);
        }}
      >
        {room.group && !owner && (
          <strong className="authorName">{p?.name || tr("Участник")}</strong>
        )}
        {quoted && (
          <button
            className="quote"
            onClick={() =>
              document
                .getElementById("msg" + m.reply)
                ?.scrollIntoView({ block: "center", behavior: "smooth" })
            }
          >
            <Rich value={label(quoted)} />
          </button>
        )}
        {m.media &&
          (m.media.mime.startsWith("audio") ? (
            <Voice
              src={
                room.demo || m.media.file.startsWith("data:")
                  ? m.media.file
                  : "/api/ruvi/attachment/" + m.media.file
              }
            />
          ) : m.media.mime.startsWith("image") ? (
            <a
              href={
                room.demo || m.media.file.startsWith("data:")
                  ? m.media.file
                  : "/api/ruvi/attachment/" + m.media.file
              }
              target="_blank"
              rel="noreferrer"
            >
              <img
                className="msgPhoto"
                loading="lazy"
                src={
                  room.demo || m.media.file.startsWith("data:")
                    ? m.media.file
                    : "/api/ruvi/attachment/" + m.media.file
                }
              />
            </a>
          ) : (
            <video
              controls
              playsInline
              preload="metadata"
              src={
                room.demo || m.media.file.startsWith("data:")
                  ? m.media.file
                  : "/api/ruvi/attachment/" + m.media.file
              }
            />
          ))}
        {m.place && (
          <button
            disabled={!place}
            className="linkedPlace"
            onClick={() => x.card(place)}
          >
            {place && <img src={picture(place)} />}
            <span>
              <b>{m.place.name}</b>
              <small>{place?.address}</small>
            </span>
            <MapPin />
          </button>
        )}
        {(m.event || m.poll) && <Ballot {...{ m, x, owner, run }} />}
        {m.text && (
          <div className="msgText">
            <Rich value={m.text} />
          </div>
        )}
        <div className="stamp">
          {[...new Set(counts)].map((k) => {
            return (
              <button
                key={k}
                className="reactCount"
                aria-pressed={mine.includes(k)}
                onClick={() => react(k)}
              >
                <Reaction id={k} />
                {counts.filter((v) => v === k).length}
              </button>
            );
          })}
          <time>
            {m.edited ? tr("Изменено") + " · " : ""}
            {shortTime(m.sent)}
          </time>
          <MessageStatus {...{ room, m, owner, profile }} />
          <button
            disabled={!!m.pending}
            aria-label={tr("Действия")}
            onClick={() => {
              AllReactions(false);
              action(menu ? null : m.id);
            }}
          >
            <DotsThree weight="bold" />
          </button>
        </div>
        {menu && (
          <div className="messageActions">
            {full && (
              <small>
                {tr("Максимум три реакции. Снимите одну из выбранных.")}
              </small>
            )}
            <div>
              {[...Object.keys(icons), ...badges(x)].map((k) => (
                <button
                  key={k}
                  aria-pressed={mine.includes(k)}
                  aria-label={tr(iconNames[k] || "Бейдж")}
                  onClick={() => react(k)}
                >
                  <Reaction id={k} />
                </button>
              ))}
              <button
                aria-label={tr("Смайлики")}
                aria-expanded={allReactions}
                onClick={() => AllReactions(!allReactions)}
              >
                <Plus />
              </button>
            </div>
            <Picker
              open={allReactions}
              x={x}
              pick={(v) => react(v.startsWith(":ruvi") ? "badge" + v[5] : v)}
            />
            <button onClick={() => reply(m)}>
              <ArrowBendUpLeft />
              {tr("Ответить")}
            </button>
            {owner && (
              <button onClick={() => edit(m)}>
                <PencilSimple />
                {tr("Редактировать")}
              </button>
            )}
            {m.text && (
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(m.text);
                    x.toast("Скопировано");
                    action(null);
                  } catch {
                    x.toast("Данные недоступны");
                  }
                }}
              >
                <Copy />
                {tr("Скопировать")}
              </button>
            )}
            {(owner || (room.group && room.admin === me)) && (
              <button
                className="redText"
                onClick={() => {
                  if (confirm(tr("Удалить для всех?"))) {
                    action(null);
                    run("delete", { message: m.id });
                  }
                }}
              >
                <Trash />
                {tr("Удалить")}
              </button>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
function ChatInfo({ person, close, children }) {
  const ref = useRef(null);
  React.useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  React.useLayoutEffect(() => {
    ref.current.scrollTop = 0;
  }, [person?.id]);
  const title = tr(person ? "Профиль" : "Группа");
  function leave() {
    const el = ref.current;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return close();
    el.animate(
      [
        { transform: "translateX(0)", opacity: 1 },
        { transform: "translateX(12%)", opacity: 0 },
      ],
      { duration: 220, easing: "ease-in" },
    ).onfinish = close;
  }
  return (
    <dialog
      className="personPage"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        leave();
      }}
    >
      <div className="personBody" key={person?.id || "group"}>
        <header>
          <button className="round" aria-label={tr("Назад")} onClick={leave}>
            <ArrowLeft />
          </button>
          <h2>{title}</h2>
        </header>
        {children}
      </div>
    </dialog>
  );
}
function Thread({ x }) {
  const wallpaper = useWallpaper(x.chatId);
  const id = x.chatId,
    [room, R] = useState(),
    [section, Section] = useState(0),
    [who, Who] = useState(null),
    [description, Desc] = useState(""),
    [leaving, Exit] = useState(false),
    [text, T] = useState(""),
    [tool, U] = useState(""),
    [context, C] = useState(),
    [menu, A] = useState(null),
    [limit, L] = useState(50),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [name, N] = useState(""),
    [q, Q] = useState("");
  const [pending, Pending] = useState(null);
  const sentKeys = useRef(new Map()),
    activeTool = useRef(tool),
    origin = useRef(null);
  activeTool.current = tool;
  const seq = useRef(0),
    scroll = useRef(),
    input = useRef(),
    pinned = useRef(true),
    lock = useRef(false);
  const execute = id.startsWith("demo-")
    ? (op, p) => demoAction(op, p, x)
    : request;
  const back = () => {
    x.presence.activity("");
    Exit(true);
    setTimeout(() => x.setChatId(null), 200);
  };
  const fromMembers = useRef(false);
  const viewProfile = (person) => {
    fromMembers.current = false;
    Who(person);
    U("info");
  };
  async function read() {
    const n = ++seq.current;
    try {
      const v = await execute("read", {
        id,
        limit,
        markSeen:
          !document.hidden &&
          pinned.current &&
          ["", "emoji"].includes(activeTool.current) &&
          !document.querySelector("dialog[open]"),
      });
      if (n === seq.current) {
        R(v);
        Pending((old) =>
          old && v.messages.some((m) => m.id === old.id) ? null : old,
        );
        E((old) => (old === "Данные недоступны" ? "" : old));
      }
    } catch {
      if (n === seq.current) {
        R((old) => old ?? null);
        E("Данные недоступны");
      }
    }
  }
  useEffect(() => {
    read();
    if (id.startsWith("demo-")) return;
    const t = setInterval(() => {
      if (!document.hidden && !lock.current) read();
    }, 2600);
    return () => {
      seq.current++;
      clearInterval(t);
    };
  }, [id, limit]);
  // Keep the last bubble visible as the tray changes the log height.
  React.useLayoutEffect(() => {
    const log = scroll.current;
    if (!log) return;
    const observer = new ResizeObserver(() => {
      if (pinned.current) log.scrollTop = log.scrollHeight;
    });
    observer.observe(log);
    return () => observer.disconnect();
  }, []);
  const messages = room?.messages ?? [];
  const rowsToShow =
    pending && !messages.some((m) => m.id === pending.id)
      ? [...messages, pending]
      : messages;
  const latest = rowsToShow.at(-1)?.id;
  React.useLayoutEffect(() => {
    if (pinned.current && scroll.current)
      scroll.current.scrollTop = scroll.current.scrollHeight;
    const start = origin.current;
    if (!start || !pending) return;
    origin.current = null;
    const el = scroll.current?.querySelector(".messageRow:last-child .bubble");
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const end = el.getBoundingClientRect();
    const shift = scroll.current.scrollTop - start.scroll;
    if (shift > 0 && shift < scroll.current.clientHeight) {
      const visible = scroll.current.getBoundingClientRect();
      for (const prev of [
        ...scroll.current.querySelectorAll(".messageRow"),
      ].slice(-16, -1)) {
        if (prev.getBoundingClientRect().bottom + shift >= visible.top)
          prev.animate(
            [
              { transform: "translateY(" + shift + "px)" },
              { transform: "none" },
            ],
            { duration: 410, easing: "ease-in-out" },
          );
      }
    }
    moveDraft(el, start);
  }, [latest, tool, pending]);
  useEffect(() => {
    if (menu)
      document
        .getElementById("msg" + menu)
        ?.scrollIntoView({ block: "nearest" });
  }, [menu]);
  async function run(action, props) {
    if (lock.current) return false;
    lock.current = true;
    B(true);
    E("");
    try {
      const result = await execute(action, { id, ...props });
      if (action === "send" && result?.sentId) {
        if (sentKeys.current.size >= 1000)
          sentKeys.current.delete(sentKeys.current.keys().next().value);
        sentKeys.current.set(result.sentId, props.clientKey);
        Pending(
          (prev) => prev && { ...prev, id: result.sentId, pending: false },
        );
      }
      if (action === "leave" || action === "destroy") {
        U("");
        back();
        return true;
      }
      if (action === "send") pinned.current = true;
      await read();
      return true;
    } catch {
      E("Не удалось сохранить");
      return false;
    } finally {
      B(false);
      lock.current = false;
    }
  }
  async function send(body) {
    if (lock.current) return;
    x.presence.activity("");
    const editing = context?.edit;
    const clientKey = "local-" + Date.now();
    const clear = !editing && body.text && !body.media;
    if (!editing) {
      ++seq.current;
      pinned.current = true;
      const draft = scroll.current
        .closest(".thread")
        .querySelector(".draftBox");
      const rect = (draft || scroll.current).getBoundingClientRect();
      const fromDraft = !!(clear && draft && !context);
      origin.current = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        color: draft ? getComputedStyle(draft).backgroundColor : null,
        fromDraft,
        ink: draft ? getComputedStyle(draft).color : null,
        scroll: scroll.current.scrollTop,
      };
      Pending({
        ...body,
        id: clientKey,
        pending: true,
        sender: x.feed.me,
        sent: Date.now(),
        votes: {},
        reactions: {},
        reply: context?.m.id,
        media: body.media
          ? {
              file: body.media,
              mime: body.media.slice(5, body.media.indexOf(";")),
            }
          : undefined,
      });
      if (clear) T("");
      U("");
      A(null);
    }
    const ok = await run(
      editing ? "edit" : "send",
      editing
        ? { message: context.m.id, text: body.text }
        : { ...body, clientKey, reply: context?.m.id },
    );
    if (!ok) Pending(null);
    if (ok) {
      if (editing) T("");
      C(null);
      U("");
      A(null);
    } else if (clear) T((v) => v || body.text);
  }
  function start(m, edit = false) {
    A(null);
    C({ m, edit });
    if (edit) T(m.text);
    input.current?.focus();
  }
  function submit(e) {
    e.preventDefault();
    if (text.trim() && !busy) send({ text });
  }
  const admin = room?.admin === x.feed.me;
  const member = room?.members.find((f) => f.id === who);
  return (
    <div className={"thread" + (leaving ? " threadExit" : "")}>
      <div className="chatHeader">
        <button className="round" onClick={back} aria-label={tr("Назад")}>
          <ArrowLeft />
        </button>
        {room && (
          <button
            className="chatName"
            onClick={() => {
              Section(0);
              fromMembers.current = false;
              N(room.title);
              Desc(room.description || "");
              Who(
                room.group
                  ? null
                  : room.members.find((f) => f.id !== x.feed.me)?.id,
              );
              U(tool === "info" ? "" : "info");
            }}
          >
            <Identity
              compact
              name={room.title}
              marquee={room.group}
              look={room.look}
              subtitle={
                <PresenceLine
                  room={room}
                  me={x.feed.me}
                  people={x.presence.people}
                />
              }
            />
            {room.demo && <em className="demoTag">{tr("Демо")}</em>}
          </button>
        )}
        <button
          className="round"
          aria-label={tr("Поиск")}
          onClick={() => {
            Q("");
            U(tool === "search" ? "" : "search");
          }}
        >
          <MagnifyingGlass />
        </button>
      </div>
      {err && <small role="alert">{tr(err)}</small>}
      {tool === "search" && (
        <input
          className="groupTitle"
          autoFocus
          placeholder={tr("Поиск")}
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
      )}
      <div
        className="log"
        {...wallpaper}
        ref={scroll}
        onScroll={(e) => {
          const el = e.target;
          pinned.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 85;
        }}
      >
        {room && !room.canSend && (
          <small>
            {" "}
            {tr(
              room.blocked
                ? "Пользователь заблокирован"
                : "Отправка сообщений недоступна",
            )}
          </small>
        )}
        {room?.more && (
          <button
            className="pill older"
            onClick={() => {
              pinned.current = false;
              L(limit + 50);
            }}
          >
            {tr("Загрузить ещё")}
          </button>
        )}
        {room && !rowsToShow.length && (
          <div className="chatEmpty">
            <ChatCircleDots weight="duotone" />
            <b>{tr("Начните разговор")}</b>
            <button className="pill yellow" onClick={() => U("where")}>
              <MapPin />
              {tr("Куда пойдём?")}
            </button>
          </div>
        )}
        {room &&
          rowsToShow
            .filter(
              (m) =>
                tool !== "search" ||
                label(m).toLowerCase().includes(q.toLowerCase()),
            )
            .map((m, i, rows) => (
              <React.Fragment key={sentKeys.current.get(m.id) ?? m.id}>
                {(!i ||
                  new Date(m.sent).toDateString() !==
                    new Date(rows[i - 1].sent).toDateString()) && (
                  <time className="dayLabel">
                    {new Date(m.sent).toLocaleDateString(language, {
                      day: "numeric",
                      month: "long",
                    })}
                  </time>
                )}
                <Bubble
                  x={x}
                  m={m}
                  room={room}
                  run={run}
                  profile={viewProfile}
                  action={A}
                  menu={menu === m.id}
                  reply={(m) => start(m)}
                  edit={(m) => start(m, true)}
                />
              </React.Fragment>
            ))}
      </div>
      {room && tool === "info" && (
        <ChatInfo
          person={member}
          close={() => {
            if (member && fromMembers.current) Who(null);
            else U("");
          }}
        >
          {member && (
            <>
              <Identity
                compact
                name={member.name}
                look={member.look}
                subtitle={
                  member.username && (
                    <span className="userTag">@{member.username}</span>
                  )
                }
              />
              {err && <small role="alert">{tr(err)}</small>}
              {!room.group && room.canSend && (
                <button
                  className="primary yellow"
                  onClick={() => {
                    U("");
                    requestAnimationFrame(() => input.current?.focus());
                  }}
                >
                  <ChatCircleDots />
                  {tr("Написать")}
                </button>
              )}
              {member.trust && <AuthorTrust rep={member.trust} />}
              {room.group && !fromMembers.current && (
                <button
                  className="row"
                  onClick={() => {
                    N(room.title);
                    Desc(room.description || "");
                    Section(0);
                    Who(null);
                  }}
                >
                  {tr("Участники")}
                </button>
              )}
              {room.group && admin && member.id !== x.feed.me && (
                <>
                  <button
                    className="row"
                    onClick={() =>
                      run("manage", {
                        target: member.id,
                        silenced: !member.silenced,
                      })
                    }
                  >
                    {tr(
                      member.silenced ? "Разрешить писать" : "Запретить писать",
                    )}
                  </button>
                  <button
                    className="row"
                    onClick={() =>
                      run("manage", {
                        target: member.id,
                        voiceOff: !member.noVoice,
                      })
                    }
                  >
                    {tr(
                      member.noVoice
                        ? "Разрешить голосовые"
                        : "Запретить голосовые",
                    )}
                  </button>
                </>
              )}
              {room.group &&
                !room.demo &&
                x.social.data.friends.some(
                  (f) => f.id === member.id && f.status === "friend",
                ) && (
                  <button
                    className="pill yellow"
                    onClick={() => x.messageFriend(member.id)}
                  >
                    {tr("Написать")}
                  </button>
                )}
            </>
          )}
          {room.group && !member && (
            <>
              <Identity compact marquee name={room.title} look={room.look} />
              {err && <small role="alert">{tr(err)}</small>}
              <div className="groupSummary">
                <b>
                  {tr("Участники")} · {room.members.length}
                  {onlineSummary(x.presence.people, x.feed.me)}
                </b>
                {room.description && <p>{room.description}</p>}
              </div>
              <div role="group" className="groupTabs">
                {["Участники", "Фото", "Настройки"].map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={section === i}
                    onClick={() => Section(i)}
                  >
                    {tr(v)}
                  </button>
                ))}
              </div>
            </>
          )}
          {room.group && !member && section === 0 && (
            <div className="groupPanel" key="members">
              {" "}
              {room.members.map((f) => (
                <div className="contactLine" key={f.id}>
                  <button
                    className="memberOpen"
                    onClick={() => {
                      fromMembers.current = true;
                      Who(f.id);
                    }}
                  >
                    <Identity
                      compact
                      name={f.name}
                      look={f.look}
                      subtitle={
                        <MemberStatus people={x.presence.people} id={f.id} />
                      }
                    />
                  </button>
                  {room.group && admin && f.id !== x.feed.me && (
                    <button
                      aria-label={tr("Удалить")}
                      onClick={() => {
                        if (confirm(tr("Удалить участника?")))
                          run("manage", { remove: f.id });
                      }}
                    >
                      <X />
                    </button>
                  )}
                </div>
              ))}
              {admin &&
                !room.demo &&
                x.social.data.friends.some(
                  (f) =>
                    f.status === "friend" &&
                    !room.members.some((m) => m.id === f.id),
                ) && <h4>{tr("Добавить участников")}</h4>}
              {room.group &&
                !room.demo &&
                admin &&
                x.social.data.friends
                  .filter(
                    (f) =>
                      f.status === "friend" &&
                      !room.members.some((m) => m.id === f.id),
                  )
                  .map((f) => (
                    <FriendLine
                      key={f.id}
                      f={f}
                      onClick={() => run("manage", { add: f.id })}
                    />
                  ))}
            </div>
          )}
          {room.group && !member && section === 1 && (
            <SharedPhotos room={room} execute={execute} />
          )}
          {(!room.group || (!member && section === 2)) && (
            <>
              <WallpaperButton id={room.id} />
              {room.group && admin && (
                <>
                  <AvatarPicker
                    avatar={room.look?.avatar}
                    save={(avatar) => run("manage", { avatar })}
                  />
                  <textarea
                    rows={3}
                    placeholder={tr("Описание группы")}
                    maxLength={500}
                    value={description}
                    onChange={(e) => Desc(e.target.value)}
                  />
                  <form
                    className="friendCode"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (name.trim())
                        run("manage", { title: name, description });
                    }}
                  >
                    <input
                      value={name}
                      maxLength={60}
                      onChange={(e) => N(e.target.value)}
                    />
                    <button
                      aria-label={tr("Сохранить")}
                      className="round yellow"
                    >
                      <Check />
                    </button>
                  </form>
                  <button
                    className="row"
                    onClick={() => run("manage", { noVoice: !room.noVoice })}
                  >
                    {tr(
                      room.noVoice
                        ? "Включить голосовые в группе"
                        : "Отключить голосовые в группе",
                    )}
                  </button>
                </>
              )}
              {!room.group && (
                <button
                  className="row"
                  onClick={() => run("block", { on: !room.blocked })}
                >
                  {room.blocked ? <LockOpen /> : <Prohibit />}
                  {tr(room.blocked ? "Разблокировать" : "Заблокировать")}
                </button>
              )}
              {(!member || !room.group) && (
                <>
                  <button
                    className="row"
                    onClick={() => run("mute", { on: !room.muted })}
                  >
                    {room.muted ? <Bell /> : <BellSlash />}
                    {tr(
                      room.muted
                        ? "Включить уведомления"
                        : "Отключить уведомления",
                    )}
                  </button>
                  {(!room.group || admin) && (
                    <button
                      className="row redText"
                      onClick={() => {
                        if (
                          confirm(tr("Удалить переписку для всех участников?"))
                        )
                          run("destroy", {});
                      }}
                    >
                      <Trash />
                      {tr(
                        room.group ? "Удалить группу" : "Удалить чат для обоих",
                      )}
                    </button>
                  )}
                </>
              )}
              {room.group && (
                <button
                  className="pill redText"
                  onClick={() => {
                    if (confirm(tr("Выйти из группы?"))) run("leave", {});
                  }}
                >
                  <SignOut />
                  {tr("Выйти из группы")}
                </button>
              )}
            </>
          )}
        </ChatInfo>
      )}
      <Picker
        open={tool === "emoji"}
        x={x}
        pick={(v) => input.current?.insert(v)}
      />
      {["menu", "where"].includes(tool) && (
        <Attach
          first={tool}
          x={x}
          send={send}
          close={() => U("")}
          busy={busy}
        />
      )}
      {room?.canSend && !["menu", "where"].includes(tool) && (
        <form className="messageComposer" onSubmit={submit}>
          {context && (
            <button
              type="button"
              className="quote"
              onClick={() => {
                if (context.edit) T("");
                C(null);
              }}
            >
              <span>
                {tr(context.edit ? "Редактировать" : "Ответить")} ·{" "}
                <Rich value={label(context.m)} />
              </span>
              <X />
            </button>
          )}
          <div>
            {!context?.edit && (
              <button
                type="button"
                className="round"
                aria-label={tr("Вложение")}
                onClick={() => U("menu")}
              >
                <Paperclip />
              </button>
            )}
            <MessageField
              ref={input}
              value={text}
              change={(v) => {
                T(v);
                x.presence.activity(v.trim() ? "typing" : "");
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  matchMedia("(pointer:fine)").matches
                )
                  submit(e);
              }}
            />
            <button
              type="button"
              className="round"
              aria-label={tr("Смайлики")}
              aria-expanded={tool === "emoji"}
              onClick={() => U(tool === "emoji" ? "" : "emoji")}
            >
              <Smiley />
            </button>
            {!text.trim() && !context?.edit && room.canVoice !== false ? (
              <Recorder
                send={send}
                fail={E}
                busy={busy}
                activity={x.presence.activity}
              />
            ) : (
              <button
                className="round yellow"
                disabled={busy || !text.trim()}
                aria-label={tr("Отправить")}
              >
                {context?.edit ? <Check /> : <PaperPlaneRight weight="fill" />}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
export function Chats({ x }) {
  if (x.chatId?.startsWith("demo-"))
    x = { ...x, feed: { ...x.feed, me: "self" } };
  return x.chatId ? <Thread key={x.chatId} x={x} /> : <Inbox x={x} />;
}
