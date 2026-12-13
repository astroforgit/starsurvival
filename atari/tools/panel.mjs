// Orpheus flight console. All coordinates are native VBXE pixels.
// The final 1536 bytes of the 64K surface hold icons and gauge strips.
import { readFileSync, writeFileSync } from "node:fs";
const sheet = Buffer.alloc(65536);
const mix = (a, b, f) => a.map((n, i) => Math.round(n + (b[i] - n) * f));
const rgb = (h) => [16, 8, 0].map((n) => (h >> n) & 255);
const palette = [];
function ramp(a, b, n = 8) {
  for (let i = 0; i < n; i++) palette.push(...mix(rgb(a), rgb(b), i / (n - 1)));
}
ramp(0x010503, 0x10361e, 20);
ramp(0x11391f, 0x49ac60, 40);
ramp(0x4ab062, 0x8bee91, 24);
ramp(0x90f198, 0xddffd5, 12);

// A square-cut display alphabet. UI labels use 5 pixels, live text has
// a thin stroke in an 8-pixel cell. Each pair is a row of bits.
const face = {
  A: "0e11111f111111",
  B: "1e11111e11111e",
  C: "0f10101010100f",
  D: "1e11111111111e",
  E: "1f10101e10101f",
  F: "1f10101e101010",
  G: "0f10101711110f",
  H: "1111111f111111",
  I: "0e04040404040e",
  J: "0702020212120c",
  K: "11121418141211",
  L: "1010101010101f",
  M: "111b1515111111",
  N: "11191915131311",
  O: "0e11111111110e",
  P: "1e11111e101010",
  Q: "0e11111115120d",
  R: "1e11111e141211",
  S: "0f10100e01011e",
  T: "1f040404040404",
  U: "1111111111110e",
  V: "11111111110a04",
  W: "1111111515150a",
  X: "11110a040a1111",
  Y: "11110a04040404",
  Z: "1f01020408101f",
  " ": "00000000000000",
  0: "0e11111319110e",
  1: "040c040404040e",
  2: "1e01010e10101f",
  3: "1e01010e01011e",
  4: "1212121f020202",
  5: "1f10101e01011e",
  6: "0f10101e11110e",
  7: "1f010102040404",
  8: "0e11110e11110e",
  9: "0e11110f01011e",
  "+": "0004041f040400",
  "-": "0000001f000000",
  ":": "00040000000400",
  ".": "00000000000606",
  "/": "01010204081010",
  "!": "04040404040004",
  "?": "0e110102040004",
  ",": "00000000000408",
  "<": "01020408040201",
  ">": "10080402040810",
  "=": "00001f001f0000",
  _: "0000000000001f",
  "[": "0e08080808080e",
  "]": "0e02020202020e",
  "(": "02040808080402",
  ")": "08040202020408",
  "'": "04040800000000",
  '"': "0a0a0000000000",
  "#": "0a0a1f0a1f0a0a",
  "%": "19190204081313",
  "*": "00150e1f0e1500",
  $: "040f140e051e04",
  "&": "0c12140815120d",
  "@": "0e11171517100e",
  ";": "00040000000408",
  "^": "040a1100000000",
  "\\": "10100804020101"
};
const rows = (ch) => Buffer.from(face[ch], "hex");
const font = Buffer.alloc(512);
for (let ch = 32; ch < 96; ch++) {
  rows(String.fromCharCode(ch)).forEach((bits, y) => {
    const wide = bits << 2;
    font[(ch - 32) * 8 + y] = wide;
  });
}
// ASCII underscore is unused by the game. Reserve its cell for a padlock.
font.set([0x38, 0x44, 0x44, 0xfe, 0xee, 0xee, 0xfe, 0], 63 * 8);
const px = (x, y, c) => {
  if (x < 0 || x >= 320 || y < 0 || y >= 200 || !Number.isInteger(c)) throw Error([x, y, c]);
  sheet[320 * y + x] = c;
};
function box(x, y, w, h, c) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c);
}
function line(x, y, u, v, c) {
  const n = Math.max(Math.abs(x - u), Math.abs(y - v), 1);
  for (let i = 0; i <= n; i++) px(Math.round(x + ((u - x) * i) / n), Math.round(y + ((v - y) * i) / n), c);
}
// The glass and static linework are generated directly in native pixels.
// Levels 64..159 run from black to the hottest phosphor strikes.
function label(x, y, str, color, advance = 6) {
  for (const ch of str) {
    rows(ch).forEach((bits, j) => {
      for (let i = 0; i < 5; i++) if (bits & (16 >> i)) px(x + i, y + j, color);
    });
    x += advance;
  }
}
function path(points, c) {
  for (let i = 1; i < points.length; i++) line(...points[i - 1], ...points[i], c);
}
function rect(x, y, w, h, c) {
  path(
    [
      [x, y],
      [x + w - 1, y],
      [x + w - 1, y + h - 1],
      [x, y + h - 1],
      [x, y]
    ],
    c
  );
}
function bracket(x, y, w, h, c) {
  for (const [u, a] of [
    [x, 1],
    [x + w - 1, -1]
  ])
    for (const [v, b] of [
      [y, 1],
      [y + h - 1, -1]
    ]) {
      path(
        [
          [u + a * 4, v],
          [u, v],
          [u, v + b * 3]
        ],
        c
      );
    }
}
function hatch(x, y, n, c) {
  for (let i = 0; i < n; i++) line(x + i * 4, y + 4, x + i * 4 + 2, y, c);
}
function grid(x, y, w, h, p) {
  for (let u = x; u < x + w; u += p) box(u, y, 1, h, 79);
  for (let v = y; v < y + h; v += p) box(x, v, w, 1, 79);
}
box(0, 0, 320, 200, 72);
// A subtly curved glass perimeter keeps the text baselines straight.
for (let x = 6; x < 314; x++) {
  const d = Math.round(3 * ((x - 160) / 154) ** 4);
  px(x, 2 + d, 135);
  px(x, 197 - d, 123);
}
for (let y = 5; y < 195; y++) {
  const d = Math.round(3 * ((y - 100) / 95) ** 4);
  px(3 + d, y, 126);
  px(316 - d, y, 126);
}
label(11, 7, "SYS STATUS", 154, 7);
label(83, 7, "//", 135);
label(99, 7, "ORPHEUS", 147, 7);
path(
  [
    [6, 16],
    [146, 16],
    [152, 10],
    [155, 10]
  ],
  136
);
hatch(151, 5, 2, 129);
for (const [x, name] of [
  [166, "COMMAND"],
  [247, "LOAD"],
  [294, "MOD"]
])
  label(x, 7, name, 139);
