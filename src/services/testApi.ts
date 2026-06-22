import { DIFF, MULTS, MIN_BET, MAX_BET } from '../games/dragontower/constants';
import type { Difficulty } from '../games/dragontower/types';

let testMap: number[][] = [];
let testDiff: Difficulty = 'Medium';
let testRow = 0;

function generateMap(diff: Difficulty): number[][] {
  const cfg = DIFF[diff];
  const map: number[][] = [];
  for (let r = 0; r < cfg.rows; r++) {
    const row = new Array(cfg.cols).fill(0);
    const positions = Array.from({ length: cfg.cols }, (_, i) => i);
    for (let i = positions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [positions[i], positions[j]] = [positions[j], positions[i]];
    }
    for (let i = 0; i < cfg.eggs; i++) {
      row[positions[i]] = 1;
    }
    map.push(row);
  }
  return map;
}

export function setWsMessageHandler(_handler: (data: any) => void) {}
export function setWsErrorHandler(_handler: (reason: string) => void) {}
export function connectWebSocket(_gameToken: string) {}
export function disconnectWebSocket() {}

export async function joinGame(_gameToken: string) {
  return {
    IsSuccess: true,
    isSuccess: true,
    ResponseData: {
      UserData: { CurrencySign: '$' },
    },
  };
}

export async function fetchBetLimits(_gameToken: string) {
  return {
    IsSuccess: true,
    ResponseData: {
      selected: { MinBet: MIN_BET, MaxBet: MAX_BET },
    },
  };
}

export async function placeBet(
  _gameToken: string,
  _amount: number,
  difficulty: string,
  _signal?: AbortSignal,
) {
  testDiff = difficulty as Difficulty;
  testMap = generateMap(testDiff);
  testRow = 0;
  return { IsSuccess: true, isSuccess: true };
}

export async function stepTile(
  _gameToken: string,
  tile: number,
  _signal?: AbortSignal,
) {
  const cfg = DIFF[testDiff];
  let actualTile = tile;
  if (tile === -1) {
    actualTile = Math.floor(Math.random() * cfg.cols);
  }

  const isEgg = testMap[testRow]?.[actualTile] === 1;
  const mult = MULTS[testDiff][testRow];

  if (isEgg) {
    testRow++;
    return {
      IsSuccess: true,
      isSuccess: true,
      ResponseData: {
        state: {
          status: 'win',
          tile: actualTile,
          multiplier: mult,
          map: testMap,
        },
      },
    };
  } else {
    return {
      IsSuccess: true,
      isSuccess: true,
      ResponseData: {
        state: {
          status: 'lose',
          tile: actualTile,
          multiplier: 0,
          map: testMap,
        },
      },
    };
  }
}

export async function stepTiles(
  _gameToken: string,
  tiles: number[],
  _signal?: AbortSignal,
) {
  let lastFloor = 0;
  let isLoss = false;

  for (let i = 0; i < tiles.length; i++) {
    if (testMap[i]?.[tiles[i]] !== 1) {
      isLoss = true;
      lastFloor = i;
      break;
    }
    lastFloor = i;
  }

  const mult = isLoss ? 0 : MULTS[testDiff][lastFloor];

  return {
    IsSuccess: true,
    isSuccess: true,
    ResponseData: {
      state: {
        status: isLoss ? 'lose' : 'win',
        floor: lastFloor,
        multiplier: mult,
        map: testMap,
      },
    },
  };
}

export async function cashoutGame(_gameToken: string) {
  const mult = testRow > 0 ? MULTS[testDiff][testRow - 1] : 1;
  return {
    IsSuccess: true,
    isSuccess: true,
    ResponseData: {
      state: {
        winAmount: null,
        multiplier: mult,
        map: testMap,
      },
    },
  };
}
