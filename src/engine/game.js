import { DIFFICULTIES, LOAD_START_STAGGER, NAMES } from "./balance.js";
import { beginEvent, plan, tickEvents, decide, solve } from "./events.js";

export const scenarios = ["Orpheus", "Solar storm", "Blackout"];
export const specials = { 6: "SCAN", 4: "PLOT", 5: "JUMPDRIVE", 3: "INSTALL" };
export const crew = [
  ["Mara Venn", "Repair the selected main system for free"],
  ["Lyra Sen", "Decode an alien signal for +1 air yield"],
  ["Elias Ward", "Extend an active emergency by 5 seconds"],
  ["TeeDeeCee", "Solve the active code"],
  ["Oren Quill", "Reveal the next encounter"],
  ["Iona Vale", "Remove two radiation points"],
  ["Cassian Rook", "Collect a robot offer without paying"],
  ["Niko Ember", "Restore two Life Support points"]
];
const zeros = () => Array(7).fill(0);
export function create({ seed = 1, difficultyIndex = 0, scenario = 0, events = true } = {}) {
  const d = DIFFICULTIES[difficultyIndex];
  const s = {
    seed,
    rng: seed,
    difficultyIndex,
    scenario,
    events,
    frame: 0,
    gameMode: 0,
    selected: 0,
    failureSystem: -1,
    radioactive: scenario === 1 ? 5 : 0,
    health: [...d.initial],
    cooldown: zeros(),
    cooldownMax: Array(7).fill(10),
    unlocked: [1, 0, 0, 0, 0, 0, 0],
    clicks: zeros(),
    systemLoadPwr: zeros(),
    systemLoadLif: [0, 1, 0, 0, 0, 0, 0],
    loadTimer: [0, d.initialLoadDelay, 0, 0, 0, 0, 0],
    gainTab: [...d.gain],
    actionCostPwr: [...d.powerCost],
    actionCostLif: [...d.lifeCost],
    actionCostPrc: [...d.processingCost],
    amountMask: 0,
    autoMask: 0,
    speedMask: 0,
    modalType: null,
    storyType: null,
    specialAvailable: zeros(),
    specialDone: zeros(),
    specialTimer: zeros(),
    lock: 0,
    airBonus: 0,
    used: 0,
    jump: 0,
    emergencyDone: false,
    pending: null,
    notice: "P  GENERATE POWER TWICE",
    until: 200,
    reveals: false
  };
  if (scenario === 2) {
    s.health[0] = 1;
    s.health[2] = 6;
  }
  plan(s);
  return s;
}

export function notice(s, message) {
  s.pending = null;
  s.notice = message;
  s.until = s.frame + 120;
}

export function ready(s) {
  return s.health.slice(3).every((x) => x >= 8) && s.specialDone.slice(3).every(Boolean);
}

function check(s) {
  const failed = s.radioactive >= 10 ? 7 : s.health.findIndex((v) => v <= 0);
  if (failed >= 0) {
    s.failureSystem = failed;
    s.gameMode = 2;
  }
}

export function blocked(s, i) {
  if (!s.unlocked[i])
    return (
      ["", "USE POWER TWICE", "USE LIFE SUPPORT TWICE", "USE LIFE SUPPORT TWICE"][i] ||
      "OPEN AMOUNT AFTER ENGINEERING"
    );
  if (i === 3 && s.lock) return "ENGINEERING LOCKED " + Math.ceil(s.lock / 50) + "S";
  if (s.specialAvailable[i]) return s.specialTimer[i] ? "OPERATION IN PROGRESS" : "";
  if (i >= 3 && s.health[i] >= 8) return "SYSTEM ONLINE";
  return s.cooldown[i] ? "COOLING " + Math.ceil(s.cooldown[i]) + "S" : "";
}

export function lethal(s, i) {
  return (
    !s.specialAvailable[i] &&
    [s.actionCostPwr, s.actionCostLif, s.actionCostPrc].some((cost, j) => cost[i] >= s.health[j])
  );
}

function progress(s) {
  if (s.clicks[0] >= 2 && !s.unlocked[1]) {
    s.unlocked[1] = 1;
    notice(s, "L  LIFE SUPPORT UNLOCKED");
  }
  if (s.clicks[1] >= 2 && !s.unlocked[2]) {
    s.unlocked[2] = s.unlocked[3] = 1;
    notice(s, "O  PROCESSING   E  ENGINEERING");
  }
  if (s.clicks[3] >= 1 && !s.unlocked[4]) notice(s, "A  OPEN AMOUNT TO UNLOCK SYSTEMS");
  for (const [i, previous] of [
    [6, null],
    [4, 6],
    [5, 4],
    [3, 5]
  ]) {
    if (!s.specialDone[i] && s.clicks[i] >= (i === 6 ? 1 : 2) && (!previous || s.specialDone[previous])) {
      s.specialAvailable[i] = 1;
    }
  }
}

