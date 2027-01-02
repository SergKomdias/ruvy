// Carry the draft to its live destination, even as the keyboard or emoji tray closes.
export function moveDraft(bubble, start) {
  const thread = bubble.closest(".thread");
  const text = bubble.querySelector(".msgText");
  if (
    !start.fromDraft ||
    !text ||
    bubble.querySelector(".quote") ||
    bubble.offsetHeight > thread.clientHeight * 0.65
  ) {
    bubble.animate(
      [
        { opacity: 0, transform: "translateY(22px) scale(.95)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 300, easing: "cubic-bezier(.18,.72,.24,1)" },
    );
    return;
  }
  const layer = document.createElement("div");
  layer.className = "sendFlight";
  layer.setAttribute("aria-hidden", "true");
  const final = bubble.cloneNode(true);

  const style = getComputedStyle(bubble);
  final.style.background = "transparent";
  final.style.color = style.color;
  layer.append(final);
  thread.append(layer);
  bubble.style.visibility = "hidden";
  const duration = 420;
  layer.animate(
    [
      { backgroundColor: start.color },
      { backgroundColor: style.backgroundColor, offset: 0.7 },
      { backgroundColor: style.backgroundColor },
    ],
    { duration, fill: "forwards", easing: "ease-in-out" },
  );
  final.querySelector(".msgText").animate(
    [
      { transform: "translate(3px,2px)", color: start.ink },
      { transform: "translate(0,0)", color: style.color },
    ],
    { duration, easing: "ease-in-out" },
  );
  final
    .querySelector(".stamp")
    ?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.56 }, { opacity: 1 }], {
      duration,
    });
  const now = performance.now();
  function frame(time) {
    const t = Math.min(1, Math.max(0, (time - now) / duration));
    if (t === 1 || !bubble.isConnected || !layer.isConnected) {
      layer.remove();
      bubble.style.visibility = "";
      return;
    }
    const end = bubble.getBoundingClientRect(),
      parent = thread.getBoundingClientRect();
    const curve = (u) => u * u * (3 - 2 * u);
    const y = curve(Math.min(1, t * 1.15)),
      x = curve(t);
    const mix = (a, b, p) => a + (b - a) * p;
    const width = mix(start.width, end.width, x),
      height = mix(start.height, end.height, y);
    const left = mix(start.left, end.left, x) - parent.left;
    const top = mix(start.top, end.top, y) - parent.top;
    const settle = Math.sin(Math.PI * t) * Math.sin(2 * Math.PI * t);
    layer.style.width = width + "px";
    layer.style.height = height + "px";
    layer.style.transform =
      "translate3d(" +
      left +
      "px," +
      top +
      "px,0) scale(" +
      (1 - 0.016 * settle) +
      "," +
      (1 - 0.065 * settle) +
      ")";
    layer.style.borderBottomRightRadius = 22 - 17 * x + "px";
    requestAnimationFrame(frame);
  }
  frame(now);
}
