import { create, crew, input, ready, scenarios, tick, blocked } from "./engine/game.js";
import { playback } from "./engine/replay.js";
import { DIFFICULTIES, NAMES } from "./engine/balance.js";
import { render, title } from "./renderer/canvas.js";
import { bind } from "./input/controls.js";
import { audioFrame, sound } from "./audio.js";

const $ = (id) => document.getElementById(id);
function store(key, value) {
  try {
    if (value === undefined) return JSON.parse(localStorage.getItem("abyss." + key));
    if (value === null) localStorage.removeItem("abyss." + key);
    else localStorage.setItem("abyss." + key, JSON.stringify(value));
  } catch {
    $("storage").textContent = "Local storage unavailable. Keep this tab open.";
  }
}
store("visited", 1);
const prefs = store("prefs") || { difficultyIndex: 0, scenario: 0, sound: true };
const badges = new Set(store("badges") || []);
let saved = store("save2"),
  last = store("flight2");
let s, log, replay, time, remainder, finished, previous, mutedTimer, lastSave;
const roster = $("roster");
const paused = () => !$("menu").hidden || roster.open;
$("art").src = title;

function settings() {
  $("sound").textContent =
    "M / Audio   " + (!prefs.sound ? "Silent" : prefs.music === false ? "FX only" : "Music + FX");
  store("prefs", prefs);
  $("difficulty").textContent = "D / Difficulty   " + DIFFICULTIES[prefs.difficultyIndex].name;
  $("scenario").textContent = "Mission / " + scenarios[prefs.scenario];
  $("conditions").textContent = [
    "Standard departure",
    "Start with 5 radiation",
    "Start with 1 Power and 6 Processing"
  ][prefs.scenario];
}
$("sound").onclick = () => {
  if (!prefs.sound) prefs.sound = prefs.music = true;
  else if (prefs.music !== false) prefs.music = false;
  else prefs.sound = false;
  settings();
  if ($("menu").hidden && !paused() && !finished) sound(prefs.sound, prefs.music);
};
$("difficulty").onclick = () => {
  prefs.difficultyIndex = (prefs.difficultyIndex + 1) % 3;
  settings();
};
$("scenario").onclick = () => {
  prefs.scenario = (prefs.scenario + 1) % 3;
  settings();
};
function save() {
  if (!s || replay || s.gameMode) return;
  lastSave = s.frame;
  saved = { state: s, log };
  store("save2", saved);
}
function menu() {
  save();
  sound(false);
  $("menu").hidden = false;
  $("toolbar").hidden = true;
  $("watch").hidden = !last;
  $("resume").hidden = !saved;
  $("badges").textContent = badges.size
    ? "Awards / " + [...badges].join(" · ")
    : "Escape to earn your first award";
  settings();
}
function snapshot() {
  return {
    clicks: [...s.clicks],
    event: s.eventType,
    entered: s.eventEntered?.length ?? 0,
    until: s.until,
    jump: s.jump
  };
}
function launch(state, record, player = null) {
  clearTimeout(mutedTimer);
  s = state;
  log = record;
  replay = player;
  finished = false;
  previous = snapshot();
  $("menu").hidden = true;
  $("toolbar").hidden = false;
  $("screen").focus();
  sound(prefs.sound, prefs.music);
  time = performance.now();
  remainder = 0;
  refresh();
  save();
}
function start() {
  if (!$("seed").checkValidity()) {
    $("seed").closest("details").open = true;
    $("seed").reportValidity();
    return;
  }
  const seed =
    $("seed").value === "" ? crypto.getRandomValues(new Uint32Array(1))[0] : Number($("seed").value) >>> 0;
  const options = { seed, difficultyIndex: prefs.difficultyIndex, scenario: prefs.scenario };
  launch(create(options), { options, commands: [] });
}
$("new").onclick = start;
$("resume").onclick = () => launch(saved.state, saved.log);
$("watch").onclick = () => {
  const player = playback(last);
  launch(player.state, last, player);
};
$("pause").onclick = menu;
$("retry").onclick = () => send("fire");
$("jump").onclick = () => send("jump");
$("team").onclick = () => send("crew");
$("back").onclick = () => roster.close();
roster.onclose = () => {
  $("screen").focus();
  if (!paused() && !s.gameMode) sound(prefs.sound, prefs.music);
};
crew.forEach(([name, description], i) => {
  const button = document.createElement("button");
  button.append(name);
  const detail = document.createElement("small");
  detail.textContent = description;
  button.append(detail);
  button.onclick = () => {
    roster.close();
    send("crew/" + i);
  };
  roster.querySelector("div").append(button);
});

