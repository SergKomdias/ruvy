import { drawStyle } from "./styleRenderer";
import React, { useRef, useLayoutEffect } from "react";

export function Jewel({ type, title }) {
  return (
    <i
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={!title}
      className={"gem gem" + type}
    />
  );
}

function Glyphs({ name, type }) {
  const ref = useRef();
  useLayoutEffect(() => drawStyle(ref.current, name, type), [name, type]);
  return <canvas ref={ref} role="img" aria-label={name} />;
}
function splitName(name) {
  const letters = Array.from(name);
  if (letters.length <= 15) return [name];
  const length = Math.ceil(letters.length / Math.ceil(letters.length / 14));
  const lines = [];
  while (letters.length) {
    const space = letters.slice(0, length + 2).lastIndexOf(" ");
    const take =
      letters.length > length && space >= length - 3 ? space + 1 : length;
    lines.push(letters.splice(0, take).join("").trim());
  }
  return lines;
}
export function ArtName({ name, type }) {
  if (!type || !name.trim()) return <span>{name}</span>;
  return (
    <>
      {splitName(name).map((line, i) => (
        <Glyphs key={i} name={line} type={type} />
      ))}
    </>
  );
}

export function ScrollingTitle({ name, type }) {
  const box = useRef();
  useLayoutEffect(() => {
    const frame = box.current,
      track = frame.firstElementChild;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let animation;
    function measure() {
      animation?.cancel();
      const extra = track.offsetWidth - frame.clientWidth;
      if (extra <= 1 || reduce.matches) return;
      const travel = Math.max(1800, extra * 27);
      animation = track.animate(
        [
          { transform: "translateX(0)", offset: 0 },
          { transform: "translateX(0)", offset: 1400 / (travel + 2300) },
          {
            transform: "translateX(" + -extra + "px)",
            offset: 1 - 900 / (travel + 2300),
          },
          { transform: "translateX(" + -extra + "px)" },
        ],
        {
          duration: travel + 2300,
          iterations: Infinity,
          direction: "alternate",
        },
      );
    }
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(track);
    reduce.addEventListener("change", measure);
    return () => {
      animation?.cancel();
      observer.disconnect();
      reduce.removeEventListener("change", measure);
    };
  }, [name, type]);
  return (
    <span className="titleViewport" ref={box} aria-label={name}>
      <span className="titleTrack">
        <ArtName name={name} type={type} />
      </span>
    </span>
  );
}
