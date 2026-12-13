import { NAMES, ACTION_KEYS, RADIOACTIVE_ICON, DIFFICULTIES } from "../engine/balance.js";
import { blocked, available, specials, ready, lethal } from "../engine/game.js";
const titleImageUrl = new URL("../../pic/title-hd.png", import.meta.url).href;
const failureImages = [
  new URL("../../pic/power-hd.png", import.meta.url),
  new URL("../../pic/oxygen-hd.png", import.meta.url),
  new URL("../../pic/processing-hd.png", import.meta.url)
].map((url) => {
  const image = new Image();
  image.src = url.href;
  return image;
});
const successImageUrl = new URL("../../pic/success-hd.png", import.meta.url).href;
const SCR_W = 320;
const SCR_H = 200;
const RADIOACTIVE_ROW_Y = 60;
// Match the Atari layout: resources stay compact, Radioactive occupies the
// separator, and every main-system row is shifted down together.
const ROW_Y = [18, 32, 46, 80, 94, 108, 122];
const ICONS = [
  [0x18, 0x18, 0x30, 0x7c, 0x18, 0x30, 0x20, 0x00], // power: bolt
  [0x66, 0xff, 0xff, 0x7e, 0x3c, 0x18, 0x00, 0x00], // life support: heart
  [0x5a, 0x5a, 0x5a, 0x99, 0x99, 0x99, 0x99, 0x00], // processing: Atari Fuji
  [0xc3, 0x66, 0x3c, 0x18, 0x38, 0x60, 0xc0, 0x00], // engineering: wrench
  [0x18, 0x7e, 0xdb, 0xff, 0xbd, 0x7e, 0x42, 0x00], // guidance: robot
  [0x18, 0x3c, 0x7e, 0x5a, 0x5a, 0x3c, 0x66, 0x00], // engines: rocket
  [0x06, 0x0c, 0x58, 0x30, 0x30, 0x7e, 0x18, 0x00], // sensors: dish
  [0x3c, 0x7e, 0xa5, 0x99, 0xdb, 0xe7, 0x66, 0x3c] // radioactive: circular ☢ trefoil
];
const ICON_COLORS = ["#e8b84c", "#d76a45", "#d89c4a", "#a8aa8d", "#62a881", "#cb7f35", "#778f76", "#d7df42"];
const TINY_FONT = {
  A: [2, 5, 7, 5, 5],
  B: [6, 5, 6, 5, 6],
  C: [3, 4, 4, 4, 3],
  D: [6, 5, 5, 5, 6],
  E: [7, 4, 6, 4, 7],
  F: [7, 4, 6, 4, 4],
  G: [3, 4, 5, 5, 3],
  H: [5, 5, 7, 5, 5],
  I: [7, 2, 2, 2, 7],
  J: [1, 1, 1, 5, 2],
  K: [5, 5, 6, 5, 5],
  L: [4, 4, 4, 4, 7],
  M: [5, 7, 7, 5, 5],
  N: [5, 7, 7, 7, 5],
  O: [2, 5, 5, 5, 2],
  P: [6, 5, 6, 4, 4],
  Q: [2, 5, 5, 3, 1],
  R: [6, 5, 6, 5, 5],
  S: [3, 4, 2, 1, 6],
  T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7],
  V: [5, 5, 5, 5, 2],
  W: [5, 5, 7, 7, 5],
  X: [5, 5, 2, 5, 5],
  Y: [5, 5, 2, 2, 2],
  Z: [7, 1, 2, 4, 7]
};

const C = {
  bg: "#010704",
  border: "#1fb861",
  win: "#03130b",
  text: "#82f5a7",
  title: "#b7ffca",
  value: "#8dffae",
  hint: "#378d59",
  online: "#50ff86",
  degraded: "#b7d94a",
  offline: "#ff6e55",
  selected: "#0d3b23",
  cooldown: "#14522f",
  loadProgress: "#0d3e25"
};

