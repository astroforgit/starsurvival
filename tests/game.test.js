import test from "node:test";
import assert from "node:assert/strict";
import { create, input, tick, ready, blocked } from "../src/engine/game.js";
import { beginEvent } from "../src/engine/events.js";
import { simulate } from "../src/engine/simulation.js";
import { playback } from "../src/engine/replay.js";

function advance(s, frames) {
  for (let i = 0; i < frames; i++) tick(s);
}
function repaired() {
  const s = create({ events: false });
  s.unlocked.fill(1);
  s.health.fill(8);
  return s;
}

test("automatic production preserves selection and stops after lethal costs", () => {
  const s = repaired();
  s.selected = 5;
  s.autoMask = 3;
  s.health[2] = 1;
  tick(s);
  assert.equal(s.selected, 5);
  assert.equal(s.gameMode, 2);
  assert.equal(s.failureSystem, 2);
  assert.equal(s.clicks[1], 0);
  const end = structuredClone(s);
  input(s, "fire");
  advance(s, 100);
  assert.deepEqual(s, end);
});

test("manual lethal commands need a second press", () => {
  const s = repaired();
  s.health[2] = 1;
  input(s, "act/0");
  assert.match(s.notice, /LETHAL/);
  assert.equal(s.health[2], 1);
  input(s, "act/0");
  assert.equal(s.gameMode, 2);
});

test("menus freeze actions and encounters, the source cannot be downgraded", () => {
  const s = repaired();
  s.specialDone[3] = 1;
  s.gainTab[0] = 10;
  s.actionCostPrc[0] = 0;
  s.clicks[3] = 1;
  beginEvent(s, "hazard");
  input(s, "amount");
  const modal = structuredClone(s);
  for (const command of ["down", "act/0", "act/4", "digit/" + s.eventCode[0], "crew/3", "jump"])
    input(s, command);
  advance(s, 300);
  assert.deepEqual(s, modal);
  input(s, "fire");
  assert.equal(s.modalType, null);
  s.storyType = 3;
  input(s, "act/1");
  assert.equal(s.clicks[1], 0);
});

test("four online systems alone cannot win and the last drain is lethal", () => {
  const s = repaired();
  input(s, "jump");
  assert.equal(s.jump, 0);
  s.specialDone.fill(1, 3);
  assert.ok(ready(s));
  input(s, "jump");
  advance(s, 500);
  assert.equal(s.eventMode, "final");
  assert.equal(s.health[0], 7);
  advance(s, 999);
  assert.equal(s.health[0], 3);
  assert.equal(s.gameMode, 0);
  s.health[0] = 1;
  tick(s);
  assert.equal(s.gameMode, 2);
});

test("encounters have lasting consequences and result messages last three seconds", () => {
  const s = repaired();
  beginEvent(s, "reactor");
  input(s, "yes");
  assert.match(blocked(s, 3), /LOCKED/);
  advance(s, 149);
  assert.equal(s.eventType, "result");
  tick(s);
  assert.equal(s.eventType, null);
  beginEvent(s, "oxygen");
  input(s, "no");
  assert.equal(s.systemLoadLif[1], 2);
  beginEvent(s, "wreck");
  s.eventDest = 0;
  input(s, "yes");
  assert.equal(s.health[2], 7);
  beginEvent(s, "radioactiveLeak");
  s.radioactive = 9;
  advance(s, 500);
  assert.equal(s.failureSystem, 7);
});

test("eight crew calls apply once, unavailable calls do not spend a charge", () => {
  const s = repaired();
  input(s, "crew/0");
  assert.equal(s.used, 0);
  s.selected = 3;
  s.health[3] = 2;
  input(s, "crew/0");
  assert.equal(s.health[3], 4);
  assert.equal(s.health[0], 8);
  beginEvent(s, "signal");
  input(s, "crew/1");
  assert.equal(s.gainTab[1], 2);
  beginEvent(s, "hazard");
  input(s, "crew/2");
  assert.equal(s.eventWindow, 15);
  input(s, "crew/3");
  assert.equal(s.eventType, "result");
  input(s, "crew/4");
  assert.ok(s.reveals);
  s.radioactive = 4;
  input(s, "crew/5");
  input(s, "crew/5");
  assert.equal(s.radioactive, 2);
  beginEvent(s, "trade");
  const before = [...s.health];
  input(s, "crew/6");
  assert.equal(s.health[s.eventDest], 10);
  assert.equal(s.radioactive, 2);
  if (!s.eventRadioactiveOffer) assert.equal(s.health[s.eventSource], before[s.eventSource]);
  s.health[1] = 5;
  input(s, "crew/7");
  assert.equal(s.health[1], 7);
  assert.equal(s.used, 255);
});

for (let difficultyIndex = 0; difficultyIndex < 3; difficultyIndex++) {
  for (let scenario = 0; scenario < 3; scenario++) {
    test("escape, save and exact replay / " + difficultyIndex + " / " + scenario, () => {
      const { state, log } = simulate({ difficultyIndex, scenario, seed: 1 });
      assert.equal(state.gameMode, 1);
      assert.ok(state.emergencyDone && ready(state));
      const player = playback(JSON.parse(JSON.stringify(log)));
      for (let i = 0; i <= log.end && !player.step(); i++) {
        if (i === 2500) Object.assign(player.state, JSON.parse(JSON.stringify(player.state)));
      }
      assert.deepEqual(player.state, state);
    });
  }
}