function addLoad(s, i) {
  if (i < 3) return;
  const n = s.clicks[i];
  if (n === 1) {
    s.loadTimer[i] = DIFFICULTIES[s.difficultyIndex].loadInterval + LOAD_START_STAGGER[i];
    s.systemLoadPwr[i]++;
    if (i === 3 || i === 5) s.systemLoadLif[i]++;
  }
  if (n === 2 && i === 3) s.systemLoadLif[i]++;
  if (n === 2 && i === 5) s.systemLoadPwr[i]++;
  if (n === 3) {
    if (i === 3 || i === 4) s.systemLoadPwr[i]++;
    if (i === 3) s.systemLoadLif[i] += 3;
    if (i === 5) s.systemLoadPwr[i] += 3;
  }
}

function act(s, i, source = "manual") {
  const reason = blocked(s, i);
  if (reason) return notice(s, reason);
  if (source === "manual") s.selected = i;
  if (s.specialAvailable[i]) {
    s.specialTimer[i] = 20;
    return;
  }
  if (source === "manual" && lethal(s, i) && !(s.pending === i && s.until > s.frame)) {
    notice(s, "LETHAL COST   REPEAT TO CONFIRM");
    s.pending = i;
    return;
  }
  if (source !== "crew") {
    [s.actionCostPwr, s.actionCostLif, s.actionCostPrc].forEach((cost, j) => {
      s.health[j] = Math.max(0, s.health[j] - cost[i]);
    });
  }
  s.pending = null;
  s.health[i] = Math.min(i >= 3 ? 8 : 10, s.health[i] + s.gainTab[i]);
  s.clicks[i]++;
  addLoad(s, i);
  s.cooldown[i] = s.cooldownMax[i];
  progress(s);
  check(s);
}

const capacity = { amount: 3, auto: 4, speed: 5 };
export function available(s, type) {
  const mask = s[type + "Mask"];
  if (type === "amount" && s.specialDone[3] && (mask & 6) === 6) return false;
  return mask !== 7 && [1, 2, 4].filter((bit) => mask & bit).length < s.clicks[capacity[type]];
}
function install(s, i) {
  const type = s.modalType;
  const mask = type + "Mask";
  if (i > 2 || s[mask] & (1 << i)) return;
  const d = DIFFICULTIES[s.difficultyIndex];
  if (type === "amount") {
    if (!i && s.specialDone[3]) return;
    s.gainTab[i] = d.amountGain[i] + (i === 1 ? s.airBonus : 0);
    if (!i) s.actionCostPrc[0] = d.amountProcessingCost;
    if (i === 2) s.actionCostPwr[2] = d.amountPowerCost;
  } else if (type === "speed") {
    s.cooldown[i] = Math.ceil(s.cooldown[i] * 25 - 1e-8) / 50;
    s.cooldownMax[i] = 5;
  }
  s[mask] |= 1 << i;
  s.modalType = null;
  notice(s, NAMES[i] + " " + type.toUpperCase() + " INSTALLED");
}

function deploy(s, i) {
  if (!crew[i] || s.used & (1 << i)) return;
  const j = s.selected;
  if (i === 0 && j >= 3 && !blocked(s, j) && !s.specialAvailable[j]) act(s, j, "crew");
  else if (i === 1 && s.eventType === "code" && s.eventMode === "signal") solve(s, true);
  else if (i === 2 && ["decision", "code"].includes(s.eventType)) s.eventWindow += 5;
  else if (i === 3 && s.eventType === "code") solve(s, true);
  else if (i === 4 && !ready(s)) s.reveals = true;
  else if (i === 5 && s.radioactive) s.radioactive = Math.max(0, s.radioactive - 2);
  else if (i === 6 && s.eventType === "decision" && s.eventMode === "trade") {
    const source = s.eventSource;
    const before = s.eventRadioactiveOffer ? s.radioactive : s.health[source];
    decide(s, true);
    if (source === 7) s.radioactive = before;
    else s.health[source] = before;
  } else if (i === 7 && s.health[1] < 10) s.health[1] = Math.min(10, s.health[1] + 2);
  else return notice(s, "CREW ABILITY UNAVAILABLE");
  s.used |= 1 << i;
  if (i === 4 && !s.eventType) s.until = s.frame;
  else notice(s, crew[i][0].toUpperCase() + " ASSISTED");
}

