import React, { useState, useRef, useLayoutEffect } from "react";
import { Clock, Checks, Check, X, Info } from "@phosphor-icons/react";
import { tr } from "./locale";
import { Reaction } from "./ChatMedia";
import { Identity } from "./Rewards";

function Details({ room, readers, m, status, close, profile }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  const reactions = Object.entries(m.reactions);
  function line(id, icons) {
    const user = room.members.find((p) => p.id === id);
    return (
      <button
        className="receiptUser"
        key={id}
        disabled={!user}
        onClick={() => {
          close();
          profile(id);
        }}
      >
        {user ? (
          <Identity compact name={user.name} look={user.look} />
        ) : (
          tr("Участник")
        )}
        {icons && [icons].flat().map((k) => <Reaction key={k} id={k} />)}
      </button>
    );
  }
  return (
    <dialog
      ref={ref}
      className="receiptDialog"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <header>
        <b>{status || tr("Реакции")}</b>
        <button className="round" aria-label={tr("Закрыть")} onClick={close}>
          <X />
        </button>
      </header>
      {!!reactions.length && (
        <>
          {status && <h4>{tr("Реакции")}</h4>}
          {reactions.map(([id, icons]) => line(id, icons))}
        </>
      )}
      {room.group && (
        <>
          <h4>
            {tr("Прочитали")} · {readers.length}
          </h4>
          {readers.map((p) => line(p.id))}
        </>
      )}
    </dialog>
  );
}
export function MessageStatus({ m, room, owner, profile }) {
  const [show, S] = useState(false);
  const readers = room.members.filter(
    (p) => p.id !== m.sender && p.seen >= m.id,
  );
  const status = owner
    ? tr(
        m.pending
          ? "Отправляется"
          : readers.length
            ? "Прочитано"
            : "Отправлено",
      )
    : "";
  if (!owner && !Object.keys(m.reactions).length && !room.group) return null;
  return (
    <>
      <button
        className="delivery"
        disabled={!!m.pending}
        onClick={() => S(true)}
        aria-label={status || tr("Информация")}
        title={status || tr("Информация")}
      >
        <span key={status}>
          {!owner ? (
            <Info />
          ) : m.pending ? (
            <Clock />
          ) : readers.length ? (
            <Checks weight="bold" />
          ) : (
            <Check weight="bold" />
          )}
        </span>
      </button>
      {show && (
        <Details
          {...{ m, room, readers, status, profile }}
          close={() => S(false)}
        />
      )}
    </>
  );
}
