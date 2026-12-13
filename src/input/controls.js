import { ACTION_KEYS } from "../engine/balance.js";
import { rowAt } from "../renderer/canvas.js";
const keys = {
  arrowup: "up",
  arrowdown: "down",
  arrowleft: "amount",
  arrowright: "speed",
  a: "amount",
  u: "auto",
  d: "speed",
  y: "yes",
  n: "no",
  j: "jump",
  c: "crew",
  m: "audio",
  escape: "close",
  enter: "fire",
  " ": "fire"
};
export function bind(send) {
  document.addEventListener("keydown", (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target.matches("input") ||
      document.querySelector("dialog[open]")
    )
      return;
    if (e.target.matches("button,a,summary") && ["Enter", " "].includes(e.key)) return;
    const i = ACTION_KEYS.indexOf(e.key.toUpperCase());
    const cmd = i >= 0 ? "act/" + i : /^\d$/.test(e.key) ? "digit/" + e.key : keys[e.key.toLowerCase()];
    if (!cmd || e.repeat) return;
    e.preventDefault();
    send(cmd);
  });
  document.querySelectorAll(".controller button").forEach((button) => {
    const d = button.dataset;
    button.onclick = () =>
      send(
        { left: "amount", right: "speed" }[d.control] ||
          d.control ||
          d.eventDecision ||
          "digit/" + d.eventDigit
      );
  });
  const canvas = document.querySelector("canvas");
  canvas.onclick = (e) => {
    const b = canvas.getBoundingClientRect();
    const x = ((e.clientX - b.left) * 320) / b.width,
      y = ((e.clientY - b.top) * 200) / b.height;
    send("tap", {
      row: rowAt(y),
      option: x >= 32 && x <= 288 && y >= 68 && y < 140 ? Math.floor((y - 68) / 24) : -1
    });
  };
}
