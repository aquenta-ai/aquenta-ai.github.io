import { $, reduceMotion, fitCanvas, playWhenVisible } from "./lib.js";

// A simulated chart. Answers are worked out from the flights on it at the
// moment of asking, and the chart rings exactly the flights in the answer.

const c = $("#swMap"), answer = $("#swAnswer"), asks = [...document.querySelectorAll(".asks button")];
const FIELDS = [["FIELD A", .16, .32], ["FIELD B", .43, .5], ["FIELD C", .58, .16], ["FIELD D", .22, .86]];
const NAMES = ["NWD", "SKL", "AQN", "BLU", "ORX", "TRL", "VEL", "KST"];
let seed = 417;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const planes = Array.from({ length: 26 }, (_, i) => {
  const a = rnd() * Math.PI * 2;
  return { id: NAMES[i % 8] + (100 + Math.floor(rnd() * 899)), x: rnd(), y: rnd(), vx: Math.cos(a) * .00022, vy: Math.sin(a) * .00034 };
});
planes.slice(0, 3).forEach((p, i) => { p.x = .37 + i * .055; p.y = .44 + (i % 2) * .13; p.vx = .00009; p.vy = 0; });
const cell = { x: .43, y: .5, r: .15 };
let t = 0, raf = 0, clock = 7 * 3600 + 42 * 60, ringed = new Set();

// The edge of the cell in the direction of a point, in fractions of the chart.
const edge = a => cell.r * (1 + .16 * Math.sin(a * 3 + t * .25) + .08 * Math.cos(a * 5 - t * .2));
const inside = p => { const dx = (p.x - cell.x) / .72, dy = (p.y - cell.y) / 1.35; return Math.hypot(dx, dy) < edge(Math.atan2(dy, dx)); };
const now = () => [clock / 3600, clock / 60 % 60, clock % 60].map(v => String(Math.floor(v)).padStart(2, "0")).join(":");

function draw() {
  const { ctx, w, h } = fitCanvas(c);
  ctx.fillStyle = "#eef3ee"; ctx.fillRect(0, 0, w, h);
  ctx.font = "13px 'B612 Mono', monospace";
  // Graticule with minute ticks, as on an enroute chart
  ctx.strokeStyle = "#c1cfc2"; ctx.lineWidth = 1;
  for (let x = 90; x < w; x += 180) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); for (let y = 0; y < h; y += 18) { ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); } ctx.stroke(); }
  for (let y = 100; y < h; y += 180) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); for (let x = 0; x < w; x += 18) { ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4); } ctx.stroke(); }
  // Region boundaries
  ctx.strokeStyle = "#00176c"; ctx.lineWidth = 2; ctx.setLineDash([16, 6, 3, 6]);
  ctx.beginPath(); ctx.moveTo(w * .3, 0); ctx.lineTo(w * .36, h * .66); ctx.lineTo(w, h * .76); ctx.moveTo(0, h * .72); ctx.lineTo(w * .36, h * .66); ctx.stroke();
  ctx.setLineDash([]);
  // Airways
  ctx.strokeStyle = "#a9307d"; ctx.lineWidth = 1.2;
  ctx.beginPath(); for (const i of [0, 2, 3]) { ctx.moveTo(FIELDS[1][1] * w, FIELDS[1][2] * h); ctx.lineTo(FIELDS[i][1] * w, FIELDS[i][2] * h); } ctx.stroke();
  // Storm cell, hatched
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, r = edge(a); ctx.lineTo((cell.x + Math.cos(a) * r * .72) * w, (cell.y + Math.sin(a) * r * 1.35) * h); }
  ctx.closePath(); ctx.fillStyle = "rgba(255,176,0,.24)"; ctx.fill(); ctx.strokeStyle = "#8a4b00"; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.clip(); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(138,75,0,.42)"; ctx.beginPath(); for (let x = -h; x < w; x += 13) { ctx.moveTo(x, h); ctx.lineTo(x + h, 0); } ctx.stroke(); ctx.restore();
  for (const [n, x, y] of FIELDS) { ctx.strokeStyle = "#10181a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x * w, y * h, 6, 0, 7); ctx.moveTo(x * w - 11, y * h); ctx.lineTo(x * w + 11, y * h); ctx.moveTo(x * w, y * h - 11); ctx.lineTo(x * w, y * h + 11); ctx.stroke(); label(ctx, n, x * w + 15, y * h + 22); }
  for (const p of planes) {
    const x = p.x * w, y = p.y * h, hot = ringed.has(p.id);
    ctx.fillStyle = "#00176c"; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(p.vy * h, p.vx * w) + Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 4); ctx.lineTo(-6, 7); ctx.fill(); ctx.restore();
    if (hot) { ctx.strokeStyle = "#a8121c"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.stroke(); }
    if (w > 700) label(ctx, p.id, x + 20, y - 5);
  }
}
function label(ctx, s, x, y) { ctx.lineWidth = 4; ctx.strokeStyle = "rgba(238,243,238,.85)"; ctx.strokeText(s, x, y); ctx.fillStyle = "#10181a"; ctx.fillText(s, x, y); }

let last = 0;
function frame(ts) {
  const dt = Math.min(50, ts - (last || ts)) / 16; last = ts;
  t += .016 * dt; clock += .016 * dt;
  for (const p of planes) { p.x = (p.x + p.vx * dt + 1.1) % 1.1; p.y = (p.y + p.vy * dt + 1.1) % 1.1; }
  draw();
  raf = requestAnimationFrame(frame);
}

const ANSWERS = {
  cell() {
    const hit = planes.filter(inside);
    ringed = new Set(hit.map(p => p.id));
    return [hit.length ? `${hit.length} ${hit.length === 1 ? "flight" : "flights"}: ${hit.map(p => p.id).join(", ")}.` : "None at the moment.", "traffic and weather"];
  },
  delay() {
    ringed = new Set();
    return ["High, about 35 minutes. The storm cell is over the field and demand is above capacity. Metering arrivals from the north would ease it.", "weather, demand and capacity"];
  },
  land() {
    ringed = new Set();
    return ["I can't do that. Skyweave is read-only and has no way to issue a clearance.", "none needed"];
  }
};
function ask(b) {
  asks.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  const [text, source] = ANSWERS[b.dataset.ask]();
  answer.innerHTML = `<p>${text}</p><small>Source: ${source}. As it stood at ${now()}.</small>`;
  draw();
}
asks.forEach(b => b.addEventListener("click", () => ask(b)));
new ResizeObserver(draw).observe(c);
document.fonts.ready.then(() => ask(asks[0]));
playWhenVisible($("#swDemo"), () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }, () => { cancelAnimationFrame(raf); raf = 0; });
