// Helpers shared by the page scripts.

export const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = (s, r = document) => r.querySelector(s);
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function fitCanvas(c) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

// Runs a demo while it is on screen, with a Pause button in its title bar.
// Visitors who ask for reduced motion get it paused, on its static content.
export function playWhenVisible(demo, start, stop) {
  let visible = false, paused = reduceMotion;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "demo-play";
  const label = () => { btn.textContent = paused ? "Play" : "Pause"; btn.setAttribute("aria-label", `${paused ? "Play" : "Pause"} this example`); };
  label();
  $(".demo-tail", demo).append(btn);
  btn.addEventListener("click", () => { paused = !paused; label(); paused ? stop() : start(); });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!paused) visible ? start() : stop();
  }, { threshold: .05 }).observe(demo);
}
