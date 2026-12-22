// A basement, one bulb, and two of you fighting under it. Everything is painted once in code, then lit every frame.
const TAU = Math.PI * 2;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const vary = n => (rnd() - 0.5) * 2 * n;

const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });

// A smooth closed outline, sampled and nudged so it looks cut with scissors.
function cut(pts, rough = 0.9) {
  const path = new Path2D(), n = pts.length;
  let first = true;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [0, 1, 2, 3].map(k => pts[(i + k) % n]);
    for (let t = 0; t < 1; t += 0.14) {
      const f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      path[first ? 'moveTo' : 'lineTo'](f(0) + vary(rough), f(1) + vary(rough));
      first = false;
    }
  }
  path.closePath();
  return path;
}
const oval = (x, y, rx, ry, n = 9) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * rx * (1 + vary(0.05)), y + Math.sin((i / n) * TAU) * ry * (1 + vary(0.05))]);

// Paper tooth, tiled over everything.
const tooth = (() => {
  const s = sheet(256, 256), c = s.getContext('2d'), d = c.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = rnd() > 0.5 ? 255 : 0;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = rnd() * rnd() * 46;
  }
  c.putImageData(d, 0, 0);
  return s;
})();

// Fill, wash with broad soft strokes, then grain: gouache on rough paper.
function paint(c, path, colour, [x, y, w, h], strokes = 260, lean = 0.3) {
  c.save();
  c.fillStyle = colour;
  c.fill(path);
  c.clip(path);
  for (let i = 0; i < strokes; i++) {
    const px = x + rnd() * w, py = y + rnd() * h, len = 30 + rnd() * 90, a = lean + vary(0.5);
    c.strokeStyle = rnd() > 0.5 ? '#fff2d0' : '#0c0a12';
    c.globalAlpha = 0.012 + rnd() * 0.03;
    c.lineWidth = 4 + rnd() * 16;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(px, py);
    c.quadraticCurveTo(px + Math.cos(a) * len * 0.5 + vary(3), py + Math.sin(a) * len * 0.5 + vary(3), px + Math.cos(a) * len, py + Math.sin(a) * len);
    c.stroke();
  }
  c.globalAlpha = 1;
  c.fillStyle = c.createPattern(tooth, 'repeat');
  c.fillRect(x - 6, y - 6, w + 12, h + 12);
  c.restore();
}

const HATS = {
  bald() {},
  beanie(c, k) { paint(c, cut([[-50, -172], [-44, -206], [-14, -226], [20, -224], [46, -202], [51, -172], [30, -178], [-28, -179]]), k, [-60, -230, 120, 70]); paint(c, cut([[-54, -166], [-52, -184], [0, -190], [53, -184], [55, -166], [0, -173]]), k, [-60, -195, 120, 40]); },
  bun(c, k) { paint(c, cut(oval(6, -226, 21, 19)), k, [-20, -250, 50, 50]); paint(c, cut([[-50, -150], [-48, -192], [-8, -214], [40, -200], [51, -150], [38, -180], [0, -190], [-34, -182]]), k, [-60, -220, 120, 80]); },
  curls(c, k) { for (const [x, y, r] of [[-46, -168, 21], [-34, -196, 24], [-6, -210, 26], [24, -204, 25], [44, -178, 23], [50, -152, 16], [-52, -146, 15]]) paint(c, cut(oval(x, y, r, r)), k, [x - r, y - r, r * 2, r * 2], 40); },
  bob(c, k) { paint(c, cut([[-60, -98], [-60, -160], [-44, -204], [0, -217], [46, -202], [61, -158], [60, -98], [43, -102], [42, -164], [10, -182], [-30, -176], [-42, -150], [-44, -100]]), k, [-65, -220, 130, 130]); },
  cap(c, k) { paint(c, cut([[-50, -168], [-42, -204], [0, -219], [42, -204], [52, -172], [88, -166], [86, -158], [40, -160], [-20, -170]]), k, [-60, -222, 150, 70]); },
  parting(c, k) { paint(c, cut([[-50, -148], [-52, -190], [-26, -215], [16, -220], [48, -200], [52, -150], [43, -172], [16, -184], [-10, -196], [-30, -178]]), k, [-60, -224, 120, 84]); },
};

const line = (c, pts, colour, width, alpha = 1) => {
  c.save(); c.globalAlpha = alpha; c.strokeStyle = colour; c.lineWidth = width; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(...pts[0]);
  if (pts.length === 3) c.quadraticCurveTo(...pts[1], ...pts[2]); else for (const p of pts.slice(1)) c.lineTo(...p);
  c.stroke(); c.restore();
};

// Someone in the crowd, from the waist up. `face` is how they yell.
function drawPerson({ coat, skin, hat, hatColour, face }, scale) {
  const s = sheet(260 * scale, 470 * scale), c = s.getContext('2d');
  c.scale(scale, scale);
  c.translate(130, 262);
  paint(c, cut([[-101, -20], [-88, -62], [-44, -88], [0, -92], [44, -88], [90, -60], [102, -18], [106, 90], [106, 204], [0, 206], [-106, 204], [-106, 90]]), coat, [-110, -100, 220, 310], 200, 1.3);
  paint(c, cut([[-20, -70], [-20, -112], [20, -112], [20, -70], [0, -60]]), skin, [-24, -115, 48, 60], 40);
  c.fillStyle = '#0c0a1238';
  c.fill(cut(oval(0, -96, 25, 11)));
  for (const x of [-48, 48]) paint(c, cut(oval(x, -146, 9, 13)), skin, [x - 10, -160, 20, 28], 14);
  paint(c, cut([[0, -96], [-30, -105], [-46, -134], [-47, -170], [-30, -200], [0, -208], [31, -200], [47, -170], [46, -134], [30, -105]]), skin, [-50, -210, 100, 118], 120, 0.9);
  HATS[hat](c, hatColour);
  if (face !== undefined) for (const m of [-1, 1]) {
    const x = m * 18, ink = '#1a1010';
    if (face === 0) line(c, [[x - 8 * m, -156], [x + 5 * m, -150], [x - 8 * m, -144]].map(([a, b]) => [a, b]).reverse(), ink, 4);
    else line(c, [[x - 9, -148], [x, face === 1 ? -159 : -141], [x + 9, -148]], ink, 4);
    line(c, [[x - 11 * m, -164 + (face === 2 ? -4 : 4)], [x + 12 * m, -168]], ink, 5, 0.8);
  }
  return s;
}

