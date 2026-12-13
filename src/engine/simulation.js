import { create, ready, blocked, lethal, available, input, tick } from "./game.js";

// A repeatable pilot for exercising the actual player input path at 50 Hz.
export function pilot(s) {
  if (s.storyType !== null) return "close";
  if (s.modalType) {
    const order = [0, 1, 2];
    const choice = order.find(
      (i) => !(s[s.modalType + "Mask"] & (1 << i)) && !(s.modalType === "amount" && !i && s.specialDone[3])
    );
    return choice === undefined ? "close" : "act/" + choice;
  }
  if (s.eventType === "code") return "digit/" + s.eventCode[s.eventEntered.length];
  if (s.eventType === "decision") return ["reactor", "oxygen"].includes(s.eventMode) ? "yes" : "no";
  if (!s.jump && ready(s)) return "jump";
  for (const type of ["amount", "speed"]) {
    if (available(s, type)) return type;
  }
  if (s.specialDone[3] && available(s, "auto") && !(s.autoMask & 1)) return "auto";
  for (const i of [6, 4, 5, 3]) if (s.specialAvailable[i] && !blocked(s, i)) return "act/" + i;
  const safe = (i) => !blocked(s, i) && !lethal(s, i);
  const [power, air, cpu] = s.health;
  if (safe(0) && (power <= 8 || s.clicks[0] < 2)) return "act/0";
  if (safe(1) && (air <= 8 || s.clicks[1] < 2)) return "act/1";
  if (safe(2) && cpu <= 6 && power >= 4) return "act/2";
  for (const i of [6, 4, 5, 3]) {
    if (!safe(i) || (!s.specialDone[3] && s.clicks[i] >= 2)) continue;
    if (power - s.actionCostPwr[i] < (s.specialDone[3] ? 4 : 3) || air < 4) continue;
    if (cpu - s.actionCostPrc[i] <= s.actionCostPrc[0]) continue;
    return "act/" + i;
  }
}

export function simulate(options, limit = 600, verbose = false) {
  const state = create(options);
  const log = { options, commands: [] };
  const trace = [];
  for (let n = 0; n < limit * 50 && !state.gameMode; n++) {
    const cmd = pilot(state);
    if (cmd) {
      log.commands.push([state.frame, cmd]);
      input(state, cmd);
      if (verbose) trace.push([state.frame / 50, cmd, ...state.health]);
    }
    tick(state);
  }
  log.end = state.frame;
  return { state, log, trace };
}