hatch(216, 8, 5, 116);
hatch(276, 8, 3, 111);
line(154, 16, 313, 16, 119);

const ys = [18, 32, 46, 80, 94, 108, 122, 63];
const labels = [
  "POWER",
  "LIFE SUPPORT",
  "PROCESSING",
  "ENGINEERING",
  "GUIDANCE",
  "ENGINES",
  "SENSORS",
  "RADIATION"
];
for (const [i, y] of ys.entries()) {
  const rad = i === 7;
  if (!rad) {
    line(7, y + 13, 312, y + 13, 101);
    for (const x of [100, 158, 242, 293]) box(x, y + 3, 1, 7, 92);
    for (const x of [100, 158, 242, 293]) box(x - 1, y + 13, 3, 1, 115);
    line(20, y + 3, 18, y + 9, 110);
    if (i < 3) for (let k = 0; k < 3; k++) box(300 + 3 * k, y + 4, 2, 5, 89);
    if (i === 6) hatch(299, y + 4, 3, 98);
  } else {
    hatch(9, 67, 3, 128);
    line(6, 61, 106, 61, 133);
    path(
      [
        [107, 61],
        [112, 63],
        [150, 63],
        [155, 61],
        [313, 61]
      ],
      121
    );
    line(6, 77, 313, 77, 126);
  }
  let cur = 34;
  for (const ch of labels[i]) {
    label(cur - (ch === "I" ? 1 : 0), y + 3, ch, rad ? 151 : 139);
    cur += ch === "I" ? 4 : ch === " " ? 2 : 6;
  }
  for (let k = 0; k < 10; k++) {
    const x = 105 + k * 5;
    box(x, y + 4, 4, 6, 81);
    line(x, y + 9, x + 3, y + 9, 94);
    if (k === 7 && !rad) line(x + 2, y + 2, x + 3, y + 2, 130);
  }
}
label(166, 66, "MET", 126);
label(249, 66, "MODE", 120);
label(232, 66, "//", 98);

