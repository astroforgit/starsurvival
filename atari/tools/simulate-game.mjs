import { simulate } from "../../src/engine/simulation.js";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";

const string = { type: "string" };
const { values: args } = parseArgs({
  options: {
    runs: string,
    seed: string,
    difficulty: string,
    "max-seconds": string,
    scale: string,
    scenario: string,
    verbose: { type: "boolean" },
    "no-events": { type: "boolean" }
  }
});
const difficultyIndex = ["normal", "easy", "very-easy"].indexOf(args.difficulty || "normal");
const runs = Number(args.runs || 100);
if (difficultyIndex < 0 || !Number.isInteger(runs) || runs < 1) throw Error("Invalid difficulty or runs");
const results = [0, 0, 0],
  times = [];
for (let i = 0; i < runs; i++) {
  const options = {
    seed: (Number(args.seed ?? 1) + i) >>> 0,
    difficultyIndex,
    scenario: Number(args.scenario || 0),
    events: !args["no-events"]
  };
  const { state, trace } = simulate(
    options,
    Number(args["max-seconds"] || 600),
    args.verbose || runs === 1 || !!args.scale
  );
  let previous = 0;
  for (const [time, cmd, ...health] of trace) {
    if (args.scale) await delay((time - previous) * 1000 * Number(args.scale));
    previous = time;
    console.log(time.toFixed(2), cmd, health.join("/"));
  }
  if (state.gameMode === 1) times.push(state.frame / 50);
  results[state.gameMode]++;
  if (runs === 1)
    console.log({ seed: options.seed, seconds: state.frame / 50, failureSystem: state.failureSystem });
}
console.log("Shared browser engine", { wins: results[1], losses: results[2], timeouts: results[0] });
if (times.length)
  console.log(
    "Win seconds",
    Math.min(...times),
    times.reduce((a, b) => a + b) / times.length,
    Math.max(...times)
  );