// Someone with their back to us: black shape, thin edge of light on top.
function shade(s, scale) {
  const c = s.getContext('2d'), w = s.width, h = s.height, lit = sheet(w, h), k = lit.getContext('2d');
  k.drawImage(s, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#b98a4a'; k.fillRect(0, 0, w, h);
  k.globalCompositeOperation = 'destination-out'; k.drawImage(s, 0, 3.4 * scale);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#0d0b0ae0'; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.55; c.drawImage(lit, 0, 0);
  return s;
}

// A limb hangs from its joint at 0,0 down to 0,len.
function limb(len, top, end, colour, scale, extra) {
  const pad = 34, s = sheet(pad * 2 * scale, (len + pad * 2) * scale), c = s.getContext('2d');
  c.scale(scale, scale); c.translate(pad, pad);
  paint(c, cut([[-top, 0], [-top * 0.7, -top * 0.75], [0, -top], [top * 0.7, -top * 0.75], [top, 0], [(top + end) / 2 + 2, len * 0.4], [end, len], [0, len + end], [-end, len], [-(top + end) / 2 - 1, len * 0.45]], 0.5), colour, [-pad, -pad, pad * 2, len + pad * 2], 40, 1.5);
  line(c, [[-top * 0.45, 4], [-top * 0.55, len * 0.5], [-end * 0.4, len * 0.95]], '#0c0a12', top * 0.5, 0.14);
  extra?.(c, len);
  return Object.assign(s, { pad, scale });
}
const wrap = skin => (c, len) => {
  paint(c, cut([[-13, len - 4], [-17, len + 8], [-13, len + 21], [1, len + 25], [15, len + 19], [17, len + 6], [12, len - 5]], 0.5), '#e9dcc0', [-20, len - 8, 40, 36], 20, 0);
  for (const y of [-26, -17, -8]) line(c, [[-12, len + y], [0, len + y + 5], [12, len + y - 1]], '#e9dcc0', 7);
  for (const x of [-6, 1, 8]) line(c, [[x, len + 14], [x + 1, len + 22]], skin, 4, 0.8);
};
const foot = skin => (c, len) => paint(c, cut([[-9, len - 8], [-13, len + 5], [-9, len + 11], [16, len + 11], [31, len + 9], [30, len + 3], [10, len - 6]], 0.4), skin, [-15, len - 10, 48, 24], 16, 0);

function drawFighter({ skin, dim, trousers, trousersFar, vest }, scale) {
  const torso = sheet(130 * scale, 190 * scale), c = torso.getContext('2d');
  c.scale(scale, scale); c.translate(65, 160);
  const body = () => cut([[-29, 14], [-30, -36], [-39, -82], [-36, -112], [-14, -130], [12, -130], [34, -112], [41, -84], [31, -42], [29, 14]], 0.6);
  paint(c, cut([[-12, -118], [-13, -146], [14, -146], [16, -118]], 0.4), dim, [-16, -148, 34, 34], 14);
  paint(c, body(), skin, [-45, -135, 90, 155], 110, 1.4);
  line(c, [[38, -92], [22, -76], [2, -82]], '#2b120c', 4, 0.4);
  line(c, [[14, -70], [12, -40], [14, -8]], '#2b120c', 3, 0.3);
  for (const y of [-56, -40, -25]) line(c, [[2, y], [14, y + 3], [27, y - 1]], '#2b120c', 2.5, 0.25);
  line(c, [[-30, -100], [-26, -60], [-24, 0]], '#0c0a12', 13, 0.16);
  if (vest) {
    paint(c, cut([[-30, 14], [-31, -36], [-39, -78], [-28, -104], [-20, -128], [-9, -128], [-6, -108], [12, -100], [22, -124], [30, -118], [32, -98], [41, -80], [31, -42], [29, 14]], 0.6), '#d9cfb6', [-45, -135, 90, 155], 110, 1.4);
    line(c, [[20, -60], [8, -30], [16, 0]], '#5b4d3c', 3, 0.4);
    line(c, [[-12, -70], [-2, -40], [-10, -6]], '#5b4d3c', 3, 0.35);
    paint(c, cut(oval(20, -72, 7, 9)), '#8f7d5c', [10, -84, 20, 24], 8);
  }
  paint(c, cut([[-31, -4], [31, -4], [32, 20], [0, 28], [-32, 20]], 0.5), trousers, [-34, -8, 68, 38], 20);
  line(c, [[-30, -1], [0, 2], [30, -1]], '#16100d', 6);

  const head = sheet(110 * scale, 120 * scale), h = head.getContext('2d');
  h.scale(scale, scale); h.translate(50, 62);
  paint(h, cut([[-15, 34], [-29, 10], [-32, -16], [-20, -36], [4, -42], [23, -33], [29, -16], [30, -7], [43, 7], [33, 12], [35, 19], [33, 24], [33, 36], [16, 42], [2, 36]], 0.5), skin, [-40, -45, 90, 95], 70, 0.8);
  paint(h, cut([[-27, 16], [-37, -8], [-33, -34], [-8, -50], [18, -47], [34, -34], [26, -27], [6, -28], [-4, -16], [-9, 2], [-16, 4], [-18, 16]], 1), '#2a1713', [-42, -54, 80, 74], 60, 0.4);
  paint(h, cut(oval(-9, 4, 6, 9)), dim, [-16, -6, 14, 20], 6);
  line(h, [[14, -14], [24, -13], [31, -9]], '#2a1713', 5);
  line(h, [[17, -4], [23, -2], [28, -5]], '#2a1713', 3);
  line(h, [[4, 34], [18, 31], [32, 33]], '#2a1713', 9, 0.16);
  paint(h, cut(oval(17, 7, 6, 4)), '#a4402f', [10, 2, 14, 10], 4);

  const make = (sk, tr) => ({
    upper: limb(70, 16, 11, sk, scale), fore: limb(62, 13, 9, sk, scale, wrap(sk)),
    thigh: limb(94, 24, 16, tr, scale), shin: limb(88, 18, 13, tr, scale, foot(sk)),
  });
  return { torso, head, near: make(skin, trousers), far: make(dim, trousersFar) };
}

const COATS = ['#2c5f57', '#8d4a2f', '#c4913f', '#46557f', '#7f8a62', '#6b3f5e', '#a8a08a', '#33485a'];
const SKINS = ['#c98a5b', '#8a5638', '#e2b48a', '#6b4230', '#d49c74', '#a86d49'];
const HAIR = ['#1f1a1c', '#4a2a1c', '#93532a', '#d8c9a6', '#37424a', '#7b2f24'];
const pick = (list, i) => list[i % list.length];

// Poses, in a frame where the fighter faces right and the floor is y = 0. a = far hand, b = near hand, f/g = feet.
const GUARD = { hx: 0, hy: -176, lean: 0.2, nod: 0.1, ax: 70, ay: -318, bx: 44, by: -306, fx: 52, gx: -48 };
const DUCK = { ...GUARD, hy: -122, lean: 0.62, nod: -0.1, ax: 96, ay: -214, bx: 78, by: -224 };
const BLOCK = { ...GUARD, lean: 0.02, nod: 0.3, ax: 52, ay: -352, bx: 44, by: -336 };
const REEL = { ...GUARD, hx: -26, lean: -0.34, nod: -0.62, ax: 58, ay: -262, bx: -46, by: -248 };
const FLOORED = { hx: -40, hy: -30, lean: -0.36, nod: 0.5, ax: -92, ay: -8, bx: -112, by: -4, fx: 66, gx: 92 };
const STAND = { hx: 0, hy: -184, lean: 0.02, nod: 0, ax: 34, ay: -168, bx: -6, by: -166, fx: 20, gx: -20 };
const INNOCENT = { ...STAND, lean: -0.04, nod: -0.22, ax: -34, ay: -182, bx: -38, by: -176 };
const SPRING = { hx: [260, 24], hy: [240, 22], lean: [260, 20], nod: [320, 17], ax: [900, 44], ay: [900, 44], bx: [900, 44], by: [900, 44] };

// Two bones from (x,y) to (tx,ty). `side` picks which way the joint bends.
function reach(x, y, tx, ty, l1, l2, side) {
  const d = clamp(Math.hypot(tx - x, ty - y), 12, l1 + l2 - 1), a = Math.atan2(ty - y, tx - x);
  const k = side * Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const jx = x + Math.cos(a + k) * l1, jy = y + Math.sin(a + k) * l1;
  return [a + k, jx, jy, Math.atan2(y + Math.sin(a) * d - jy, x + Math.cos(a) * d - jx)];
}

export function createScene(canvas) {
  const ctx = canvas.getContext('2d');
  let W, H, dpr, S, full, floor, room, ring, back, near, drawn = -1, dark, bulb = [0, 0], crowd = [], front = [];
  let on = true, glow = 1, swing = 0.12, speed = 0, slide = 0, slideTo = 0;
  let clock = 0, last = 0, stop = 0, shake = 0, noise = 0.35, queue = [], bits = [], nextMove = 0.6, mode = 'fight', hushed = 0, talking = false;
  const fighter = side => ({ side, face: side, turn: side, x: 0, pose: { ...GUARD }, to: GUARD, vel: {}, feet: null, busy: 0 });
  const you = fighter(1), double = fighter(-1);
  const GAP = 121;

  const rect = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); return p; };
  function paintRoom() {
    seed = 11;
    room = sheet(W * dpr * 0.5, H * dpr * 0.5);
    const c = room.getContext('2d'), skirting = H * 0.5;
    c.scale(dpr * 0.5, dpr * 0.5);
    paint(c, rect(0, 0, W, skirting), '#4d7466', [0, 0, W, skirting], (W * H) / 1500, 1.4);
    for (let i = 0; i < 9; i++) {
      const x = rnd() * W, y = rnd() * skirting, r = 60 + rnd() * 190, g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, i % 2 ? '#2b3b3344' : '#d9c98a2e'); g.addColorStop(1, '#0000');
      c.fillStyle = g; c.fillRect(x - r, 0, r * 2, skirting);
    }
    for (let n = 0; n < W / 110; n++) {
      const bx = rnd() * W, by = Math.round((rnd() * skirting * 0.8) / 22) * 22;
      for (let k = 0; k < 5; k++) if (rnd() > 0.25) {
        const x = bx + (k % 3) * 50 + (k > 2 ? 25 : 0), y = by + (k > 2 ? 22 : 0);
        const p = new Path2D(`M${x + vary(1.5)} ${y + vary(1.5)}L${x + 45 + vary(1.5)} ${y + vary(1.5)}L${x + 45 + vary(1.5)} ${y + 18 + vary(1.5)}L${x + vary(1.5)} ${y + 18 + vary(1.5)}Z`);
        paint(c, p, pick(['#456a5d', '#41655a', '#50776a'], k), [x, y, 46, 19], 5, 0);
      }
    }
    paint(c, rect(0, H * 0.055, W, 13), '#6d5a48', [0, H * 0.055, W, 13], 120, 0);
    for (let x = W * 0.12; x < W; x += W * 0.31) paint(c, rect(x, H * 0.055 - 5, 15, 23), '#7d6852', [x, H * 0.055 - 5, 15, 23], 12);
    // Bare concrete, cracked and stained.
    paint(c, rect(0, skirting, W, H - skirting), '#8a7a63', [0, skirting, W, H - skirting], (W * H) / 1400, 0.05);
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 3 ? '#2b201820' : '#4a1a1226'; c.fill(cut(oval(rnd() * W, H * (0.56 + rnd() * 0.2), 20 + rnd() * 90, 5 + rnd() * 14), 2)); }
    for (let i = 0; i < 5; i++) { let x = rnd() * W, y = H * (0.55 + rnd() * 0.18); const pts = [[x, y]]; for (let k = 0; k < 6; k++) pts.push([x += 14 + rnd() * 26, y += vary(9)]); line(c, pts, '#241a14', 1.5, 0.5); }
  }

  function paintRing() {
    seed = 17;
    const k = 0.5 * dpr;
    ring = sheet(W * 2 * k, H * k);
    const c = ring.getContext('2d'), top = H * 0.3, y = floor + H * 0.01, rx = Math.min(W * 0.46, H * 0.62), ry = H * 0.075;
    c.scale(k, k);
    const g = c.createLinearGradient(0, top, 0, H * 0.62);
    g.addColorStop(0, '#0f0d1238'); g.addColorStop(0.45, '#0f0d12a0'); g.addColorStop(1, '#0f0d12f5');
    c.fillStyle = '#0f0d1238'; c.fillRect(0, 0, W * 2, top);
    c.fillStyle = g; c.fillRect(0, top, W * 2, H - top);
    const mat = sheet(ring.width, ring.height), m = mat.getContext('2d');
    m.scale(k, k);
    const o = new Path2D(); o.ellipse(W, y, rx, ry, 0, 0, TAU);
    paint(m, o, '#a8906a', [W - rx, y - ry, rx * 2, ry * 2], 260, 0.03);
    m.globalCompositeOperation = 'destination-in'; m.translate(W, y); m.scale(1, ry / rx);
    const soft = m.createRadialGradient(0, 0, rx * 0.55, 0, 0, rx);
    soft.addColorStop(0, '#000'); soft.addColorStop(1, '#0000'); m.fillStyle = soft; m.fillRect(-W, -W * 20, W * 2, W * 40);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(mat, 0, 0); c.scale(k, k);
    for (let i = 0; i < 9; i++) { c.fillStyle = i % 3 ? '#3b2a1c26' : '#5a1f1433'; c.fill(cut(oval(W + vary(rx * 0.8), y + vary(ry * 0.6), 12 + rnd() * 50, 3 + rnd() * 7), 1.5)); }
    for (let i = 0; i < 3; i++) { let x = W + vary(rx * 0.7), v = y + vary(ry * 0.5); const pts = [[x, v]]; for (let n = 0; n < 5; n++) pts.push([x += 12 + rnd() * 20, v += vary(5)]); line(c, pts, '#3b2a1c', 1.5, 0.6); }
  }

  function resize() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2e6 / (W * H))));
    canvas.width = W * dpr; canvas.height = H * dpr;
    floor = H * 0.69;
    S = full = Math.min(H * 0.00126, W / 450);
    paintRoom();
    paintRing();
    back = sheet((W + 16) * dpr * 0.5, (H + 16) * dpr * 0.5);
    near = sheet((W + 16) * dpr * 0.5, H * 0.5 * dpr * 0.5);
    drawn = -1;
    dark = sheet(W / 4, H / 4);
    seed = 31;
    crowd = [];
    const cs = clamp(S * 0.86, 0.42, 1.1), gap = 132 * cs, n = Math.ceil(W / 2 / gap) + 1;
    let i = 0;
    for (const row of [0, 1]) for (let k = -n; k <= n; k++) {
      i++;
      const off = (k + row * 0.5) * gap + vary(14) * cs, far = Math.min(1, Math.abs(off) / (W * 0.5));
      const scale = cs * (0.8 + row * 0.12 + far * far * 0.22);
      const coat = pick(COATS, i * 3 + row), skin = pick(SKINS, i * 5 + row);
      crowd.push({
        x: W / 2 + off, y: H * (0.44 + row * 0.055 + far * far * 0.08) + vary(9) * cs, scale, phase: rnd() * TAU, pace: 6 + rnd() * 5, keen: rnd(), up: 0, arms: [rnd() > 0.35, rnd() > 0.35],
        art: drawPerson({ coat, skin, hat: pick(Object.keys(HATS), i * 3 + row), hatColour: pick(HAIR, i * 7 + row), face: i % 3 }, scale * dpr * 0.5),
        arm: limb(158, 22, 14, coat, scale * dpr * 0.5, (c, len) => paint(c, cut(oval(0, len + 13, 18, 19)), skin, [-20, len - 8, 40, 42], 14)),
      });
    }
    front = [];
    const fs = clamp(S * 1.25, 0.7, 1.5), fgap = 205 * fs, m = Math.ceil(W / 2 / fgap) + 1;
    for (let k = -m; k <= m; k++) {
      i++;
      const scale = fs * (0.95 + rnd() * 0.15), x = W / 2 + (k + 0.5) * fgap + vary(20);
      front.push({
        x, y: H * 0.985 + vary(12) + 30 * fs, scale, phase: rnd() * TAU, pace: 5 + rnd() * 3, keen: rnd(), up: 0, arms: [k % 2 === 0, false],
        art: shade(drawPerson({ coat: '#15110e', skin: '#1c1511', hat: pick(Object.keys(HATS), i * 2), hatColour: '#0f0c0b' }, scale * dpr * 0.5), scale * dpr * 0.5),
        arm: shade(limb(165, 24, 16, '#15110e', scale * dpr * 0.5, (c, len) => paint(c, cut(oval(0, len + 14, 20, 21)), '#1c1511', [-22, len - 8, 44, 46], 14)), scale * dpr * 0.5),
      });
    }
    seed = 5;
    you.art = drawFighter({ skin: '#e0a36c', dim: '#a96f45', trousers: '#33424f', trousersFar: '#222d37', vest: true }, S * dpr);
    double.art = drawFighter({ skin: '#e6a871', dim: '#b0744a', trousers: '#c23a22', trousersFar: '#83230f' }, S * dpr);
  }

  const middle = () => W / 2 - slide * (W >= 960 ? W * 0.17 : W * -0.07);
  const at = (delay, run) => queue.push({ when: clock + delay, run });
  const other = p => (p === you ? double : you);

  // Where a fighter's chin is, in room units from the middle of the ring.
  const chin = p => { const q = p.pose, l = q.lean; return [p.x + p.side * (q.hx + Math.sin(l) * 140 + 22), q.hy - Math.cos(l) * 140 - 22]; };

  function swingAt(p, kind, answer) {
    const foe = other(p), hand = kind === 'jab' ? 'a' : 'b';
    p.busy = foe.busy = clock + 0.42;
    p.to = { ...GUARD, hx: -8, lean: 0.08, [hand + 'x']: kind === 'hook' ? 4 : 26, [hand + 'y']: kind === 'upper' ? -200 : -300 };
    if (answer === 'duck') at(0.05, () => (foe.to = DUCK));
    if (answer === 'block') at(0.03, () => (foe.to = BLOCK));
    at(kind === 'jab' ? 0.05 : 0.11, () => {
      const [cx] = chin(foe), y = kind === 'body' ? -238 : kind === 'upper' ? -350 : -332;
      p.to = { ...GUARD, hx: 20, hy: kind === 'body' ? -150 : -170, lean: kind === 'body' ? 0.55 : 0.42, nod: -0.1, [hand + 'x']: Math.abs(cx - p.x) - 4, [hand + 'y']: answer === 'duck' ? -340 : y };
    });
    at(kind === 'jab' ? 0.15 : 0.22, () => land(p, foe, kind, answer));
    at(kind === 'jab' ? 0.24 : 0.36, () => { p.to = GUARD; });
    at(kind === 'jab' ? 0.4 : 0.55, () => { if (foe.to !== FLOORED) foe.to = GUARD; });
  }

  function land(p, foe, kind, answer) {
    if (answer === 'duck') { noise = Math.max(noise, 0.6); return; }
    const hard = answer === 'block' ? 0.35 : kind === 'jab' ? 0.65 : 1, dir = p.side;
    const [cx, cy] = chin(foe), bx = cx, by = kind === 'body' ? -238 : cy;
    stop = 0.03 + hard * 0.05; shake = Math.max(shake, hard * 7); speed += dir * hard * 0.012; noise = Math.min(1, noise + 0.3 + hard * 0.5);
    if (answer !== 'block') {
      foe.to = kind === 'body' ? { ...GUARD, hx: -16, lean: 0.62, nod: 0.4, ax: 40, ay: -230, bx: 22, by: -222 } : REEL;
      foe.vel.nod = -9 * hard; foe.vel.hx = -190 * hard;
    }
    bits.push({ kind: 'pow', x: bx - dir * 14, y: by, age: 0, life: 0.16, size: 26 + hard * 34, spin: rnd() * TAU });
    for (let i = 0; i < 5 + hard * 12; i++) bits.push({ kind: 'sweat', x: bx, y: by - 8, vx: dir * (60 + rnd() * 330) * hard, vy: -80 - rnd() * 260, age: 0, life: 0.5 + rnd() * 0.4, size: 1.6 + rnd() * 2.6 });
    if (hard === 1 && rnd() > 0.72) bits.push({ kind: 'tooth', x: bx, y: by + 10, vx: dir * (120 + rnd() * 160), vy: -260 - rnd() * 120, age: 0, life: 2.4, size: 5, spin: 0 });
  }

  function knock() {
    if (still) { mode = 'rest'; you.to = FLOORED; double.to = STAND; return; }
    queue = []; mode = 'rest';
    swingAt(double, 'upper', 'none');
    queue = queue.slice(0, 2);
    at(0.23, () => { you.to = FLOORED; you.vel.hy = -520; you.vel.hx = -260; shake = 13; });
    at(0.62, () => { shake = Math.max(shake, 6); dust(you.x - 60, 12); });
    at(0.75, () => { double.to = STAND; double.turn = 1; });
  }
  const dust = (x, n) => { for (let i = 0; i < n; i++) bits.push({ kind: 'dust', x: x + vary(60), y: -4, vx: vary(130), vy: -20 - rnd() * 50, age: 0, life: 0.7 + rnd() * 0.5, size: 8 + rnd() * 16 }); };

  function think() {
    if (clock < hushed) { you.to = double.to = INNOCENT; you.turn = -1; double.turn = 1; return; }
    if (you.to === INNOCENT) { if (mode === 'fight') { you.to = double.to = GUARD; you.turn = 1; double.turn = -1; } else { you.to = FLOORED; you.turn = 1; double.to = STAND; } }
    if (mode === 'fight' && clock > nextMove && clock > you.busy) {
      swingAt(rnd() > 0.5 ? you : double, pick(['jab', 'jab', 'cross', 'hook', 'body', 'upper'], Math.floor(rnd() * 6)), pick(['hit', 'hit', 'hit', 'block', 'duck'], Math.floor(rnd() * 5)));
      nextMove = clock + (rnd() > 0.45 ? 0.5 : 0.95 + rnd() * 0.8);
    }
  }

  function move(p, dt) {
    const home = p.side * -GAP, drift = mode === 'fight' && clock > hushed ? Math.sin(clock * 0.8) * 22 + p.side * Math.sin(clock * 1.7) * 7 : 0;
    p.x += (home + drift - p.x) * Math.min(1, dt * 5);
    p.face += (p.turn - p.face) * Math.min(1, dt * 11);
    for (const k in SPRING) {
      const [stiff, damp] = SPRING[k], hop = k === 'hy' && p.to === GUARD ? Math.abs(Math.sin(clock * 5.2 + p.side)) * -9 : 0;
      const talk = talking && p === double && k === 'ay' ? -70 - Math.sin(clock * 6) * 26 : talking && p === double && k === 'ax' ? 34 : 0;
      p.vel[k] = (p.vel[k] ?? 0) + ((p.to[k] + hop + talk - p.pose[k]) * stiff - (p.vel[k] ?? 0) * damp) * dt;
      p.pose[k] += p.vel[k] * dt;
    }
    if (p.to !== FLOORED && p.pose.hy > -60) p.pose.hy += (-100 - p.pose.hy) * dt * 6;
    if (p.pose.hy > -26) { p.pose.hy = -26; p.vel.hy *= -0.25; }
    // Feet stay planted until the body has left them behind, then take a step.
    p.feet ??= ['fx', 'gx'].map(k => ({ x: p.x + p.side * p.to[k], from: 0, t: 1 }));
    p.feet.forEach((f, i) => {
      const want = p.x + Math.sign(p.face || 1) * p.to[i ? 'gx' : 'fx'];
      if (f.t >= 1 && Math.abs(want - f.x) > 15 && p.feet[1 - i].t > 0.5) { f.from = f.x; f.goal = want; f.t = 0; }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt * 7); f.x = f.from + (f.goal - f.from) * f.t; }
      f.lift = Math.sin(Math.min(1, f.t) * Math.PI) * 13;
    });
  }

  const bone = (img, x, y, angle) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle - Math.PI / 2);
    ctx.drawImage(img, -img.pad, -img.pad, img.width / img.scale, img.height / img.scale);
    ctx.restore();
  };
  function drawBody(p, cx) {
    const q = p.pose, s = S, flip = Math.abs(p.face) < 0.18 ? 0.18 * Math.sign(p.face || 1) : p.face;
    ctx.save();
    ctx.translate(cx + p.x * s, floor);
    ctx.scale(s, s);
    ctx.fillStyle = '#0c090770';
    ctx.beginPath(); ctx.ellipse(p.side * q.hx, 5, 92, 13, 0, 0, TAU); ctx.fill();
    ctx.scale(flip, 1);
    const hip = [q.hx, q.hy], up = (d, side = 0) => [hip[0] + Math.sin(q.lean) * d + Math.cos(q.lean) * side, hip[1] - Math.cos(q.lean) * d + Math.sin(q.lean) * side];
    const leg = (art, f, ox) => {
      const [a, jx, jy, b] = reach(hip[0] + ox, hip[1] + 4, (f.x - p.x) / flip, -12 - f.lift, 94, 88, -1);
      bone(art.shin, jx, jy, b); bone(art.thigh, hip[0] + ox, hip[1] + 4, a);
    };
    const arm = (art, tx, ty, ox) => {
      const [x, y] = up(108, ox), [a, jx, jy, b] = reach(x, y, tx, ty, 70, 74, 1);
      bone(art.upper, x, y, a); bone(art.fore, jx, jy, b);
    };
    leg(p.art.far, p.feet[0], 9);
    arm(p.art.far, q.ax, q.ay, 20);
    leg(p.art.near, p.feet[1], -9);
    ctx.save(); ctx.translate(...hip); ctx.rotate(q.lean); ctx.drawImage(p.art.torso, -65, -160, 130, 190); ctx.restore();
    const [nx, ny] = up(134, 2);
    ctx.save(); ctx.translate(nx, ny); ctx.rotate(q.lean * 0.4 + q.nod); ctx.drawImage(p.art.head, -46, -92, 110, 120);
    const open = p === double && talking ? 1.5 + Math.abs(Math.sin(clock * 13) * Math.sin(clock * 5.3)) * 7 : q.nod < -0.35 ? 5 : 1.4;
    ctx.fillStyle = '#3d120d'; ctx.beginPath(); ctx.ellipse(30, -9, 6, open, 0.1, 0, TAU); ctx.fill();
    ctx.restore();
    arm(p.art.near, q.bx, q.by, -20);
    ctx.restore();
    // Seeing stars.
    if (p.to === FLOORED && q.hy > -60) for (let i = 0; i < 4; i++) {
      const a = clock * 3 + (i * TAU) / 4, [hx, hy] = up(200);
      star(cx + (p.x + p.side * hx + Math.cos(a) * 44) * s, floor + (hy + Math.sin(a) * 11) * s, (6 + Math.sin(a) * 1.5) * s, a, '#ffe2a0', 5);
    }
  }
  function star(x, y, r, spin, colour, n = 9) {
    ctx.fillStyle = colour; ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = spin + (i / (n * 2)) * TAU, d = i % 2 ? r * 0.45 : r * (n > 5 ? 0.8 + ((i * 7) % 5) * 0.09 : 1); ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    ctx.closePath(); ctx.fill();
  }

  function yeller(ctx, p, loud, face) {
    const s = p.scale, up = still ? 0 : Math.abs(Math.sin(clock * p.pace * 0.6 + p.phase)) * loud * 13 * s, y = p.y - up;
    const pump = still ? 0 : Math.sin(clock * p.pace + p.phase) * 0.3 * loud;
    p.up += ((loud > 0.12 + p.keen * 0.75 ? 1 : 0) - p.up) * (still ? 1 : face ? 0.4 : 0.13);
    [-1, 1].forEach((m, i) => {
      if (!p.arms[i] || p.up < 0.1) return;
      ctx.save(); ctx.translate(p.x + m * 78 * s, y - 34 * s); ctx.scale(s, s); ctx.rotate(-m * (0.5 + p.up * 2.3 + pump));
      ctx.drawImage(p.arm, -p.arm.pad, -p.arm.pad, p.arm.width / p.arm.scale, p.arm.height / p.arm.scale);
      ctx.restore();
    });
    ctx.drawImage(p.art, p.x - 130 * s, y - 262 * s, 260 * s, 470 * s);
    if (face) {
      const open = 1.5 + loud * (5 + p.keen * 8) * (still ? 1 : 0.65 + 0.35 * Math.sin(clock * p.pace * 1.6 + p.phase));
      ctx.fillStyle = '#3a100d'; ctx.beginPath(); ctx.ellipse(p.x, y - 121 * s, (8 + loud * 4) * s, Math.max(1.5, open) * s, 0, 0, TAU); ctx.fill();
    }
  }

  function frame(ms) {
    const real = Math.min(0.04, (ms - last) / 1000 || 0.016);
    last = ms;
    glow += ((on ? 1 : 0) - glow) * (still ? 1 : 0.25);
    slide += (slideTo - slide) * (still ? 1 : 0.07);
    // Lights out also stops the fight, so the switch doubles as a pause.
    if (!still && glow > 0.05) {
      stop -= real;
      const dt = stop > 0 ? real * 0.06 : real;
      clock += dt;
      think();
      queue = queue.filter(e => { if (e.when > clock) return true; e.run(); return false; });
      for (const p of [you, double]) for (let i = 0; i < 2; i++) move(p, dt / 2);
      speed += -swing * 0.0032 + Math.sin(clock * 0.7) * 0.000035;
      speed *= 0.985; swing = clamp(swing + speed, -0.5, 0.5);
      shake *= 0.86;
      noise += ((clock < hushed ? 0 : mode === 'fight' ? 0.45 : talking ? 0.05 : 0.18) - noise) * dt * (clock < hushed ? 9 : 1.6);
      bits = bits.filter(b => (b.age += dt) < b.life);
      for (const b of bits) if (b.vx !== undefined) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.kind !== 'dust') b.vy += 900 * dt;
        if (b.kind === 'tooth' && b.y > -4) { b.y = -4; b.vy *= -0.45; b.vx *= 0.6; }
      }
    } else if (still) for (const p of [you, double]) { p.x = p.side * -GAP; p.turn = p.face = p === double && mode === 'rest' ? 1 : p.side; Object.assign(p.pose, p.to); p.feet = ['fx', 'gx'].map(k => ({ x: p.x + p.face * p.to[k], lift: 0, t: 1 })); }

    const light = glow;
    // Beside the words on a wide screen, smaller and underneath them on a narrow one.
    const cx = middle();
    S = full * (W < 960 ? 1 - slide * 0.32 : 1);
    const cord = H * 0.12, lx = cx + Math.sin(swing) * cord, ly = Math.cos(swing) * cord;
    const far = Math.max(H * 0.78, Math.min(W * 0.5, H * 1.05)), gx = cx + Math.sin(swing) * H * 0.42, gy = Math.cos(swing) * H * 0.42;
    const warmth = (c, x, y, w, h) => {
      // Painted with the slow layer, so it stays put. The dark around it is what swings.
      const warm = c.createRadialGradient(cx, cord, 0, cx, H * 0.42, far);
      warm.addColorStop(0, `rgba(255,205,110,${0.95 * light})`); warm.addColorStop(0.6, `rgba(255,150,60,${0.4 * light})`); warm.addColorStop(1, 'rgba(255,140,50,0)');
      c.fillStyle = warm;
      c.fillRect(x, y, w, h);
    };
    const jx = Math.sin(ms * 0.09) * shake, jy = Math.cos(ms * 0.12) * shake * 0.6;

    ctx.setTransform(dpr, 0, 0, dpr, jx * dpr, jy * dpr);
    // The crowd is painted at half size, about fifteen times a second. The fighters get every frame.
    if (ms - drawn > 62 || Math.abs(slideTo - slide) > 0.004 || Math.abs((on ? 1 : 0) - glow) > 0.01 || drawn < 0) {
      drawn = ms;
      const b = back.getContext('2d'), k = dpr * 0.5;
      b.setTransform(k, 0, 0, k, 8 * k, 8 * k);
      b.drawImage(room, -8, -8, W + 16, H + 16);
      for (const p of crowd) if (p.x > -130 * p.scale && p.x < W + 130 * p.scale) yeller(b, p, noise, true);
      // They fall away into the dark; the ring is what's lit.
      b.drawImage(ring, cx - W, 0, W * 2, H);
      b.globalCompositeOperation = 'soft-light'; warmth(b, -8, -8, W + 16, H + 16); b.globalCompositeOperation = 'source-over';
      const n = near.getContext('2d');
      n.setTransform(k, 0, 0, k, 8 * k, -H * 0.5 * k);
      n.clearRect(-8, H * 0.5, W + 16, H * 0.5);
      for (const p of front) if (p.x > -130 * p.scale && p.x < W + 130 * p.scale) yeller(n, p, noise * 0.9, false);
    }
    ctx.drawImage(back, -8, -8, W + 16, H + 16);
    for (const b of bits) if (b.kind === 'dust') { ctx.fillStyle = `rgba(214,196,160,${0.22 * (1 - b.age / b.life)})`; ctx.beginPath(); ctx.arc(cx + b.x * S, floor + b.y * S, b.size * (1 + b.age) * S, 0, TAU); ctx.fill(); }
    const lead = you.to === FLOORED || double.to === DUCK ? [you, double] : [double, you];
    for (const p of lead) if (p.feet) drawBody(p, cx);

    // Night everywhere, then the bulb takes some of it back.
    const d = dark.getContext('2d'), q = 0.25;
    d.setTransform(q, 0, 0, q, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, W + 4, H + 4);
    d.fillStyle = '#0a0d10f4';
    d.fillRect(0, 0, W + 4, H + 4);
    d.globalCompositeOperation = 'destination-out';
    const g = d.createRadialGradient(lx, ly + H * 0.1, 0, gx, gy, far);
    g.addColorStop(0, `rgba(0,0,0,${light})`); g.addColorStop(0.42, `rgba(0,0,0,${0.94 * light})`); g.addColorStop(0.62, `rgba(0,0,0,${0.5 * light})`); g.addColorStop(0.82, `rgba(0,0,0,${0.16 * light})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g;
    d.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(dark, -8, -8, W + 16, H + 16);

    if (light > 0.3) for (const b of bits) {
      const x = cx + b.x * S, y = floor + b.y * S, k = 1 - b.age / b.life;
      if (b.kind === 'pow') { star(x, y, b.size * (0.7 + (1 - k) * 0.6) * S, b.spin, `rgba(255,246,223,${k})`); star(x, y, b.size * 0.5 * S, b.spin + 0.3, `rgba(226,88,42,${k})`); }
      if (b.kind === 'sweat') { ctx.fillStyle = `rgba(255,244,214,${k})`; ctx.beginPath(); ctx.arc(x, y, b.size * S, 0, TAU); ctx.fill(); }
      if (b.kind === 'tooth') { ctx.save(); ctx.translate(x, y); ctx.rotate(b.age * 9 * (b.y < -5 ? 1 : 0)); ctx.fillStyle = '#fff8e6'; ctx.fillRect(-b.size * S, -b.size * 1.2 * S, b.size * 2 * S, b.size * 2.4 * S); ctx.restore(); }
    }

    // Cord and bulb, one stiff piece hung from the ceiling.
    ctx.save();
    ctx.translate(cx, 0); ctx.rotate(-swing); ctx.translate(0, cord);
    ctx.strokeStyle = '#0b0a09'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -cord - 40); ctx.lineTo(0, -24); ctx.stroke();
    if (light > 0.02) {
      const halo = ctx.createRadialGradient(0, 4, 0, 0, 4, 130);
      halo.addColorStop(0, `rgba(255,228,160,${0.75 * light})`); halo.addColorStop(0.25, `rgba(255,200,110,${0.22 * light})`); halo.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = halo; ctx.fillRect(-130, -126, 260, 260);
    }
    ctx.fillStyle = '#1b1613'; ctx.fillRect(-7, -27, 14, 17);
    ctx.fillStyle = light > 0.3 ? '#fff3cf' : '#59564a';
    ctx.beginPath(); ctx.moveTo(-6, -11); ctx.bezierCurveTo(-8, -3, -15, 2, -14, 11); ctx.arc(0, 11, 14, Math.PI, 0, true); ctx.bezierCurveTo(15, 2, 8, -3, 6, -11); ctx.fill();
    ctx.restore();
    bulb = [lx, ly];

    // The backs of the people standing in front of you.
    ctx.setTransform(dpr, 0, 0, dpr, jx * -0.6 * dpr, 0);
    ctx.drawImage(near, -8, H * 0.5, W + 16, H * 0.5);
    requestAnimationFrame(frame);
  }

  let wait;
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(resize, 120); });
  resize();
  if (still) { you.to = REEL; double.to = { ...GUARD, hx: 34, lean: 0.42, bx: 168, by: -332 }; }
  requestAnimationFrame(frame);

  return {
    // Someone throws one: 'you', 'double', or whoever's turn it is.
    punch(who) {
      if (still || clock < hushed) return;
      const p = who === 'you' ? you : who === 'double' ? double : rnd() > 0.35 ? double : you;
      if (mode !== 'fight') {
        if (p === double) { speed += 0.014; noise = 0.5; return; }
        // He gets up off the floor for this.
        double.turn = -1; you.to = GUARD;
        at(0.4, () => swingAt(you, 'hook', 'hit'));
        at(1.15, () => { double.to = STAND; double.turn = 1; you.to = FLOORED; });
        return;
      }
      if (clock < you.busy - 0.2) return;
      queue = [];
      swingAt(p, pick(['jab', 'cross', 'hook', 'jab', 'upper'], Math.floor(rnd() * 5)), 'hit');
      nextMove = clock + 0.9;
    },
    fight() { mode = 'fight'; queue = []; talking = false; you.to = double.to = GUARD; you.turn = 1; double.turn = -1; you.busy = 0; nextMove = clock + 0.7; },
    knock,
    step(v) { slideTo = v ? 1 : 0; },
    talk(v) { talking = v; },
    hush(seconds) { queue = []; hushed = clock + seconds; },
    lights(v) { on = v; speed += 0.01; },
    // What is under the finger: the bulb, a fighter, someone in the crowd, or nothing.
    hit(x, y) {
      if (Math.hypot(x - bulb[0], y - bulb[1]) < 44) return { bulb: true };
      const cx = middle();
      if (Math.abs(x - cx) < 190 * S && y > floor - 400 * S && y < floor + 20) return { fighter: x < cx ? 'double' : 'you' };
      const p = [...crowd].reverse().find(c => Math.hypot(x - c.x, y - (c.y - 150 * c.scale)) < 62 * c.scale);
      return p ? { x: p.x, y: p.y - 235 * p.scale } : null;
    },
  };
}