// Draw a wireframe from octagonal cross-sections along the ship's axis.
grid(8, 139, 92, 53, 6);
bracket(9, 139, 90, 52, 126);
function project(u, v, z) {
  return [Math.round(54 + u * 0.88 + v * 0.78), Math.round(165 - u * 0.42 + v * 0.43 - z * 0.96)];
}
function hull(v, z, sections) {
  let last;
  for (const [u, r] of sections) {
    const ring = Array.from({ length: 8 }, (_, k) => {
      const a = (k * Math.PI) / 4 + Math.PI / 8;
      return project(u, v + r * Math.cos(a), z + r * Math.sin(a) * 0.78);
    });
    for (let k = 0; k < 8; k++) {
      if (last) line(...last[k], ...ring[k], k < 4 ? 134 : 100);
      line(...ring[k], ...ring[(k + 1) % 8], k < 4 ? 117 : 93);
    }
    last = ring;
  }
}
for (const side of [-1, 1]) {
  for (const u of [-12, 6])
    for (const w of [0, 3]) line(...project(u + w, side * 4, 0), ...project(u + w, side * 17, 0), 115);
  hull(side * 17, 0, [
    [-22, 3],
    [-20, 4],
    [-17, 4],
    [-16, 5],
    [-5, 5],
    [6, 5],
    [9, 4],
    [12, 2]
  ]);
}
hull(0, 0, [
  [-30, 4],
  [-27, 6],
  [-22, 6],
  [-20, 8],
  [-15, 8],
  [-12, 6],
  [1, 6],
  [5, 9],
  [17, 9],
  [22, 7],
  [28, 6],
  [33, 2]
]);
hull(0, 8, [
  [4, 2],
  [9, 4],
  [15, 4],
  [17, 2]
]);
for (let j = 0; j < 3; j++) line(24 + j * 3, 181 + j, 16 + j * 3, 185 + j, 106);
for (const [x, y] of [
  [18, 156],
  [86, 178],
  [61, 187],
  [40, 145]
]) {
  line(x - 2, y, x + 2, y, 105);
  line(x, y - 2, x, y + 2, 105);
}
path(
  [
    [13, 149],
    [27, 149],
    [34, 156]
  ],
  123
);
path(
  [
    [76, 175],
    [82, 182],
    [94, 182]
  ],
  118
);
box(12, 147, 3, 3, 145);
box(93, 181, 2, 2, 144);
line(102, 136, 102, 194, 115);

// Receiver, scope and mission sequence. Telemetry gives way to live events.
line(103, 136, 313, 136, 130);
label(109, 139, "NAV-TELEMETRY", 146);
path(
  [
    [210, 142],
    [217, 142],
    [221, 138],
    [275, 138]
  ],
  123
);
hatch(225, 140, 5, 112);
label(109, 151, "LINK", 133);
label(109, 160, "ACTIVE", 147);
grid(150, 147, 126, 21, 6);
let prev = 0;
for (let x = 150; x <= 275; x++) {
  const n = x - 150;
  const v = Math.round(
    157 +
      Math.sin(n * 0.39) * 1.6 +
      Math.sin(n * 0.81) +
      6 * Math.sin(n * 0.68) * Math.pow(Math.cos(n * 0.102), 8)
  );
  if (prev) line(x - 1, prev, x, v, 134);
  prev = v;
}
// Palette slots 160..191 encode angle. Rotate their RGB values in place.
for (let i = 0; i < 32; i++) {
  const level = [77, 82, 89, 99, 112, 149][i] ?? 74;
  palette.push(...palette.slice((level - 64) * 3, (level - 63) * 3));
}
const cx = 295,
  cy = 153;
for (let j = -13; j <= 13; j++)
  for (let i = -13; i <= 13; i++) {
    const r = Math.hypot(i, j),
      a = Math.atan2(j, i);
    if (r > 13.5) continue;
    let ink = 160 + (Math.floor(((a + 1.6) * 16) / Math.PI) & 31);
    if (i === 0 || j === 0) ink = 102;
    if ([4, 8.5, 13].some((d) => Math.abs(r - d) < 0.46)) ink = 117;
    px(cx + i, cy + j, ink);
  }

for (const [x, y] of [
  [299, 147],
  [288, 155],
  [300, 159]
]) {
  box(x - 1, y, 3, 1, 134);
  box(x, y - 1, 1, 3, 150);
}
bracket(279, 139, 33, 29, 116);
line(103, 170, 313, 170, 126);
for (const [i, name] of ["SCAN", "PLOT", "DRIVE", "SOURCE"].entries()) {
  const x = 105 + i * 52;
  label(x + Math.floor((52 - name.length * 6) / 2), 176, name, 137);
  if (i) line(x - 1, 173, x - 1, 191, 102);
  rect(x + 5, 186, 41, 5, 104);
}

