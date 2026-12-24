import { $ } from "./lib.js";

// Choosing a line in the transcript shows the record kept behind it.
const lines = [...document.querySelectorAll(".duo button")];
const show = b => {
  lines.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  $("#slLine").textContent = `Line ${b.dataset.n}, ${b.dataset.who}`;
  $("#slAudio").textContent = b.dataset.audio;
  $("#slCheck").textContent = b.dataset.check;
  $("#slState").textContent = b.dataset.state;
};
lines.forEach(b => b.addEventListener("click", () => show(b)));
