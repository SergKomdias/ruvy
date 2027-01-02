// Drawing engine from the supplied text-styles.html. Render just the equipped material.
export function graphics() {
  // All dimensions use the same coordinate system for the preview and PNG.
  const W = 1440,
    H = 810,
    X = W / 2,
    Y = H / 2,
    TAU = 2 * Math.PI;
  const {
    sin,
    cos,
    abs,
    exp,
    pow,
    max,
    min,
    floor,
    sqrt,
    hypot,
    atan2,
    round,
  } = Math;
  const clamp = (a, l = 0, h = 1) => max(l, min(h, a)),
    mix = (a, b, t) => a + (b - a) * t;
  function smooth(a, b, x) {
    let t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function seed(n) {
    return (a = 0, b = 1) => {
      n = (Math.imul(1664525, n) + 1013904223) >>> 0;
      return a + ((b - a) * n) / 4294967296;
    };
  }
  function canvas(w = W, h = H) {
    if (typeof document === "undefined") return new OffscreenCanvas(w, h);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  const ctx = (c) => c.getContext("2d");
  function field(w, h, willReadFrequently = false) {
    return canvas(w, h).getContext("2d", { willReadFrequently });
  }
  function stops(g, colors) {
    colors.forEach((c, i) =>
      Array.isArray(c)
        ? g.addColorStop(...c)
        : g.addColorStop(i / (colors.length - 1), c),
    );
    return g;
  }
  function grad(g, x, y, u, v, ...colors) {
    return stops(g.createLinearGradient(x, y, u, v), colors);
  }
  function radial(g, x, y, r, ...colors) {
    return stops(g.createRadialGradient(x, y, 0, x, y, r), colors);
  }
  function circle(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  function glow(g, x, y, r, color) {
    circle(g, x, y, r, radial(g, x, y, r, color, color.slice(0, 7) + "00"));
  }
  function fill(g, color) {
    g.fillStyle = color;
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  }
  function shade(g, blur = 0, dx = 0, dy = 0, color = "#0000") {
    g.shadowBlur = blur;
    g.shadowOffsetX = dx;
    g.shadowOffsetY = dy;
    g.shadowColor = color;
  }
  function star(g, x, y, r, alpha = 1, color = "#fff", angle = 0) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(r, r);
    g.globalAlpha *= alpha;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, -1);
    g.bezierCurveTo(0.075, -0.095, 0.095, -0.08, 0.78, 0);
    g.bezierCurveTo(0.095, 0.08, 0.075, 0.095, 0, 1);
    g.bezierCurveTo(-0.075, 0.095, -0.095, 0.08, -0.78, 0);
    g.bezierCurveTo(-0.095, -0.08, -0.075, -0.095, 0, -1);
    g.fill();
    g.restore();
  }
  const grid = (() => {
    let r = seed(70843),
      a = new Float32Array(65536);
    for (let i = 0; i < a.length; i++) a[i] = r(-1, 1);
    return a;
  })();
  function noise(x, y) {
    const u = floor(x),
      v = floor(y),
      o = (v & 255) << 8,
      p = ((v + 1) & 255) << 8,
      j = u & 255,
      k = (u + 1) & 255;
    x -= u;
    y -= v;
    x *= x * (3 - 2 * x);
    y *= y * (3 - 2 * y);
    return mix(
      mix(grid[o + j], grid[o + k], x),
      mix(grid[p + j], grid[p + k], x),
      y,
    );
  }
  // Catmull-Rom splines with continuous tangents. Each interval can switch depth.
  function curve(pts, s) {
    const n = pts.length - 1,
      j = clamp(floor(s), 0, n - 1),
      t = clamp(s - j),
      a = pts[max(0, j - 1)],
      b = pts[j],
      c = pts[j + 1],
      d = pts[min(n, j + 2)];
    function f(k) {
      const i = b[k],
        l = c[k],
        m = 0.5 * (l - a[k]),
        v = 0.5 * (d[k] - i);
      return (
        i + t * (m + t * (3 * (l - i) - 2 * m - v + t * (2 * (i - l) + m + v)))
      );
    }
    return [f(0), f(1)];
  }
  function spline(pts, start = 0, end = pts.length - 1) {
    let path = new Path2D();
    for (let t = 0; t <= Math.ceil((end - start) * 18); t++) {
      const p = curve(pts, min(end, start + t / 18));
      if (!t) path.moveTo(...p);
      else path.lineTo(...p);
    }
    return path;
  }
  function samples(pts, start = 0, end = pts.length - 1) {
    let l = 0,
      all = [],
      last;
    for (let s = start; s < end + 0.02; s += 0.018) {
      let p = curve(pts, min(end, s));
      if (last) l += hypot(p[0] - last[0], p[1] - last[1]);
      all.push([l, s]);
      last = p;
    }
    return {
      length: l,
      at(d) {
        let lo = 0,
          hi = all.length - 1;
        while (hi - lo > 1) {
          let i = (lo + hi) >> 1;
          if (all[i][0] < d) lo = i;
          else hi = i;
        }
        const [a, b] = all[lo],
          [c, e] = all[hi],
          t = mix(b, e, clamp((d - a) / (c - a || 1)));
        const [x, y] = curve(pts, t),
          [x1, y1] = curve(pts, t - 0.01),
          [x2, y2] = curve(pts, t + 0.01);
        return { x, y, a: atan2(y2 - y1, x2 - x1), t };
      },
    };
  }
  // Fit to actual ink bounds, including accents and descenders.
  function lettering(word, material = false) {
    const p = field(W, H, true);
    p.font = "900 260px Forma, Arial, sans-serif";
    p.textBaseline = "alphabetic";
    p.textAlign = "left";
    p.fontKerning = "normal";
    p.letterSpacing = material ? "6px" : "-4px";
    const m = p.measureText(word),
      left = m.actualBoundingBoxLeft,
      right = m.actualBoundingBoxRight;
    const a = m.actualBoundingBoxAscent,
      b = m.actualBoundingBoxDescent;
    const sx = 0.94,
      naturalW = max(1, left + right),
      naturalH = max(1, a + b),
      cap = p.measureText("Н").actualBoundingBoxAscent;
    const z = min(
      (material ? 1070 : 1060) / naturalW / sx,
      254 / naturalH,
      234 / cap,
    );
    const w = naturalW * sx * z,
      h = naturalH * z,
      unit = min(229, max(43, cap * z * 0.55 + h * 0.45));
    p.translate(X, Y);
    p.scale(z * sx, z);
    p.fillStyle = "#fff";
    p.fillText(word, (left - right) / 2, (a - b) / 2);
    p.resetTransform();
    return {
      mask: p.canvas,
      w,
      h,
      u: unit,
      left: X - w / 2,
      right: X + w / 2,
      top: Y - h / 2,
      bottom: Y + h / 2,
    };
  }
  function ivoryType(t) {
    const { mask, w, h, top, bottom, u } = t,
      g = field(W, H),
      m = field(W, H);
    const d = clamp(round(u * 0.044), 2, 10);
    m.drawImage(mask, 0, 0);
    m.globalCompositeOperation = "source-in";
    fill(m, "#282515");
    // A crisp bevel keeps the light face legible on bright backgrounds.
    for (let step = 0; step < 8; step++) {
      const angle = (step * Math.PI) / 4;
      g.drawImage(
        m.canvas,
        Math.cos(angle) * d * 0.68,
        Math.sin(angle) * d * 0.68,
      );
    }
    g.save();
    shade(g, d * 2.3, d * 0.65, d * 2.1, "#10101846");
    g.drawImage(m.canvas, 0, d);
    shade(g, d * 0.8, d * 0.4, d * 0.72, "#07060a60");
    g.drawImage(m.canvas, 0, d);
    g.restore();
    for (let i = d; i > 0; i--) g.drawImage(m.canvas, i * 0.27, i);
    const body = grad(
      m,
      X - w / 2,
      top,
      X + w / 2,
      bottom,
      "#fffef1",
      "#ffe5a3",
      "#ffffff",
      "#fff1c0",
      "#fffef4",
      "#f7d888",
    );
    fill(m, body);
    let refl = grad(
      m,
      0,
      top,
      0,
      bottom,
      "#ffffff0e",
      "#ffffff00",
      "#603a0005",
      "#603a0020",
    );
    m.globalCompositeOperation = "source-atop";
    fill(m, refl);
    g.drawImage(m.canvas, 0, 0);
    // A very fine bevel catches the light along the upper left rims.
    m.globalCompositeOperation = "destination-out";
    m.drawImage(mask, 1.3, 2.2);
    m.globalCompositeOperation = "source-in";
    fill(m, "#ffffff45");
    g.drawImage(m.canvas, 0, 0);
    return g.canvas;
  }

  // Background plates are separate, so a transparent export has no leftover scenery.
  function texture(g, amplitude, rng) {
    const img = g.getImageData(0, 0, W, H),
      data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const c = (rng() + rng() - 1) * amplitude;
      data[i] += c;
      data[i + 1] += c;
      data[i + 2] += c;
    }
    g.putImageData(img, 0, 0);
  }
  function canopy(g) {
    const r = seed(249);
    fill(
      g,
      grad(g, 0, 0, W * 0.9, H, "#dcebc6", "#f4f7e1", "#dfefcc", "#c0dda9"),
    );
    glow(g, W * 0.57, H * 0.42, W * 0.5, "#fcffe5d5");
    const s = field(W, H);
    function frond(x, y, a, size) {
      s.save();
      s.translate(x, y);
      s.rotate(a);
      s.scale(size, size);
      s.fillStyle = "#528138";
      s.strokeStyle = s.fillStyle;
      s.lineWidth = 11;
      s.beginPath();
      s.moveTo(0, 0);
      s.quadraticCurveTo(390, -70, 650, 62);
      s.stroke();
      for (let j = 0; j < 11; j++) {
        let q = j / 11;
        for (const side of [-1, 1]) {
          s.save();
          s.translate(635 * q, -140 * q * (1 - q) + 60 * q * q);
          s.rotate(side * r(0.6, 1.17) + q * 0.47);
          s.scale((1.3 - q * 0.68) * r(0.7, 1.22), side * r(0.75, 1.2));
          s.beginPath();
          s.moveTo(-3, 0);
          s.bezierCurveTo(56, -37, 135, -22, 210, 67);
          s.bezierCurveTo(128, 21, 43, 59, -3, 0);
          s.fill();
          s.restore();
        }
      }
      s.restore();
    }
    frond(-115, -80, 0.47, 0.91);
    frond(W + 280, H + 160, -2.37, 1.07);
    frond(-80, H + 135, -0.82, 0.58);
    frond(W - 25, -169, 2.25, 0.91);
    g.save();
    g.filter = "blur(17px)";
    g.globalAlpha = 0.24;
    g.drawImage(s.canvas, 0, 0);
    g.restore();
    g.save();
    g.filter = "blur(42px)";
    g.globalAlpha = 0.19;
    g.drawImage(s.canvas, -42, 20);
    g.restore();
    glow(g, 330, 131, 530, "#fffede83");
    glow(g, 1300, 625, 500, "#cdea9379");
    texture(g, 5, r);
  }
  function festive(g) {
    const r = seed(6823);
    fill(
      g,
      grad(
        g,
        W * 0.15,
        0,
        W * 0.8,
        H,
        "#d8daef",
        "#f2ecfb",
        "#e9e5f9",
        "#cfd5ef",
      ),
    );
    glow(g, 0, H, 690, "#efaeb875");
    glow(g, W, 0, 640, "#a3c3f68f");
    glow(g, W * 0.68, H * 0.95, 480, "#fbdbf38e");
    glow(g, W * 0.37, 40, 360, "#fffbee91");
    const colors = [
      "#fff5d6",
      "#ffffff",
      "#ffffff",
      "#fff5bf",
      "#fff2e4",
      "#fff",
      "#ffe7f8",
      "#ffc0b6",
      "#d7f5ff",
    ];
    for (let i = 0; i < 96; i++) {
      const x = r(-15, W + 15),
        y = r(-30, H + 30),
        rad = pow(r(), 3.2) * 50 + 3;
      if (x > 140 && x < W - 140 && y > 164 && y < H - 157) continue;
      let col = colors[floor(r(0, colors.length))];
      if (col.length === 4) col = "#ffffff";
      g.globalAlpha = r(0.2, 0.64);
      circle(
        g,
        x,
        y,
        rad,
        radial(
          g,
          x,
          y,
          rad,
          col + "a7",
          [0.65, col + "c7"],
          [0.85, col + "ed"],
          col + "00",
        ),
      );
      glow(g, x, y, rad * 1.8, col + "61");
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 140; i++) {
      let x = r(0, W),
        y = r(0, H),
        s = r(1, 4);
      if (i % 13 === 0) star(g, x, y, r(7, 17), r(0.58, 0.98), "#fff", 0.15);
      else circle(g, x, y, s, "#ffffff9a");
    }
    texture(g, 4, r);
  }
  function shore(g) {
    const r = seed(9981),
      im = g.createImageData(W, H),
      data = im.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const a = x / W,
          b = y / H,
          k = (y * W + x) * 4;
        let n =
          noise(x * 0.009, y * 0.009) * 2 + noise(x * 0.05, y * 0.05) * 1.5;
        let down = b - 0.88 - 0.122 * cos(a * 4.3 - 0.4) + 0.065 * a,
          up = b - 0.048 + 0.106 * sin(a * 5.5 + 1.05);
        let value = 12 * (1 - a) + 9 * (1 - b) + 5 * cos(3 * a + 4 * b) + n;
        if (down < 0) value -= 24 * exp(down * 14);
        else value += 14 * exp(-down * 18) - 7 * down;
        if (up < 0) value -= 14 * exp(up * 19);
        else value += 12 * exp(-up * 13);
        value += (r() + r() - 1) * 13;
        data[k] = 244 + value * 0.48;
        data[k + 1] = 218 + value * 0.96;
        data[k + 2] = 181 + value * 1.23;
        data[k + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 6800; i++) {
      let x = r(0, W),
        y = r(0, H),
        s = 0.45 + pow(r(), 5) * 1.5;
      circle(g, x, y, s, r() > 0.77 ? "#a150142e" : "#ad73331f");
      circle(g, x - 0.2, y - 0.9 * s, s * 0.79, "#ffffea65");
    }
  }
  // A warped cellular pattern gives the background an underwater light field.
  function caustic(x, y) {
    const ix = floor(x),
      iy = floor(y);
    let best = 20,
      second = 20;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        let index = ((ix + a) & 255) + (((iy + b) & 255) << 8);
        let u = ix + a + 0.5 + grid[index] * 0.45 - x,
          v = iy + b + 0.5 + grid[(index + 7919) & 65535] * 0.45 - y;
        let n = u * u + v * v;
        if (n < best) {
          second = best;
          best = n;
        } else if (n < second) second = n;
      }
    return sqrt(second) - sqrt(best);
  }
  function pool(g) {
    const r = seed(28973),
      small = field(W / 2, H / 2),
      im = small.createImageData(W / 2, H / 2),
      data = im.data;
    for (let j = 0; j < H / 2; j++)
      for (let i = 0; i < W / 2; i++) {
        let x = i * 2,
          y = j * 2,
          a = x / W,
          b = y / H,
          k = ((j * W) / 2 + i) * 4;
        let u = x * 0.0068,
          v = y * 0.008;
        let f = noise(u, v),
          z = noise(u + 98, v);
        let ca = caustic(
          u + 0.58 * f + 0.13 * noise(u * 2.6, v * 2.6),
          v + 0.59 * z + 0.14 * noise(u * 2.6 + 19, v * 2.8),
        );
        let edge = clamp(0.24 + 2 * ((a - 0.48) ** 2 + (b - 0.45) ** 2));
        let val =
          (exp(-ca * 19) * 69 + exp(-ca * 3) * 35 - 14) * edge +
          f * 6 +
          z * 8 +
          (1 - b) * 28 +
          (1 - a) * 14;
        val += 22 * exp(-((a - 0.45) ** 2 + (b - 0.45) ** 2) * 7);
        data[k] = 156 + val;
        data[k + 1] = 216 + val * 0.58;
        data[k + 2] = 240 + val * 0.31;
        data[k + 3] = 255;
      }
    small.putImageData(im, 0, 0);
    g.drawImage(small.canvas, 0, 0, W, H);
    g.save();
    g.filter = "blur(5px)";
    g.globalAlpha = 0.71;
    g.drawImage(small.canvas, 0, 0, W, H);
    g.restore();
    glow(g, 640, 268, 680, "#f1fdff87");
    texture(g, 4, r);
  }

  // Painted leaves. Both surfaces are shaded independently along a curved midrib.
  const leaves = [];
  function leafTexture(k) {
    const r = seed(799 + 287 * k),
      g = field(184, 166),
      L = 135,
      B = r(0.305, 0.45),
      arch = r(-0.08, 0.08),
      heart = k % 3 !== 2;
    const palette = [
      ["#243f12", "#509120", "#9ccc31", "#c6e858"],
      ["#133c1e", "#227329", "#67b434", "#b8df4c"],
      ["#263c08", "#578615", "#9fc027", "#dbf763"],
      ["#103b1e", "#186030", "#30922e", "#9bcb35"],
      ["#0b3114", "#2a6520", "#63a326", "#bde54a"],
      ["#1e4918", "#47930c", "#81c819", "#d1f468"],
    ][k % 6];
    const dark = palette[0],
      light = palette[3],
      shape = new Path2D();
    const warp = (x) => 4 * x * (1 - x) * arch;
    g.translate(31, 83);
    g.scale(L, L);
    shape.moveTo(0, 0);
    const sideA = r(0.82, 1.11),
      sideB = r(0.85, 1.12);
    for (let side of [-1, 1]) {
      const b = B * side * (side < 0 ? sideA : sideB),
        a = arch;
      if (side === 1) {
        shape.bezierCurveTo(0.77, -0.04, 0.59, b + a, 0.35, b + a);
        shape.bezierCurveTo(
          0.02,
          b + a - 0.005,
          heart ? -0.23 : -0.02,
          0.1,
          0,
          0,
        );
      } else {
        shape.bezierCurveTo(
          heart ? -0.2 : -0.02,
          -0.15,
          0.05,
          b + a,
          0.3,
          b + a,
        );
        shape.bezierCurveTo(0.62, b + a, 0.72, -0.025, 1, 0);
      }
    }
    g.clip(shape);
    g.fillStyle = grad(
      g,
      -0.04,
      -0.08,
      0.96,
      0.08,
      dark,
      palette[1],
      palette[2],
      palette[1],
    );
    g.fillRect(-0.3, -0.7, 1.45, 1.4);
    const flip = k % 5 === 0 || k % 5 === 1 ? 1 : -1;
    for (const side of [-1, 1]) {
      g.save();
      g.beginPath();
      g.moveTo(-0.4, 0);
      g.lineTo(0, 0);
      g.quadraticCurveTo(0.52, arch * 2, 1, 0);
      g.lineTo(1, 0.6 * side);
      g.lineTo(-0.4, 0.6 * side);
      g.clip();
      g.fillStyle = grad(
        g,
        0,
        arch * 0.55,
        0,
        side * B + arch,
        ...(flip === side
          ? [dark + "91", palette[2] + "91", light + "71", dark + "33"]
          : [dark + "ef", dark + "2d", palette[1] + "55", dark + "99"]),
      );
      g.fillRect(-0.3, -0.7, 1.45, 1.4);
      for (let j = 0; j < 25; j++) {
        let t = j / 26 - 0.035,
          vein = j % 4 === 1;
        let X1 = t + 0.095,
          X2 = t + 0.19,
          X3 = t + 0.32,
          Y1 = warp(t) + 0.04 * side,
          Y2 = warp(t) + 0.12 * side,
          Y3 = arch + side * B * (1.4 - t);
        g.beginPath();
        g.moveTo(t, warp(t));
        g.bezierCurveTo(X1, Y1, X2, Y2, X3, Y3);
        g.strokeStyle = vein ? dark + "5a" : dark + "2b";
        g.lineWidth = vein ? 0.014 : 0.003;
        g.stroke();
        g.save();
        g.translate(0, -0.005 * side);
        g.strokeStyle = vein ? light + "ab" : light + "29";
        g.lineWidth = vein ? 0.009 : 0.003;
        g.stroke();
        g.restore();
      }
      g.restore();
    }
    g.lineWidth = 0.018;
    g.strokeStyle = dark + "55";
    g.stroke(shape);
    g.beginPath();
    g.moveTo(-0.08, 0);
    g.quadraticCurveTo(0.46, arch * 2.06, 0.95, 0);
    g.lineWidth = 0.017;
    g.strokeStyle = light + "bc";
    g.stroke();
    g.lineWidth = 0.006;
    g.strokeStyle = "#feffc79b";
    g.stroke();
    const pixels = g.getImageData(0, 0, 184, 166),
      data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      let v = (r() + r() - 1) * 21;
      data[i] += v;
      data[i + 1] += v;
      data[i + 2] += v;
    }
    g.putImageData(pixels, 0, 0);
    return g.canvas;
  }
  function paintLeaf(g, o, t) {
    let { x, y, a, len, fold, id, phase } = o;
    let sway = (sin(1.5 * t + phase) + 0.45 * sin(2.3 * t + 0.02 * x)) * 0.052;
    g.save();
    g.translate(x, y);
    g.rotate(a + sway);
    g.scale(len / 135, (len / 135) * fold * (1 + 0.026 * sin(1.9 * t + phase)));
    g.drawImage(leaves[id], -31, -83);
    g.restore();
  }
  function stem(g, path, width, dim = false) {
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = dim ? "#20370d" : "#1d3c0c";
    g.lineWidth = width;
    g.stroke(path);
    g.translate(-width * 0.06, -width * 0.105);
    g.lineWidth = width * 0.69;
    g.strokeStyle = dim ? "#446d20" : "#56851b";
    g.stroke(path);
    g.translate(-width * 0.04, -width * 0.09);
    g.strokeStyle = dim ? "#668435" : "#8eba37";
    g.lineWidth = width * 0.34;
    g.stroke(path);
    g.translate(0, -width * 0.04);
    g.strokeStyle = "#dde979b0";
    g.lineWidth = width * 0.115;
    g.stroke(path);
    g.restore();
  }
  function vineScene(p, txt, type) {
    if (!leaves.length)
      for (let i = 0; i < 18; i++) leaves.push(leafTexture(i));
    const { u, h, w, left, right } = txt,
      r = seed(83427),
      back = field(W, H),
      front = field(W, H),
      moving = [];
    function leaf(g, x, y, a, len, vary = 1) {
      len *= 1.24;
      const o = {
        x,
        y,
        a,
        len,
        fold: r(0.81, 1.15) * vary,
        id: floor(r(0, leaves.length)),
        phase: r(0, 6.28),
      };
      if (g === front && len > u * 0.135 && r() > 0.37) moving.push(o);
      else paintLeaf(g, o, 0);
    }
    function tendril(g, x, y, a, size, side) {
      const path = new Path2D();
      path.moveTo(0, 0);
      path.bezierCurveTo(0.09, -0.15, 0.48, -0.19, 0.74, -0.03);
      path.bezierCurveTo(1.28, 0.36, 1.08, 0.79, 0.72, 0.71);
      path.bezierCurveTo(0.39, 0.62, 0.61, 0.24, 0.86, 0.42);
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.scale(size, side * size);
      stem(g, path, 0.045);
      g.restore();
    }
    // Branch tips bend out past the silhouette. Each petiole has a different angle.
    function branch(g, x, y, a, size, count, bend, large = 1) {
      let pts = [];
      for (let j = 0; j <= 6; j++) {
        let t = j / 6,
          dx = size * t,
          dy = bend * size * t * t;
        pts.push([
          x + cos(a) * dx - sin(a) * dy,
          y + sin(a) * dx + cos(a) * dy,
        ]);
      }
      stem(g, spline(pts), u * 0.018);
      for (let j = 0; j < count; j++) {
        let t = (j + r(0.35, 0.8)) / count,
          [bx, by] = curve(pts, t * 6),
          side = j % 2 === 0 ? 1 : -1;
        let dir = a + Math.atan(bend * 2 * t) + side * r(0.62, 1.53);
        const f = r(0.125, 0.288) * u * large * (1 - 0.32 * t);
        leaf(g, bx, by, dir, f);
      }
      leaf(
        g,
        ...pts[pts.length - 1],
        a + Math.atan(bend * 2),
        r(0.17, 0.28) * u * large,
      );
    }
    const n = max(1, round(w / (u * 1.87))),
      cell = w / n;
    // The main vine rises in front and dips behind the next group of letters.
    let prev = [left - u * 0.065, Y + h * 0.5 + u * 0.026];
    for (let j = 0; j < n; j++) {
      const x = left + j * cell,
        sign = j % 3;
      let peak = [
        x + cell * [0.46, 0.59, 0.51][sign],
        Y - h * 0.5 - u * [0.052, 0.105, 0.036][sign],
      ];
      let next = [
        x + cell - (j === n - 1 ? -0.055 : 0.02) * u,
        Y + h * 0.5 + u * [0.035, 0.073, 0.028][sign],
      ];
      const high = sign === 1;
      const pts = [
        prev,
        [x + cell * 0.037, Y + h * (high ? 0.38 : 0.29)],
        [x + cell * (high ? 0.33 : 0.238), Y + h * (high ? 0.085 : -0.12)],
        [peak[0] - cell * 0.118, Y - h * 0.4],
        peak,
        [peak[0] + cell * 0.118, Y - h * 0.42],
        [x + cell * 0.77, Y + h * 0.164],
        [x + cell * 0.857, Y + h * 0.447],
        next,
      ];
      const iFront = spline(pts, 0, 4.11),
        iBack = spline(pts, 4, 8);
      stem(back, iBack, u * 0.04, true);
      stem(front, iFront, u * r(0.035, 0.051));
      let line = samples(pts, 0, 4),
        full = line.length;
      for (let k = 0; k < 8; k++) {
        let f = (k + r(0.24, 0.74)) / 8,
          loc = line.at(full * f),
          isOuter = f < 0.23 || f > 0.71;
        let dir = loc.a + (k % 2 ? -1 : 1) * r(0.62, 1.42);
        let L = u * (isOuter ? r(0.153, 0.25) : r(0.091, 0.16));
        leaf(front, loc.x, loc.y, dir, L);
        if (isOuter && r() > 0.37)
          leaf(front, loc.x, loc.y, loc.a - (dir - loc.a) * 0.66, L * 0.82);
      }
      // Small twin stems wind around the main stalk.
      const path = new Path2D();
      for (let i = 0; i <= 58; i++) {
        let { x: sx, y: sy, a } = line.at((full * i) / 58),
          o = sin((i / 58) * TAU * 2.2) * u * 0.041;
        path[i ? "lineTo" : "moveTo"](sx - o * sin(a), sy + o * cos(a));
      }
      stem(front, path, u * 0.013);
      const base = curve(pts, 3.62),
        tip = curve(pts, 4.23);
      branch(
        back,
        ...base,
        -2.76 + r(-0.35, 0.21),
        min(u * 0.57, cell * 0.37),
        5,
        r(-0.5, 0.51),
        1.09,
      );
      branch(
        front,
        ...tip,
        r(-0.53, 0.08),
        min(u * 0.36, cell * 0.21),
        3,
        0.31,
      );
      branch(
        back,
        ...curve(pts, 7.36),
        [2.94, 2.13, 2.79][sign],
        u * r(0.325, 0.53),
        5,
        [0.42, -0.42, 0.14][sign],
      );
      if (j < n - 1) {
        branch(
          front,
          ...next,
          r(0.08, 0.41),
          u * r(0.27, 0.47),
          3,
          -0.28,
          0.89,
        );
        tendril(
          front,
          next[0] + 0.085 * u,
          next[1] + u * 0.015,
          sign === 0 ? 0.71 : 1.49,
          u * (sign === 0 ? 0.31 : 0.22),
          sign === 0 ? 1 : -1,
        );
      }
      if (j % 3 === 0) tendril(front, ...peak, -0.99, u * 0.265, 1);
      else if (j % 3 === 1) tendril(back, ...tip, -2.66, u * 0.35, 1);
      if (j > 0 || n === 1) {
        const [sx, sy] = curve(pts, 1.4);
        branch(back, sx, sy, r(-2.2, -1.4), u * 0.77, 6, r(-0.29, 0.33), 0.83);
      }
      prev = next;
    }
    // Two lighter trailing shoots curl around the ends.
    const overhang = min(1, (W - w - 12) / (2 * u * 0.91));
    for (const side of [-1, 1]) {
      const x = side < 0 ? left : right,
        sy = side < 0 ? 1 : -1;
      const q = (i, j) => [x + side * i * u * overhang, Y + sy * j * h];
      const trail = [
        q(-0.62, 0.32),
        q(-0.19, 0.59),
        q(0.09, 0.52),
        q(0.28, 0.31),
        q(0.25, 0.015),
        q(0.083, -0.21),
        q(-0.108, -0.39),
        q(-0.33, -0.54),
        q(-0.54, -0.515),
      ];
      stem(back, spline(trail, 0, 3.75), u * 0.035, true);
      leaf(back, ...trail[0], side < 0 ? -0.99 : 2.2, u * 0.21);
      stem(front, spline(trail, 3.74, 8), u * 0.034);
      let line = samples(trail);
      for (let k = 0; k < 13; k++) {
        let f = (k + r(0.18, 0.7)) / 13,
          loc = line.at(line.length * f),
          dir = loc.a + (k % 2 ? -1 : 1) * r(0.47, 1.42);
        leaf(
          loc.t > 3.6 ? front : back,
          loc.x,
          loc.y,
          dir,
          u * (loc.t > 5.4 ? r(0.08, 0.18) : r(0.147, 0.295)),
        );
      }
      let ang = side < 0 ? -2.42 : 0.71;
      branch(
        front,
        ...q(0.236, 0.175),
        ang,
        u * 0.33 * overhang,
        4,
        side * 0.22,
        1.19,
      );
      branch(
        back,
        ...q(0.014, -0.22),
        side < 0 ? -1.98 : 1.21,
        u * 0.38,
        3,
        r(-0.45, 0.44),
        0.85,
      );
      tendril(
        front,
        ...q(0.2, -0.058),
        side < 0 ? -2.33 : 0.69,
        u * 0.4 * overhang,
        1,
      );
      branch(
        back,
        ...q(-0.17, -0.46),
        side < 0 ? -3.23 : -0.33,
        u * 0.37 * overhang,
        3,
        0.51,
        1.02,
      );
    }
    // A short, counter-wound shoot climbs round every other stem.
    for (let j = 0; j < n; j++) {
      if (j % 3 === 2) continue;
      const px = left + cell * (j + (j % 2 ? 0.615 : 0.69));
      const at = (a, b) => [px + a * u, Y + b * h];
      const q = [
        at(-0.006, 0.29),
        at(-0.045, 0.489),
        at(0.078, 0.55),
        at(0.293, 0.38),
        at(0.39, 0.07),
        at(0.328, -0.188),
      ];
      stem(back, spline(q, 0, 1.71), u * 0.03, true);
      stem(front, spline(q, 1.7, 4), u * 0.028);
      stem(back, spline(q, 4, 5), u * 0.025, true);
      branch(
        front,
        ...q[2],
        j % 2 ? 0.27 : 0.13,
        u * 0.25,
        3,
        j % 2 ? 0.22 : -0.35,
        0.84,
      );
      leaf(front, ...q[3], -0.22, u * 0.171);
      leaf(front, ...q[3], -1.63, u * 0.108);
      leaf(front, ...q[4], -0.93, u * 0.16);
    }
    const g = p.base;
    shade(g, 13, 6, 12, "#20340d3d");
    g.drawImage(back.canvas, 0, 0);
    shade(g);
    g.drawImage(type, 0, 0);
    shade(g, 6, 3, 6, "#081c0470");
    g.drawImage(front.canvas, 0, 0);
    shade(g);
    // Sweep a soft shadow under the moving leaves without blurring the lettering.
    const shadows = field(W, H);
    for (const l of moving) paintLeaf(shadows, l, 0);
    shadows.globalCompositeOperation = "source-in";
    fill(shadows, "#12190363");
    g.save();
    g.filter = "blur(4px)";
    g.drawImage(shadows.canvas, 3, 5);
    g.restore();
    return moving;
  }
  function animateVines(out, moving) {
    if (!leaves.length)
      for (let i = 0; i < 18; i++) leaves.push(leafTexture(i));
    return (t) => {
      out.clearRect(0, 0, W, H);
      for (const l of moving) paintLeaf(out, l, t);
    };
  }

  // Glass Christmas bulbs with ribbed sockets, coloured halos and a hot filament.
  const bulbColors = [
    ["#ff2346", "#f30928", "#ff9b6e", "#fff5be"],
    ["#ffb700", "#e57c03", "#ffdf2f", "#ffffce"],
    ["#03d38e", "#00985a", "#46ff95", "#e7ffe0"],
    ["#238aff", "#1656f0", "#28d3ff", "#ebfeff"],
    ["#ff57c5", "#f51686", "#ff98e2", "#fff1fa"],
    ["#ff692d", "#fa3e10", "#ffbd42", "#fff9bd"],
  ];
  function wire(g, path, t) {
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "#06090b";
    g.lineWidth = t;
    g.stroke(path);
    g.translate(0, -t * 0.12);
    g.lineWidth = t * 0.62;
    g.strokeStyle = "#243335";
    g.stroke(path);
    g.translate(0, -t * 0.09);
    g.lineWidth = t * 0.16;
    g.strokeStyle = "#8b928c";
    g.stroke(path);
    g.restore();
  }
  function lamp(g, bulb) {
    const { x, y, a, size, ink } = bulb,
      [main, edge, soft, white] = ink;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(size, size);
    g.lineWidth = 0.105;
    g.strokeStyle = "#0b1516";
    g.beginPath();
    g.moveTo(-0.05, 0);
    g.lineTo(-0.05, 0.27);
    g.moveTo(0.055, 0);
    g.lineTo(0.055, 0.29);
    g.stroke();
    g.fillStyle = grad(
      g,
      -0.234,
      0,
      0.234,
      0,
      "#050b10",
      "#53605f",
      "#192723",
      "#071611",
      "#232623",
    );
    g.beginPath();
    g.roundRect(-0.217, 0.078, 0.434, 0.355, 0.08);
    g.fill();
    for (let i = 0; i < 3; i++) {
      let yy = 0.182 + i * 0.095;
      g.fillStyle = grad(
        g,
        -0.257,
        0,
        0.257,
        0,
        "#081710",
        i === 2 ? "#b7b393" : "#617068",
        "#192019",
        "#0b1511",
      );
      g.beginPath();
      g.roundRect(-0.243, yy, 0.486, 0.081, 0.04);
      g.fill();
    }
    const glass = new Path2D(
      "M-.189 .414 Q-.21 .501 -.261 .573 C-.446 .864 -.237 1.5 0 1.53 C.237 1.5 .446 .864 .261 .573 Q.21 .501 .189 .414Z",
    );
    g.fillStyle = grad(g, 0, 0.414, 0, 1.53, edge, main, soft, main);
    g.fill(glass);
    g.save();
    g.clip(glass);
    g.fillStyle = radial(g, -0.085, 1.08, 0.62, white, soft, main, edge);
    g.fillRect(-0.42, 0.4, 0.84, 1.2);
    g.fillStyle = grad(
      g,
      -0.37,
      0,
      0.37,
      0,
      edge + "ac",
      "#ffffff3b",
      "#ffffff13",
      main + "8a",
      edge + "af",
    );
    g.fillRect(-0.42, 0.4, 0.84, 1.2);
    g.restore();
    g.lineWidth = 0.019;
    g.strokeStyle = main;
    g.stroke(glass);
    g.fillStyle = grad(g, 0, 0.52, 0, 1.49, "#ffffff15", white, white + "27");
    g.beginPath();
    g.ellipse(-0.037, 1.034, 0.142, 0.362, 0.08, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(-0.148, 0.592);
    g.quadraticCurveTo(-0.276, 0.759, -0.213, 0.98);
    g.lineCap = "round";
    g.lineWidth = 0.052;
    g.strokeStyle = "#ffffffe3";
    g.stroke();
    circle(g, 0.17, 0.71, 0.043, "#fff9");
    g.restore();
  }
  function garlandScene(p, txt, type) {
    const { u, h, w, left, right } = txt,
      r = seed(471);
    const back = field(W, H),
      front = field(W, H),
      items = [],
      behind = [];
    let num = 0;
    const seq = [
      0, 1, 3, 2, 0, 1, 4, 3, 5, 2, 1, 0, 3, 1, 2, 4, 0, 3, 5, 2, 0, 1, 3, 4, 2,
      5, 3, 0,
    ];
    function strand(points, fronts, spacing, scale = 1, offset = 0) {
      for (let i = 0; i < points.length - 1; i++) {
        const target = fronts(i + 0.5) ? front : back;
        wire(target, spline(points, i, i + 1.005), u * 0.033 * scale);
      }
      const guide = samples(points);
      let m = max(2, round((guide.length - offset) / (spacing * u)));
      for (let i = 0; i < m; i++) {
        let s = guide.at(
          offset + ((guide.length - offset) * (i + r(0.42, 0.64))) / m,
        );
        let isFront = fronts(s.t),
          dir = i % 2 === 0 ? 1 : -1;
        if (abs(s.y - Y) > 0.415 * h)
          dir = Math.sign(s.y - Y) * Math.sign(cos(s.a) || 1);
        let a = s.a + (dir < 0 ? Math.PI : 0) + r(-0.48, 0.48);
        if (i % 4 === 2 && abs(s.y - Y) < 0.43 * h) a = r(-0.8, 0.8);
        let size = r(0.161, 0.188) * u * scale;
        let item = {
          ...s,
          a,
          size,
          ink: bulbColors[seq[num++ % seq.length]],
          phase: r(0, TAU),
        };
        item.tx = s.x - size * sin(a) * 1.025;
        item.ty = s.y + size * cos(a) * 1.025;
        if (
          items
            .concat(behind)
            .some(
              (o) => hypot(o.tx - item.tx, o.ty - item.ty) < u * 0.193 * scale,
            )
        )
          continue;
        (isFront ? items : behind).push(item);
      }
    }
    const n = max(1, round(w / u / 1.93)),
      dx = w / n;
    let pts = [
      [left - 0.65 * u, Y + h * 0.17],
      [left - 0.48 * u, Y + h * 0.26],
      [left - 0.24 * u, Y - 0.026 * h],
      [left + 0.018 * u, Y - 0.44 * h],
    ];
    let zones = [0, 1, 2];
    for (let i = 0; i < n; i++) {
      let x = left + dx * i,
        end = i === n - 1;
      let j = pts.length;
      const high = i % 2 === 0;
      pts.push(
        [x + dx * 0.17, Y - (i === 1 ? 0.602 : 0.535) * h - u * 0.025],
        [x + dx * 0.28, Y - h * (high ? 0.28 : 0.38)],
        [x + dx * 0.47, Y + h * (high ? 0.22 : 0.27)],
        [x + dx * 0.66, Y + h * (i === 1 ? 0.607 : 0.526) + u * 0.024],
        [x + dx * 0.82, Y + h * 0.31],
        [x + dx * 0.94, Y - h * (end ? 0.25 : 0.34)],
      );
      if (i === 0) zones.push(j - 1);
      zones.push(j, j + 1, j + 2);
    }
    pts.push(
      [right + 0.075 * u, Y - h * 0.57],
      [right + 0.29 * u, Y - 0.4 * h],
      [right + 0.3 * u, Y - 0.23 * h],
      [right + 0.131 * u, Y + 0.06 * h],
      [right + 0.258 * u, Y + 0.31 * h],
      [right + 0.61 * u, Y + 0.19 * h],
    );
    const z = pts.length;
    zones.push(z - 6, z - 5, z - 4, z - 3, z - 2);
    // Depth changes only at the top and bottom, outside the solid ink.

    strand(pts, (t) => zones.includes(floor(t)), 0.355);
    // Extra turns wrap around the first and last letters.
    const c = min(u, w * 0.53);
    strand(
      [
        pts[2],
        [left - 0.28 * c, Y + 0.36 * h],
        [left + 0.029 * c, Y + 0.578 * h],
        [left + 0.41 * c, Y + 0.49 * h],
        [left + 0.98 * c, Y - 0.22 * h],
        [left + 1.35 * c, Y - 0.53 * h],
        [left + 1.8 * c, Y - 0.25 * h],
        curve(pts, min(11, z - 1)),
      ],
      (t) => t < 2,
      0.395,
      0.9,
      0.072 * u,
    );
    if (w / u > 2.75) {
      strand(
        [
          pts[z - 4],
          [right - 0.104 * c, Y - 0.107 * h],
          [right - 0.37 * c, Y + 0.296 * h],
          [right - 0.56 * c, Y + 0.571 * h],
          [right - 1.04 * c, Y + 0.603 * h],
          [right - 1.64 * c, Y + 0.016 * h],
          pts[z - 12],
        ],
        (t) => t >= 3 && t < 6,
        0.406,
        0.91,
        0.066 * u,
      );
    }
    for (const b of behind) {
      glow(back, b.tx, b.ty, b.size * 1.68, b.ink[0] + "42");
      lamp(back, b);
    }
    const g = p.base;
    shade(g, 9, 3, 8, "#1e193448");
    g.drawImage(back.canvas, 0, 0);
    shade(g);
    g.drawImage(type, 0, 0);
    for (const b of items) {
      glow(g, b.tx, b.ty, b.size * 1.87, b.ink[0] + "45");
      glow(g, b.tx, b.ty, b.size * 0.98, b.ink[0] + "85");
    }
    for (const b of items) lamp(front, b);
    shade(g, 5, 2, 5, "#100b204c");
    g.drawImage(front.canvas, 0, 0);
    shade(g);
    return {
      frontCount: items.length,
      lamps: items.concat(
        behind.filter(
          (b) =>
            b.ty < txt.top - u * 0.05 ||
            b.ty > txt.bottom + u * 0.05 ||
            b.tx < left - u * 0.05 ||
            b.tx > right + u * 0.05,
        ),
      ),
    };
  }
  function animateLights(fx, { lamps }) {
    const sprites = bulbColors.map((c) => {
      let s = field(184, 184);
      circle(
        s,
        92,
        92,
        92,
        radial(
          s,
          92,
          92,
          92,
          c[3],
          [0.103, c[2] + "e6"],
          [0.21, c[0] + "bc"],
          [0.42, c[0] + "59"],
          [0.72, c[0] + "27"],
          c[0] + "00",
        ),
      );
      return s.canvas;
    });

    return (t) => {
      fx.clearRect(0, 0, W, H);
      let j = 0;
      for (const b of lamps) {
        j++;
        let a =
          0.52 +
          0.33 * sin(3 * t + b.phase) +
          0.15 * cos(5.18 * t + b.phase * 0.2);
        let sz = b.size * (1.58 + a * 0.86);
        fx.globalAlpha = 0.31 + 0.6 * a;
        fx.drawImage(
          sprites[bulbColors.findIndex((c) => c[0] === b.ink[0])],
          b.tx - sz,
          b.ty - sz,
          sz * 2,
          sz * 2,
        );
        fx.globalAlpha = 1;
        fx.save();
        fx.translate(b.tx, b.ty);
        fx.rotate(b.a);
        fx.fillStyle = "#ffffee";
        fx.globalAlpha = 0.63 + 0.37 * a;
        fx.beginPath();
        fx.ellipse(
          -b.size * 0.025,
          0,
          b.size * (0.109 + 0.07 * a),
          b.size * (0.24 + 0.08 * a),
          0,
          0,
          TAU,
        );
        fx.fill();
        fx.restore();
        if (j % 4 === 1)
          star(
            fx,
            b.tx,
            b.ty,
            b.size * (0.55 + a * 0.62),
            a * 0.8,
            "#fffdf2",
            0.16,
          );
      }
    };
  }

  // Signed distance in pixels from the actual typed outline. Sand and water share
  // this geometry, then use different height profiles, light and surface detail.
  function distanceField(t) {
    const pad = Math.ceil(t.u * 0.57 + 9);
    const x0 = max(0, floor(t.left - pad)),
      y0 = max(0, floor(t.top - pad));
    const w = W - 2 * x0,
      h = H - 2 * y0,
      src = ctx(t.mask).getImageData(x0, y0, w, h).data;
    const n = w * h,
      d = new Float32Array(n);
    d.fill(1e4);
    for (let i = w + 1; i < n - w - 1; i++) {
      let j = i * 4 + 3,
        v = src[j];
      if (v > 0 && v < 255) d[i] = abs(v / 255 - 0.5);
      else if (
        v !== src[j - 4] ||
        v !== src[j + 4] ||
        v !== src[j - 4 * w] ||
        v !== src[j + 4 * w]
      )
        d[i] = 0.5;
    }
    for (let i = w + 1; i < n - w - 1; i++)
      d[i] = min(
        d[i],
        1 + min(d[i - w], d[i - 1]),
        1.41421 + min(d[i - w - 1], d[i - w + 1]),
      );
    for (let i = n - w - 2; i >= w + 1; i--)
      d[i] = min(
        d[i],
        1 + min(d[i + w], d[i + 1]),
        1.41421 + min(d[i + w - 1], d[i + w + 1]),
      );
    for (let i = 0; i < n; i++)
      d[i] = min(d[i], pad) * (src[4 * i + 3] > 127 ? 1 : -1);
    return { x0, y0, w, h, n, d };
  }
  function boxBlur(d, w, h, r, passes = 1) {
    const tmp = new Float32Array(d.length),
      a = d.slice(),
      diam = 2 * r + 1;
    for (let k = 0; k < passes; k++) {
      for (let j = 0; j < h; j++) {
        let v = 0,
          start = j * w;
        for (let i = -r; i < r; i++) v += a[start + max(0, i)];
        for (let i = 0; i < w; i++) {
          v += a[start + min(w - 1, i + r)];
          tmp[start + i] = v / diam;
          v -= a[start + max(0, i - r)];
        }
      }
      for (let i = 0; i < w; i++) {
        let v = 0;
        for (let j = -r; j < r; j++) v += tmp[i + max(0, j) * w];
        for (let j = 0; j < h; j++) {
          v += tmp[i + min(h - 1, j + r) * w];
          a[i + j * w] = v / diam;
          v -= tmp[i + max(0, j - r) * w];
        }
      }
    }
    return a;
  }
  function sandScene(p, t, geo) {
    const { w, h, n, d, x0, y0 } = geo,
      { u, left, right } = t,
      scale = u / 190;
    const g = p.base,
      r = seed(45);
    const rough = new Float32Array(n),
      height = new Float32Array(n);
    const face = field(w, h),
      im = face.createImageData(w, h),
      data = im.data;
    // Pack grains into mounds. Fine ridges break up the otherwise straight sides.
    for (let j = 1; j < h - 1; j++)
      for (let i = 1; i < w - 1; i++) {
        let k = j * w + i;
        if (d[k] < -u * 0.13) continue;
        let s = i / scale,
          b = j / scale;
        let a =
          noise(s * 0.04, b * 0.04) * 2.45 +
          noise(s * 0.15, b * 0.15) * 1.9 +
          noise(s * 0.45, b * 0.45) * 1.18;
        let dist = (rough[k] =
          d[k] + a * scale + (r() + r() - 1) * max(0.45, scale * 2.15));
        let m = clamp((dist + u * 0.043) / (u * 0.136));
        height[k] =
          m * (1.56 - 0.56 * m) * 0.112 * u +
          0.095 * max(0, dist) +
          (noise(s * 0.056, b * 0.056) * 1.38 +
            noise(s * 0.28, b * 0.28) * 0.84) *
            scale *
            m;
      }
    for (let j = 2; j < h - 2; j++)
      for (let i = 2; i < w - 2; i++) {
        const k = j * w + i,
          dist = rough[k];
        if (d[k] < -u * 0.12 || dist < -u * 0.042) continue;
        const q = 4 * k;
        let dx = (height[k + 2] - height[k - 2]) * 0.25,
          dy = (height[k + 2 * w] - height[k - 2 * w]) * 0.25;
        let L = (0.56 * dx + 0.76 * dy + 0.66) / sqrt(dx * dx + dy * dy + 1);
        let side = 1 - smooth(-u * 0.015, u * 0.12, dist);
        let x = i / scale,
          y = j / scale;
        let a = noise(0.032 * x, 0.032 * y),
          fine = noise(0.38 * x, 0.38 * y);
        let grain = (r() + r() + r() - 1.5) * 66 + fine * 42;
        let salt = r();
        if (salt > 0.958) grain += r(30, 120);
        else if (salt < 0.054) grain -= r(30, 100);
        let val =
          57 * (L - 0.62) + 54 * (L - 0.62) * side - side * 19 + a * 11 + grain;
        let rich = clamp(1.08 - L, 0, 1);
        data[q] = 220 + val - rich * 9;
        data[q + 1] = 157 + val * 0.936 - rich * 14 + r(-5, 6);
        data[q + 2] = 80 + val * 0.856 - rich * 10 + r(-9, 9);
        data[q + 3] = 255 * smooth(-u * 0.041, -u * 0.022, dist);
      }
    face.putImageData(im, 0, 0);
    shade(g, 18 * scale, 10 * scale, 18 * scale, "#85451568");
    g.drawImage(face.canvas, x0, y0);
    shade(g, 6 * scale, 3 * scale, 5 * scale, "#76370055");
    g.drawImage(face.canvas, x0, y0);
    shade(g);
    // Random clusters of spilled sand and a few larger translucent quartz grains.
    let seeds = [],
      floaters = [];
    const tones = [
      "#edbd73",
      "#c7813f",
      "#d9913c",
      "#ad632b",
      "#e7ae52",
      "#f8d498",
      "#ffdfaa",
      "#da9749",
    ];
    const grains = tones.map((color, a) => {
      const b = field(18, 18);
      circle(b, 10.4, 11.7, 5.6, "#87471364");
      circle(b, 8.6, 8.5, 5.7, "#95551fcb");
      circle(b, 8, 7.4, 5.5, color);
      circle(b, 6.3, 5.1, 2.1, a % 3 ? "#fff1c58f" : "#fff4c9e0");
      return b.canvas;
    });
    function grain(g, x, y, sz, id) {
      g.drawImage(grains[id], x - 1.5 * sz, y - 1.5 * sz, sz * 3, sz * 3);
    }
    for (let k = 0; k < n; k += 2)
      if (d[k] >= -1.75 && d[k] < 0.5) seeds.push(k);
    if (seeds.length) {
      const amount = min(12600, round(seeds.length * 1.69));
      for (let a = 0; a < amount; a++) {
        const k = seeds[floor(r(0, seeds.length))],
          x = k % w,
          y = floor(k / w);
        const ang = r(0, TAU),
          rad = u * (0.028 + pow(r(), 3.82) * r(0.12, 0.55));
        let px = round(x + cos(ang) * rad + rad * 0.18),
          py = round(y + sin(ang) * rad + rad * 0.23);
        if (px < 1 || px >= w || py <= 1 || py >= h) continue;
        if (d[py * w + px] > u * 0.014 && r() < 0.85) continue;
        let s = (0.56 + 1.47 * pow(r(), 2.5)) * sqrt(scale);
        const count = a % 18 === 0 ? 8 : 1;
        for (let i = 0; i < count; i++)
          grain(
            g,
            x0 + px + r(-2, 2) * s,
            y0 + py + r(-2, 2) * s,
            s * r(0.62, 1.34),
            floor(r(0, 8)),
          );
        if (floaters.length < 270 && r() > 0.91)
          floaters.push({
            x: x0 + px,
            y: y0 + py,
            sz: s,
            delay: r(),
            v: r(0.23, 0.62),
            id: floor(r(0, 8)),
          });
      }
    }
    for (let i = 0; i < t.w * 2.3; i++) {
      const x = r(left - u * 0.29, right + u * 0.34),
        y = t.bottom + abs(r() + r() - 1) * u * 0.39 + r(-u * 0.11, u * 0.044);
      const a = noise(0.029 * x, 0.051 * y);
      if (a < -0.06 || r() < 0.39) continue;
      grain(g, x, y, r(0.77, 2.49) * sqrt(scale), floor(r(0, 8)));
    }
    const glints = [];
    for (let i = 0; i < 290 && glints.length < 27; i++) {
      let x = floor(r(0, w)),
        y = floor(r(0, h));
      if (d[y * w + x] > u * 0.028)
        glints.push([x + x0, y + y0, r(0, TAU), r(2, 7)]);
    }
    return { floaters, glints, u };
  }
  function animateSand(f, { floaters, glints, u }) {
    const tones = [
      "#f9c06e",
      "#ba7138",
      "#dc8540",
      "#9e5223",
      "#e4a03c",
      "#fbcc8d",
      "#ffe1a4",
      "#d49349",
    ];
    return (time) => {
      f.clearRect(0, 0, W, H);
      for (const o of floaters) {
        const z = (time * o.v + o.delay) % 1,
          arc = sin(z * Math.PI);
        f.globalAlpha = 0.89 * arc;
        circle(
          f,
          o.x + z * o.v * u * 1.38,
          o.y - arc * o.v * u * 0.43 + z * u * 0.056,
          o.sz * 1.29,
          tones[o.id],
        );
      }
      f.globalAlpha = 1;
      for (const [x, y, a, sz] of glints) {
        let amp = pow(0.5 + 0.5 * sin(time * 2 + a), 8);
        if (amp > 0.05) star(f, x, y, sz * amp, amp, "#fff9ce", a * 0.1);
      }
    };
  }
  // Surface tension rounds the corners. Smooth unions fuse jets and droplets with
  // the ink, giving them the same refractive surface as the body of each glyph.
  function liquidShape(t, geo) {
    const { n, d, w, h, x0, y0 } = geo,
      { u } = t,
      r = seed(761);
    const dist = boxBlur(d, w, h, max(1, round(0.051 * u)), 2);
    const scale = u / 185;
    const size = new Float32Array(n);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let k = j * w + i,
          dx = dist[k];
        if (dx < -u * 0.14) continue;
        const x = i / scale,
          y = j / scale;
        dist[k] =
          dx +
          scale *
            (0.8 +
              noise(x * 0.024, y * 0.024) * 3.38 +
              noise(x * 0.072, y * 0.072) * 1.32 +
              noise(x * 0.167, y * 0.167) * 0.57);
      }
    function ball(x, y, rad, join = 0, delta = 1) {
      let ext = rad + join + 3;
      let a = max(2, floor(x - ext)),
        b = min(w - 2, x + ext),
        c = max(2, floor(y - ext * delta)),
        e = min(h - 2, y + ext * delta);
      for (let j = c; j < e; j++) {
        for (let i = a; i < b; i++) {
          let k = j * w + i,
            previous = dist[k];
          let f = rad - sqrt((x - i) ** 2 + ((y - j) / delta) ** 2);
          let z = max(0, join - abs(previous - f));
          if (f > previous) size[k] = rad;
          dist[k] = max(previous, f) + (z > 0 ? (z * z) / (4 * join) : 0);
        }
      }
    }
    const seeds = [];
    function edgeX(px, side) {
      for (let i = 0; i < Math.ceil(u * 0.34); i++) {
        for (let shift of [-1, 1]) {
          const x = round(px + i * shift);
          for (let j = 0; j < h; j++) {
            let y = side === 1 ? h - 1 - j : j;
            if (d[y * w + x] > u * 0.028) return [x, y];
          }
        }
      }
      return [px, h * 0.5];
    }
    // Thin tips of splashes taper and break into tiny beads.
    const count = max(2, round((t.w / u) * 0.87));
    for (let i = 0; i < count; i++) {
      const at = (i + r(0.1, 0.88)) / count;
      let side = i % 3 === 1 ? 1 : -1;
      const [x, y] = edgeX(t.left - x0 + t.w * at, side);
      const dx =
          (i % 2 === 0 ? -1 : 1) *
          [0.167, 0.033, 0.08, 0.197, 0.057][i % 5] *
          u,
        dy = side * [0.158, 0.156, 0.113, 0.214, 0.131][i % 5] * u;
      for (let j = 0; j <= 14; j++) {
        let v = j / 14;
        ball(
          x + dx * (v * 0.45 + 0.55 * v * v),
          y + dy * (1 - (1 - v) ** (1.08 + (i % 4) * 0.26)),
          (0.061 * (1 - v) ** 3 + 0.012 + 0.016 * smooth(0.74, 1, v)) * u,
          1.2,
        );
      }
      ball(x + dx * 1.56, y + dy * 1.2, r(0.012, 0.022) * u);
      ball(x + dx * 1.89, y + dy * 1.26, r(0.006, 0.012) * u);
    }
    for (let k = 0; k < n; k += 2) if (d[k] > -1 && d[k] < 1) seeds.push(k);
    if (seeds.length) {
      for (let i = 0; i < min(100, seeds.length / 16); i++) {
        let p = seeds[floor(r(0, seeds.length))],
          x = p % w,
          y = floor(p / w);
        let rad = r(0.012, 0.047) * u;
        ball(x, y, rad, 0.019 * u);
        if (i % 3 === 1)
          ball(
            x + r(-0.055, 0.055) * u,
            y + r(-0.055, 0.055) * u,
            rad * 0.74,
            0.008 * u,
          );
      }
    }
    const drops = clamp(round((t.w / u) * 17), 24, 122);
    for (let i = 0; i < drops; i++) {
      let rad = (0.006 + pow(r(), 2.85) * 0.055) * u;
      let x = floor(r(3 + rad, w - 3 - rad)),
        y = floor(r(4 + rad, h - 4 - rad));
      if (d[y * w + x] > -u * 0.053 || d[y * w + x] < -u * 0.52) continue;
      ball(x, y, rad, 0.004 * u, r(0.91, 1.31));
    }
    for (let side of [-1, 1]) {
      const x = (side < 0 ? t.left : t.right) - x0;
      for (let i = 0; i < 9; i++) {
        let s = r(0.01, 0.057) * u;
        ball(
          x + side * r(0.075, 0.5) * u,
          h * 0.5 + r(-0.65, 0.68) * t.h,
          s,
          0.007 * u,
          r(0.91, 1.38),
        );
      }
    }
    return { dist, size };
  }
  function waterScene(p, t, geo) {
    const { w, h, n, d, x0, y0 } = geo,
      { u } = t,
      r = seed(8521),
      scale = u / 190;
    const g = p.base;
    const { dist, size } = liquidShape(t, geo);
    const surface = new Float32Array(n);
    let points = [],
      beads = [];
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const k = y * w + x,
          z = dist[k];
        if (z < -1) continue;
        let xx = x / scale,
          yy = y / scale;
        const c = min(1, max(0, z / (0.154 * u)));
        let tex =
          noise(xx * 0.032, yy * 0.029) +
          0.39 * noise(xx * 0.068 + 5, yy * 0.077) +
          0.096 * noise(xx * 0.15, yy * 0.162);
        surface[k] =
          u *
          (0.136 * sqrt(c * (2 - c)) +
            0.014 * c * tex +
            0.005 * c * noise(xx * 0.014, yy * 0.014));
      }
    // The normals bend an underwater caustic field. Two wide reflections of
    // the sky and a narrow white strip sit on top of the transmitted colour.
    const face = field(w, h),
      im = face.createImageData(w, h),
      pixels = im.data;
    for (let j = 2; j < h - 2; j++)
      for (let i = 2; i < w - 2; i++) {
        const k = j * w + i,
          z = dist[k];
        if (z < -0.52) continue;
        const x = i / scale,
          y = j / scale,
          pos = (y0 + j - t.top) / t.h;
        const dx =
          (surface[k - 1] -
            surface[k + 1] +
            0.5 * (surface[k - 2] - surface[k + 2])) *
          0.25;
        const dy =
          (surface[k - w] -
            surface[k + w] +
            0.5 * (surface[k - 2 * w] - surface[k + 2 * w])) *
          0.25;
        const nz = 1 / sqrt(1 + dx * dx + dy * dy),
          nx = dx * nz,
          ny = dy * nz;
        const ring = clamp(z / (0.146 * u)),
          small = size[k] > 0 && z < 0.062 * u;
        const pat = noise(x * 0.025, y * 0.025),
          grain = noise(x * 0.1, y * 0.1);
        let ax = x * 0.018 + nx * 0.78 + pat * 0.43,
          ay = y * 0.024 + ny * 0.82 + 0.43 * noise(x * 0.031 + 44, y * 0.035);
        let c = caustic(
          ax + 0.15 * noise(2 * ax, 3 * ay),
          ay + 0.19 * noise(3 * ay, ax * 2 + 20),
        );
        let ca = exp(-c * 17) * 0.51 + exp(-c * 5) * 0.33;
        const f1 = sin(ax * 2.4 + sin(ay * 3.5) + ny * 1.3);
        const lens =
          0.25 * pat + 0.11 * noise(ax * 1.4, ay * 1.14) + 0.05 * grain;
        const focus = clamp(
          0.57 +
            ny * 0.285 +
            nx * 0.09 -
            0.26 * cos(ring * TAU - 0.53) +
            0.18 * sin(pos * 9.3 + f1 + ny * 2) +
            lens,
        );
        let R = 1 + 93 * focus ** 2,
          G = 77 + 126 * focus,
          B = 166 + 82 * sqrt(focus);
        // Denser blue at the rolled outer rim, interrupted by reflected highlights.
        const contour = smooth(0.18, 0.005, ring);
        const dark = smooth(
          0.52,
          0.81,
          0.32 - 0.53 * ny - 0.25 * nx + 0.19 * f1,
        );
        R -= contour * 42 + dark * 19;
        G -= contour * 62 + dark * 39;
        B -= contour * 32 + dark * 18;
        const fresnel = pow(1 - nz, 2);
        const ref = 0.24 * nx + 0.7 * ny;
        const spec1 = pow(max(0, -0.407 * nx - 0.62 * ny + 0.672 * nz), 23);
        const spec2 = pow(max(0, 0.34 * nx + 0.72 * ny + 0.603 * nz), 37);
        const r1 = sin(1.3 * ax + ny * 3.3 + pat * 0.34);
        const rim = exp(-((ring - 0.1) ** 2) * 1200);
        const strip =
          exp(-((ny + 0.435 + 0.1 * r1) ** 2) * 245) *
          smooth(-0.18, 0.46, -nx * 0.48 - ny);
        const glint =
          exp(-((nx + 0.71 + 0.1 * pat) ** 2) * 198) *
          smooth(-0.35, 0.26, -ny + 0.2);
        let light = clamp(
          (ca * (0.33 + 0.61 * ring) + 0.12 * fresnel) * (small ? 0.41 : 1) +
            0.91 * spec1 +
            0.76 * spec2 +
            0.79 * rim * clamp(0.54 - ref) +
            0.92 * strip +
            0.98 * glint,
        );
        let pale = clamp(0.17 + focus * 0.32 + light * 0.88 + ref * 0.29);
        const q = k * 4;
        pixels[q] = mix(R, 255, light ** 1.5) + pale * 12;
        pixels[q + 1] = mix(G, 255, light) + pale * 13;
        pixels[q + 2] = mix(B, 255, light) + pale * 11;
        pixels[q + 3] = 255 * smooth(-0.52, 0.52, z) * (0.94 + 0.06 * light);
        if (light > 0.81 && r() < 0.012)
          points.push([x0 + i, y0 + j, r(0, TAU), r(4, 16) * sqrt(scale)]);
        if (!small && z > u * 0.036 && r() < 0.0017)
          beads.push([x0 + i, y0 + j, r(0.005, 0.022) * u, r(0, TAU), z]);
      }
    face.putImageData(im, 0, 0);
    shade(g, 21 * scale, 8 * scale, 17 * scale, "#076aaf54");
    g.drawImage(face.canvas, x0, y0);
    shade(g, 6 * scale, 3 * scale, 6 * scale, "#0078bf6e");
    g.drawImage(face.canvas, x0, y0);
    shade(g);
    const bubble = bubbleSprite();
    for (let i = 0; i < beads.length; i += 3) {
      const [x, y, s] = beads[i];
      g.drawImage(bubble, x - s, y - s, 2 * s, 2 * s);
    }
    while (points.length > 65) points.splice(floor(r(0, points.length)), 1);
    return { beads, points };
  }
  function bubbleSprite() {
    const bubble = field(50, 50);
    circle(
      bubble,
      25,
      25,
      22,
      radial(
        bubble,
        24,
        23,
        22,
        "#dbfaff03",
        [0.59, "#b6eeff16"],
        [0.85, "#117ec9ab"],
        "#e1fdffc9",
      ),
    );
    circle(bubble, 17, 13, 5.2, "#ffffffec");
    bubble.lineWidth = 2.9;
    bubble.beginPath();
    bubble.arc(25, 25, 17, 0.54, 1.59);
    bubble.strokeStyle = "#c7faffee";
    bubble.stroke();
    return bubble.canvas;
  }
  function animateWater(f, { beads, points }) {
    const bubble = bubbleSprite();
    return (time) => {
      f.clearRect(0, 0, W, H);
      for (let i = 0; i < beads.length; i++) {
        if (i % 3 === 0) continue;
        const [x, y, s, a, deep] = beads[i],
          q = (time * (0.21 + (i % 7) * 0.022) + a) % 1;
        let rad = s * sqrt(max(0, sin(q * Math.PI))),
          xx = x + sin(a + time * 2) * deep * 0.105,
          yy = y + (0.5 - q) * deep * 1.23;
        f.globalAlpha = 0.92 * sin(q * Math.PI);
        f.drawImage(bubble, xx - rad, yy - rad, rad * 2, rad * 2);
      }
      f.globalAlpha = 1;
      for (const [x, y, phase, s] of points) {
        let amp = pow(0.5 + 0.5 * cos(time * 2.46 + phase), 8);
        if (amp < 0.025) continue;
        glow(f, x, y, s * amp * 1.69, "#ffffff99");
        star(f, x, y, s * amp * 1.25, amp, "#fff", 0.2);
      }
    };
  }

  // The window and the optional rendering worker share this same drawing code.
  function buildPair(index, text, emit, only) {
    const type = index === 0 ? ivoryType(text) : null;
    const geo = index === 2 ? distanceField(text) : null;
    for (let i = index; i < index + 2; i++) {
      if (i !== only) continue;
      const base = field(W, H);
      const details = [vineScene, garlandScene, sandScene, waterScene][i](
        { base },
        text,
        type || geo,
      );
      emit(i, base.canvas, details);
    }
  }
  function background(i) {
    const g = field(W, H, true);
    [canopy, festive, shore, pool][i](g);
    return g.canvas;
  }
  return {
    W,
    H,
    canvas,
    ctx,
    field,
    lettering,
    buildPair,
    background,
    animations: [animateVines, animateLights, animateSand, animateWater],
  };
}