// Bake subtle glow into the read-only surface. The outer glass is darker,
// and alternate scanlines have slightly less energy. Quantize the shadows
// so the image still fits in the XEX loader's compressed staging area.
const original = sheet.slice(0, 64000);
for (let y = 0; y < 200; y++)
  for (let x = 0; x < 320; x++) {
    const i = y * 320 + x;
    const edge = ((x - 160) / 160) ** 4 + ((y - 100) / 100) ** 4;
    let value = original[i];
    if (value >= 160) continue;
    const backdrop = 72 + (y & 1 ? 0 : 2) - Math.floor(edge * 3);
    if (value === 72) {
      const around = [-320, 320, -1, 1].reduce((n, k) => n + Math.max(0, (original[i + k] || 0) - 92), 0);
      value = backdrop + Math.min(11, Math.floor(around / 11) * 2);
      if (
        x < 3 + Math.round(3 * ((y - 100) / 95) ** 4) ||
        x > 316 - Math.round(3 * ((y - 100) / 95) ** 4) ||
        y < 2 + Math.round(3 * ((x - 160) / 154) ** 4) ||
        y > 197 - Math.round(3 * ((x - 160) / 154) ** 4)
      )
        value = 64;
    } else if (value > 93) value -= Math.round(edge * 6) + (y & 1) * 4;
    sheet[i] = Math.max(64, value);
  }
// Reserve two intensities per diagonal hull slice. The hardware sweeps
// a highlight along the ship without touching the grid or redrawing it.
function shade(level) {
  const offset = (level - 64) * 3;
  palette.push(...palette.slice(offset, offset + 3));
}
for (let band = 0; band < 24; band++) {
  shade(97);
  shade(126);
}
for (let y = 147; y <= 184; y++) {
  for (let x = 18; x <= 85; x++) {
    const i = y * 320 + x;
    if (original[i] < 93 || original[i] === 105 || original[i] === 106 || original[i] === 123) continue;
    const band = Math.max(0, Math.min(23, Math.floor((x - 54 - (y - 165) * 0.46) / 2.8 + 12)));
    sheet[i] = 192 + band * 2 + Number(original[i] >= 115);
  }
}
// Only static lettering can lose phosphor. Controls and values retain
// their regular palette even if they use the same glyph.
const intermittent = [
  [46, 7],
  [120, 7],
  [178, 7],
  [253, 7],
  [46, 35],
  [52, 83],
  [40, 125],
  [145, 139]
];
for (const [n, [x, y]] of intermittent.entries()) {
  shade(140);
  let count = 0;
  for (let j = y; j < y + 7; j++)
    for (let i = x; i < x + 5; i++) {
      if (original[j * 320 + i] >= 130) {
        sheet[j * 320 + i] = 240 + n;
        count++;
      }
    }
  if (count < 5) throw Error("Empty flicker glyph " + n);
}
for (const level of [136, 110, 89]) shade(level);
// Three tapered exhaust traces extend aft from the projected nozzles.
for (const [u, v, len] of [
  [-22, -17, 9],
  [-30, 0, 14],
  [-22, 17, 9]
]) {
  const [x, y] = project(u, v, 0);
  for (let i = 1; i <= len; i++) {
    const j = y + Math.round(i * 0.48);
    const c = 248 + Math.floor(((i - 1) * 3) / len);
    px(x - i, j, c);
    if (i <= 4) px(x - i, j - 1, c + 1);
  }
}
// Different hatch patterns keep critical, degraded and online readings
// distinct even when displayed on a monochrome monitor.
for (let k = 0; k < 3; k++)
  for (let j = 0; j < 6; j++)
    for (let x = 0; x < 50; x++) {
      const col = x % 5;
      const level =
        k === 0
          ? j === 0 || j === 5 || col === 0 || col === 3
            ? 152
            : 87
          : k === 1
          ? (col + j) % 3 === 0
            ? 91
            : 134
          : j % 2
          ? 134
          : 148;
      sheet[0xfc00 + k * 300 + j * 50 + x] = col === 4 ? 72 : level;
    }

// Multicolour 8x8 sprite cells at $4fa00. Zero skips the destination.
const masks = [
  [0x1c, 0x38, 0x70, 0xfe, 0x3c, 0x18, 0x30, 0x20],
  [0x66, 0xff, 0xff, 0xff, 0x7e, 0x3c, 0x18, 0],
  [0x54, 0xfe, 0x82, 0xba, 0xba, 0x82, 0xfe, 0x54],
  [0x0c, 0x1c, 0x19, 0x1e, 0x38, 0x70, 0xe0, 0x60],
  [0x18, 0x3c, 0x5a, 0x99, 0xff, 0x5a, 0x3c, 0x18],
  [0x18, 0x3c, 0x3c, 0x7e, 0x5a, 0xdb, 0x18, 0x18],
  [0x02, 0x05, 0x28, 0x37, 0x1e, 0x0c, 0x18, 0x3c],
  [0x66, 0xe7, 0xc3, 0x18, 0x18, 0x24, 0x3c, 0x18]
];
masks.forEach((mask, i) =>
  mask.forEach((row, y) => {
    for (let x = 0; x < 8; x++)
      if (row & (128 >> x)) {
        const shade = Math.min(i === 6 || i === 2 ? 3 : 6, Math.floor((x + y * 2) / 3));
        sheet[0xfa00 + 64 * i + y * 8 + x] = [148, 143, 146, 139, 145, 143, 149, 150][i] - shade;
      }
  })
);

