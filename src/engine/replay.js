import { create, input, tick } from "./game.js";

export function playback(log) {
  const state = create(log.options);
  let cursor = 0;
  function step() {
    while (cursor < log.commands.length && log.commands[cursor][0] === state.frame) {
      input(state, log.commands[cursor++][1]);
    }
    if (state.modalType || state.storyType !== null) return true;
    if (state.frame < log.end) tick(state);
    return state.gameMode || (state.frame >= log.end && cursor === log.commands.length);
  }
  return { state, step };
}