const canvas = document.querySelector("#screen");
const ctx = canvas.getContext("2d", { alpha: false });
const FAILURE_TEXT = {
  0: ["POWER SYSTEM FAILURE", "THE REACTOR FALLS SILENT.", "THE LAST LIGHT FADES OUT."],
  1: ["LIFE SUPPORT FAILURE", "OXYGEN FALLS BELOW SURVIVAL.", "NO HEARTBEATS REMAIN."],
  2: ["PROCESSING CORE FAILURE", "SHIP CONTROL LOOPS COLLAPSE.", "THE CORE BURNS IN SILENCE."],
  3: ["ENGINEERING SYSTEM FAILURE", "THE HULL CANNOT BE STABILIZED.", "THE SHIP BREAKS APART."],
  4: ["GUIDANCE SYSTEM FAILURE", "THE ORPHEUS LOSES ITS COURSE.", "THE ABYSS HAS NO HORIZON."],
  5: ["ENGINE SYSTEM FAILURE", "THE JUMP DRIVE FALLS SILENT.", "THE SHIP DRIFTS FOREVER."],
  6: ["SENSOR SYSTEM FAILURE", "THE DARKNESS BECOMES ABSOLUTE.", "NOTHING ANSWERS THE VOID."],
  7: ["RADIATION LEVEL CRITICAL", "NO LIFE SIGNS DETECTED.", "THE ORPHEUS DRIFTS ON."]
};

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const title = titleImageUrl;
const successImage = new Image();
successImage.src = successImageUrl;
ctx.imageSmoothingEnabled = false;
export function rowAt(y) {
  return ROW_Y.findIndex((top) => y >= top && y < top + 14);
}

