import { $, reduceMotion, playWhenVisible } from "./lib.js";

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
    if (level === "alert") b.push(`<i class="b alert">Prolonged</i>`);
    else if (level === "warn") b.push(`<i class="b warn">Ageing</i>`);
    if (!f.done && f.sobt && T - f.sobt > 900) b.push(`<i class="b late">Past SOBT +${dur(T - f.sobt)}</i>`);
    if (f.combined && f.lane === 0) b.push(`<i class="b comb">Push + start</i>`);
    if (f.repeats) b.push(`<i class="b rep">Asked ×${f.repeats + 1}</i>`);
    if (f.missing) b.push(`<i class="b miss">No board record</i>`);
    if (f.done) b.push(`<i class="b done">Moved on</i>`);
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
        el.animate([{ transform: `translate(${old.r.left - r.left}px, ${old.r.top - r.top}px)`, boxShadow: "0 0 0 1px #00176c, 0 14px 22px rgba(16,24,26,.4)" },
                    { transform: "none", boxShadow: "0 0 0 1px #00176c, 0 14px 22px rgba(16,24,26,.4)", offset: .75 },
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
  playWhenVisible(root, () => {
    if (timer) return;
    timer = setInterval(() => { step(3); if (++frames % 3 === 0) render(true); }, 100);
  }, () => { clearInterval(timer); timer = 0; });
})();
