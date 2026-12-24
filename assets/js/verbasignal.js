import { $, sleep, reduceMotion, fitCanvas, playWhenVisible } from "./lib.js";

/* ---------- Verbasignal demo ---------- */

(function verbasignal() {
  const tx = $("#vsTx"), evs = $("#vsEvents"), wave = $("#vsWave");
  let running = false, speaking = 0, raf = 0, loop = 0;

  const script = [
    { who: "PILOT", text: "Ground, Northwind four one seven, stand three two, request pushback." },
    { who: "GROUND", text: "Northwind four one seven, pushback approved, face west.",
      ev: { type: "PUSHBACK_APPROVED", spoken: "Northwind 417", icao: "NWD417", stand: "32", conf: "0.94", settle: "ok" } },
    { noise: "[carrier only · 0.4 s · gated before ASR]" },
    { who: "GROUND", text: "Skylark niner two, taxi to holding point bravo three via alpha, runway three four left.",
      ev: { type: "TAXI_CLEARANCE", spoken: "Skylark 92", icao: "SKL92", route: "A", limit: "B3", conf: "0.91", settle: "ok" } },
    { who: "GROUND", text: "…niner… line up and… [unclear]",
      ev: { type: "LINE_UP", spoken: null, icao: null, conf: "0.38", settle: "unres" } }
  ];

  const esc = s => s.replace(/[&<>]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]));
  const k = s => `<span class="k">"${s}"</span>`;
  const str = v => v == null ? `<span class="n">null</span>` : `<span class="s">"${esc(v)}"</span>`;

  function eventHtml(e, status) {
    const label = { prov: "PROVISIONAL", ok: "ASSERTED", unres: "UNRESOLVED" }[status];
    const rows = [
      `  ${k("event_type")}: ${str(e.type)},`,
      `  ${k("callsign")}: { ${k("spoken")}: ${str(e.spoken)}, ${k("icao")}: ${str(e.icao)} },`
    ];
    if (e.stand) rows.push(`  ${k("stand")}: ${str(e.stand)},`);
    if (e.limit) rows.push(`  ${k("route")}: ${str(e.route)}, ${k("limit")}: ${str(e.limit)},`);
    rows.push(`  ${k("confidence")}: <span class="n">${e.conf}</span>,`);
    rows.push(`  ${k("status")}: <span class="status ${status}">${label}</span>`);
    return `{\n${rows.join("\n")}\n}`;
  }

  async function run() {
    const my = ++loop;
    while (running && my === loop) {
      tx.innerHTML = ""; evs.innerHTML = "";
      for (const step of script) {
        if (!running || my !== loop) return;
        const line = document.createElement("div");
        const time = new Date().toISOString().slice(11, 19);
        if (step.noise) {
          line.className = "vs-line noise";
          line.textContent = step.noise;
          speaking = .25;
        } else {
          line.className = "vs-line";
          line.innerHTML = `<span class="t">${time}</span><span class="who">${step.who}</span> ${esc(step.text)}`;
          speaking = 1;
        }
        tx.appendChild(line);
        while (tx.children.length > 4) tx.firstElementChild.remove();
        requestAnimationFrame(() => line.classList.add("show"));
        await sleep(1500);
        speaking = 0;

        if (step.ev) {
          const card = document.createElement("div");
          card.className = "vs-event";
          const first = step.ev.settle === "unres" ? "unres" : "prov";
          card.innerHTML = eventHtml(step.ev, first);
          evs.prepend(card);
          while (evs.children.length > 2) evs.lastElementChild.remove();
          requestAnimationFrame(() => card.classList.add("show"));
          if (first === "prov") {
            await sleep(1300);
            card.innerHTML = eventHtml(step.ev, "ok");
          }
        }
        await sleep(900);
      }
      await sleep(2200);
    }
  }

  const bars = Array.from({ length: 90 }, () => 0);
  function drawWave() {
    const { ctx, w, h } = fitCanvas(wave);
    bars.shift();
    bars.push(speaking ? (.25 + Math.random() * .75) * speaking : Math.random() * .06);
    ctx.clearRect(0, 0, w, h);
    const bw = w / bars.length;
    bars.forEach((v, i) => {
      const bh = Math.max(2, v * (h - 16));
      ctx.fillStyle = v > .08 ? `rgba(111,240,230,${.35 + v * .6})` : "rgba(102,114,168,.5)";
      ctx.fillRect(i * bw + 1, (h - bh) / 2, Math.max(1, bw - 2), bh);
    });
    raf = requestAnimationFrame(drawWave);
  }

  playWhenVisible(tx.closest(".demo"), () => {
    if (running) return;
    running = true;
    run();
    raf = requestAnimationFrame(drawWave);
  }, () => {
    running = false;
    cancelAnimationFrame(raf);
  });
})();

