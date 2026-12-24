import { $, reduceMotion } from "./lib.js";

// The desk on the home page. Hold the key and one call runs through the
// product behind the chosen room, word by word. Each result may use only the
// words heard so far, so letting go early leaves real gaps in it.
// draw(n, open): n words heard, open while the key is still down.

const st = (kind, text) => `<p class="st ${kind}">${text}</p>`;
const box = (label, value, missing) => `<div class="${missing ? "no" : ""}"><small>${label}</small><b>${value}</b></div>`;

const MAP = lit => `<svg class="minichart" viewBox="0 0 640 210" role="img" aria-label="Chart with a storm cell. Three flights are inside it and four are outside.">
  <g stroke="#c6d2c6">${[80, 160, 240, 320, 400, 480, 560].map(x => `<path d="M${x} 0V210"/>`).join("")}<path d="M0 70H640M0 140H640"/></g>
  <path d="M0 150L300 128L640 160M300 128L280 0" fill="none" stroke="#00176c" stroke-dasharray="9 5"/>
  <path d="M262 44Q330 8 402 50Q452 92 408 152Q338 196 268 160Q218 104 262 44Z" fill="rgba(255,176,0,.3)" stroke="#8a4b00" stroke-width="2"/>
  ${[[84, 52], [168, 172], [540, 44], [578, 188]].map(([x, y]) => `<path d="M${x} ${y - 7}l6 12h-12z" fill="#00176c"/>`).join("")}
  ${[[310, 74, "NWD212"], [372, 106, "SKL847"], [318, 138, "BLU530"]].map(([x, y, id]) => `<path d="M${x} ${y - 7}l6 12h-12z" fill="#00176c"/>${lit ? `<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="#a8121c" stroke-width="2"/><text x="${x + 19}" y="${y + 5}" font-family="B612 Mono,monospace" font-size="14" fill="#10181a">${id}</text>` : ""}`).join("")}
</svg>`;

const DRAFT = ["", "I…", "I saw…", "I saw…", "I saw the car…", "I saw the car…", "I saw the car at nine…", "I saw the car at nine…", "I saw the car at half past nine…", "I saw the car at half past nine, not…", "I saw the car at half past nine, not…"];

const ROOMS = {
  trading: {
    who: "Dealer, on the morning call hoot", lang: "en-GB",
    words: "Morning all. Dollar opens firm, and we have size to work before the ten o'clock fix.",
    draw(n, open, r) {
      const said = r.list.slice(0, n).join(" "), all = n === r.list.length;
      return `<div class="hoot">${box("Channel", "AM CALL")}${box("Floor", open ? "Yours" : "Released")}${box("On air", `${r.secs(n)} s`)}</div>
        <div class="quote"><small>What the other desks heard</small>${said || "&nbsp;"}</div>
        ${open ? st("stop", "Microphone open") : st("", all ? "Key up. The microphone is closed." : "Key up. The microphone closed mid-sentence, and nothing after that went out.")}`;
    }
  },
  apron: {
    who: "Ground controller, on the radio", lang: "en-GB",
    words: "Northwind four one seven, pushback approved, face west.",
    draw(n, open) {
      const flight = n >= 4, ok = n >= 6, dir = n >= 8, gone = v => open ? "&nbsp;" : v;
      const strip = `<div class="fstrip${!open && !ok ? " off" : ""}">
        ${box("Flight", flight ? "NWD417" : gone("Not heard"), !open && !flight)}
        ${box("Stand", flight ? "32" : gone("–"))}
        ${box("Instruction", ok ? "Pushback approved" : gone("Not heard"), !open && !ok)}
        ${box("Direction", dir ? "Face west" : gone("Not heard"), !open && !dir)}</div>`;
      const note = flight ? "<p>Stand 32 comes from the flight board, once the flight is known.</p>" : "";
      if (open) return strip + `<div class="fnotes">${note}</div>` + st("wait", "Listening");
      if (!flight) return strip + st("stop", "Unresolved. No flight can be placed, so none is named.");
      if (!ok) return strip + `<div class="fnotes">${note}</div>` + st("stop", "Held. The flight is known, but no approval was heard.");
      if (!dir) return strip + `<div class="fnotes">${note}</div>` + st("wait", "Sent, with the direction marked as not heard.");
      return strip + `<div class="fnotes">${note}</div>` + st("go", "Sent. Every field traces to the audio at 07:42:09.");
    }
  },
  airspace: {
    who: "Duty manager, asking the copilot", lang: "en-GB",
    words: "Which flights are inside the storm cell right now?",
    draw(n, open) {
      const enough = n >= 7;
      if (open) return MAP(false) + st("wait", "Listening");
      return enough
        ? MAP(true) + `<div class="quote"><small>Answer</small>Three: NWD212, SKL847 and BLU530.</div>` + st("go", "From traffic and weather as they stood at 07:42:05.")
        : MAP(false) + st("stop", "No answer. Only part of the question was heard, so nothing was looked up.");
    }
  },
  court: {
    who: "Witness, speaking Portuguese", lang: "pt-PT",
    words: "Eu vi o carro às nove e meia, não às dez.",
    draw(n, open, r) {
      const all = n === r.list.length, src = r.list.slice(0, n).join(" ") + (all ? "" : "…");
      const en = all ? "I saw the car at <mark>half past nine</mark>, <mark>not</mark> at ten." : `<span class="draft">${DRAFT[n]}</span>`;
      return `<ol class="page"><li><span>14</span><span lang="pt">${src}</span></li><li><span>15</span><span>${en}</span></li></ol>
        ${open ? st("wait", "Draft. It changes as the witness speaks.") : all
          ? st("go", "Final. The time and the negation were checked against the original.")
          : st("wait", "Still a draft. It stays marked that way until the sentence is finished.")}`;
    }
  }
};
const STEP = 290;
for (const r of Object.values(ROOMS)) {
  r.list = r.words.split(" ");
  r.secs = n => (n * STEP / 1000).toFixed(1);
}

