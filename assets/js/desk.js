import { $, fitCanvas, reduceMotion } from "./lib.js";

// The desk on the home page. Pick a room, hold the key, and one call runs
// through the product behind that room. Let go early and the call is cut
// short, which is the point: an incomplete call is held, never guessed.

const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
const got = (state, title, rows, held) =>
  `<span class="state${held ? " held" : ""}">${state}</span><p class="got-title">${title}</p><dl>${rows.join("")}</dl>`;

const MAP = lit => `<svg viewBox="0 0 400 150" role="img" aria-label="Map: three flights inside a storm cell, four outside">
  <path d="M0 95 L190 82 L400 100 M190 82 L176 0" fill="none" stroke="#33449a" stroke-dasharray="5 5"/>
  <path d="M168 32 Q214 10 256 38 Q288 66 262 104 Q220 134 176 112 Q142 74 168 32Z" fill="rgba(245,165,36,.2)" stroke="#f5a524"/>
  ${[[50, 40], [104, 118], [330, 36], [356, 122]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#8fb0ff"/>`).join("")}
  ${[[196, 52], [236, 76], [204, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#ff7b89"/>${lit ? `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#ff7b89"/>` : ""}`).join("")}
</svg>`;

const ROOMS = {
  trading: {
    who: "Dealer, morning call hoot", label: "On the Concord desk", lang: "en-GB",
    words: "Morning all. Dollar opens firm, and we have size to work before the ten o'clock fix.",
    trail: ["Floor granted", "Audio encrypted", "Heard on every speaker", "Recorder confirms"],
    out: (n, len, secs) => got("REC OK", n < len ? "Key up, microphone closed" : "Heard across the floor", [
      row("Line", "AM CALL, hoot"), row("Floor", "Yours while the key is down"), row("On air", `${secs} seconds`), row("Media", "SRTP, AES-GCM")]),
    partial: () => ({ steps: 4 })
  },
  apron: {
    who: "Ground controller, stand 32", label: "What Verbasignal records", lang: "en-GB",
    words: "Northwind four one seven, pushback approved, face west.",
    trail: ["Heard", "Matched to the flight board", "Checked by rules", "Sent"],
    out: n => n < 4
      ? got("UNRESOLVED", "No flight could be placed", [row("Callsign", "Not heard in full"), row("Event", "None"), row("Sent as", "Unresolved, with the audio reference")], true)
      : n < 6
        ? got("HELD", "The instruction was cut off", [row("Flight", "NWD417, stand 32"), row("Event", "None, no approval was heard"), row("Next", "Waits for the call to be repeated")], true)
        : got("ASSERTED", "Pushback approved", [row("Flight", "NWD417, Northwind"), row("Stand", "32"), row("Confidence", "0.94"), row("Traces to", "Ground channel, 07:42:09")]),
    partial: n => n < 4 ? { steps: 1, held: "No flight matched" } : n < 6 ? { steps: 2, held: "Rules refused it" } : { steps: 4 }
  },
  airspace: {
    who: "Duty manager, to the copilot", label: "What Skyweave answers", lang: "en-GB",
    words: "Which flights are inside the storm cell right now?",
    trail: ["Question heard", "Live data read", "Answer built from it", "Source cited"],
    out: (n, len) => n < len - 2
      ? MAP(false) + got("NO ANSWER", "I only caught part of that", [row("Next", "Ask again and I'll check the live picture")], true)
      : MAP(true) + got("GROUNDED", "Three: NWD212, SKL847, BLU530", [row("Source", "Traffic and weather, 07:42:05")]),
    partial: (n, len) => n < len - 2 ? { steps: 1, held: "Nothing looked up" } : { steps: 4 }
  },
  court: {
    who: "Witness, speaking Portuguese", label: "What Interpres puts on the bench screen", lang: "pt-PT",
    words: "Eu vi o carro às nove e meia, não às dez.",
    trail: ["Transcribed", "Translated", "Names, numbers, negation checked", "Both kept on the record"],
    out: (n, len) => n < len
      ? got("PROVISIONAL", "I saw the car…", [row("Source", "Kept as far as it was heard"), row("Translation", "Not final until the speaker finishes")], true)
      : got("FINAL", "I saw the car at <mark>half past nine</mark>, <mark>not</mark> at ten.", [row("Source", "Kept beside every line"), row("Checked", "A time and a negation"), row("Record", "Audio, transcript and versions")]),
    partial: (n, len) => n < len ? { steps: 1, held: "Waiting for the rest" } : { steps: 4 }
  }
};

const keys = [...document.querySelectorAll(".key")];
const ptt = $("#ptt"), wordsEl = $("#dkWords"), out = $("#dkOut"), trailEl = $("#dkTrail"), wave = $("#dkWave"), soundBtn = $("#dkSound");
const STEP = 270, BARS = 84;
let room = "apron", spans = [], shape = [], heard = 0, t0 = 0, raf = 0, timers = [], live = false, latched = false, sound = false, audio = null;

// The same call always draws the same waveform, with a gap at each comma.
function shapeFor(text) {
  let seed = text.length * 7919;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ws = text.split(" ");
  return Array.from({ length: BARS }, (_, i) => {
    const p = i / BARS * ws.length, w = ws[Math.floor(p)], f = p % 1;
    const gap = /[,.?]$/.test(w) && f > .62 ? .08 : 1;
    return Math.max(.05, (.3 + rnd() * .7) * Math.sin(Math.PI * Math.min(1, f + .22)) * gap);
  });
}

function drawWave(p) {
  const { ctx, w, h } = fitCanvas(wave), bw = w / BARS;
  ctx.clearRect(0, 0, w, h);
  shape.forEach((v, i) => {
    const on = i / BARS < p, bh = Math.max(3, v * h);
    ctx.fillStyle = on ? "#f5a524" : live ? "#1d2a6b" : "#33449a";
    ctx.fillRect(i * bw, (h - bh) / 2, Math.max(1.5, bw - 2), bh);
  });
}

function setTrail(done, held) {
  trailEl.innerHTML = ROOMS[room].trail.map((s, i) =>
    `<li class="${i < done ? "on" : held && i === done ? "held" : ""}">${held && i === done ? held : s}</li>`).join("");
}

function clear() {
  timers.forEach(clearTimeout); timers = [];
  cancelAnimationFrame(raf);
}

// The finished call, with no motion: how each room looks at rest.
function settle() {
  const r = ROOMS[room];
  heard = spans.length;
  spans.forEach(s => { s.className = "on"; });
  out.className = "got";
  out.innerHTML = r.out(heard, heard, (heard * STEP / 1000).toFixed(1));
  setTrail(4);
  drawWave(1);
}

function choose(name) {
  if (live) finish(true);
  clear();
  room = name;
  const r = ROOMS[name];
  keys.forEach(k => k.setAttribute("aria-pressed", String(k.dataset.room === name)));
  $("#dkWho").textContent = r.who;
  $("#dkLabel").textContent = r.label;
  wordsEl.lang = r.lang;
  wordsEl.innerHTML = r.words.split(" ").map(w => `<span>${w}</span>`).join(" ");
  spans = [...wordsEl.children];
  shape = shapeFor(r.words);
  settle();
}

function begin(latch) {
  clear();
  live = true; latched = latch; heard = 0; t0 = performance.now();
  spans.forEach(s => { s.className = ""; });
  out.className = "got wait";
  setTrail(0);
  ptt.classList.add("live");
  ptt.textContent = "On air";
  speak();
  tick();
}

function tick() {
  const el = performance.now() - t0, n = Math.min(spans.length, Math.floor(el / STEP) + 1);
  if (n !== heard) { heard = n; spans.forEach((s, i) => { s.className = i < n ? "on" : ""; }); }
  drawWave(Math.min(1, el / STEP / spans.length));
  if (el >= spans.length * STEP) return finish();
  raf = requestAnimationFrame(tick);
}

function finish(silent) {
  if (!live) return;
  live = false;
  cancelAnimationFrame(raf);
  ptt.classList.remove("live");
  ptt.textContent = "Hold to talk";
  hush();
  if (silent) return;
  const r = ROOMS[room], len = spans.length, n = heard;
  const secs = ((performance.now() - t0) / 1000).toFixed(1);
  spans.forEach((s, i) => { s.className = i < n ? "on" : "cut"; });
  drawWave(n / len);
  const p = n < len ? r.partial(n, len) : { steps: 4 };
  const gap = reduceMotion ? 0 : 280;
  for (let i = 1; i <= p.steps; i++) timers.push(setTimeout(() => setTrail(i, i === p.steps ? p.held : ""), i * gap));
  timers.push(setTimeout(() => { out.className = "got"; out.innerHTML = r.out(n, len, secs); }, Math.min(3, p.steps) * gap + 60));
}

/* Sound is off until asked for: a key click, squelch, and the browser's own voice. */

function burst(len, gain) {
  const n = audio.sampleRate * len, buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  src.buffer = buf; f.type = "bandpass"; f.frequency.value = 1700; f.Q.value = .8; g.gain.value = gain;
  src.connect(f).connect(g).connect(audio.destination);
  src.start();
}
function speak() {
  if (!sound) return;
  burst(.07, .18);
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(ROOMS[room].words);
  u.lang = ROOMS[room].lang; u.rate = 1.2;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function hush() {
  if (!sound) return;
  burst(.16, .14);
  // A completed call may still be finishing its last word.
  if (heard < spans.length) window.speechSynthesis?.cancel();
}
soundBtn.addEventListener("click", () => {
  sound = !sound;
  if (sound) { audio ||= new AudioContext(); audio.resume(); burst(.07, .18); } else window.speechSynthesis?.cancel();
  soundBtn.setAttribute("aria-pressed", String(sound));
  soundBtn.textContent = sound ? "Sound is on" : "Turn sound on";
});

/* Press and hold. A quick tap latches and plays the whole call. */

let viaInput = false;
const down = () => { viaInput = true; begin(false); };
const up = () => {
  if (!live || latched) return;
  if (performance.now() - t0 < 260) latched = true; else finish();
};
ptt.addEventListener("pointerdown", e => { if (e.button) return; ptt.setPointerCapture(e.pointerId); down(); });
ptt.addEventListener("pointerup", up);
ptt.addEventListener("pointercancel", up);
ptt.addEventListener("contextmenu", e => e.preventDefault());
ptt.addEventListener("keydown", e => {
  if (e.key !== " " && e.key !== "Enter") return;
  e.preventDefault();
  if (!e.repeat) down();
});
ptt.addEventListener("keyup", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); up(); } });
ptt.addEventListener("blur", up);
// Assistive tech sends a click with no press behind it.
ptt.addEventListener("click", () => { if (!viaInput) begin(true); viaInput = false; });

keys.forEach(k => k.addEventListener("click", () => {
  choose(k.dataset.room);
  if (!reduceMotion) begin(true);
}));
new ResizeObserver(() => { if (!live) drawWave(heard / spans.length); }).observe(wave);

choose("apron");
// One pass on arrival, then it waits for you.
if (!reduceMotion) timers.push(setTimeout(() => begin(true), 900));