/* ---------- Verbasignal downstream: announcements ---------- */

(function announcements() {
  const root = $("#vaDownstream");
  if (!root) return;
  const flow = $(".va-flow", root), ev = $("#vaEvent"), written = $("#vaWritten");
  const checks = [...root.querySelectorAll(".va-check")], rail = $("#vaLangs");
  const said = $("#vaSaid"), wave = $("#vaWave"), pa = $("#vaPA");

  // Languages the translator writes. The demo shows a sample of them;
  // `voice` marks the ones with a validated speech voice for the PA today.
  const TOTAL = 23;
  const LANGS = [
    { code: "EN", name: "English", voice: true, text: "Passengers arriving on Northwind flight 417 from Mumbai, your baggage will be on belt 5. Thank you." },
    { code: "HI", name: "हिन्दी", voice: true, text: "मुंबई से आने वाली नॉर्थविंड उड़ान 417 के यात्रियों का सामान बेल्ट 5 पर आएगा। धन्यवाद।" },
    { code: "TA", name: "தமிழ்", text: "மும்பையிலிருந்து வரும் நார்த்விண்ட் விமானம் 417 பயணிகளின் உடைமைகள் பெல்ட் 5 இல் வரும். நன்றி." },
    { code: "BN", name: "বাংলা", text: "মুম্বাই থেকে আগত নর্থউইন্ড ফ্লাইট 417-এর যাত্রীদের লাগেজ বেল্ট 5-এ আসবে। ধন্যবাদ।" },
    { code: "MR", name: "मराठी", text: "मुंबईहून येणाऱ्या नॉर्थविंड विमान 417 च्या प्रवाशांचे सामान बेल्ट 5 वर येईल. धन्यवाद." },
    { code: "TE", name: "తెలుగు", text: "ముంబై నుండి వస్తున్న నార్త్‌విండ్ విమానం 417 ప్రయాణికుల సామాను బెల్ట్ 5 పైకి వస్తుంది. ధన్యవాదాలు." },
    { code: "KN", name: "ಕನ್ನಡ", text: "ಮುಂಬೈನಿಂದ ಬರುವ ನಾರ್ತ್‌ವಿಂಡ್ ವಿಮಾನ 417 ರ ಪ್ರಯಾಣಿಕರ ಸಾಮಾನು ಬೆಲ್ಟ್ 5 ಕ್ಕೆ ಬರುತ್ತದೆ. ಧನ್ಯವಾದಗಳು." },
    { code: "GU", name: "ગુજરાતી", text: "મુંબઈથી આવતી નોર્થવિન્ડ ફ્લાઇટ 417 ના મુસાફરોનો સામાન બેલ્ટ 5 પર આવશે. આભાર." },
    { code: "PA", name: "ਪੰਜਾਬੀ", text: "ਮੁੰਬਈ ਤੋਂ ਆਉਣ ਵਾਲੀ ਨੌਰਥਵਿੰਡ ਉਡਾਣ 417 ਦੇ ਯਾਤਰੀਆਂ ਦਾ ਸਮਾਨ ਬੈਲਟ 5 'ਤੇ ਆਵੇਗਾ। ਧੰਨਵਾਦ।" }
  ];
  $("#vaCount").textContent = String(TOTAL);

  const esc = t => t.replace(/[&<>]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]));
  ev.innerHTML = [
    "{",
    `  <span class="k">"event_type"</span>: <span class="s">"ARRIVAL_TAXI_IN"</span>,`,
    `  <span class="k">"callsign"</span>: <span class="s">"NWD417"</span>,`,
    `  <span class="k">"stand"</span>: <span class="s">"32"</span>,`,
    `  <span class="k">"status"</span>: <span class="status ok">ASSERTED</span>`,
    "}"
  ].join("\n");

  rail.innerHTML = LANGS.map((l, i) =>
    `<span class="va-lang" role="listitem" data-i="${i}">${l.code}<i>${esc(l.name)}</i></span>`
  ).join("") + `<span class="va-lang" role="listitem">+${TOTAL - LANGS.length} more</span>`;
  const chips = [...rail.querySelectorAll("[data-i]")];

  const words = (el, text) => {
    el.innerHTML = text.split(" ").map(w => `<span class="w">${esc(w)}</span>`).join(" ");
    return [...el.querySelectorAll(".w")];
  };

  let running = false, loop = 0, raf = 0, level = 0;

  async function read(spans, pace, my) {
    for (const [i, w] of spans.entries()) {
      if (!running || my !== loop) return false;
      spans[i - 1]?.classList.remove("now");
      w.classList.add("on", "now");
      level = 1;
      await sleep(pace);
    }
    spans.at(-1)?.classList.remove("now");
    return true;
  }

  async function run() {
    const my = ++loop;
    while (running && my === loop) {
      checks.forEach(c => c.classList.remove("ok"));
      said.innerHTML = ""; chips.forEach(c => c.classList.remove("on"));
      flow.classList.add("pulse");
      await sleep(700);
      if (!(await read(words(written, LANGS[0].text), 110, my))) return;
      for (const c of checks) { await sleep(380); c.classList.add("ok"); }
      flow.classList.remove("pulse");
      for (const [i, lang] of LANGS.entries()) {
        if (!running || my !== loop) return;
        chips.forEach(c => c.classList.toggle("on", c.dataset.i === String(i)));
        pa.classList.toggle("on", !!lang.voice);
        pa.title = lang.voice ? "Voiced on the PA" : "Text on display boards and app; PA voice for English and Hindi today";
        said.lang = lang.code.toLowerCase();
        const spans = words(said, lang.text);
        voiced = !!lang.voice;
        if (!(await read(spans, lang.voice ? 230 : 120, my))) return;
        level = 0;
        await sleep(900);
      }
      await sleep(1600);
    }
  }

  let voiced = false;
  const bars = Array.from({ length: 64 }, () => 0);
  function draw() {
    const { ctx, w, h } = fitCanvas(wave);
    bars.shift();
    bars.push(voiced && level ? .2 + Math.random() * .8 : Math.random() * .05);
    level *= .9;
    ctx.clearRect(0, 0, w, h);
    const bw = w / bars.length;
    bars.forEach((v, i) => {
      const bh = Math.max(2, v * (h - 6));
      ctx.fillStyle = v > .08 ? `rgba(111,240,230,${.35 + v * .6})` : "rgba(102,114,168,.45)";
      ctx.fillRect(i * bw + 1, (h - bh) / 2, Math.max(1, bw - 2), bh);
    });
    raf = requestAnimationFrame(draw);
  }

  if (reduceMotion) {
    words(written, LANGS[0].text).forEach(w => w.classList.add("on"));
    checks.forEach(c => c.classList.add("ok"));
    chips[1].classList.add("on"); pa.classList.add("on");
    words(said, LANGS[1].text).forEach(w => w.classList.add("on"));
    return;
  }
  playWhenVisible($(".demo", root), () => {
    if (running) return;
    running = true;
    run();
    raf = requestAnimationFrame(draw);
  }, () => {
    running = false;
    cancelAnimationFrame(raf);
  });
})();