const keys = [...document.querySelectorAll(".key")];
const ptt = $("#ptt"), pttText = $("#pttText"), wordsEl = $("#dkWords"), out = $("#dkOut"), said = $("#dkSaid"), soundBtn = $("#dkSound");
let room = "apron", spans = [], heard = 0, t0 = 0, raf = 0, live = false, latched = false, sound = false, audio = null;

const paint = open => { out.innerHTML = ROOMS[room].draw(heard, open, ROOMS[room]); };

function choose(name) {
  if (live) finish();
  room = name;
  const r = ROOMS[name];
  keys.forEach(k => k.setAttribute("aria-pressed", String(k.dataset.room === name)));
  $("#dkWho").textContent = r.who;
  wordsEl.lang = r.lang;
  wordsEl.innerHTML = r.list.map(w => `<span class="on">${w}</span>`).join(" ");
  spans = [...wordsEl.children];
  heard = spans.length;
  paint(false);
}

function begin(latch) {
  cancelAnimationFrame(raf);
  live = true; latched = latch; heard = 0; t0 = performance.now();
  spans.forEach(s => { s.className = ""; });
  ptt.classList.add("live");
  pttText.textContent = latch ? "Playing the call" : "On air";
  speak();
  tick();
}

function tick() {
  const el = performance.now() - t0, n = Math.min(spans.length, Math.floor(el / STEP));
  if (n !== heard || el < 20) { heard = n; spans.forEach((s, i) => { s.className = i < n ? "on" : ""; }); paint(true); }
  if (n >= spans.length) return finish();
  raf = requestAnimationFrame(tick);
}

function finish() {
  if (!live) return;
  live = false;
  cancelAnimationFrame(raf);
  ptt.classList.remove("live");
  pttText.textContent = "Hold to talk";
  spans.forEach((s, i) => { s.className = i < heard ? "on" : "cut"; });
  paint(false);
  said.textContent = $(".st:last-child", out).textContent;
  hush();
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
  u.lang = ROOMS[room].lang; u.rate = 1.15;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function hush() {
  if (!sound) return;
  burst(.16, .14);
  if (heard < spans.length) window.speechSynthesis?.cancel();
}
soundBtn.addEventListener("click", () => {
  sound = !sound;
  if (sound) { audio ||= new AudioContext(); audio.resume(); burst(.07, .18); } else window.speechSynthesis?.cancel();
  soundBtn.setAttribute("aria-pressed", String(sound));
  soundBtn.textContent = sound ? "Sound is on" : "Turn sound on";
});

/* Press and hold. A quick tap plays the whole call. */

let viaInput = false;
const up = () => {
  if (!live || latched) return;
  if (performance.now() - t0 < 260) { latched = true; pttText.textContent = "Playing the call"; } else finish();
};
ptt.addEventListener("pointerdown", e => { if (e.button) return; ptt.setPointerCapture(e.pointerId); viaInput = true; begin(false); });
ptt.addEventListener("pointerup", () => { up(); setTimeout(() => { viaInput = false; }, 60); });
ptt.addEventListener("pointercancel", up);
ptt.addEventListener("contextmenu", e => e.preventDefault());
ptt.addEventListener("keydown", e => {
  if (e.key !== " " && e.key !== "Enter") return;
  e.preventDefault();
  if (!e.repeat) begin(false);
});
ptt.addEventListener("keyup", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); up(); } });
ptt.addEventListener("blur", up);
// Assistive tech sends a click with no press behind it.
ptt.addEventListener("click", () => { if (!viaInput) begin(true); });

keys.forEach(k => k.addEventListener("click", () => { choose(k.dataset.room); if (!reduceMotion) begin(true); }));
choose("apron");
