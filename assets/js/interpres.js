import { $, sleep, playWhenVisible } from "./lib.js";

/* ---------- Interpres demo ---------- */

(function interpres() {
  const src = $("#ipSrc"), tgt = $("#ipTgt"), lang = $("#ipLang");
  const srcState = $("#ipSrcState"), tgtState = $("#ipTgtState");
  const bar = $("#ipBar"), ms = $("#ipMs");
  let running = false, loop = 0;

  const lines = [
    { lang: "Portuguese", src: "Eu vi o carro às nove e meia, não às dez.",
      draft: "I saw the car at nine thirty, no at ten…",
      final: "I saw the car at <span class='hl'>half past nine</span>, <span class='hl'>not</span> at ten.", lat: 2.6 },
    { lang: "Hindi", src: "मैंने उस दिन कोई पैसा नहीं लिया था।",
      draft: "I that day any money…",
      final: "I <span class='hl'>did not</span> take any money that day.", lat: 2.9 },
    { lang: "Spanish", src: "El contrato se firmó el 3 de marzo en presencia del señor Ruiz.",
      draft: "The contract was signed the 3 of March in…",
      final: "The contract was signed on <span class='hl'>3 March</span> in the presence of <span class='hl'>Mr Ruiz</span>.", lat: 3.1 }
  ];

  async function run() {
    const my = ++loop;
    const alive = () => running && my === loop;
    while (alive()) {
      for (const l of lines) {
        if (!alive()) return;
        lang.textContent = "Source: " + l.lang;
        src.textContent = ""; tgt.innerHTML = "";
        srcState.textContent = "listening"; tgtState.textContent = "waiting";
        bar.style.width = "0"; ms.textContent = "0.0 s";

        const words = l.src.split(" ");
        for (let i = 0; i < words.length; i++) {
          if (!alive()) return;
          src.textContent = words.slice(0, i + 1).join(" ");
          if (i === Math.floor(words.length / 2)) {
            tgt.innerHTML = `<span class="prov">${l.draft}</span>`;
            tgtState.textContent = "provisional";
          }
          await sleep(260);
        }
        srcState.textContent = "final";

        // Pause detected: show the clock running until final text lands.
        const steps = 12;
        for (let s = 1; s <= steps; s++) {
          if (!alive()) return;
          const v = (l.lat * s) / steps;
          bar.style.width = (v / 4) * 100 + "%";
          ms.textContent = v.toFixed(1) + " s";
          await sleep(70);
        }
        tgt.innerHTML = l.final;
        tgtState.textContent = "final · verified terms";
        await sleep(3600);
      }
    }
  }

  playWhenVisible(src.closest(".demo"), () => {
    if (running) return;
    running = true;
    run();
  }, () => { running = false; });
})();