/* ---------- Verbasignal departure lanes (fictional data) ---------- */

(function departureLanes() {
  const root = $("#obConsole");
  if (!root) return;
  const lanesEl = $("#obLanes"), tilesEl = $("#obTiles"), barsEl = $("#obBars"), exEl = $("#obEx"), clockEl = $("#obClock");
  const LANES = [
    { key: "PBR", label: "Pushback requested", warn: 180, alert: 420, word: "pushback request" },
    { key: "PBA", label: "Pushback approved", warn: 300, alert: 600, word: "pushback approval" },
    { key: "SUR", label: "Start-up requested", warn: 240, alert: 600, word: "start-up request" },
    { key: "SUA", label: "Start-up approved", warn: 600, alert: 1200, word: "start-up approval" }
  ];
  const AIRLINES = ["NW", "SK", "MD", "OR", "CL", "TQ", "AE"];
  const INTL = ["SIN", "DXB", "FRA", "NRT", "CDG", "SYD", "LHR", "JFK"];
  const DOM = ["NGA", "HLC", "RVB", "KSP", "PTL", "MRV"];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const hm = t => { t = ((t % 86400) + 86400) % 86400; return `${String(Math.floor(t / 3600)).padStart(2, "0")}:${String(Math.floor(t / 60) % 60).padStart(2, "0")}`; };
  const hms = t => `${hm(t)}:${String(Math.floor(t) % 60).padStart(2, "0")}`;
  const dur = s => s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m ${String(Math.round(s) % 60).padStart(2, "0")}s`;
  const pct = (arr, q) => { if (!arr.length) return 0; const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(q * a.length))]; };

  let T = 6 * 3600 + 58 * 60, nextSpawn = T, flights = [], ex = [], seq = 0;
  const waits = { PBR: [95, 140, 70, 210, 160, 120, 380, 88], SUR: [60, 110, 75, 240, 130, 90] };
  const late = { n: 61, of: 412 }, hours = {};
  for (let h = 2; h < 7; h++) { const n = [9, 6, 14, 27, 33][h - 2]; hours[h] = { dom: Math.round(n * .62), int: n - Math.round(n * .62) }; }
  hours[7] = { dom: 0, int: 0 };
  ex.push({ t: T - 300, html: `<span class="ic src">≈</span><b>Source R3 quiet</b> for 40 s · events from it may be missing, not absent` });
  ex.push({ t: T - 120, html: `<span class="ic held">≠</span><b>CL 204</b> start-up approval held back · said after the board's off-block` });

  function spawn() {
    const intl = Math.random() < .42, id = ++seq;
    const f = {
      id, flight: `${pick(AIRLINES)} ${Math.floor(rnd(100, 990))}`, dest: intl ? pick(INTL) : pick(DOM), intl,
      stand: String(Math.floor(rnd(1, 58))) + (Math.random() < .2 ? "L" : ""),
      sobt: T + rnd(-6, 18) * 60, missing: Math.random() < .05, combined: Math.random() < .2, repeats: 0,
      lane: 0, since: T, heard: T, stay: 0, alerted: false, done: 0
    };
    if (f.missing) f.sobt = null;
    f.stay = stay(f);
    flights.push(f);
  }
  function stay(f) {
    const slow = Math.random() < .07;
    return [slow ? rnd(430, 560) : rnd(30, 230), rnd(60, 380), slow ? rnd(610, 720) : rnd(20, 260), rnd(80, 650)][f.lane];
  }
  function step(dt) {
    T += dt;
    if (T >= nextSpawn) { spawn(); nextSpawn = T + rnd(35, 110); }
    for (const f of flights) {
      if (f.done) continue;
      const age = T - f.since, L = LANES[f.lane];
      if (f.lane % 2 === 0 && !f.repeats && age > 150 && Math.random() < .004) f.repeats = 1;
      if (age > L.alert && !f.alerted) {
        f.alerted = true;
        ex.unshift({ t: T, html: `<span class="ic wait">▲</span><b>${f.flight}</b> waiting ${dur(age)} · open ${L.word}, stand ${f.stand}` });
        ex = ex.slice(0, 4);
      }
      if (age >= f.stay) {
        if (f.lane === 0) waits.PBR.push(age);
        if (f.lane === 2) waits.SUR.push(age);
        let next = f.lane + 1;
        if (next === 2 && f.combined) next = 3;
        if (next > 3) {
          f.done = T;
          const h = Math.floor(T / 3600) % 24; hours[h] = hours[h] || { dom: 0, int: 0 }; hours[h][f.intl ? "int" : "dom"]++;
          late.of++; if (f.sobt && T - f.sobt > 900) late.n++;
        } else { f.lane = next; f.since = T; f.heard = T; f.alerted = false; f.repeats = 0; f.stay = stay(f); }
      }
    }
    flights = flights.filter(f => !f.done || T - f.done < 45);
  }

  function cardHtml(f) {
    const L = LANES[f.lane], age = (f.done || T) - f.since;
    const level = f.done ? "done" : age > L.alert ? "alert" : age > L.warn ? "warn" : "";
    const b = [];
    if (!f.done && T - f.since < 75) b.push(`<i class="b new">New</i>`);
    if (level === "alert") b.push(`<i class="b alert">▲ Prolonged</i>`);
    else if (level === "warn") b.push(`<i class="b warn">● Ageing</i>`);
    if (!f.done && f.sobt && T - f.sobt > 900) b.push(`<i class="b late">Past SOBT +${dur(T - f.sobt)}</i>`);
    if (f.combined && f.lane === 0) b.push(`<i class="b comb">Push + start</i>`);
    if (f.repeats) b.push(`<i class="b rep">Asked ×${f.repeats + 1}</i>`);
    if (f.missing) b.push(`<i class="b miss">No board record</i>`);
    if (f.done) b.push(`<i class="b done">✓ Moved on</i>`);
    return { level, html: `<span class="top"><b>${f.flight}</b><span>${dur(age)}</span></span>
      <span class="row"><span>→ ${f.dest}</span><span>Stand <b>${f.stand}</b></span></span>
      <span class="row dim"><span>SOBT <b>${f.sobt ? hm(f.sobt) : "–"}</b></span><span>Heard <b>${hm(f.heard)}</b></span></span>
      ${b.length ? `<span class="bs">${b.join("")}</span>` : ""}
      ${f.done ? "" : `<span class="age"><i style="width:${Math.min(100, 100 * age / L.alert).toFixed(0)}%"></i></span>`}` };
  }

  lanesEl.innerHTML = LANES.map(L => `<div class="ob-lane"><div class="ob-head"><b>${L.label}</b><span class="n">0</span><span class="old">Oldest <b>–</b></span></div><div class="ob-body"></div></div>`).join("");
  const bodies = [...lanesEl.querySelectorAll(".ob-body")], heads = [...lanesEl.querySelectorAll(".ob-head")];
  const nodes = new Map();

  function render(animate) {
    clockEl.textContent = hms(T);
    const before = new Map();
    if (animate) nodes.forEach((el, id) => before.set(id, { r: el.getBoundingClientRect(), lane: el.dataset.lane }));
    const live = new Set();
    LANES.forEach((L, i) => {
      const list = flights.filter(f => f.lane === i).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || a.since - b.since);
      const open = list.filter(f => !f.done);
      heads[i].querySelector(".n").textContent = open.length;
      heads[i].querySelector(".old b").textContent = open.length ? dur(T - open[0].since) : "–";
      list.slice(0, 5).forEach(f => {
        live.add(f.id);
        let el = nodes.get(f.id);
        if (!el) { el = document.createElement("div"); el.className = "ob-card"; nodes.set(f.id, el); if (animate) el.classList.add("enter"); }
        const c = cardHtml(f);
        el.className = `ob-card ${c.level}${el.classList.contains("enter") ? " enter" : ""}`;
        el.innerHTML = c.html;
        el.dataset.lane = i;
        bodies[i].appendChild(el);
      });
      const more = list.length - 5;
      let m = bodies[i].querySelector(".more");
      if (more > 0) { if (!m) { m = document.createElement("div"); m.className = "more"; } m.textContent = `+${more} more`; bodies[i].appendChild(m); }
      else if (m) m.remove();
      if (!list.length && !bodies[i].querySelector(".empty")) bodies[i].insertAdjacentHTML("beforeend", `<div class="empty">None at this time</div>`);
      if (list.length) bodies[i].querySelector(".empty")?.remove();
    });
    nodes.forEach((el, id) => { if (!live.has(id)) { el.remove(); nodes.delete(id); } });
    if (animate && !reduceMotion) {
      nodes.forEach((el, id) => {
        const old = before.get(id);
        if (!old || old.lane === el.dataset.lane) return;
        const r = el.getBoundingClientRect();
        el.animate([{ transform: `translate(${old.r.left - r.left}px, ${old.r.top - r.top}px)`, boxShadow: "0 0 0 1px #6ff0e6, 0 0 24px rgba(111,240,230,.45)" },
                    { transform: "none", boxShadow: "0 0 0 1px #6ff0e6, 0 0 24px rgba(111,240,230,.45)", offset: .75 },
                    { transform: "none", boxShadow: "none" }], { duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" });
      });
    }
    nodes.forEach(el => setTimeout(() => el.classList.remove("enter"), 600));

    const pbr = flights.filter(f => !f.done && f.lane === 0).length, sur = flights.filter(f => !f.done && f.lane === 2).length;
    const tile = (k, v, n) => `<div class="ob-tile"><span>${k}</span><b>${v}</b><small>${n}</small></div>`;
    tilesEl.innerHTML = [
      tile("Requests pending now", pbr + sur, `${pbr} pushback · ${sur} start-up`),
      tile("Pushback wait P50 / P95", `${dur(pct(waits.PBR, .5))} / ${dur(pct(waits.PBR, .95))}`, `${waits.PBR.length + 180} matched pairs`),
      tile("Start-up wait P50 / P95", `${dur(pct(waits.SUR, .5))} / ${dur(pct(waits.SUR, .95))}`, `${waits.SUR.length + 140} matched pairs`),
      tile("Departed over 15 min late", `${late.n}<small> of ${late.of}</small>`, "against SOBT, today"),
      tile("Voice to digital, median", `34<small> s</small>`, "P95 68 s")
    ].join("");

    const cur = Math.floor(T / 3600) % 24, hs = [];
    for (let h = cur - 6; h <= cur + 2; h++) hs.push(h);
    const max = Math.max(36, ...hs.map(h => hours[h] ? hours[h].dom + hours[h].int : 0));
    barsEl.innerHTML = hs.map(h => {
      const v = hours[h] || { dom: 0, int: 0 };
      return `<div class="ob-bar${h === cur ? " now" : ""}${h > cur ? " future" : ""}"><div class="stack"><i class="int" style="height:${100 * v.int / max}%"></i><i class="dom" style="height:${100 * v.dom / max}%"></i></div><span>${String(h).padStart(2, "0")}</span></div>`;
    }).join("");
    exEl.innerHTML = ex.map(x => `<li><span class="t">${hm(x.t)}</span><span class="x">${x.html}</span></li>`).join("");
  }

  // Start with a morning already under way.
  for (let i = 0; i < 1400; i++) step(2);
  render(false);

  let timer = 0, frames = 0;
  playWhenVisible($(".demo", root), () => {
    if (timer) return;
    timer = setInterval(() => { step(3); if (++frames % 3 === 0) render(true); }, 100);
  }, () => { clearInterval(timer); timer = 0; });
})();
