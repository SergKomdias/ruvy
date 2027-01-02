import { toggleReaction } from "./reactionList.js";
import { get, set } from "idb-keyval";
import { tr } from "./locale";

const ids = ["demo-dm", "demo-group"];
const enabled = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const look = (n) => ({ nick: n, badge: n, ring: n, wall: n });
function seed(id) {
  const group = id === ids[1],
    now = Date.now();
  const anna = { id: "anna", seen: group ? 2 : 3, name: "Анна", look: look(1) },
    max = { id: "max", name: "Макс", look: look(4) };
  const messages = (
    group
      ? [
          { sender: "max", text: tr("Соберёмся в субботу?") },
          {
            sender: "anna",
            poll: {
              question: tr("Куда пойдём?"),
              multi: true,
              options: [
                tr("Золотые ворота"),
                tr("Пейзажная аллея"),
                tr("Подол"),
              ],
            },
            votes: { anna: [0, 1], max: [2] },
          },
        ]
      : [
          {
            sender: "anna",
            text: tr("Привет! Как насчёт прогулки по Подолу?"),
          },
          { sender: "self", text: tr("Давай!"), reactions: { anna: "heart" } },
          { sender: "anna", text: tr("Встретимся у фонтана в 17:00?") },
        ]
  ).map((m, i) => ({
    id: i + 1,
    sent: now - (4 - i) * 60000,
    reactions: {},
    votes: {},
    ...m,
  }));
  return {
    id,
    group,
    title: group ? tr("Выходные в Киеве") : anna.name,
    look: group ? look(3) : anna.look,
    members: [anna, ...(group ? [max] : [])],
    messages,
    canSend: true,
    admin: "anna",
    demo: true,
  };
}
async function load(id) {
  const data = await get(id);
  if (data !== undefined) return data;
  const room = seed(id);
  await set(id, room);
  return room;
}
function ownerStyle(room, look) {
  return room.group ? { ...look, avatar: room.look?.avatar } : room.look;
}
export async function demos(look) {
  if (!enabled) return [];
  return (await Promise.all(ids.map(load)))
    .filter(Boolean)
    .map(({ messages, ...room }) => {
      const last = messages.at(-1);
      return {
        ...room,
        look: ownerStyle(room, look),
        updated: last?.sent || Date.now(),
        last,
      };
    });
}
export async function demoAction(action, p, x) {
  const room = await load(p.id);
  if (room.group) room.admin = "self";
  if (action === "photos")
    return room.messages
      .filter((m) => m.media?.mime === "image/jpeg")
      .reverse()
      .map((m) => m.media);
  if (action === "read")
    return {
      ...room,
      look: ownerStyle(room, x.rewards.look),
      members: [
        ...room.members,
        {
          id: "self",
          name: x.profile.name || tr("Гость"),
          look: x.rewards.look,
        },
      ],
    };
  if (action === "leave" || action === "destroy") return set(p.id, null);
  if (action === "mute") room.muted = p.on;
  if (action === "block") {
    room.blocked = p.on;
    room.canSend = !p.on;
  }
  if (action === "manage") {
    if (Object.hasOwn(p, "avatar")) room.look.avatar = p.avatar;
    if (p.title) room.title = p.title;
    if (p.description !== undefined) room.description = p.description;
    if (p.noVoice !== undefined) {
      room.noVoice = p.noVoice;
      room.canVoice = !p.noVoice;
    }
    if (p.remove) room.members = room.members.filter((m) => m.id !== p.remove);
    if (p.target) {
      const member = room.members.find((m) => m.id === p.target);
      if (p.silenced !== undefined) member.silenced = p.silenced;
      if (p.voiceOff !== undefined) member.noVoice = p.voiceOff;
    }
  }
  const m = room.messages.find((m) => m.id === p.message);
  if (action === "send") {
    const { id, media, ...body } = p;
    room.messages.push({
      ...body,
      id: Date.now(),
      sent: Date.now(),
      sender: "self",
      votes: {},
      reactions: {},
      media: media
        ? { file: media, mime: media.slice(5, media.indexOf(";")) }
        : undefined,
    });
  } else if (action === "delete")
    room.messages = room.messages.filter((v) => v !== m);
  else if (action === "edit") {
    m.text = p.text;
    m.edited = Date.now();
  } else if (action === "close") m.closed = true;
  else if (action === "vote") {
    const v = m.votes.self || [];
    m.votes.self = v.includes(p.choice)
      ? v.filter((i) => i !== p.choice)
      : m.poll?.multi
        ? [...v, p.choice]
        : [p.choice];
  } else if (action === "react") {
    toggleReaction(m.reactions, "self", p.icon);
  }
  await set(p.id, room);
  return { sentId: action === "send" ? room.messages.at(-1).id : undefined };
}