// Literal runs use 1..127, matches use a 12-bit ring offset and 3..255 bytes.
// The loader needs one page of VBXE memory and a 4 KiB history in main RAM.
function pack(bytes) {
  const prev = new Map(),
    output = [],
    literal = [];
  function flush() {
    if (literal.length) output.push(literal.length, ...literal.splice(0));
  }
  for (let i = 0; i < bytes.length; ) {
    const key = bytes.readUInt16LE(Math.min(i, bytes.length - 2));
    let len = 0,
      from = 0;
    const candidates = prev.get(key) || [];
    for (let k = candidates.length - 1; k >= 0; k--) {
      const j = candidates[k];
      if (i - j > 4096) break;
      let n = 0;
      while (n < 255 && i + n < bytes.length && bytes[i + n] === bytes[j + n]) n++;
      if (n > len) {
        len = n;
        from = j;
      }
      if (n === 255) break;
    }
    if (len >= 3) {
      flush();
      output.push(128 + (Math.min(10, len) - 3) * 16 + ((from >> 8) & 15), from & 255);
      if (len >= 10) output.push(len - 10);
    } else {
      literal.push(bytes[i]);
      len = 1;
      if (literal.length === 127) flush();
    }
    for (let j = i; j < Math.min(i + len, bytes.length - 1); j++) {
      const k = bytes.readUInt16LE(j);
      if (!prev.has(k)) prev.set(k, []);
      prev.get(k).push(j);
    }
    i += len;
  }
  flush();
  output.push(0);
  return Buffer.from(output);
}
const packed = pack(sheet);
if (process.argv.includes("--raw")) {
  writeFileSync(1, sheet);
  process.exit(0);
}
if (packed.length > 0x5000) throw Error("Panel exceeds loader space: " + packed.length);
// The title strip uses the same instrument glass as the cockpit.
// The console sheet is already packed. Reuse its drawing buffer for the strip.
sheet.fill(64, 0, 320 * 48);
for (let y = 2; y < 46; y++) box(5, y, 310, 1, y % 2 ? 72 : 74);
path(
  [
    [5, 12],
    [5, 4],
    [8, 1],
    [142, 1],
    [146, 5],
    [311, 5],
    [314, 8],
    [314, 42],
    [311, 45],
    [8, 45],
    [5, 42],
    [5, 12]
  ],
  124
);
line(6, 16, 313, 16, 101);
label(12, 6, "ORPHEUS", 147, 7);
label(64, 6, "//", 113);
label(80, 6, "FLIGHT DECK", 128);
hatch(153, 9, 7, 111);
label(245, 8, "SYS READY", 143);
box(304, 9, 4, 4, 148);
for (const [x, key, name] of [
  [11, "D", "DIFFICULTY"],
  [114, "M", "AUDIO"]
]) {
  rect(x, 21, 17, 18, 125);
  box(x + 1, 22, 15, 16, 93);
  label(x + 6, 27, key, 155);
  label(x + 23, 20, name, 121);
}
line(108, 20, 108, 41, 98);
for (let y = 20; y < 42; y++) box(207, y, 101, 1, y % 2 ? 140 : 143);
bracket(205, 18, 105, 26, 151);
box(211, 24, 36, 14, 76);
label(214, 28, "SPACE", 151);
label(253, 28, "START", 69, 7);
for (let i = 0; i < 2; i++)
  path(
    [
      [292 + i * 5, 27],
      [296 + i * 5, 31],
      [292 + i * 5, 35]
    ],
    78
  );
const menu = sheet.subarray(0, 320 * 48);

const assets = {
  "menu.raw": menu,
  "console.lz": packed,
  "console.fnt": font,
  "console.pal": Buffer.from(palette)
};
for (const [name, data] of Object.entries(assets)) {
  const url = new URL("../" + name, import.meta.url);
  if (process.argv.includes("--check")) {
    if (!readFileSync(url).equals(data)) throw Error("Run npm run panel");
  } else writeFileSync(url, data);
}
console.log("Orpheus panel", packed.length, "bytes");
