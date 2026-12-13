export const INITIAL_HEALTH = [2, 7, 9, 2, 2, 1, 3];
export const BASE_GAIN = [2, 1, 3, 2, 2, 3, 2];
export const COST_PWR = [0, 1, 1, 2, 1, 3, 1];
export const COST_LIF = [0, 0, 0, 0, 0, 1, 0];
export const COST_PRC = [1, 0, 0, 2, 0, 0, 1];
export const DIFFICULTIES = [
  {
    name: "NORMAL",
    initial: INITIAL_HEALTH,
    gain: BASE_GAIN,
    powerCost: COST_PWR,
    lifeCost: COST_LIF,
    processingCost: COST_PRC,
    amountGain: [5, 3, 7],
    amountPowerCost: 2,
    amountProcessingCost: 2,
    initialLoadDelay: 4,
    loadInterval: 20,
    eventWindow: 10,
    eventWaitBonus: 0,
    tradeGain: 2,
    salvageBonus: 0,
    hazardMax: 2,
    leakAmount: 2,
    cleanupAmount: 2
  },
  {
    name: "EASY",
    initial: [3, 8, 10, 2, 2, 1, 3],
    gain: [3, 2, 4, 2, 2, 3, 2],
    powerCost: [0, 1, 1, 1, 1, 2, 1],
    lifeCost: [0, 0, 0, 0, 0, 1, 0],
    processingCost: [1, 0, 0, 1, 0, 0, 0],
    amountGain: [6, 4, 8],
    amountPowerCost: 1,
    amountProcessingCost: 1,
    initialLoadDelay: 6,
    loadInterval: 24,
    eventWindow: 12,
    eventWaitBonus: 2,
    tradeGain: 3,
    salvageBonus: 1,
    hazardMax: 1,
    leakAmount: 1,
    cleanupAmount: 3
  },
  {
    name: "VERY EASY",
    initial: [5, 9, 10, 3, 3, 2, 4],
    gain: [4, 3, 5, 3, 3, 4, 3],
    powerCost: [0, 0, 1, 1, 0, 1, 0],
    lifeCost: [0, 0, 0, 0, 0, 0, 0],
    processingCost: [0, 0, 0, 1, 0, 0, 0],
    amountGain: [7, 5, 9],
    amountPowerCost: 1,
    amountProcessingCost: 0,
    initialLoadDelay: 8,
    loadInterval: 30,
    eventWindow: 15,
    eventWaitBonus: 4,
    tradeGain: 4,
    salvageBonus: 2,
    hazardMax: 1,
    leakAmount: 1,
    cleanupAmount: 4
  }
];
export const NAMES = ["POWER", "LIFE SUPPORT", "PROCESSING", "ENGINEERING", "GUIDANCE", "ENGINES", "SENSORS"];
export const ACTION_KEYS = ["P", "L", "O", "E", "G", "I", "S"];
export const RADIOACTIVE_ICON = 7;
export const LOAD_START_STAGGER = [0, 0, 0, 0, 3, 6, 9];
