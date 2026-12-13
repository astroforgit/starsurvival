import { DIFFICULTIES, NAMES } from "./balance.js";

export function random(s, n) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return Math.floor((s.rng / 4294967296) * n);
}

const encounters = [
  [20, "trade"],
  [30, "reactor"],
  [40, "wreck"],
  [50, "oxygen"],
  [60, "signal"],
  [75, "salvage"],
  [90, "hazard"]
];

export function plan(s) {
  const d = DIFFICULTIES[s.difficultyIndex];
  s.eventType = null;
  s.wait = (4 + random(s, 5) + d.eventWaitBonus) * 50;
  const roll = random(s, 100);
  const radiation = s.radioactive >= 2 ? "clearRadioactiveLeak" : "radioactiveLeak";
  s.next = encounters.find(([limit]) => roll < limit)?.[1] ?? radiation;
}

export function beginEvent(s, mode = s.next) {
  const d = DIFFICULTIES[s.difficultyIndex];
  s.eventMode = mode;
  s.eventWindow = d.eventWindow;
  s.eventEntered = "";
  s.eventDest = random(s, 3);
  s.eventSource = (s.eventDest + 1 + random(s, 2)) % 3;
  s.eventGain = d.tradeGain;
  s.eventRadioactiveOffer = s.health[s.eventSource] < 2 || !random(s, 3);
  if (s.eventRadioactiveOffer) s.eventSource = 7;
  const choices = {
    reactor: "HEAT   Y: LOCK ENG 15S   N: +2 RAD",
    wreck: "WRECK  Y: BET 1 CPU   N: PASS",
    oxygen: "AIR  Y: -1 REPAIR   N: +1 AIR LOAD",
    trade: "ROBOT"
  };
  if (choices[mode]) {
    s.eventType = "decision";
    s.eventDescription = choices[mode];
    return;
  }
  s.eventType = "code";
  s.eventCode = Array.from({ length: 4 }, () => random(s, 10));
  const [label, gain] = {
    salvage: ["SALVAGE", 1 + random(s, 2) + d.salvageBonus],
    hazard: ["POWER SURGE", 1 + random(s, d.hazardMax)],
    signal: ["ALIEN SIGNAL", 1],
    final: ["JUMP FAULT", 3],
    radioactiveLeak: ["RADIATION LEAK", d.leakAmount],
    clearRadioactiveLeak: ["CLEAR RADIATION", d.cleanupAmount]
  }[mode];
  s.eventDescription = label;
  s.eventGain = gain;
  if (mode === "final") s.eventDest = 0;
}

function result(s, message) {
  s.eventResult = message;
  s.eventType = "result";
  s.eventWindow = 3;
}

function adjust(s, index, value) {
  if (index === 7) s.radioactive = Math.max(0, Math.min(10, s.radioactive + value));
  else s.health[index] = Math.max(0, Math.min(10, s.health[index] + value));
}

export function decide(s, yes) {
  let message = "OFFER DECLINED";
  if (s.eventMode === "reactor") {
    if (yes) s.lock = 750;
    else adjust(s, 7, 2);
    message = yes ? "ENGINEERING LOCKED 15S" : "RADIATION +2";
  } else if (s.eventMode === "oxygen") {
    const target = [3, 4, 5, 6].find((i) => s.health[i] > 1);
    if (yes && target) {
      adjust(s, target, -1);
      message = NAMES[target] + " -1";
    } else {
      s.systemLoadLif[1]++;
      message = "LIFE SUPPORT LOAD +1";
    }
  } else if (yes && s.eventMode === "wreck") {
    adjust(s, 2, -1);
    const loot = random(s, 2) ? 4 : 0;
    adjust(s, s.eventDest, loot);
    message = loot ? "FOUND +4 " + NAMES[s.eventDest] : "WRECK EMPTY";
  } else if (yes) {
    adjust(s, s.eventSource, s.eventRadioactiveOffer ? 1 : -1);
    adjust(s, s.eventDest, s.eventGain);
    message = "TRADE COMPLETE";
  }
  result(s, message);
}

export function solve(s, success) {
  const m = s.eventMode;
  if (m === "final") s.emergencyDone = true;
  if (success && m === "signal") {
    s.gainTab[1]++;
    s.airBonus++;
    result(s, "ALIEN FILTER +1 AIR YIELD");
  } else if (success && m === "salvage") {
    adjust(s, s.eventDest, s.eventGain);
    result(s, "SALVAGED +" + s.eventGain + " " + NAMES[s.eventDest]);
  } else if (success && m === "clearRadioactiveLeak") {
    adjust(s, 7, -s.eventGain);
    result(s, "RADIATION CLEARED");
  } else if (!success && m === "radioactiveLeak") {
    adjust(s, 7, s.eventGain);
    result(s, "RADIATION +" + s.eventGain);
  } else if (!success && ["hazard", "final"].includes(m)) {
    adjust(s, s.eventDest, -s.eventGain);
    result(s, NAMES[s.eventDest] + " -" + s.eventGain);
  } else result(s, success ? "EMERGENCY AVERTED" : "SIGNAL LOST");
}

export function tickEvents(s) {
  if (!s.eventType) {
    if (!s.jump && --s.wait <= 0) beginEvent(s);
    return;
  }
  s.eventWindow = Math.max(0, s.eventWindow - 0.02);
  if (s.eventWindow > 0.00001) return;
  if (s.eventType === "decision") decide(s, false);
  else if (s.eventType === "code") solve(s, false);
  else plan(s);
}