function send(cmd, tap) {
  if (cmd === "audio") return $("sound").click();
  if (!$("menu").hidden) {
    if (cmd === "fire") saved ? $("resume").click() : start();
    if (cmd === "speed") $("difficulty").click();
    return;
  }
  if (roster.open) return;
  if (cmd === "close" && (replay || (!s.modalType && s.storyType === null))) return menu();
  if (replay) return;
  if (s.gameMode) {
    if (cmd === "fire" || cmd === "tap") {
      const options = { ...log.options };
      launch(create(options), { options, commands: [] });
    }
    return;
  }
  if (cmd === "crew" && !s.modalType && s.storyType === null) {
    roster.querySelectorAll("div button").forEach((el, i) => (el.disabled = !!(s.used & (1 << i))));
    sound(false);
    roster.showModal();
    return;
  }
  if (cmd === "tap") {
    const i = s.modalType ? tap.option : tap.row;
    if (s.storyType !== null) cmd = "close";
    else if (i >= 0) cmd = "act/" + i;
    else return;
  }
  log.commands.push([s.frame, cmd]);
  input(s, cmd);
  $("screen").focus({ preventScroll: true });
  refresh();
}
bind(send);
function finish() {
  finished = true;
  mutedTimer = setTimeout(() => sound(false), 1800);
  if (replay) return;
  log.end = s.frame;
  last = log;
  store("flight2", log);
  saved = null;
  store("save2", null);
  if (s.gameMode === 1) {
    badges.add("Survivor");
    if (!s.used) badges.add("Solo");
    if (!s.radioactive) badges.add("Clean exit");
    if (s.frame <= 9000) badges.add("Under 3 min");
    if (s.scenario) badges.add(scenarios[s.scenario]);
    store("badges", [...badges]);
  }
}
function refresh() {
  render(s);
  if (!finished) audioFrame(s, previous);
  previous = snapshot();
  if (s.gameMode && !finished) finish();
  const free = !replay && !s.gameMode && !s.modalType && s.storyType === null;
  $("team").hidden = !free;
  $("jump").hidden = !free || !ready(s) || !!s.jump;
  $("retry").hidden = replay || !s.gameMode;
  document.querySelector(".decision-keys").hidden = !free || s.eventType !== "decision";
  document.querySelector(".code-keys").hidden = !free || s.eventType !== "code";
  const status = s.gameMode
    ? s.gameMode === 1
      ? "ESCAPED"
      : "LOST / " + (NAMES[s.failureSystem] || "RADIATION")
    : s.modalType
    ? "P / L / O to install, FIRE to cancel"
    : s.storyType !== null
    ? "FIRE to continue"
    : s.jump
    ? "Jump in " + Math.ceil(s.jump / 50) + "s"
    : NAMES[s.selected] + " / " + (blocked(s, s.selected) || "READY");
  const text = (replay ? "REPLAY / " : "") + status + " · " + Math.floor(s.frame / 50) + "s · #" + s.seed;
  if ($("status").textContent !== text) $("status").textContent = text;
  const event =
    s.eventType === "decision"
      ? s.eventMode === "trade"
        ? "Y / N   " +
          (s.eventRadioactiveOffer ? "+1 radiation" : "-1 " + NAMES[s.eventSource]) +
          " for +" +
          s.eventGain +
          " " +
          NAMES[s.eventDest]
        : s.eventDescription
      : s.eventType === "code"
      ? s.eventDescription +
        "   " +
        s.eventCode.map((d, i) => (i < s.eventEntered.length ? "-" : d)).join(" ")
      : s.eventType === "result"
      ? s.eventResult
      : "";
  const prompt = free && event ? event : "";
  if ($("prompt").textContent !== prompt) $("prompt").textContent = prompt;
  const message = status + " " + (s.until > s.frame ? s.notice : "") + " " + prompt;
  if ($("announcement").textContent !== message) $("announcement").textContent = message;
}
function loop(now) {
  if (!paused() && !finished) {
    remainder += Math.min(500, Math.max(0, now - time));
    while (remainder >= 20 && !s.gameMode) {
      remainder -= 20;
      if (replay) {
        if (replay.step() && !s.gameMode) {
          menu();
          $("storage").textContent = "This replay is incompatible with the current game.";
          return;
        }
      } else tick(s);
    }
    refresh();
    if (!replay && s.frame - lastSave >= 100) save();
  }
  time = now;
  requestAnimationFrame(loop);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !paused()) menu();
});
window.addEventListener("pagehide", save);
menu();
requestAnimationFrame(loop);
