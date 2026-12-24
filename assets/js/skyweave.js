import { $, sleep, reduceMotion, fitCanvas, playWhenVisible } from "./lib.js";

/* ---------- Skyweave demo ---------- */

(function skyweave() {
  const c = $("#swMap"), chat = $("#swChat");
  let raf = 0, running = false, loop = 0, t = 0;
  const fields = [
    { name: "Field A", x: .2, y: .3 }, { name: "Field B", x: .58, y: .48 },
    { name: "Field C", x: .82, y: .22 }, { name: "Field D", x: .4, y: .78 }
  ];
  const prefixes = ["NWD", "SKL", "AQN", "BLU", "ORX", "TRL", "VEL", "KST"];
  const planes = Array.from({ length: 30 }, () => {
    const a = Math.random() * Math.PI * 2;
    return {
      id: prefixes[Math.floor(Math.random() * prefixes.length)] + (100 + Math.floor(Math.random() * 899)),
      x: Math.random(), y: Math.random(),
      vx: Math.cos(a) * .0006, vy: Math.sin(a) * .0006, trail: [], hit: false
    };
  });
  const cell = { x: .55, y: .44, r: .16 };
  // Route a few flights through the cell so the copilot always has something to find.
  planes.slice(0, 4).forEach((p, i) => {
    p.x = cell.x - .12 + i * .07;
    p.y = cell.y - .06 + (i % 2) * .1;
    p.vx = .00035; p.vy = (i % 2 ? -1 : 1) * .00012;
  });
  let highlight = false;

  function cellPath(ctx, w, h, scale = 1) {
    ctx.beginPath();
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = cell.r * scale * (1 + .18 * Math.sin(a * 3 + t * .6) + .1 * Math.cos(a * 5 - t * .4));
      const x = (cell.x + Math.cos(a) * r * .9) * w, y = (cell.y + Math.sin(a) * r * 1.1) * h;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }

  function frame() {
    const { ctx, w, h } = fitCanvas(c);
    t += .016;
    cell.x = .55 + Math.sin(t * .05) * .05;
    ctx.fillStyle = "#050c2e";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(60,80,170,.18)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Region boundaries
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(143,176,255,.28)";
    ctx.beginPath(); ctx.moveTo(w * .46, 0); ctx.lineTo(w * .5, h * .55); ctx.lineTo(w, h * .62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, h * .6); ctx.lineTo(w * .5, h * .55); ctx.stroke();
    ctx.setLineDash([]);

    // Convective cell
    for (const [s, a] of [[1.35, .06], [1.15, .1], [1, .2]]) {
      cellPath(ctx, w, h, s);
      ctx.fillStyle = `rgba(245,165,36,${a})`;
      ctx.fill();
    }
    cellPath(ctx, w, h);
    ctx.strokeStyle = "rgba(245,165,36,.75)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    for (const f of fields) {
      const x = f.x * w, y = f.y * h;
      ctx.strokeStyle = "rgba(95,240,176,.8)";
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(95,240,176,.9)";
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.fillText(f.name.toUpperCase(), x + 9, y + 3);
    }

    cellPath(ctx, w, h);
    for (const p of planes) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < -.05) p.x = 1.05; if (p.x > 1.05) p.x = -.05;
      if (p.y < -.05) p.y = 1.05; if (p.y > 1.05) p.y = -.05;
      p.trail.push([p.x, p.y]);
      if (p.trail.length > 26) p.trail.shift();
      // isPointInPath takes raw canvas pixels, not transformed coords.
      p.hit = ctx.isPointInPath(p.x * c.width, p.y * c.height);
    }

    for (const p of planes) {
      const col = p.hit ? "255,123,137" : "143,176,255";
      ctx.strokeStyle = `rgba(${col},.25)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      p.trail.forEach(([x, y], i) => {
        if (i && Math.abs(x - p.trail[i - 1][0]) > .5) ctx.moveTo(x * w, y * h);
        else i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h);
      });
      ctx.stroke();
      const x = p.x * w, y = p.y * h;
      ctx.fillStyle = `rgb(${col})`;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgb(${col})`;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + p.vx * 14000, y + p.vy * 14000); ctx.stroke();
      if (p.hit && highlight) {
        ctx.strokeStyle = "rgba(255,123,137,.8)";
        ctx.beginPath(); ctx.arc(x, y, 9 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#ffb3bc";
        ctx.font = "10px JetBrains Mono, monospace";
        ctx.fillText(p.id, x + 12, y - 8);
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function say(cls, html) {
    const m = document.createElement("div");
    m.className = "sw-msg " + cls;
    m.innerHTML = html;
    chat.appendChild(m);
    while (chat.children.length > 3) chat.firstElementChild.remove();
    requestAnimationFrame(() => m.classList.add("show"));
  }

  async function run() {
    const my = ++loop;
    while (running && my === loop) {
      chat.innerHTML = ""; highlight = false;
      await sleep(1400);
      if (!running || my !== loop) return;
      say("user", "Which flights are inside the convective cell?");
      await sleep(1600);
      const inside = planes.filter(p => p.hit).map(p => p.id);
      highlight = true;
      say("ai", inside.length
        ? `<b>${inside.length} flight${inside.length > 1 ? "s" : ""}</b> inside the cell near Field B: ${inside.slice(0, 4).join(", ")}${inside.length > 4 ? "…" : ""}. Highlighted on the map.`
        : "No flights inside the cell right now. Two are converging on it from the west; I'll alert if they enter.");
      await sleep(4200);
      if (!running || my !== loop) return;
      say("user", "Delay risk at Field B?");
      await sleep(1600);
      say("ai", "<b>High</b>, about 35 min. Convective cell over the field and demand above capacity. Suggest metering arrivals from the north. <span style='opacity:.6'>Source: weather, traffic</span>");
      await sleep(6000);
    }
  }

  if (reduceMotion) { document.fonts.ready.then(() => { frame(); cancelAnimationFrame(raf); }); }

  playWhenVisible(c.closest(".demo"), () => {
    if (running) return;
    running = true;
    raf = requestAnimationFrame(frame);
    run();
  }, () => {
    running = false;
    cancelAnimationFrame(raf);
  });
})();