export function render(s) {
  const {
    health,
    selected,
    unlocked,
    cooldown,
    cooldownMax,
    loadTimer,
    systemLoadPwr,
    systemLoadLif,
    gainTab,
    actionCostPwr,
    actionCostPrc,
    actionCostLif,
    gameMode,
    failureSystem,
    radioactive,
    specialTimer,
    specialAvailable,
    storyType,
    modalType,
    difficultyIndex,
    eventType,
    eventMode,
    eventWindow,
    eventSource,
    eventDest,
    eventGain,
    eventDescription,
    eventCode,
    eventEntered,
    eventResult,
    eventRadioactiveOffer
  } = s;
  const isActionActive = (i) => !blocked(s, i);
  const modificationAvailable = (type) => available(s, type);
  const getMask = (type) => s[type + "Mask"];
  // Use the full illustration on end screens, preserving console coordinates.
  const scale = gameMode ? 4 : 1;
  if (canvas.width !== SCR_W * scale) {
    canvas.width = SCR_W * scale;
    canvas.height = SCR_H * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = scale > 1;
    ctx.imageSmoothingQuality = "high";
  }
  drawScreen();
  function fillRect(x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }

  function fillRoundRect(x, y, width, height, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function textAt(text, x, y, color = C.text, align = "left") {
    ctx.fillStyle = color;
    ctx.font = '700 8px "Arial Narrow", "Liberation Sans Narrow", "Lucida Console", monospace';
    ctx.textBaseline = "top";
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }

  function tinyTextAt(text, x, y, color = C.text) {
    for (const character of text) {
      const rows = TINY_FONT[character];
      if (rows) {
        rows.forEach((bits, row) => {
          for (let column = 0; column < 3; column++) {
            if (bits & (4 >> column)) fillRect(x + column, y + row, 1, 1, color);
          }
        });
      }
      x += 4;
    }
  }

  function drawIcon(index, x, y) {
    if (index === RADIOACTIVE_ICON) {
      ctx.fillStyle = ICON_COLORS[index];
      ctx.font = '10px "DejaVu Sans", "Arial Unicode MS", sans-serif';
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillText("☢", x - 1, y - 2);
      return;
    }
    const rows = ICONS[index];
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 8; column++) {
        if (rows[row] & (0x80 >> column)) fillRect(x + column, y + row, 1, 1, ICON_COLORS[index]);
      }
    }
  }

  function drawStatusBoxes(value, x, y, color, rowBackground) {
    for (let cell = 0; cell < 10; cell++) {
      const cellX = x + cell * 8;
      if (cell < value) {
        fillRoundRect(cellX, y, 7, 6, 2, color);
      } else {
        fillRoundRect(cellX, y, 7, 6, 2, C.hint);
        fillRoundRect(cellX + 1, y + 1, 5, 4, 1, rowBackground);
      }
    }
  }

  function drawScreen() {
    fillRect(0, 0, SCR_W, SCR_H, C.bg);
    if (gameMode) return drawEnd();
    fillRoundRect(4, 3, 312, 194, 5, C.border);
    fillRoundRect(6, 5, 308, 190, 4, C.win);
    textAt("KEY", 8, 8, C.hint);
    textAt("STATUS", 32, 8, C.hint);
    textAt("ACTION", 116, 8, C.hint);
    textAt("LOAD", 216, 8, C.hint);
    textAt("M", 288, 8, C.hint);
    drawRows();
    drawFooter();
    drawEventPanel();
    if (modalType) drawModificationModal();
    else if (storyType !== null) drawStoryModal();
  }

  function drawRows() {
    for (let i = 0; i < NAMES.length; i++) {
      const y = ROW_Y[i];
      const rowBackground = selected === i ? C.selected : C.win;
      if (selected === i) {
        fillRect(7, y, 306, 14, rowBackground);
        fillRect(7, y, 2, 14, C.title);
      }
      const imminent = loadTimer[i] > 0 && loadTimer[i] <= 3;
      if (imminent && (s.frame % 30 < 18 || reduced)) fillRect(210, y, 2, 14, C.offline);
      if ((unlocked[i] && cooldown[i] > 0) || specialTimer[i] > 0) {
        const progress = specialTimer[i] > 0 ? specialTimer[i] / 20 : cooldown[i] / cooldownMax[i];
        fillRoundRect(112, y, Math.round(100 * progress), 14, 3, C.cooldown);
      }
      if ((systemLoadPwr[i] || systemLoadLif[i]) && loadTimer[i] > 0) {
        const loadProgress = Math.min(1, loadTimer[i] / DIFFICULTIES[difficultyIndex].loadInterval);
        fillRoundRect(212, y, Math.round(72 * loadProgress), 14, 3, C.loadProgress);
      }
      if (isActionActive(i)) textAt(ACTION_KEYS[i], 8, y + 3, C.value);
      drawIcon(i, 20, y + 3);
      const due =
        i < 2 && loadTimer.some((v, j) => v > 0 && v <= 3 && (i === 0 ? systemLoadPwr : systemLoadLif)[j]);
      const statusColor =
        due && (reduced || s.frame % 30 < 18)
          ? "#ffb042"
          : health[i] >= 8
          ? C.online
          : health[i] >= 4
          ? C.degraded
          : C.offline;
      drawStatusBoxes(health[i], 32, y + 4, statusColor, rowBackground);
      if (specialAvailable[i])
        textAt(
          specials[i] + (specialTimer[i] ? " " + Math.ceil(specialTimer[i]) + "S" : ""),
          116,
          y + 3,
          C.value
        );
      else if (unlocked[i] && !(i >= 3 && health[i] >= 8)) drawActionPrice(i, 108, y + 3);
      if (isActionActive(i) && lethal(s, i)) textAt("!", 201, y + 3, C.offline);
      if (i === 3 && s.lock) textAt("LOCK " + Math.ceil(s.lock / 50), 168, y + 3, C.offline);
      drawSystemLoad(i, 216, y + 3);

      const modification = getModificationState(i);
      if (modification) textAt(modification.text, 288, y + 3, modification.color);
    }
    drawRadioactiveRow();
  }

  function drawRadioactiveRow() {
    drawIcon(RADIOACTIVE_ICON, 20, RADIOACTIVE_ROW_Y + 3);
    drawStatusBoxes(radioactive, 32, RADIOACTIVE_ROW_Y + 4, C.offline, C.win);
  }

  function drawPriceTerm(value, icon, x, y) {
    textAt(`${value > 0 ? "+" : "-"}${Math.abs(value)}`, x, y, value > 0 ? C.online : C.offline);
    drawIcon(icon, x + (Math.abs(value) >= 10 ? 18 : 16), y);
  }

  function drawActionPrice(index, x, y) {
    const terms = [{ value: gainTab[index], icon: index }];
    if (actionCostPwr[index]) terms.push({ value: -actionCostPwr[index], icon: 0 });
    if (actionCostLif[index]) terms.push({ value: -actionCostLif[index], icon: 1 });
    if (actionCostPrc[index]) terms.push({ value: -actionCostPrc[index], icon: 2 });
    terms.forEach((term, position) => drawPriceTerm(term.value, term.icon, x + position * 24, y));
  }

  function drawSystemLoad(index, x, y) {
    const terms = [];
    if (systemLoadPwr[index]) terms.push({ value: -systemLoadPwr[index], icon: 0 });
    if (systemLoadLif[index]) terms.push({ value: -systemLoadLif[index], icon: 1 });
    terms.forEach((term, position) => drawPriceTerm(term.value, term.icon, x + position * 24, y));
  }

  function getModificationState(index) {
    if (index === 3) {
      return modificationAvailable("amount") ? { text: "A", color: C.value } : null;
    }
    if (index === 4) {
      return modificationAvailable("auto") ? { text: "U", color: C.value } : null;
    }
    if (index === 5) {
      return modificationAvailable("speed") ? { text: "D", color: C.value } : null;
    }
    return null;
  }

  function drawFooter() {
    const legend = [
      [0, "POWER", 12, 173],
      [1, "LIFE SUPPORT", 84, 173],
      [2, "PROCESSING", 164, 173],
      [RADIOACTIVE_ICON, "RADIOACTIVE", 244, 173],
      [3, "ENGINEERING", 12, 187],
      [4, "GUIDANCE", 84, 187],
      [5, "ENGINES", 164, 187],
      [6, "SENSORS", 244, 187]
    ];
    legend.forEach(([index, label, x, y]) => {
      drawIcon(index, x, y);
      tinyTextAt(label, x + 8, y + 2);
    });

    const next = [6, 4, 5, 3].find((i) => !s.specialDone[i]);
    const guide = !unlocked[1]
      ? "P   GENERATE POWER TWICE"
      : !unlocked[2]
      ? "L   CYCLE LIFE SUPPORT TWICE"
      : !s.clicks[3]
      ? "E   REPAIR ENGINEERING"
      : !unlocked[4]
      ? "A   OPEN AMOUNT TO UNLOCK G I S"
      : "";
    const hint = s.jump
      ? "JUMP  " + Math.ceil(s.jump / 50) + "S    -1 POWER EVERY 10S"
      : ready(s)
      ? "J  INITIATE JUMP"
      : s.reveals && !eventType
      ? "NEXT  " + s.next.toUpperCase()
      : guide
      ? guide
      : next
      ? "OBJECTIVE   " + specials[next] + " / " + NAMES[next]
      : "BRING ALL MAIN SYSTEMS ONLINE";
    const urgent = s.until > s.frame;
    textAt(urgent ? s.notice : hint, 12, 137, urgent ? "#ffc85a" : C.title);
  }

  function drawEventPanel() {
    fillRect(12, 145, 296, 24, C.win);
    if (!eventType) return;

    fillRoundRect(12, 151, 296, 18, 3, C.border);
    fillRoundRect(14, 153, 292, 14, 2, C.win);

    const category =
      eventType === "decision" || (eventType === "result" && eventMode === "trade")
        ? "OPPORTUNITY"
        : "CHALLENGE";
    tinyTextAt(category, 20, 146, C.value);

    if (eventType === "decision") {
      textAt(eventDescription, 20, 157, C.title);
      if (eventMode === "trade") {
        drawPriceTerm(eventRadioactiveOffer ? 1 : -1, eventSource, 124, 157);
        drawPriceTerm(eventGain, eventDest, 148, 157);
      }
      textAt(Math.ceil(eventWindow) + "S", 291, 157, C.value, "right");
      if (eventMode === "trade") textAt("Y/N", 215, 157, C.value);
      fillRect(20, 165, 276, 2, C.selected);
      fillRect(
        20,
        165,
        Math.max(0, Math.round(276 * Math.min(1, eventWindow / DIFFICULTIES[difficultyIndex].eventWindow))),
        2,
        C.cooldown
      );
      return;
    }

    if (eventType === "code") {
      textAt(eventDescription, 20, 157, C.title);
      const remainingCode = eventCode
        .map((digit, index) => (index < eventEntered.length ? " " : digit))
        .join("");
      textAt(remainingCode, 200, 157, C.value);
      drawEventEffect(240, 157);
      textAt(Math.ceil(eventWindow) + "S", 291, 157, C.value, "right");
      fillRect(20, 165, 276, 2, C.selected);
      fillRect(
        20,
        165,
        Math.max(0, Math.round(276 * Math.min(1, eventWindow / DIFFICULTIES[difficultyIndex].eventWindow))),
        2,
        C.cooldown
      );
      return;
    }

    textAt(eventResult, 20, 157, C.title);
  }
  function drawEventEffect(x, y) {
    if (eventMode === "signal") drawPriceTerm(1, 1, x, y);
    else if (eventMode === "radioactiveLeak") drawPriceTerm(eventGain, RADIOACTIVE_ICON, x, y);
    else if (eventMode === "clearRadioactiveLeak") drawPriceTerm(-eventGain, RADIOACTIVE_ICON, x, y);
    else drawPriceTerm(eventMode === "salvage" ? eventGain : -eventGain, eventDest, x, y);
  }

  function drawEnd() {
    if (gameMode === 2) {
      drawFailureImage();
      return;
    }

    drawSuccessImage();
  }

  function drawSuccessImage() {
    fillRoundRect(24, 0, 272, 200, 5, C.border);
    if (successImage.complete && successImage.naturalWidth) {
      ctx.drawImage(successImage, 28, 1, 264, 198);
    }
    fillRoundRect(32, 145, 256, 48, 3, "rgb(1 7 4 / 0.82)");
    textAt("ALL MAIN SYSTEMS ONLINE", 40, 151, "#f2fff5");
    textAt("JUMP COURSE LOCKED.", 40, 165, "#e5ffeb");
    textAt("THE CREW ESCAPES THE ABYSS.", 40, 177, "#e5ffeb");
  }

  function drawFailureImage() {
    fillRoundRect(24, 0, 272, 200, 5, C.border);
    const failureImage = failureImages[failureSystem] || failureImages[0];
    if (failureImage.complete && failureImage.naturalWidth) {
      ctx.drawImage(failureImage, 28, 1, 264, 198);
    }
    fillRoundRect(32, 145, 256, 48, 3, "rgb(1 7 4 / 0.88)");
    const lines = FAILURE_TEXT[failureSystem] || [
      "SYSTEM FAILURE",
      "THE SHIP CAN NO LONGER",
      "CONTINUE ITS JOURNEY."
    ];
    textAt(lines[0], 40, 151, C.offline);
    textAt(lines[1], 40, 165, C.text);
    textAt(lines[2], 40, 177, C.text);
  }

  function drawStoryModal() {
    const stories = {
      6: ["SECTOR SCAN COMPLETE", "A RENEWABLE POWER SOURCE", "HAS BEEN FOUND NEARBY."],
      4: ["COURSE PLOTTED", "GUIDANCE HAS LOCKED ONTO", "THE NEW POWER SOURCE."],
      5: ["JUMPDRIVE ACTIVATED", "THE SHIP HAS ARRIVED.", "COLLECTION CAN BEGIN."],
      3: ["SOURCE INSTALLED", "POWER OUTPUT IS NOW ENOUGH", "TO COMPLETE ALL REPAIRS."]
    };
    const lines = stories[storyType];
    fillRoundRect(28, 54, 264, 94, 5, C.border);
    fillRoundRect(30, 56, 260, 90, 4, C.win);
    textAt(lines[0], 48, 68, C.title);
    textAt(lines[1], 48, 86, C.text);
    textAt(lines[2], 48, 98, C.text);
    textAt("PRESS SPACE TO CONTINUE", 160, 126, C.hint, "center");
  }

  function drawModificationModal() {
    const descriptions = {
      amount: "IMPROVES ONE RESOURCE ACTION",
      auto: "RUNS ONE RESOURCE AUTOMATICALLY",
      speed: "HALVES ONE RESOURCE COOLDOWN"
    };
    fillRoundRect(20, 32, 280, 136, 5, C.border);
    fillRoundRect(22, 34, 276, 132, 4, C.win);
    textAt(`${modalType.toUpperCase()} MODIFICATION`, 36, 42, C.title);
    textAt(descriptions[modalType], 36, 53, C.hint);
    const mask = getMask(modalType);
    [0, 1, 2].forEach((index, option) => {
      const y = 70 + option * 24;
      const source = !index && modalType === "amount" && s.specialDone[3];
      const installed = source || Boolean(mask & (1 << index));
      fillRoundRect(32, y - 2, 256, 22, 3, installed ? C.border : C.selected);
      if (!installed) textAt(ACTION_KEYS[index], 40, y, C.value);
      drawIcon(index, 56, y);
      textAt(NAMES[index], 70, y, installed ? C.hint : C.text);
      if (installed) textAt(source ? "SOURCE" : "INSTALLED", 210, y, C.online);
      if (source) textAt("+10 POWER FREE", 70, y + 10);
      else if (modalType === "amount")
        drawAmountModificationDetail(index, y + 10, installed ? C.hint : C.text);
      else textAt(getModificationDetail(modalType, index), 70, y + 10, installed ? C.hint : C.text);
    });
    textAt("SPACE CLOSE", 204, 150, C.hint);
  }

  function drawAmountModificationDetail(index, y, arrowColor) {
    const difficulty = DIFFICULTIES[difficultyIndex];
    const oldGain = difficulty.gain[index] + (index === 1 ? s.airBonus : 0);
    const costIcon = [2, 0, 0][index];
    const oldCost = [difficulty.processingCost[0], difficulty.powerCost[1], difficulty.powerCost[2]][index];
    const newGain = difficulty.amountGain[index] + (index === 1 ? s.airBonus : 0);
    const newCost = [difficulty.amountProcessingCost, difficulty.powerCost[1], difficulty.amountPowerCost][
      index
    ];
    drawPriceTerm(oldGain, index, 70, y);
    drawPriceTerm(-oldCost, costIcon, 94, y);
    textAt(">", 120, y, arrowColor);
    drawPriceTerm(newGain, index, 132, y);
    drawPriceTerm(-newCost, costIcon, 156, y);
  }

  function getModificationDetail(type, index) {
    if (type === "amount") {
      return "";
    }
    if (type === "auto") return "MANUAL > AUTO EVERY COOLDOWN";
    return "10 SEC COOLDOWN > 5 SEC COOLDOWN";
  }
}