// All keyboard, touch and replay commands pass through this gate.
export function input(s, command) {
  if (s.gameMode) return;
  const [key, arg] = command.split("/");
  const i = Number(arg);
  if (s.storyType !== null) {
    if (key === "close" || key === "fire") s.storyType = null;
    return;
  }
  if (s.modalType) {
    if (key === "close" || key === "fire") s.modalType = null;
    else if (key === "act" && [0, 1, 2].includes(i)) install(s, i);
    return;
  }
  if (key !== "fire" && (key !== "act" || i !== s.pending)) s.pending = null;
  if (key === "up" || key === "down")
    s.selected = Math.min(6, Math.max(0, s.selected + (key === "up" ? -1 : 1)));
  else if (key === "fire") act(s, s.selected);
  else if (key === "act" && NAMES[i]) act(s, i);
  else if (Object.hasOwn(capacity, key)) {
    if (!available(s, key)) return notice(s, "REPAIR " + NAMES[capacity[key]] + " FIRST");
    s.modalType = key;
    if (key === "amount" && !s.unlocked[4]) {
      s.unlocked.fill(1, 4);
      notice(s, "G I S   REPAIRS UNLOCKED");
    }
  } else if (key === "digit" && s.eventType === "code" && i === s.eventCode[s.eventEntered.length]) {
    s.eventEntered += arg;
    if (s.eventEntered.length === 4) solve(s, true);
  } else if (s.eventType === "decision" && ["yes", "no"].includes(key)) {
    if (
      key === "yes" &&
      ((s.eventMode === "wreck" && s.health[2] <= 1) ||
        (s.eventMode === "trade" &&
          (s.eventRadioactiveOffer ? s.radioactive >= 9 : s.health[s.eventSource] <= 1)))
    ) {
      return notice(s, "UNSAFE EXCHANGE   DECLINE WITH N");
    }
    decide(s, key === "yes");
  } else if (key === "crew") deploy(s, i);
  else if (key === "jump" && ready(s) && !s.jump) {
    if (["decision", "code"].includes(s.eventType)) return notice(s, "RESOLVE EVENT FIRST");
    s.jump = 1500;
    s.reveals = false;
    s.eventType = null;
  }
  check(s);
}

const decrement = (t) => (t <= 0.020001 ? 0 : t - 0.02);
export function tick(s) {
  if (s.gameMode || s.modalType || s.storyType !== null) return;
  s.frame++;
  if (s.lock) s.lock--;
  for (let i = 0; i < 7; i++) {
    s.cooldown[i] = decrement(s.cooldown[i]);
  }
  for (let i = 3; i < 7; i++) {
    if (s.specialTimer[i] && !(s.specialTimer[i] = decrement(s.specialTimer[i]))) {
      s.specialAvailable[i] = 0;
      s.specialDone[i] = 1;
      if (i === 3) {
        s.gainTab[0] = 10;
        s.actionCostPrc[0] = 0;
      }
      progress(s);
      s.storyType = i;
      return;
    }
  }
  for (let i = 0; i < 3; i++) {
    if (s.autoMask & (1 << i) && !blocked(s, i)) act(s, i, "auto");
    if (s.gameMode) return;
  }
  for (let i = 0; i < 7; i++) {
    if (!s.systemLoadPwr[i] && !s.systemLoadLif[i]) continue;
    if ((s.loadTimer[i] = decrement(s.loadTimer[i]))) continue;
    s.loadTimer[i] = DIFFICULTIES[s.difficultyIndex].loadInterval;
    s.health[0] = Math.max(0, s.health[0] - s.systemLoadPwr[i]);
    s.health[1] = Math.max(0, s.health[1] - s.systemLoadLif[i]);
  }
  check(s);
  if (s.gameMode) return;
  if (s.jump) {
    s.jump--;
    if (s.jump % 500 === 0) s.health[0] = Math.max(0, s.health[0] - 1);
    if (s.jump === 1000) beginEvent(s, "final");
  }
  if (s.eventType || (s.events && !ready(s))) {
    if (!s.eventType && s.wait === 1) s.reveals = false;
    tickEvents(s);
  }
  check(s);
  if (!s.gameMode && !s.jump && s.emergencyDone && ready(s)) s.gameMode = 1;
}
