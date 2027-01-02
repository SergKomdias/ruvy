import { WallpaperButton } from "./Wallpapers";
import { usePresence } from "./Presence";
import { Chats, useUnread } from "./Chats";
import { ChatCircleDots } from "@phosphor-icons/react";
import { Trust } from "./Trust";
import { useRewards, Rewards } from "./Rewards";
import { useFriends, Friends } from "./Friends";
import { Journey, useJourney, VenueTools } from "./Journey";
import { Preview } from "./MapExtras";
import {
  Compass,
  MapTrifold,
  ShieldCheck,
  UsersThree,
  CalendarDots,
} from "@phosphor-icons/react";
import {
  tr,
  preference,
  language,
  selectLanguage,
  languages,
  subscribeLanguage,
  localeSnapshot,
} from "./locale";
import { selectionFor, migratePreferences } from "./preferences";
import { ActivityTree } from "./ActivityTree";
import { learn, topic, record } from "./preferences";
import { useDetails } from "./useDetails";
import {
  catalogue,
  hydrate,
  rank,
  related,
  picture,
  formatPrice,
} from "./catalogue";
import { Routing } from "./Routing";

import { Profile, Welcome, Popular, Sheet } from "./Screens";
import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  List,
  MagnifyingGlass,
  Sparkle,
  DiceFive,
  CaretLeft,
  CaretRight,
  Plus,
  Minus,
  NavigationArrow,
  SlidersHorizontal,
  Baby,
  Lightning,
  Gift,
  Sun,
  Fire,
  Globe,
  User,
  ArrowLeft,
  Heart,
  Clock,
  MapPin,
  Path,
  ArrowUpRight,
  CurrencyCircleDollar,
  Stack,
} from "@phosphor-icons/react";
import "@fontsource-variable/inter";
import City, { home } from "./City";
import {
  cats,
  places,
  groups,
  match,
  start,
  distance,
  directions,
} from "./places";
import credits from "./credits.json";
import "./style.css";
import "./screens.css";
import "./discovery.css";
import "./polish.css";
import "./identity.css";
import "./chats.css";
import { recommended, roll, useAssistant, Assistant } from "./Assistant";
import Prices from "./Prices";
function useLocal(k, init) {
  const [v, set] = useState(() =>
    migratePreferences(
      k,
      JSON.parse(localStorage.getItem(k) ?? "null") ?? init,
    ),
  );
  useEffect(() => localStorage.setItem(k, JSON.stringify(v)), [v]);
  return [v, set];
}
function Rail({ children, bottom = false }) {
  const drag = useRef(null),
    moved = useRef(false);

  const r = useRef(),
    [left, L] = useState(false),
    [right, R] = useState(true);
  function check() {
    let a = r.current;
    L(a.scrollLeft > 2);
    R(a.scrollLeft + a.clientWidth < a.scrollWidth - 2);
  }
  useEffect(() => {
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  return (
    <div className={bottom ? "rail lower" : "rail"}>
      <button
        className="round"
        aria-label={tr(bottom ? "Назад по фильтрам" : "Назад по категориям")}
        onClick={() =>
          r.current.scrollBy({ left: left ? -330 : 10000, behavior: "smooth" })
        }
      >
        <CaretLeft />
      </button>
      <div
        ref={r}
        onPointerDown={(e) => {
          moved.current = false;
          if (e.pointerType === "mouse")
            drag.current = [e.clientX, r.current.scrollLeft];
        }}
        onPointerMove={(e) => {
          if (!drag.current || !e.buttons) return;
          let dx = e.clientX - drag.current[0];
          if (Math.abs(dx) > 5) {
            moved.current = true;
            r.current.setPointerCapture(e.pointerId);
            r.current.scrollLeft = drag.current[1] - dx;
          }
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onClickCapture={(e) => {
          if (moved.current) {
            e.stopPropagation();
            moved.current = false;
          }
        }}

        onScroll={check}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX))
            r.current.scrollLeft += e.deltaY;
        }}
        className={"strip " + (left ? "left " : "") + (right ? "right" : "")}
      >
        {children}
      </div>
      <button
        className="round"
        aria-label={tr(bottom ? "Дальше по фильтрам" : "Дальше по категориям")}
        onClick={() =>
          r.current.scrollBy({ left: right ? 330 : -10000, behavior: "smooth" })
        }
      >
        <CaretRight />
      </button>
    </div>
  );
}
function toggle(arr, x) {
  return arr.includes(x) ? arr.filter((v) => v !== x) : [...arr, x];
}
const quick = [
  ["Фильтры", SlidersHorizontal],
  ["С детьми", Baby],
  ["1 активность", Lightning],
  ["3 активности", Stack],
  ["Бесплатно", Gift],
  ["На улице", Sun],
  ["Для двоих", Heart],
  ["Только избранное", MapPin],
  ["До часа", Clock],
  ["С друзьями", User],
];
const searchWords = [
  /./,
  /поес|ед[ау]|обед|ужин|завтрак|ресторан|перекус/,
  /природ|парк|зелень/,
  /культур|театр|музе|искусств/,
  /спорт|вело|бег/,
  /развле|весел/,
  /коф|кафе/,
  /фото|сним/,
  /архитектур/,
  /гуля|прогул/,
];
function App() {
  React.useSyncExternalStore(subscribeLanguage, localeSnapshot);
  const [theme, T] = useLocal("theme", "Авто"),
    [saved, S] = useLocal("saved", []),
    [profile, P] = useLocal("profile", { name: "", age: "", likes: [] });
  const [sys, Y] = useState(matchMedia("(prefers-color-scheme: dark)").matches),
    dark = theme === "Тёмная" || (theme === "Авто" && sys);
  const [page, setPage] = useState("Мир"),
    [ready, finish] = useLocal("welcome-v2", false);
  const extra = useJourney(ready, open);
  const [group, setGroup] = useState([]),
    [previousCard, setPreviousCard] = useState(null);
  const [route, setRoute] = useState(null),
    [focus, focusOn] = useState(null),
    [nearby, setNearby] = useState(false);
  const [found, setFound] = useState([]),
    [bookmarks, storeFound] = useLocal("osm-saved", []);
  const [history, remember] = useLocal("location-history", []);
  const [choices, saveChoices] = useLocal("tree-choices", {});
  const suggested = React.useMemo(
    () =>
      recommended(
        profile,
        saved,
        [...catalogue, ...bookmarks],
        history,
        choices,
      ),
    [profile, saved, bookmarks, history, choices],
  );
  const order = [
    suggested,
    ...cats
      .slice(1)
      .map((_, i) => i + 1)
      .filter((i) => i !== suggested),
  ];
  const [multi, setMulti] = useState(false);
  const chosenCats = new Set(
    Object.keys(choices)
      .filter((k) => choices[k] === 1)
      .map((k) => Number(k.split("/")[0])),
  );

  const [panel, O] = useState(""),
    [prev, V] = useState(""),
    [cat, C] = useState(suggested),
    [ai, setAI] = useState(false),
    chat = useAssistant(),
    [filters, F] = useState([]),
    [q, Q] = useState(""),
    [geo, G] = useState(null),
    [note, N] = useState(""),
    [count, K] = useState(0),
    [people, H] = useState(1),
    [budget, B] = useState(""),
    [hours, U] = useState(""),
    [origin, A] = useState("start"),
    [tab, D] = useState(""),
    [childAge, J] = useState(""),
    [limit, W] = useState("");
  useEffect(() => {
    if (!ready || page !== "Мир" || route) return;
    const frame = requestAnimationFrame(() =>
      document
        .querySelector(
          '[data-category="' + (cat === suggested ? 0 : cat) + '"]',
        )
        ?.scrollIntoView({
          inline: "center",
          block: "nearest",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        }),
    );
    return () => cancelAnimationFrame(frame);
  }, [cat, ready, page, route, suggested]);
  const api = useRef(),
    timer = useRef();
  function open(p) {
    extra.peek(null);
    setPreviousCard(null);
    if (p) setRoute(null);

    if (["Мир", "Чаты", "Профиль", "Популярное"].includes(p)) {
      setPage(p);
      p = "";
    }

    V("");
    O(p);
  }
  function back() {
    O(prev);
    V("");
  }
  function card(p) {
    extra.peek(null);
    setRoute(null);

    D("");
    focusOn(p);
    if (typeof panel === "string") V(panel);
    else setPreviousCard(panel);
    O(p);
  }
  function toast(msg) {
    N(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => N(""), 3800);
  }
  useEffect(() => {
    let a = matchMedia("(prefers-color-scheme: dark)");
    a.onchange = (e) => Y(e.matches);
    return () => (a.onchange = null);
  }, []);
  function locate(forRoute = false) {
    if (!navigator.geolocation)
      return toast("Геолокация недоступна в этом браузере");
    toast("Определяем местоположение…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        let xy = [coords.longitude, coords.latitude];
        G(xy);
        A("geo");
        N("");
        if (forRoute === true)
          setRoute(
            (old) =>
              old && {
                ...old,
                origin: xy,
                label: "Моя позиция",
                data: null,
                error: false,
              },
          );
        else api.current.easeTo({ center: xy, zoom: 15 });
      },
      () => toast("Нет доступа к геопозиции. Проверьте разрешения браузера."),
      { timeout: 10000, enableHighAccuracy: true },
    );
  }
  function reset() {
    focusOn(null);
    F([]);
    SourceMode("all");
    localStorage.removeItem("placeSource");
    C(suggested);
    setMulti(false);
    B("");
    U("");
    W("");
    K(0);
    H(1);
    J("");
    A("start");
  }
  function flip(f) {
    focusOn(null);
    let next = toggle(filters, f);
    for (const group of [
      ["С детьми", "Без детей"],
      ["На улице", "В помещении"],
      groups[2][1],
      groups[3][1],
      ["Пешком", "На машине"],
      ["С едой", "Без еды"],
    ])
      if (group.includes(f))
        next = next.filter((x) => x === f || !group.includes(x));
    F(next);
    if (!filters.includes(f)) {
      if (f === "Для двоих") H(2);
      if (f === "С детьми" || f === "С друзьями") H(Math.max(2, people));
    } else if (
      ["Для двоих", "С детьми", "С друзьями"].includes(f) &&
      people === 2 &&
      !next.some((t) => ["Для двоих", "С детьми", "С друзьями"].includes(t))
    )
      H(1);
  }
  const has = (x) => filters.includes(x),
    car = has("На машине"),
    returning = has("Вернуться к старту"),
    from =
      origin === "geo" && geo
        ? geo
        : catalogue.find((p) => String(p.id) === origin)?.xy || start;
  const discover = ready;
  const receivePlaces = React.useCallback(
    (items) =>
      setFound((old) => {
        if (!items.length) return old;
        const known = new Map(old.map((v) => [v.id, v]));
        for (const v of items) if (!known.has(v.id)) known.set(v.id, v);
        return known.size === old.length
          ? old
          : [...known.values()].slice(-240);
      }),
    [],
  );
  const [sourceMode, SourceMode] = useState(
    () => localStorage.getItem("placeSource") || "all",
  );
  const combined = React.useMemo(() => {
    const byId = new Map(catalogue.map((p) => [p.id, p]));
    for (const p of extra.hiddenPlaces) byId.set(p.id, hydrate(p));
    for (const p of extra.feed.places)
      byId.set(
        p.id,
        hydrate({
          id: p.id,
          xy: p.xy,
          name: p.title,
          address: p.address,
          category: p.category,
          description: p.text,
          photo: p.photo,
          community: true,
          authorPost: p,
        }),
      );

    for (const v of [...bookmarks, ...found])
      if (!byId.has(v.id)) byId.set(v.id, hydrate(v));
    return [...byId.values()];
  }, [bookmarks, found, extra.feed.places, extra.hiddenPlaces]);
  const byId = React.useMemo(
    () => new Map(combined.map((p) => [String(p.id), p])),
    [combined],
  );
  const learned = React.useMemo(
    () => learn(history, profile.likes, saved, combined),
    [history, profile, saved, combined],
  );
  const hiddenKeys = new Set(
    [
      ...learned.hidden,
      ...Object.keys(choices).filter((key) => choices[key] === -1),
    ].filter((key) => choices[key] !== 1),
  );
  const votes = React.useMemo(
    () => new Map(combined.map((p) => [p.id, selectionFor(p, choices)])),
    [combined, choices],
  );
  const sourced = React.useMemo(
    () =>
      combined.filter(
        (p) =>
          sourceMode === "all" ||
          (sourceMode === "users" ? !!p.community : !p.community),
      ),
    [sourceMode, combined],
  );
  const available = React.useMemo(
    () =>
      sourced.filter(
        (p) =>
          votes.get(p.id) === 1 ||
          (!votes.get(p.id) && !learned.hidden.has(topic(p))),
      ),
    [sourced, learned, votes],
  );
  const allowed = React.useMemo(
    () => new Set(available.map((p) => p.id)),
    [available],
  );
  const interacted = useRef(false);
  useEffect(() => {
    if (!panel || typeof panel !== "object" || !panel.branches) return;
    interacted.current = false;
    let spent = 0,
      start = document.hidden ? null : performance.now();
    function timing() {
      if (start !== null) spent += performance.now() - start;
      start = document.hidden ? null : performance.now();
    }
    document.addEventListener("visibilitychange", timing);
    return () => {
      document.removeEventListener("visibilitychange", timing);
      timing();
      const action = interacted.current;
      remember((old) => record(old, panel, spent / 1000, action));
    };
  }, [panel]);
  const affinities = React.useMemo(() => {
    const a = Array(10).fill(0);
    for (const [id, yes] of Object.entries(extra.swipes)) {
      const p = byId.get(id);
      if (p) a[p.category] += yes ? 2 : -1;
    }
    return a.map((v) => Math.max(-6, Math.min(8, v)));
  }, [extra.swipes, byId]);
  const score = (p) =>
    affinities[p.category] +
    (extra.swipes[p.id] === true ? 7 : extra.swipes[p.id] === false ? -25 : 0) +
    (extra.weather?.precipitation > 0 && !p.outdoor ? 6 : 0) +
    (votes.get(p.id) === 1 ? 12 : 0) +
    (learned.boost.get(topic(p)) || 0) +
    rank(p, profile, from, saved) +
    (has("С детьми") &&
    childAge !== "" &&
    +childAge < 8 &&
    [0, 2, 6].includes(p.id)
      ? 2
      : 0);
  const pool = React.useMemo(
    () =>
      sourced
        .filter((p) => match(p, filters, saved))
        .map((p) => [p, score(p), distance(p.xy, from)])
        .sort((a, b) => (nearby ? a[2] - b[2] : b[1] - a[1]))
        .map((a) => a[0]),
    [
      sourced,
      filters,
      saved,
      profile,
      from,
      childAge,
      nearby,
      learned,
      votes,
      affinities,
      extra.weather,
    ],
  );
  function plan(items) {
    let last = from,
      minutes = 0,
      km = 0,
      cost = 0;
    function leg(xy) {
      const d = distance(last, xy) * 1.3;
      km += d;
      last = xy;
      return Math.ceil(d * (car ? 4 : 13)) + (car && d ? 6 : 0);
    }
    const stops = items.map((p) => {
      let travel = leg(p.xy);
      minutes += travel + p.time;
      cost += p.cost * people;
      return { p, travel };
    });
    const end = returning ? leg(from) : 0;
    minutes += end;
    return {
      stops,
      km,
      cost,
      minutes,
      end,
      ok:
        (!budget || cost <= +budget) &&
        (!hours || minutes <= hours * 60) &&
        (!limit || car || km <= +limit) &&
        (!has("С едой") || items.some((p) => p.tags.includes("еда"))),
    };
  }
  const searchable = React.useMemo(
    () =>
      pool.filter(
        (p) =>
          plan([p]).ok ||
          (count > 1 &&
            (!budget || p.cost * people <= budget) &&
            (!hours || p.time <= hours * 60)),
      ),
    [pool, budget, hours, limit, people, count, from, filters],
  );
  const eligible = React.useMemo(
    () => searchable.filter((p) => allowed.has(p.id)),
    [searchable, allowed],
  );
  const visible = React.useMemo(
    () =>
      eligible.filter((p) =>
        multi ? votes.get(p.id) === 1 : p.categories.includes(cat),
      ),
    [eligible, cat, multi, votes],
  );
  function best() {
    let result;
    function visit(path, rest) {
      if (path.length === count) {
        let t = plan(path),
          value =
            t.minutes * 0.35 +
            t.km * 9 -
            path.reduce((s, p) => s + score(p) * 5, 0) -
            new Set(
              path.map((p) => (p.tags.includes("еда") ? "food" : p.category)),
            ).size *
              26;
        if (t.ok && (!result || result.value > value)) result = { ...t, value };
        return;
      }
      rest.forEach((p) => {
        if (path.some((v) => distance(v.xy, p.xy) < 0.055)) return;
        visit(
          [...path, p],
          rest.filter((x) => x !== p),
        );
      });
    }
    visit(
      [],
      [
        ...new Set([
          ...visible.filter((p) => !p.restricted).slice(0, 18),
          ...visible
            .filter((p) => !p.restricted)
            .sort((a, b) => distance(a.xy, from) - distance(b.xy, from))
            .slice(0, 7),
          ...(has("С едой") ? eligible : visible)
            .filter((p) => !p.restricted && p.tags.includes("еда"))
            .slice(0, 4),
        ]),
      ],
    );
    return result;
  }
  const trip = React.useMemo(
    () => (panel === "Маршрут" && count > 1 ? best() : null),
    [visible, panel, count, filters, people, from],
  );
  const pins = visible;
  function luckyPlace() {
    const options = pins.filter((p) => !p.restricted),
      a = options.length ? options : pins;
    return a[Math.floor(Math.random() * Math.min(35, a.length))];
  }
  const openRoute = (items, back = false, driving = car, source = null) => {
    open("Мир");
    setRoute({
      items,
      source,
      origin: from,
      back,
      car: driving,
      label:
        origin === "geo"
          ? "Моя позиция"
          : catalogue.find((v) => String(v.id) === origin)?.name ||
            "Майдан Независимости",
    });
  };
  const keyword = q.trim().toLowerCase().replaceAll("ё", "е");
  const searchText = (p) =>
    [
      p.name,
      p.uk,
      p.address,
      p.kind,
      tr(p.kind),
      ...p.categories.map((i) => tr(cats[i][0])),
      ...Object.values(p.branches).map(tr),
      p.id === "k5"
        ? "заброшенный театр зеленый театр заброшенный зеленый театр"
        : "",
      p.id === "v332" ? "музей в темноте" : "",
      p.id.startsWith?.("k") ? "дворик дворики необычные скрытые места" : "",
    ]
      .join(" ")
      .toLowerCase()
      .replaceAll("ё", "е");
  const searched = React.useMemo(() => {
    if (!keyword || panel !== "Поиск") return pins;
    const exact = searchable.filter((p) => searchText(p).includes(keyword));
    if (exact.length)
      return exact.sort(
        (a, b) =>
          Number(b.name.toLowerCase() === keyword) -
          Number(a.name.toLowerCase() === keyword),
      );
    const terms = keyword.split(/\s+/);
    return searchable.filter((p) =>
      terms.every(
        (t) =>
          searchText(p).includes(t) ||
          p.description.toLowerCase().includes(t) ||
          p.categories.some((i) => searchWords[i]?.test(t)) ||
          (/дет|ребен/.test(t) && p.tags.includes("дети")) ||
          (/бесплат/.test(t) && p.cost === 0),
      ),
    );
  }, [keyword, pins, panel, searchable, language]);
  const p = useDetails(typeof panel === "object" ? panel : null);
  const [pageSize, showMore] = useState(35);
  useEffect(() => showMore(35), [panel, keyword, nearby]);
  function list(items, reference = null) {
    return items.length ? (
      <>
        {items.slice(0, pageSize).map((v) => (
          <button key={v.id} className="result" onClick={() => card(v)}>
            <img
              loading="lazy"
              src={picture(v)}
              alt={tr(v.photo ? v.name : "Иллюстрация категории")}
            />
            <span>
              {v.name}
              <small>
                {tr(v.kind)} · {v.time}
                {tr(" мин · ")}
                {tr(formatPrice(v, people))}
              </small>
              <small>
                {distance(reference?.xy || from, v.xy).toFixed(1)}
                {tr(" км")} {tr(reference ? "отсюда" : "от старта")}
                {tr(!v.photo ? " · иллюстрация" : "")}
              </small>
            </span>
            <CaretRight />
          </button>
        ))}
        {items.length > pageSize && (
          <button
            className="primary yellow"
            onClick={() => showMore((n) => n + 35)}
          >
            {tr("Показать ещё · ")}
            {Math.min(items.length - pageSize, 35)}
          </button>
        )}
      </>
    ) : (
      <p>
        {tr(
          "Нет подходящих мест. Попробуйте другую категорию или измените фильтры.",
        )}
      </p>
    );
  }
  function action() {
    open(count > 1 ? "Маршрут" : "Подборка");
  }
  function routeLink(items, origin, back) {
    return (
      <button className="yellow pill" onClick={() => openRoute(items, back)}>
        <NavigationArrow weight="fill" />
        {tr("Маршрут")}
      </button>
    );
  }
  function selectionTitle() {
    return (
      <div className="sortRow">
        <button
          className={!nearby ? "yellow" : ""}
          onClick={() => setNearby(false)}
        >
          {tr("Для вас")}
        </button>
        <button
          className={nearby ? "yellow" : ""}
          onClick={() => setNearby(true)}
        >
          {tr("Ближе к старту")}
        </button>
      </div>
    );
  }
  const [chatId, setChatId] = useState(null);
  const [direct, setDirect] = useState(null);
  const unread = useUnread(ready && !!extra.feed.me, page, chatId);
  const inChat = page === "Чаты" && !!chatId;
  function messageFriend(id) {
    setDirect(id);
    setChatId(null);
    open("Чаты");
  }
  const rewards = useRewards({ ...extra, saved, byId });
  const social = useFriends(
    ready && !!extra.feed.me,
    panel,
    rewards.look,
    toast,
    open,
  );
  const presence = usePresence(
    ready && !!social.data.code,
    inChat ? chatId : null,
  );
  const x = {
    presence,
    ...extra,
    profile,
    rewards,
    chatId,
    setChatId,
    direct,
    setDirect,
    messageFriend,
    toast,
    social,
    byId,
    api,
    card,
    open,
    openRoute,
    geo,
    locate,
    cat,
    from,
    people,
    budget,
    hours,
    eligible,
    available,
    saved,
    fromLabel:
      catalogue.find((p) => String(p.id) === origin)?.name ||
      "Майдан Независимости",
  };
  const n =
    filters.length +
    Number(sourceMode !== "all") +
    Number(!!budget) +
    Number(!!hours) +
    Number(!!limit);
  return (
    <main className={dark ? "dark" : ""}>
      {!ready ? (
        <Welcome
          profile={profile}
          done={(v) => {
            P(v);
            C(recommended(v, saved, combined, history));
            finish(true);
          }}
        />
      ) : (
        <>
          {!inChat && (
            <header>
              <button
                className="brand"
                onClick={() => open("Меню")}
                aria-label={tr("Меню")}
              >
                <b>
                  ruvy<i>.</i>
                </b>
                <List />
              </button>
              <div className="search">
                <button
                  className="searchMain"
                  aria-label={tr("Поиск")}
                  onClick={() => {
                    Q("");
                    setAI(false);
                    open("Поиск");
                  }}
                >
                  <MagnifyingGlass />
                  <span>{tr("Куда пойти в Киеве?")}</span>
                </button>
                <button
                  className="openAI"
                  aria-label={tr("Чат с ИИ")}
                  onClick={() => {
                    setAI(true);
                    open("Поиск");
                  }}
                >
                  <Sparkle weight="fill" />
                </button>
              </div>
              <button
                onPointerEnter={roll}
                onFocus={roll}
                className="lucky yellow"
                onClick={() =>
                  pins.length ? card(luckyPlace()) : open("Фильтры")
                }
              >
                <DiceFive weight="fill" />
                {tr("Мне повезёт!")}
              </button>
            </header>
          )}
          <section className="world" hidden={page !== "Мир"}>
            <City
              x={x}
              dark={dark}
              active={
                route
                  ? route.items
                  : focus?.explicit && !pins.some((v) => v.id === focus.id)
                    ? [...pins, focus]
                    : pins
              }
              route={route}
              focus={focus}
              onGroup={(items) => {
                setGroup(items);
                open("Места рядом");
              }}
              onFind={receivePlaces}
              cat={cat}
              likes={profile.likes}
              discover={discover}
              api={api}
              geo={geo}
              select={card}
            />
            {route ? (
              <Routing
                x={x}
                share={() => extra.shareTrip(route)}
                route={route}
                setRoute={setRoute}
                api={api}
                close={() => setRoute(null)}
                locate={locate}
                geo={geo}
                hours={hours}
                limit={limit}
              />
            ) : (
              <>
                <Rail>
                  {[0, ...order].map((i) => {
                    const [name, I, color] = cats[i];
                    const active = multi ? chosenCats.has(i) : cat === i;
                    return (
                      <button
                        key={name}
                        data-category={i}
                        aria-pressed={i ? active : undefined}
                        className={"pill " + (active ? "yellow" : "")}
                        onClick={(e) => {
                          if (!i) {
                            open("Список");
                            return;
                          }
                          focusOn(null);
                          C(i);
                          setMulti(false);
                        }}
                      >
                        <I
                          weight="fill"
                          style={{ color: active ? "" : color }}
                        />
                        {tr(i ? name : "Выбрать")}
                      </button>
                    );
                  })}
                </Rail>
                <div className="journeyLaunch">
                  <button className="pill" onClick={() => extra.go("Открытия")}>
                    <Compass weight="fill" />
                    {tr("Открытия")}
                  </button>
                  <button
                    className="round"
                    aria-label={tr("Слои карты")}
                    onClick={() => extra.go("Слои карты")}
                  >
                    <MapTrifold />
                  </button>
                </div>
                <Preview x={x} />
                <div className="controls">
                  <div>
                    <button
                      aria-label={tr("Приблизить")}
                      onClick={() => api.current.zoomIn()}
                    >
                      <Plus />
                    </button>
                    <button
                      aria-label={tr("Отдалить")}
                      onClick={() => api.current.zoomOut()}
                    >
                      <Minus />
                    </button>
                  </div>
                  <button
                    aria-label={tr("Моё местоположение")}
                    className="round"
                    onClick={locate}
                  >
                    <NavigationArrow style={{ transform: "rotate(45deg)" }} />
                  </button>
                </div>
                {!pins.length && (
                  <button className="empty pill" onClick={reset}>
                    {tr("Нет мест · Сбросить фильтры")}
                  </button>
                )}
              </>
            )}{" "}
          </section>
          {page !== "Мир" && (
            <section
              className={"tabPage fade" + (inChat ? " chatting" : "")}
              key={page}
            >
              {page === "Чаты" ? (
                <Chats x={x} />
              ) : page === "Профиль" ? (
                <Profile
                  x={x}
                  go={extra.go}
                  profile={profile}
                  update={P}
                  saved={saved}
                  open={open}
                />
              ) : (
                <Popular go={extra.go} card={card} items={available} />
              )}
            </section>
          )}
          {!route && !inChat && (
            <footer>
              {page === "Мир" && (
                <Rail bottom>
                  {quick.map(([label, I], i) => (
                    <button
                      key={label}
                      className={
                        "pill " +
                        (has(label) ||
                        (i === 0 && n) ||
                        (i === 2 && count === 1) ||
                        (i === 3 && count === 3)
                          ? "yellow"
                          : "")
                      }
                      onClick={() => {
                        if (!i) open("Фильтры");
                        else if (i === 2 || i === 3) {
                          K(i === 2 ? 1 : 3);
                          open(i === 2 ? "Подборка" : "Маршрут");
                        } else flip(label);
                      }}
                    >
                      <I weight={i === 2 || i === 3 ? "fill" : "bold"} />
                      {tr(label)}
                      {!i && !!n ? " · " + n : ""}
                    </button>
                  ))}
                </Rail>
              )}
              <nav
                className="jellyNav"
                style={{
                  "--tab": ["Популярное", "Мир", "Чаты", "Профиль"].indexOf(
                    page,
                  ),
                }}
              >
                <div className="tabTrack" aria-hidden="true">
                  <div key={page} />
                </div>
                {[
                  ["Популярное", Fire],
                  ["Мир", Globe],
                  ["Чаты", ChatCircleDots],
                  ["Профиль", User],
                ].map(([name, I], i) => (
                  <button
                    key={name}
                    aria-current={page === name ? "page" : undefined}
                    onClick={() => {
                      if (i === 1) {
                        open("Мир");
                        if (page === "Мир") {
                          focusOn(null);
                          api.current.easeTo(
                            extra.layers.flat
                              ? { ...home(), pitch: 0 }
                              : home(),
                          );
                        } else
                          requestAnimationFrame(() => api.current.resize());
                      } else open(name);
                    }}
                  >
                    <I />
                    {tr(name)}
                    {name === "Чаты" && unread > 0 && (
                      <span className="unreadBadge">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </footer>
          )}
          {panel && (
            <Sheet
              key={p?.id ?? panel}
              title={p?.name || tr(panel)}
              close={() => open("")}
            >
              <div className="title">
                <button
                  className="round"
                  aria-label={tr("Назад")}
                  onClick={(e) =>
                    panel === "Отзывы" && extra.target
                      ? O(extra.target)
                      : !p &&
                          extra.parent &&
                          [
                            "Подобрать отдых",
                            "Вместе",
                            "Достижения",
                            "Свайпы",
                            "Слои карты",
                            "Транспорт",
                            "Укрытия",
                            "Сегодня",
                            "Сообщество",
                            "Новая подборка",
                            "План на день",
                            "Отзывы",
                            "Добавить место",
                            "Антискука",
                            "Установить ruvy",
                          ].includes(panel)
                        ? extra.go("Открытия")
                        : previousCard
                          ? (O(previousCard), D(""), setPreviousCard(null))
                          : prev
                            ? back()
                            : e.currentTarget
                                .closest("dialog")
                                .querySelector(".handle")
                                .click()
                  }
                >
                  <ArrowLeft />
                </button>
                <h2>{p?.name || tr(panel)}</h2>
                {p && (
                  <button
                    className="round"
                    aria-label={tr("Избранное")}
                    onClick={() => {
                      interacted.current = true;
                      S(toggle(saved, p.id));
                      if (p.auto && !catalogue.some((v) => v.id === p.id))
                        storeFound(
                          saved.includes(p.id)
                            ? bookmarks.filter((v) => v.id !== p.id)
                            : [
                                ...bookmarks,
                                {
                                  id: p.id,
                                  name: p.name,
                                  xy: p.xy,
                                  category: p.category,
                                  kind: p.kind,
                                  auto: true,
                                  shape: p.shape,
                                },
                              ],
                        );
                    }}
                  >
                    <Heart weight={saved.includes(p.id) ? "fill" : "bold"} />
                  </button>
                )}
              </div>
              {panel === "Друзья" && <Friends x={x} />}
              {panel === "Оформление" && <Rewards x={x} />}
              <Journey x={x} mode={panel} />
              {panel === "Меню" && (
                <>
                  {[
                    ["Открытия", Compass],
                    ["Укрытия", ShieldCheck],
                    ["Профиль", User],
                    ["Избранное", Heart],
                    ["Рекомендации", Sparkle],
                    ["Популярное", Fire],
                    ["Фильтры", SlidersHorizontal],
                    ["Маршрут", Path],
                  ].map(([name, I]) => (
                    <button
                      className="row"
                      key={name}
                      onClick={() => {
                        if (name === "Маршрут" && count < 2) K(3);
                        open(name);
                      }}
                    >
                      <I />
                      {tr(name)}
                      <CaretRight />
                    </button>
                  ))}
                  <h3>{tr("Чаты")}</h3>
                  <WallpaperButton />
                  <h3>{tr("Конфиденциальность")}</h3>
                  <button
                    className="row privacyToggle"
                    role="switch"
                    aria-checked={!!social.data.hidePresence}
                    disabled={
                      social.busy ||
                      typeof social.data.hidePresence !== "boolean"
                    }
                    aria-describedby="presenceHint"
                    onClick={async () => {
                      if (
                        !(await social.send("privacy", {
                          hidden: !social.data.hidePresence,
                        }))
                      )
                        toast(tr("Не удалось сохранить"));
                    }}
                  >
                    {tr("Скрывать статус в сети")}
                    <span aria-hidden="true" />
                  </button>
                  <p id="presenceHint">
                    {tr(
                      "Если скрыть статус, вы и собеседники увидите только примерное время визита. Набор текста и запись голосовых тоже будут скрыты.",
                    )}
                  </p>
                  <h3 id="language-heading">{tr("Язык приложения")}</h3>
                  <div
                    className="wrap languageOptions"
                    role="group"
                    aria-labelledby="language-heading"
                  >
                    {Object.entries(languages).map(([key, label]) => (
                      <button
                        key={key}
                        lang={key === "auto" ? language : key}
                        className={
                          "pill " + (key === preference ? "yellow" : "")
                        }
                        aria-pressed={key === preference}
                        onClick={() => selectLanguage(key)}
                      >
                        {key === "auto" ? tr(label) : label}
                      </button>
                    ))}
                  </div>
                  <h3>{tr("Тема")}</h3>
                  <div className="wrap">
                    {["Авто", "Светлая", "Тёмная"].map((t) => (
                      <button
                        key={t}
                        className={"pill " + (theme === t ? "yellow" : "")}
                        onClick={() => T(t)}
                      >
                        {tr(t)}
                      </button>
                    ))}
                  </div>
                  <p>
                    {tr(
                      "В режиме «Авто» тема меняется вместе с настройками устройства.",
                    )}
                  </p>
                </>
              )}
              {panel === "Места рядом" && (
                <>
                  <p>
                    {tr("В этой части карты найдено мест · ")}
                    {group.length}
                  </p>
                  {list(group)}
                </>
              )}
              {panel === "Рекомендации" && (
                <>
                  <h3>{tr("Только в поиске")}</h3>
                  <p>
                    {tr(
                      "После пяти заинтересовавших вас мест мы скрываем виды досуга, если вы быстро закрыли три разные карточки одного типа. Долгий просмотр или добавление в избранное возвращает их в подборки.",
                    )}
                  </p>
                  {!hiddenKeys.size && (
                    <p>{tr("Скрытых видов досуга пока нет.")}</p>
                  )}
                  {[...hiddenKeys].map((key) => (
                    <button
                      key={key}
                      className="row"
                      onClick={() => {
                        remember((old) => old.filter((x) => x.key !== key));
                        const next = { ...choices };
                        delete next[key];
                        saveChoices(next);
                      }}
                    >
                      {tr(cats[Number(key.split("/")[0])][0])} ·{" "}
                      {tr(key.split("/")[1])}
                      <span style={{ marginLeft: "auto" }}>
                        {tr("Вернуть")}
                      </span>
                    </button>
                  ))}
                  {!!history.length && (
                    <button className="pill" onClick={() => remember([])}>
                      {tr("Сбросить историю просмотров")}
                    </button>
                  )}
                </>
              )}
              {panel === "Список" && (
                <ActivityTree
                  order={order}
                  items={searchable}
                  cat={cat}
                  choose={(i, draft, selection, e) => {
                    focusOn(null);
                    C(i);
                    if (draft) {
                      const hidden = Object.fromEntries(
                        Object.entries(choices).filter(
                          ([, vote]) => vote === -1,
                        ),
                      );
                      saveChoices({ ...hidden, ...draft });
                    }
                    setMulti(selection);
                    e.currentTarget
                      .closest("dialog")
                      .querySelector(".handle")
                      .click();
                  }}
                />
              )}
              {panel === "Поиск" && (
                <>
                  <div className="searchTabs">
                    {["Поиск", "ИИ"].map((t, i) => (
                      <button
                        key={t}
                        aria-pressed={ai === !!i}
                        className={ai === !!i ? "yellow" : ""}
                        onClick={() => setAI(!!i)}
                      >
                        {i ? <Sparkle weight="fill" /> : <MagnifyingGlass />}
                        {tr(t)}
                      </button>
                    ))}
                  </div>
                  {ai ? (
                    <Assistant
                      chat={chat}
                      items={eligible}
                      profile={profile}
                      cat={cat}
                      filters={filters}
                      budget={budget}
                      people={people}
                      hours={hours}
                      card={card}
                    />
                  ) : (
                    <div className="fade">
                      <input
                        autoFocus
                        placeholder={tr("Название, адрес или занятие")}
                        value={q}
                        onChange={(e) => Q(e.target.value)}
                      />
                      <h3>
                        {tr(
                          q
                            ? "Результаты · " + searched.length
                            : "Идеи для прогулки",
                        )}
                      </h3>
                      {selectionTitle()}
                      {list(searched)}
                    </div>
                  )}
                </>
              )}
              {panel === "Подборка" && (
                <>
                  {has("С детьми") && (
                    <p>
                      {tr(
                        "Возрастные ограничения и доступность детских билетов уточняйте перед посещением.",
                      )}
                    </p>
                  )}
                  {selectionTitle()}
                  {list(pins)}
                </>
              )}
              {panel === "Избранное" &&
                (saved.length ? (
                  list(combined.filter((v) => saved.includes(v.id)))
                ) : (
                  <p>
                    {tr(
                      "Нажмите на сердце в карточке места, чтобы сохранить его здесь.",
                    )}
                  </p>
                ))}
              {panel === "Фильтры" && (
                <>
                  <h3>{tr("Источники мест")}</h3>
                  <div className="wrap">
                    {["all", "catalog", "users"].map((v, i) => (
                      <button
                        key={v}
                        className={"pill " + (sourceMode === v ? "yellow" : "")}
                        onClick={() => {
                          SourceMode(v);
                          localStorage.setItem("placeSource", v);
                          focusOn(null);
                        }}
                      >
                        {tr(["Все", "Только каталог", "От пользователей"][i])}
                      </button>
                    ))}
                  </div>
                  <h3>{tr("Сколько остановок?")}</h3>
                  <div className="wrap">
                    {[1, 2, 3].map((i) => (
                      <button
                        key={i}
                        className={
                          "pill " + ((count || 1) === i ? "yellow" : "")
                        }
                        onClick={() => K(i)}
                      >
                        {i} {tr(i === 1 ? "место" : "места")}
                      </button>
                    ))}
                  </div>
                  <h3>{tr("Старт")}</h3>
                  <select
                    value={origin}
                    onChange={(e) =>
                      e.target.value === "geo" && !geo
                        ? locate()
                        : A(e.target.value)
                    }
                  >
                    <option value="start">{tr("Майдан Независимости")}</option>
                    <option value="geo">{tr("Моя геопозиция")}</option>
                    {catalogue
                      .filter((v) => !v.auto || v.guide)
                      .map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                  </select>
                  <div className="grid">
                    {[
                      ["Человек", people, H, 1],
                      ["Бюджет, грн", budget, B, 0],
                      ["Время, ч", hours, U, 0],
                      ["Пешком, км", limit, W, 0],
                    ].map(([label, v, set, min]) => (
                      <label key={label}>
                        {tr(label)}
                        <input
                          type="number"
                          min={min}
                          placeholder={tr("Без лимита")}
                          value={v}
                          onChange={(e) =>
                            set(
                              e.target.value === "" && !min
                                ? ""
                                : Math.max(
                                    min,
                                    min
                                      ? Math.floor(+e.target.value)
                                      : +e.target.value,
                                  ),
                            )
                          }
                        />
                      </label>
                    ))}
                  </div>
                  {groups.map(([name, opts]) => (
                    <React.Fragment key={name}>
                      <h3>{tr(name)}</h3>
                      <div className="wrap">
                        {opts.map((f) => (
                          <button
                            key={f}
                            className={"pill " + (has(f) ? "yellow" : "")}
                            onClick={() => flip(f)}
                          >
                            {tr(f)}
                          </button>
                        ))}
                      </div>
                      {name === "Компания" && has("С детьми") && (
                        <>
                          <input
                            type="number"
                            placeholder={tr("Возраст ребёнка")}
                            value={childAge}
                            onChange={(e) => J(e.target.value)}
                          />
                          <small>
                            {tr(
                              "Возрастные ограничения уточняйте у организатора.",
                            )}
                          </small>
                        </>
                      )}
                    </React.Fragment>
                  ))}
                  <div className="actions">
                    <button className="pill" onClick={reset}>
                      {tr("Сбросить")}
                    </button>
                    <button className="pill yellow" onClick={action}>
                      {tr(
                        count > 1
                          ? "Собрать маршрут"
                          : "Показать места · " + pins.length,
                      )}
                    </button>
                  </div>
                </>
              )}
              {panel === "Маршрут" &&
                (trip ? (
                  <>
                    <h3>
                      {trip.minutes}
                      {tr(" мин · ")}
                      {trip.km.toFixed(1)}
                      {tr(" км ·")}{" "}
                      {tr(trip.cost ? trip.cost + " грн" : "Бесплатно")}
                    </h3>
                    <p>
                      {tr("Оценка для ")}
                      {people}
                      {tr(" чел. с учётом дороги")}{" "}
                      {tr(car ? "на машине" : "пешком")}
                      {tr(". Старт —")}{" "}
                      {tr(
                        origin === "geo"
                          ? "ваша геопозиция"
                          : catalogue.find((v) => String(v.id) === origin)
                              ?.name || "Майдан Независимости",
                      )}
                      .
                    </p>
                    {trip.stops.map(({ p, travel }) => (
                      <React.Fragment key={p.id}>
                        <small>
                          {travel}
                          {tr(" мин в пути")}
                        </small>
                        {list([p])}
                      </React.Fragment>
                    ))}
                    {returning && (
                      <p>
                        {tr("Обратно к старту · ")}
                        {trip.end}
                        {tr(" мин")}
                      </p>
                    )}
                    <p>
                      {tr(
                        "Предварительная оценка. Нажмите «Маршрут», чтобы рассчитать путь по улицам. Сверьте доступ и расписание каждой остановки.",
                      )}
                    </p>
                    {routeLink(
                      trip.stops.map((s) => s.p),
                      from,
                      returning,
                    )}
                  </>
                ) : (
                  <p>
                    {visible.filter((p) => !p.restricted).length < count
                      ? "В выбранной категории и с этими фильтрами недостаточно мест."
                      : "Не удалось уложиться в ограничения маршрута. Проверьте бюджет, время, расстояние и питание."}
                  </p>
                ))}
              {["Маршрут", "Подборка"].includes(panel) && (
                <button className="row" onClick={() => open("Фильтры")}>
                  <SlidersHorizontal />
                  {tr("Изменить фильтры")}
                  <CaretRight />
                </button>
              )}
              {p && (
                <>
                  <div
                    className="wrap detail"
                    onClickCapture={() => {
                      interacted.current = true;
                    }}
                  >
                    {routeLink(
                      [p],
                      origin === "start" ? undefined : from,
                      false,
                    )}
                    {[
                      ["Цены", CurrencyCircleDollar],
                      ["График", Clock],
                    ].map(([x, I]) => (
                      <button
                        key={x}
                        className={"pill " + (tab === x ? "yellow" : "")}
                        onClick={() => D(tab === x ? "" : x)}
                      >
                        <I />
                        {tr(x)}
                      </button>
                    ))}
                  </div>
                  {tab && (
                    <div className="fade" key={tab}>
                      {tab === "Цены" && <Prices p={p} />}
                      <p className="info">
                        {tr(
                          tab === "График"
                            ? p.hours
                            : p.published != null
                              ? "По данным путеводителя — " +
                                formatPrice(p) +
                                " на человека. Перед визитом проверьте тариф на дату посещения."
                              : p.cost
                                ? "Ориентир на человека — " +
                                  p.cost +
                                  " грн. На компанию — " +
                                  p.cost * people +
                                  " грн. Это оценка бюджета, уточните цену в заведении."
                                : "Осмотр без покупки билета. Дополнительные услуги могут оплачиваться отдельно.",
                        )}
                      </p>
                    </div>
                  )}
                  <img
                    className="hero"
                    onError={(e) => {
                      if (!e.currentTarget.src.includes("/illustrations/"))
                        e.currentTarget.src = picture({ ...p, photo: null });
                    }}
                    src={picture(p)}
                    alt={tr(p.photo ? p.name : "Иллюстрация категории")}
                  />
                  {!p.photo && (
                    <small>
                      {tr("Иллюстрация «")}
                      {tr(p.kind)}
                      {tr("». Снимка этого места пока нет.")}
                    </small>
                  )}
                  <h3>
                    {tr(formatPrice(p, people))} · {p.time}
                    {tr(" мин")}
                  </h3>
                  <p>{p.description}</p>
                  {p.hiddenGroup && (
                    <p className="info">
                      {tr(
                        "Ищите детали с улицы. Фото могут быть архивными. Не заходите в закрытые дворы.",
                      )}
                    </p>
                  )}
                  {p.credit && (
                    <small>
                      {p.credit} · IZOLYATSIA ·{" "}
                      <a
                        href="https://creativecommons.org/licenses/by-nc-nd/4.0/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        CC BY-NC-ND 4.0
                      </a>
                    </small>
                  )}
                  {p.authorPost ? (
                    <Trust x={x} post={p.authorPost} place />
                  ) : (
                    p.community && (
                      <small>
                        {tr("Добавлено участником. Данные не проверены.")}
                      </small>
                    )
                  )}
                  <VenueTools x={x} p={p} />
                  <small className="hours">
                    <Clock />
                    {tr(p.hours)}
                  </small>
                  {p.restricted && (
                    <p className="info">
                      {tr(
                        "Доступ ограничен. Эта точка исключена из автоматических маршрутов.",
                      )}
                    </p>
                  )}
                  <button
                    className="row"
                    onClick={() => {
                      setMulti(false);
                      if (!p.categories.includes(cat)) C(p.category);
                      focusOn({ ...p, explicit: true });
                      open("Мир");
                      requestAnimationFrame(() => {
                        api.current.resize();
                        api.current.easeTo({
                          center: p.xy,
                          zoom: 17.6,
                          pitch: extra.layers.flat ? 0 : 42,
                          duration: 720,
                        });
                      });
                    }}
                  >
                    <MapPin />
                    {tr("Показать на карте")}
                    <CaretRight />
                  </button>
                  <a
                    className="row"
                    target="_blank"
                    href={
                      "https://www.google.com/maps/search/?api=1&query=" +
                      p.xy.slice().reverse().join(",")
                    }
                  >
                    <MapPin />
                    {p.address}
                    <ArrowUpRight />
                  </a>
                  {p.mail && (
                    <a className="row" href={"mailto:" + p.mail}>
                      {p.mail}
                      <ArrowUpRight />
                    </a>
                  )}
                  {p.menu && (
                    <a
                      className="row"
                      target="_blank"
                      rel="noreferrer"
                      href={p.menu}
                    >
                      {tr("Меню и цены")}
                      <ArrowUpRight />
                    </a>
                  )}{" "}
                  {p.phone && (
                    <a className="row" href={"tel:" + p.phone}>
                      {p.phone}
                    </a>
                  )}
                  <a
                    className="row"
                    target="_blank"
                    href={
                      p.site ||
                      "https://www.google.com/maps/search/?api=1&query=" +
                        encodeURIComponent(
                          p.name + " " + p.xy.slice().reverse().join(","),
                        )
                    }
                  >
                    {tr(
                      p.site
                        ? "Сайт и информация"
                        : "Информация на Google Картах",
                    )}
                    <ArrowUpRight />
                  </a>
                  {p.source && (
                    <a
                      className="source"
                      href={p.source}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {tr("Источник · ")}
                      {new URL(p.source).hostname}
                    </a>
                  )}
                  <h3>{tr("Куда пойти после")}</h3>
                  {list(related(p, available, profile, saved), p)}
                  {!p.auto && (
                    <a className="source" target="_blank" href={credits[p.id]}>
                      {tr("Фото, автор и лицензия · Wikimedia Commons")}
                    </a>
                  )}
                </>
              )}
            </Sheet>
          )}
          {note && (
            <div key={note} className="toast" role="status">
              {tr(note)}
            </div>
          )}
        </>
      )}{" "}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
