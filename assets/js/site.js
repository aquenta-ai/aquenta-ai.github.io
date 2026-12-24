import { $ } from "./lib.js";

/* Header */

const nav = $("#nav"), toggle = $("#navToggle");
const setMenu = open => { nav.classList.toggle("open", open); toggle.setAttribute("aria-expanded", String(open)); };
toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
$("#navLinks").addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", e => {
  if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); toggle.focus(); }
});

$("#themeToggle").addEventListener("click", () => {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("aq-theme", root.dataset.theme); } catch (e) {}
});

$("#year").textContent = new Date().getFullYear();

/* Contact form (Web3Forms + hCaptcha) */

const form = $("#contactForm");
if (form) contact();

function contact() {
  const status = $("#formStatus");
  const setStatus = (msg, kind = "") => { status.textContent = msg; status.className = "form-status " + kind; };

  // A product page links here as /?about=concord#contact.
  const about = new URLSearchParams(location.search).get("about");
  const option = about && [...form.interest.options].find(o => o.value.toLowerCase() === about.toLowerCase());
  if (option) form.interest.value = option.value;

  // The captcha is third-party code, so it loads only once someone nears the form.
  let asked = false;
  const loadCaptcha = () => {
    if (asked) return;
    asked = true;
    const s = document.createElement("script");
    s.src = "https://web3forms.com/client/script.js";
    s.async = true;
    s.onerror = () => { asked = false; setStatus("The captcha couldn't load. Check your connection or ad blocker, then try again.", "err"); };
    document.body.append(s);
  };
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { loadCaptcha(); io.disconnect(); } }, { rootMargin: "500px" }).observe(form);
  form.addEventListener("focusin", loadCaptcha, { once: true });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    if (!data["h-captcha-response"]) {
      loadCaptcha();
      setStatus("Tick the captcha box above, then send again.", "err");
      return;
    }
    const btn = $("button[type=submit]", form);
    btn.disabled = true;
    setStatus("Sending…");
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data)
      });
      const out = await res.json();
      if (!res.ok || !out.success) throw new Error(out.message || "Request failed");
      form.reset();
      window.hcaptcha?.reset();
      setStatus("Sent. We'll reply within two working days.", "ok");
    } catch (err) {
      setStatus("That didn't send. Your message is still here, so please try again in a moment.", "err");
    } finally {
      btn.disabled = false;
    }
  });
}
