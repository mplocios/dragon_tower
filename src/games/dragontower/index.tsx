import React, { useRef, useCallback, useEffect, useState } from "react";
import { Difficulty, GameState, TileContent, HistoryEntry } from "./types";
import {
  DIFF,
  MULTS,
  BOTTOM_BAR_Y,
  BOTTOM_BAR_X,
  BOTTOM_BAR_WIDTH,
  BOTTOM_BAR_HEIGHT,
  BOTTOM_BAR_INPUT_HEIGHT,
  BOTTOM_BAR_MIN_WIDTH,
  BOTTOM_BAR_MAX_WIDTH,
  AUTO_ROUND_DELAY,
  AUTO_WIN_DELAY,
  AUTO_STOP_RESET_DELAY,
} from "./constants";
import { usePixiGame } from "./hooks/usePixiGame";
import SettingsPanel from "./components/SettingsPanel";
import { Toast } from "./components/ResultOverlay";
import { useGameStore } from "./store/useGameStore";
import { useSessionStore } from "../../store/useSessionStore";
import * as realApi from "../../services/dragonTowerApi";
import * as testApiModule from "../../services/testApi";

const TEST_MODE = import.meta.env.VITE_TEST_MODE === "true";
const {
  joinGame,
  fetchBetLimits,
  placeBet,
  stepTile,
  stepTiles,
  cashoutGame,
  connectWebSocket,
  setWsMessageHandler,
  setWsErrorHandler,
} = TEST_MODE ? testApiModule : realApi;
import ErrorModal from "../../components/ErrorModal";
import {
  saveSession,
  loadSession,
  clearSession,
  saveBalance,
  loadBalance,
  saveHistoryEntry,
  loadHistory,
  loadSettings,
} from "./utils/session";
import {
  isFavorite as checkFavorite,
  toggleFavorite,
} from "../../utils/session";
import "./styles/dragontower.css";
import pkgJson from "../../../package.json";

console.log(
  `%cDragon Tower 2 v${pkgJson.version}`,
  "color: #e8c870; font-weight: bold; font-size: 14px;",
);

// ── Utility ───────────────────────────────────────────────────
function genRow(diff: Difficulty): TileContent[] {
  const cfg = DIFF[diff];
  const arr: TileContent[] = [];
  for (let i = 0; i < cfg.eggs; i++) arr.push("egg");
  for (let i = 0; i < cfg.badEggs; i++) arr.push("bad_egg");
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  while (arr.length < cfg.cols) arr.push(null);
  return arr;
}

// ── Quick store accessor ─────────────────────────────────────
const gs = () => useGameStore.getState();
const getToken = () => useSessionStore.getState().gameToken!;

const DragonTower: React.FC = () => {
  // ── Session init (token check + join API) ─────────────────
  const [betRaw, setBetRaw] = useState("");
  const betEditingRef = useRef(false);
  const [favActive, setFavActive] = useState(() => checkFavorite());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [theaterMode, setTheaterMode] = useState(
    () => sessionStorage.getItem("dt-theater") === "1",
  );
  const [sessionReady, setSessionReady] = useState(false);
  const [wsReady, setWsReady] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const fullyLoaded = sessionReady && wsReady && mapReady;
  const [apiError, setApiError] = useState<string | null>(null);
  const [showGameInfo, _setShowGameInfo] = useState(() => sessionStorage.getItem("dt-settings") === "1");
  const setShowGameInfo = (v: boolean | ((prev: boolean) => boolean)) => {
    _setShowGameInfo((prev) => {
      const next = typeof v === "function" ? v(prev) : v;
      sessionStorage.setItem("dt-settings", next ? "1" : "0");
      return next;
    });
  };
  const [gameInfoTab, setGameInfoTab] = useState<"rules" | "limits">("rules");
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const wsRestoreRef = useRef<{
    diff: Difficulty;
    revealed: Record<number, Record<number, TileContent>>;
    curRow: number;
  } | null>(null);
  const wsInitDoneRef = useRef(false);
  const sessionError = useSessionStore((s) => s.error);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("gameToken") || (TEST_MODE ? "test" : "");

    if (!token) {
      useSessionStore
        .getState()
        .setError("Unable to start the game. Please try again later.");
      return;
    }

    useSessionStore.getState().setGameToken(token);
    useSessionStore.getState().setLoading(true);

    joinGame(token)
      .then(async (data) => {
        if (!data?.isSuccess && !data?.IsSuccess) {
          useSessionStore
            .getState()
            .setError(
              data?.message ||
                data?.Message ||
                "Error upon load. Please try again.",
            );
          useSessionStore.getState().setLoading(false);
          return;
        }
        useSessionStore.getState().setGameData(data);
        const rd = data?.ResponseData ?? data?.responseData;
        const userData = rd?.UserData ?? data?.UserData ?? data?.userData;
        if (userData?.CurrencySign) {
          useSessionStore.getState().setCurrencySign(userData.CurrencySign);
        }
        connectWebSocket(token);
        setWsErrorHandler((reason: string) => {
          setApiError(reason);
        });
        setWsMessageHandler((msg: any) => {
          if (msg?.type === "shutdown") {
            setApiError("Session expired.");
            return;
          }
          const msgData = msg?.data ?? msg;
          if (msgData?.MessageId === 1 && msgData?.Message?.type === "user") {
            const bal = parseFloat(msgData.Message.message?.balance);
            if (!isNaN(bal)) {
              gs().setBalance(bal);
            }
          }
          if (msgData?.MessageId === 6 && !wsInitDoneRef.current) {
            wsInitDoneRef.current = true;
            setWsReady(true);
            const m = msgData?.Message;
            if (m?.type === "crash_update" && m?.map && Array.isArray(m.map)) {
              const NUM_TO_DIFF: Record<number, Difficulty> = {
                0: "Easy",
                1: "Medium",
                2: "Hard",
                3: "Expert",
                4: "Master",
              };
              const diff = NUM_TO_DIFF[m.difficulty] ?? "Medium";
              const map: number[][] = m.map;
              const revealed: Record<number, Record<number, TileContent>> = {};
              let curRow = 0;
              for (let r = 0; r < map.length; r++) {
                for (let c = 0; c < map[r].length; c++) {
                  if (map[r][c] !== -1) {
                    if (!revealed[r]) revealed[r] = {};
                    revealed[r][c] = "egg";
                    if (r + 1 > curRow) curRow = r + 1;
                  }
                }
              }
              if (curRow > 0) {
                const mult = m.multiplier ?? 1;
                const curWin = parseFloat((gs().bet * mult).toFixed(2));
                gs().setDiff(diff);
                gs().setRevealed(revealed);
                gs().setCurRow(curRow);
                gs().setCurMult(mult);
                gs().setCurWin(curWin);
                gs().setGstate("playing");
                gs().newGameId();
                if (mountedRef.current && pixiGameRef.current) {
                  pixiGameRef.current.buildGrid(diff);
                  pixiGameRef.current.refreshGrid(
                    diff,
                    "playing",
                    curRow,
                    revealed,
                  );
                  pixiGameRef.current.playNormalBgSound();
                } else {
                  wsRestoreRef.current = { diff, revealed, curRow };
                }
              } else {
                clearSession();
              }
            } else {
              clearSession();
            }
          }
        });

        if (TEST_MODE) {
          wsInitDoneRef.current = true;
          setWsReady(true);
        }

        try {
          const limitsData = await fetchBetLimits(token);
          if (!limitsData?.IsSuccess || !limitsData?.ResponseData?.selected) {
            useSessionStore
              .getState()
              .setError("Error upon load. Please try again.");
            useSessionStore.getState().setLoading(false);
            return;
          }
          const selected = limitsData.ResponseData.selected;
          gs().setMinBet(selected.MinBet);
          gs().setMaxBet(selected.MaxBet);
          if (!TEST_MODE) {
            gs().setUserMaxBet(selected.MaxBet);
          }
          const currentBet = gs().bet;
          if (currentBet < selected.MinBet) gs().setBet(selected.MinBet);
          if (currentBet > selected.MaxBet) gs().setBet(selected.MaxBet);
        } catch (err) {
          useSessionStore
            .getState()
            .setError("Error upon load. Please try again.");
          useSessionStore.getState().setLoading(false);
          return;
        }

        setSessionReady(true);
      })
      .catch((err) => {
        useSessionStore
          .getState()
          .setError("Error upon load. Please try again.");
        useSessionStore.getState().setLoading(false);
      });
  }, []);

  // ── Store selectors (trigger React re-renders) ────────────
  const balance = useGameStore((s) => s.balance);
  const bet = useGameStore((s) => s.bet);
  const diff = useGameStore((s) => s.diff);
  const gstate = useGameStore((s) => s.gstate);
  const curMult = useGameStore((s) => s.curMult);
  const curWin = useGameStore((s) => s.curWin);
  const toast = useGameStore((s) => s.toast);
  const rgstate = useGameStore((s) => s.rgstate);
  const animationsEnabled = useGameStore((s) => s.animations);
  const autoRunning = useGameStore((s) => s.autoRunning);
  const instantBet = useGameStore((s) => s.instantBet);
  const mobileAutoTab = useGameStore((s) => s.mobileAutoTab);
  const autoSettings = useGameStore((s) => s.auto);
  const storeMinBet = useGameStore((s) => s.minBet);
  const storeMaxBet = useGameStore((s) => s.maxBet);
  const showMaxBtn = useGameStore((s) => s.showMaxBtn);
  const userMaxBet = useGameStore((s) => s.userMaxBet);
  const effectiveMaxBet = userMaxBet > 0 ? Math.min(userMaxBet, storeMaxBet) : storeMaxBet;
  const currencySign = useSessionStore((s) => s.currencySign);

  // Sync betRaw from store when the bet changes externally (half/double/autobet)
  useEffect(() => {
    if (!betEditingRef.current) {
      setBetRaw(String(bet));
    }
  }, [bet]);

  // ── Remaining refs (non-state, timers, callbacks) ─────────
  const pixiGameRef = useRef<any>(null);
  const mountedRef = useRef(false);
  const pendingTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoInitialBetRef = useRef<number>(0);
  const autoHasPlayedRef = useRef(false);
  const autoGenRef = useRef(0);
  const autoAbortRef = useRef<AbortController | null>(null);
  const stepInFlightRef = useRef(false);
  const cashoutCooldownRef = useRef(false);
  const endedResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevInstantBetRef = useRef<boolean | null>(null);
  const lockTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoStopResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const normalBgStartedRef = useRef(false);
  const runNextAutoRoundRef = useRef<() => void>(() => {});
  const resetGameRef = useRef<() => void>(() => {});
  const engageLockRef = useRef<(ms?: number) => void>(() => {});
  const diffChangeCbRef = useRef<(v: Difficulty) => void>(() => {});
  const playActionCbRef = useRef<() => void>(() => {});
  const randomCbRef = useRef<() => void>(() => {});
  const autoToggleCbRef = useRef<() => void>(() => {});
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  // ── Persist balance to localStorage on change ─────────────
  useEffect(() => {
    if (!gs().testMode && mountedRef.current) {
      saveBalance(balance);
    }
  }, [balance]);

  // ── Toast helper ──────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    gs().setToast(msg);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => gs().setToast(null), 2200);
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      pendingTimersRef.current = pendingTimersRef.current.filter(
        (t) => t !== id,
      );
      fn();
    }, ms);
    pendingTimersRef.current.push(id);
    return id;
  }, []);

  const clearPendingTimers = useCallback(() => {
    pendingTimersRef.current.forEach((t) => clearTimeout(t));
    pendingTimersRef.current = [];
  }, []);

  const getState = useCallback(
    () => ({
      gstate: gs().gstate,
      curRow: gs().curRow,
      diff: gs().diff,
      revealed: gs().revealed,
    }),
    [],
  );

  const handlePlayAgain = useCallback(() => resetGameRef.current(), []);

  // ── Reveal unselected eggs across tower ─────────────────
  const revealUnselectedEggs = useCallback(
    (apiMap?: number[][], crashRow?: number) => {
      const { diff: d, revealed } = gs();
      const newRevealed: Record<number, Record<number, TileContent>> = {};
      for (const [k, v] of Object.entries(revealed)) {
        newRevealed[Number(k)] = { ...v };
      }
      const totalRows = DIFF[d].rows;
      const cols = DIFF[d].cols;
      const maxEggs = DIFF[d].eggs;
      for (let ar = 0; ar < totalRows; ar++) {
        if (!newRevealed[ar]) newRevealed[ar] = {};
        if (apiMap && apiMap[ar]) {
          for (let i = 0; i < apiMap[ar].length; i++) {
            if (apiMap[ar][i] === 1 && !newRevealed[ar][i]) {
              newRevealed[ar][i] = "egg_dim";
            }
          }
        } else {
          const alreadyRevealed = Object.keys(newRevealed[ar]).length;
          if (alreadyRevealed >= maxEggs) continue;
          const available: number[] = [];
          for (let c = 0; c < cols; c++) {
            if (!newRevealed[ar][c]) available.push(c);
          }
          const needed = maxEggs - alreadyRevealed;
          for (let i = available.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [available[i], available[j]] = [available[j], available[i]];
          }
          for (let i = 0; i < Math.min(needed, available.length); i++) {
            newRevealed[ar][available[i]] = "egg_dim";
          }
        }
      }
      gs().setRevealed(newRevealed);
      return newRevealed;
    },
    [],
  );

  // ─────────────────────────────────────────────────────────
  // TILE CLICK
  // ─────────────────────────────────────────────────────────
  const handleTileClick = useCallback(
    async (r: number, c: number, apiTile?: number) => {
      const s = gs();
      if (s.gstate !== "playing" || r !== s.curRow || s.playLock) return;
      if (s.autoRunning) return;
      if (apiTile !== -1 && (s.revealed[r] ?? {})[c]) return;
      if (stepInFlightRef.current) return;

      stepInFlightRef.current = true;
      gs().setPlayLock(true);
      pixiGame.pendingTileRef.current = { r, c };
      pixiGame.refreshGrid(s.diff, s.gstate, s.curRow, s.revealed);

      let stepState: any;
      try {
        const tileToSend = apiTile !== undefined ? apiTile : c;
        const stepRes = await stepTile(getToken(), tileToSend);
        if (!stepRes?.IsSuccess && !stepRes?.isSuccess) {
          setApiError(stepRes?.message || stepRes?.Message || "Step failed!");
          pixiGame.pendingTileRef.current = null;
          stepInFlightRef.current = false;
          gs().setPlayLock(false);
          pixiGame.refreshGrid(s.diff, s.gstate, s.curRow, s.revealed);
          return;
        }
        stepState =
          stepRes?.ResponseData?.state ?? stepRes?.responseData?.state;
      } catch (err) {
        setApiError("Step failed! Please try again.");
        pixiGame.pendingTileRef.current = null;
        stepInFlightRef.current = false;
        gs().setPlayLock(false);
        pixiGame.refreshGrid(s.diff, s.gstate, s.curRow, s.revealed);
        return;
      }
      pixiGame.pendingTileRef.current = null;

      const statusLower = (stepState?.status ?? "").toLowerCase();
      const isLoss = statusLower === "lose" || statusLower === "lost";
      const type: TileContent = isLoss ? "bad_egg" : "egg";
      const actualCol = apiTile === -1 ? (stepState?.tile ?? c) : c;
      const apiMultiplier = stepState?.multiplier;
      const apiMap: number[][] | undefined = stepState?.map;

      const instant = gs().instantBet;

      gs().revealTile(r, actualCol, type);

      // ── HIT DRAGON ──────────────────────────────────────
      if (type === "bad_egg") {
        if (!instant) engageLockRef.current(1500);
        gs().setGstate("ended");
        gs().setCurWin(0);
        gs().setCurMult(1);
        clearSession();
        gs().setAutoLastRoundWon(false);

        gs().setRgstate("endgame");
        gs().setPlayLock(true);
        pixiGame.panelCooldownRef.current = true;
        if (gs().autoRunning) {
          const roundProfit = parseFloat((-s.bet).toFixed(2));
          const newTotalProfit = parseFloat(
            (gs().autoTotalProfit + roundProfit).toFixed(2),
          );
          gs().setAutoTotalProfit(newTotalProfit);
        }

        if (instant) {
          pixiGame.playLoseSound();
          pixiGame.swapDragonSprite(true);
          pixiGame.showFlameEffects(true, false);
          const revealed = gs().revealed;
          pixiGame.refreshGrid(s.diff, "ended", s.curRow, revealed);
          const rev = revealUnselectedEggs(apiMap, r);
          pixiGame.refreshGrid(s.diff, "ended", s.curRow, rev);
          // if (!gs().autoRunning) pixiGame.showResultOverlay("lose", 0, s.bet);
          engageLockRef.current(500);
        } else {
          pixiGame.playLoseSound();
          pixiGame.spawnLoseExplosion(r, actualCol, s.diff);
          pixiGame.screenShake();

          const revealed = gs().revealed;
          pixiGame.refreshGrid(s.diff, "ended", s.curRow, revealed);
          pixiGame.swapDragonSprite(true);
          pixiGame.showFlameEffects(true, false);

          scheduleTimer(() => {
            const rev = revealUnselectedEggs(apiMap, r);
            pixiGame.refreshGrid(s.diff, "ended", s.curRow, rev);
          }, 500);

          scheduleTimer(() => {
            // if (!gs().autoRunning) pixiGame.showResultOverlay("lose", 0, s.bet);
            engageLockRef.current(2000);
          }, 900);
        }

        // Save history entry
        const loseEntry: HistoryEntry = {
          id: s.gameId,
          timestamp: Date.now(),
          difficulty: s.diff,
          bet: s.bet,
          result: "lose",
          multiplier: 0,
          payout: 0,
          profit: -s.bet,
          rowsCleared: r,
        };
        gs().addHistoryEntry(loseEntry);
        stepInFlightRef.current = false;

        // ── HIT EGG ─────────────────────────────────────────
      } else {
        pixiGame.playEggSound();
        if (!instant) {
          pixiGame.spawnFX(r, actualCol, "sparkle", s.diff);
        }
        let newMult =
          apiMultiplier ??
          MULTS[s.diff][r] ??
          MULTS[s.diff][MULTS[s.diff].length - 1];
        let newWin = parseFloat((s.bet * newMult).toFixed(2));
        gs().setCurMult(newMult);
        gs().setCurWin(newWin);

        const revealed = gs().revealed;
        const eggsFound = Object.values(revealed[r] ?? {}).filter(
          (v) => v === "egg",
        ).length;

        if (eggsFound >= 1) {
          const nextRow = r + 1;
          gs().setCurRow(nextRow);

          saveSession({
            gstate: "playing",
            diff: s.diff,
            curRow: nextRow,
            bet: s.bet,
            tower: s.tower,
            revealed: gs().revealed,
            curMult: newMult,
            curWin: newWin,
          });

          // ── ALL ROWS CLEARED — show win then return to bet state ──
          if (nextRow >= DIFF[s.diff].rows) {
            gs().setPlayLock(true);
            pixiGame.panelCooldownRef.current = true;

            const newBal = s.balance + newWin;
            gs().setBalance(newBal);
            gs().setGstate("ended");
            gs().setRgstate("endgame");
            gs().setAutoLastRoundWon(true);
            if (gs().autoRunning) {
              const roundProfit = parseFloat((newWin - s.bet).toFixed(2));
              const newTotalProfit = parseFloat(
                (gs().autoTotalProfit + roundProfit).toFixed(2),
              );
              gs().setAutoTotalProfit(newTotalProfit);
            }

            const winEntry: HistoryEntry = {
              id: s.gameId,
              timestamp: Date.now(),
              difficulty: s.diff,
              bet: s.bet,
              result: "win",
              multiplier: newMult,
              payout: newWin,
              profit: parseFloat((newWin - s.bet).toFixed(2)),
              rowsCleared: nextRow,
            };
            gs().addHistoryEntry(winEntry);

            if (instant) {
              const rev = gs().revealed;
              pixiGame.refreshGrid(s.diff, "ended", nextRow, rev);
              // pixiGame.showResultOverlay("win", newMult, newWin);
              engageLockRef.current(500);
            } else {
              pixiGame.swapDragonSprite(true);
              pixiGame.showFlameEffects(true, true);

              const rev = gs().revealed;
              pixiGame.refreshGrid(s.diff, "ended", nextRow, rev);

              scheduleTimer(() => {
                // pixiGame.showResultOverlay("win", newMult, newWin);
                engageLockRef.current(2000);
              }, 500);
            }
          } else {
            stepInFlightRef.current = false;
            gs().setPlayLock(false);
            pixiGame.refreshGrid(s.diff, gs().gstate, nextRow, gs().revealed);
          }
        } else {
          stepInFlightRef.current = false;
          gs().setPlayLock(false);
          pixiGame.refreshGrid(s.diff, gs().gstate, s.curRow, gs().revealed);
        }
        stepInFlightRef.current = false;
        gs().setPlayLock(false);
        cashoutCooldownRef.current = true;
        setTimeout(() => {
          cashoutCooldownRef.current = false;
        }, 500);
      }
    },
    [revealUnselectedEggs, scheduleTimer, showToast],
  ); // eslint-disable-line

  const betChangeCb = useCallback((v: number) => {
    const prev = gs().bet;
    gs().setBet(v);
    gs().setAuto({ autoBet: v });
  }, []);

  const diffChangeCbRef2 = useRef<(v: Difficulty) => void>(() => {});
  const playActionCbRef2 = useRef<() => void>(() => {});
  const randomCbRef2 = useRef<() => void>(() => {});

  const pixiGame = usePixiGame(canvasWrapRef, {
    onTileClick: handleTileClick,
    onPlayAgain: handlePlayAgain,
    getState,
    onBetChange: betChangeCb,
    onDiffChange: (v) => diffChangeCbRef.current(v),
    onPlayAction: () => playActionCbRef.current(),
    onRandom: () => randomCbRef.current(),
    onAutoToggle: () => autoToggleCbRef.current(),
  });
  pixiGameRef.current = pixiGame;

  // ─────────────────────────────────────────────────────────
  // START GAME
  // ─────────────────────────────────────────────────────────
  const startGame = useCallback(
    async (
      overrideBet?: number,
      overrideDiff?: Difficulty,
      signal?: AbortSignal,
    ) => {
      const s = gs();
      const currentBet = overrideBet ?? s.bet;
      const currentDiff = overrideDiff ?? s.diff;

      if (currentBet <= 0) {
        showToast("Enter a valid bet!");
        return;
      }
      if (currentBet > s.balance) {
        showToast("Insufficient balance!");
        return;
      }

      // Duck bg and play place-bet sound immediately on button press (before network call)
      if (!gs().autoRunning) pixiGame.playPlaceBetSound();

      gs().setPlayLock(true);

      try {
        const betRes = await placeBet(
          getToken(),
          currentBet,
          currentDiff,
          signal,
        );
        if (!betRes?.IsSuccess && !betRes?.isSuccess) {
          setApiError(betRes?.message || betRes?.Message || "Bet failed!");
          gs().setPlayLock(false);
          return;
        }
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setApiError("Bet failed! Please try again.");
        gs().setPlayLock(false);
        return;
      }

      const newBal = s.balance - currentBet;
      gs().setBalance(newBal);

      gs().newGameId();
      const gameId = gs().gameId;

      gs().setRgstate("newgame");
      const tower = Array.from({ length: DIFF[currentDiff].rows }, () =>
        genRow(currentDiff),
      );
      gs().setTower(tower);

      saveSession({
        gstate: "playing",
        diff: currentDiff,
        curRow: 0,
        bet: currentBet,
        tower,
        revealed: {},
        curMult: 1,
        curWin: 0,
      });
      gs().setRevealed({});
      gs().setGstate("playing");
      gs().setCurRow(0);
      gs().setCurMult(1);
      gs().setCurWin(0);
      gs().setDiff(currentDiff);
      gs().setAutoLastRoundWon(false);
      gs().setPlayLock(false);

      cashoutCooldownRef.current = true;
      setTimeout(() => {
        cashoutCooldownRef.current = false;
      }, 500);

      clearPendingTimers();
      if (lockTimeoutRef.current) {
        clearTimeout(lockTimeoutRef.current);
        lockTimeoutRef.current = null;
      }
      if (autoStopResetRef.current) {
        clearTimeout(autoStopResetRef.current);
        autoStopResetRef.current = null;
      }
      pixiGame.resetAnimationState();
      pixiGame.buildGrid(currentDiff);
      pixiGame.showFlameEffects(false);
      pixiGame.stopLoseSound();
      pixiGame.swapDragonSprite(false);
      pixiGame.refreshGrid(currentDiff, "playing", 0, {});
    },
    [showToast, pixiGame, clearPendingTimers],
  );

  // ─────────────────────────────────────────────────────────
  // CASH OUT
  // ─────────────────────────────────────────────────────────
  const cashOut = useCallback(async () => {
    const s = gs();
    if (s.gstate !== "playing" || s.curRow === 0) return;
    if (s.playLock || stepInFlightRef.current || cashoutCooldownRef.current)
      return;

    gs().setPlayLock(true);

    let cashState: any;
    try {
      const cashRes = await cashoutGame(getToken());
      if (!cashRes?.IsSuccess && !cashRes?.isSuccess) {
        setApiError(cashRes?.message || cashRes?.Message || "Cashout failed!");
        gs().setPlayLock(false);
        return;
      }
      cashState = cashRes?.ResponseData?.state ?? cashRes?.responseData?.state;
    } catch (err) {
      setApiError("Cashout failed! Please try again.");
      gs().setPlayLock(false);
      return;
    }

    const win = cashState?.winAmount ?? s.curWin;
    const mult = cashState?.multiplier ?? s.curMult;
    gs().setCurWin(win);
    gs().setCurMult(mult);
    const newBal = s.balance + win;
    gs().setBalance(newBal);
    gs().setGstate("ended");
    clearSession();
    gs().setAutoLastRoundWon(true);

    gs().setRgstate("endgame");
    gs().setPlayLock(true);
    pixiGame.panelCooldownRef.current = true;
    if (gs().autoRunning) {
      const roundProfit = parseFloat((win - s.bet).toFixed(2));
      const newTotalProfit = parseFloat(
        (gs().autoTotalProfit + roundProfit).toFixed(2),
      );
      gs().setAutoTotalProfit(newTotalProfit);
    }
    pixiGame.swapDragonSprite(true);
    pixiGame.showFlameEffects(true, true);
    pixiGame.refreshGrid(s.diff, "ended", s.curRow, s.revealed);

    // Save history entry
    const cashEntry: HistoryEntry = {
      id: s.gameId,
      timestamp: Date.now(),
      difficulty: s.diff,
      bet: s.bet,
      result: "win",
      multiplier: mult,
      payout: win,
      profit: parseFloat((win - s.bet).toFixed(2)),
      rowsCleared: s.curRow,
    };
    gs().addHistoryEntry(cashEntry);

    const cashMap: number[][] | undefined = cashState?.map;
    scheduleTimer(() => {
      const rev = revealUnselectedEggs(cashMap);
      pixiGame.refreshGrid(s.diff, "ended", s.curRow, rev);
    }, 500);
    // pixiGame.showResultOverlay("win", mult, win);
    engageLockRef.current(2000);
  }, [pixiGame, revealUnselectedEggs, scheduleTimer, showToast]);

  // ─────────────────────────────────────────────────────────
  // RANDOM PICK
  // ─────────────────────────────────────────────────────────
  const doRandom = useCallback(() => {
    const s = gs();
    if (s.gstate !== "playing" || s.playLock) return;

    handleTileClick(s.curRow, 0, -1);
  }, [handleTileClick]);

  // ─────────────────────────────────────────────────────────
  // RESET / PLAY AGAIN
  // ─────────────────────────────────────────────────────────
  const resetGame = useCallback(() => {
    clearPendingTimers();
    if (autoStopResetRef.current) {
      clearTimeout(autoStopResetRef.current);
      autoStopResetRef.current = null;
    }
    clearSession();
    const s = gs();
    gs().setRgstate("playagain");
    pixiGame.resetAnimationState();
    pixiGame.swapDragonSprite(false);

    gs().resetRound();
    gs().setGstate("idle");

    const currentDiff = s.diff;
    pixiGame.buildGrid(currentDiff);
    pixiGame.showFlameEffects(false);
    pixiGame.stopLoseSound();
    pixiGame.refreshGrid(currentDiff, "idle", 0, {});
  }, [pixiGame, clearPendingTimers]);

  useEffect(() => {
    resetGameRef.current = resetGame;
  }, [resetGame]);

  // Auto-reset to idle 5 seconds after win/lose (skip during autobet)
  useEffect(() => {
    if (endedResetRef.current) {
      clearTimeout(endedResetRef.current);
      endedResetRef.current = null;
    }
    if (gstate === "ended" && !autoRunning) {
      endedResetRef.current = setTimeout(() => {
        endedResetRef.current = null;
        resetGameRef.current();
      }, 5000);
    }
    return () => {
      if (endedResetRef.current) {
        clearTimeout(endedResetRef.current);
        endedResetRef.current = null;
      }
    };
  }, [gstate, autoRunning]);

  const engageLock = useCallback(
    (ms = 1000) => {
      if (lockTimeoutRef.current) clearTimeout(lockTimeoutRef.current);
      gs().setPlayLock(true);
      pixiGame.panelCooldownRef.current = true;
      lockTimeoutRef.current = setTimeout(() => {
        lockTimeoutRef.current = null;
        gs().setPlayLock(false);
        pixiGame.panelCooldownRef.current = false;
        const s = gs();
        pixiGame.updateMobilePanel?.({
          balance: s.balance,
          bet: s.bet,
          diff: s.diff,
          gstate: s.gstate,
          curMult: s.curMult,
          curWin: s.curWin,
        });
      }, ms);
    },
    [pixiGame],
  );
  useEffect(() => {
    engageLockRef.current = engageLock;
  }, [engageLock]);

  const mPlayAction = useCallback(() => {
    if (gs().playLock) return;
    const s = gs();
    if (s.gstate === "playing" && s.curRow > 0) {
      cashOut();
    } else if (s.gstate !== "playing") {
      clearPendingTimers();
      if (autoStopResetRef.current) {
        clearTimeout(autoStopResetRef.current);
        autoStopResetRef.current = null;
      }
      if (s.gstate === "ended") {
        clearSession();
        gs().resetRound();
        pixiGame.hideResultOverlay();
        pixiGame.resetAnimationState();
        pixiGame.swapDragonSprite(false);
        pixiGame.showFlameEffects(false);
        pixiGame.stopLoseSound();
      }
      startGame();
    }
  }, [cashOut, startGame, pixiGame, engageLock, clearPendingTimers]);

  // ─────────────────────────────────────────────────────────
  // DIFFICULTY CHANGE
  // ─────────────────────────────────────────────────────────
  const handleDiffChange = useCallback(
    (v: Difficulty) => {
      const s = gs();
      if (s.gstate === "playing") return;

      if (s.gstate === "ended") {
        clearPendingTimers();
        clearSession();
        gs().resetRound();
        gs().setGstate("idle");
        gs().setRgstate("playagain");
        pixiGame.hideResultOverlay();
        pixiGame.swapDragonSprite(false);
        pixiGame.showFlameEffects(false);
        pixiGame.stopLoseSound();
      }

      gs().setDiff(v);
      gs().setAuto({ autoDiff: v });
      gs().clearAutoPattern();
      pixiGame.buildGrid(v);
      pixiGame.refreshGrid(v, "idle", 0, {});
    },
    [pixiGame, clearPendingTimers],
  );

  useEffect(() => {
    diffChangeCbRef.current = handleDiffChange;
  }, [handleDiffChange]);
  useEffect(() => {
    playActionCbRef.current = mPlayAction;
  }, [mPlayAction]);
  useEffect(() => {
    randomCbRef.current = doRandom;
  }, [doRandom]);

  // ─────────────────────────────────────────────────────────
  // AUTOBET
  // ─────────────────────────────────────────────────────────
  const finalizeAutoStop = useCallback(() => {
    autoGenRef.current++;
    if (autoAbortRef.current) {
      autoAbortRef.current.abort();
      autoAbortRef.current = null;
    }
    gs().setAutoRunning(false);
    gs().setAutoStopRequested(false);
    if (autoTimeoutRef.current) clearTimeout(autoTimeoutRef.current);
    autoTimeoutRef.current = null;

    // Immediately clear locks so the game is not stuck
    gs().setPlayLock(false);
    pixiGame.panelCooldownRef.current = false;
    if (lockTimeoutRef.current) {
      clearTimeout(lockTimeoutRef.current);
      lockTimeoutRef.current = null;
    }
    clearPendingTimers();
    clearSession();
    gs().resetRound();
    gs().setGstate("idle");
    gs().setRgstate("newgame");

    if (autoStopResetRef.current) clearTimeout(autoStopResetRef.current);
    autoStopResetRef.current = setTimeout(() => {
      autoStopResetRef.current = null;
      pixiGame.hideResultOverlay();
      pixiGame.resetAnimationState();
      pixiGame.swapDragonSprite(false);
      pixiGame.showFlameEffects(false);
      pixiGame.stopLoseSound();
      const diff = gs().diff;
      pixiGame.buildGrid(diff);
      pixiGame.refreshGrid(diff, "idle", 0, {});
    }, AUTO_STOP_RESET_DELAY);
  }, [pixiGame, clearPendingTimers]);

  const stopAutobet = useCallback(() => {
    gs().setAutoStopRequested(true);
    finalizeAutoStop();
  }, [finalizeAutoStop]);

  // ─────────────────────────────────────────────────────────
  // AUTO PLAY WITH PATTERN (progressive reveal)
  // ─────────────────────────────────────────────────────────
  const autoPlayWithPattern = useCallback(async () => {
    const s = gs();
    if (!s.autoRunning || s.gstate !== "playing") return;

    // Fast mode: halve all delays when enabled
    const d = (ms: number) => (gs().fastMode ? Math.round(ms / 2) : ms);

    const gen = autoGenRef.current;
    const signal = autoAbortRef.current?.signal;

    const pattern = s.autoPattern;
    const diffCfg = DIFF[s.diff];
    const token = getToken();

    let maxPatternRow = -1;
    for (let r = 0; r < pattern.length; r++) {
      if (pattern[r] !== null) maxPatternRow = r;
      else break;
    }
    if (maxPatternRow < 0) return;

    const tiles = pattern.slice(0, maxPatternRow + 1).map((t) => t!);

    let stepState: any;
    try {
      const stepRes = await stepTiles(token, tiles, signal);
      if (autoGenRef.current !== gen) return;
      if (!stepRes?.IsSuccess && !stepRes?.isSuccess) {
        setApiError("Auto step failed!");
        finalizeAutoStop();
        return;
      }
      stepState = stepRes?.ResponseData?.state ?? stepRes?.responseData?.state;
    } catch (err: any) {
      if (err?.name === "AbortError" || autoGenRef.current !== gen) return;
      setApiError("Auto step failed!");
      finalizeAutoStop();
      return;
    }

    const statusLower = (stepState?.status ?? "").toLowerCase();
    const isLoss = statusLower === "lose" || statusLower === "lost";
    const apiMap: number[][] | undefined = stepState?.map;
    const apiMultiplier = stepState?.multiplier;
    const lastFloor = stepState?.floor ?? maxPatternRow;

    const revealed: Record<number, Record<number, TileContent>> = {};
    if (isLoss) {
      for (let r = 0; r < lastFloor; r++) {
        revealed[r] = { [pattern[r]!]: "egg" };
      }
      revealed[lastFloor] = { [pattern[lastFloor]!]: "bad_egg" };
    } else {
      for (let r = 0; r <= maxPatternRow; r++) {
        revealed[r] = { [pattern[r]!]: "egg" };
      }
    }
    gs().setRevealed(revealed);

    const dragonRow = isLoss ? lastFloor : -1;
    const dragonCol = isLoss ? pattern[lastFloor]! : -1;
    const lastApiMap = apiMap;
    const lastEggMultiplier = apiMultiplier;
    const lastSafeRow = isLoss ? lastFloor - 1 : maxPatternRow;

    if (dragonRow >= 0) {
      gs().setCurRow(dragonRow);
      if (dragonRow > 0) {
        const prevMult = lastEggMultiplier ?? MULTS[s.diff][dragonRow - 1] ?? 1;
        gs().setCurMult(prevMult);
        gs().setCurWin(parseFloat((s.bet * prevMult).toFixed(2)));
      }

      engageLockRef.current(1500);
      gs().setGstate("ended");
      clearSession();
      gs().setAutoLastRoundWon(false);
      gs().setRgstate("endgame");
      gs().setPlayLock(true);
      pixiGame.panelCooldownRef.current = true;

      const roundProfit = parseFloat((-s.bet).toFixed(2));
      const newTotalProfit = parseFloat(
        (gs().autoTotalProfit + roundProfit).toFixed(2),
      );
      gs().setAutoTotalProfit(newTotalProfit);

      pixiGame.playLoseSound();
      pixiGame.spawnLoseExplosion(dragonRow, dragonCol, s.diff);
      pixiGame.screenShake();
      pixiGame.refreshGrid(s.diff, "ended", dragonRow, revealed);
      pixiGame.swapDragonSprite(true);
      pixiGame.showFlameEffects(true, false);

      const loseEntry: HistoryEntry = {
        id: s.gameId,
        timestamp: Date.now(),
        difficulty: s.diff,
        bet: s.bet,
        result: "lose",
        multiplier: 0,
        payout: 0,
        profit: -s.bet,
        rowsCleared: dragonRow,
      };
      gs().addHistoryEntry(loseEntry);

      scheduleTimer(() => {
        const rev = revealUnselectedEggs(lastApiMap, dragonRow);
        pixiGame.refreshGrid(s.diff, "ended", dragonRow, rev);
      }, d(500));
      scheduleTimer(() => {
        engageLockRef.current(d(2000));
      }, d(900));

      if (!gs().autoIsInfinite && gs().autoCount > 0) {
        gs().setAutoCount(gs().autoCount - 1);
        gs().setAuto({ autoCount: gs().auto.autoCount - 1 });
      }

      autoTimeoutRef.current = setTimeout(() => {
        runNextAutoRoundRef.current();
      }, d(AUTO_ROUND_DELAY));
    } else {
      // All pattern rows safe — show win then return to bet state
      const cashoutRow = lastSafeRow;
      const mult = lastEggMultiplier ?? MULTS[s.diff][cashoutRow] ?? 1;
      const win = parseFloat((s.bet * mult).toFixed(2));

      gs().setCurRow(cashoutRow + 1);
      gs().setCurMult(mult);
      gs().setCurWin(win);

      const newBal = s.balance + win;
      gs().setBalance(newBal);
      gs().setGstate("ended");
      gs().setRgstate("endgame");
      gs().setAutoLastRoundWon(true);
      gs().setPlayLock(true);
      pixiGame.panelCooldownRef.current = true;

      const roundProfit = parseFloat((win - s.bet).toFixed(2));
      const newTotalProfit = parseFloat(
        (gs().autoTotalProfit + roundProfit).toFixed(2),
      );
      gs().setAutoTotalProfit(newTotalProfit);

      pixiGame.swapDragonSprite(true);
      pixiGame.showFlameEffects(true, true);
      pixiGame.refreshGrid(s.diff, "ended", cashoutRow + 1, revealed);

      const winEntry: HistoryEntry = {
        id: s.gameId,
        timestamp: Date.now(),
        difficulty: s.diff,
        bet: s.bet,
        result: "win",
        multiplier: mult,
        payout: win,
        profit: roundProfit,
        rowsCleared: cashoutRow + 1,
      };
      gs().addHistoryEntry(winEntry);

      if (cashoutRow + 1 >= diffCfg.rows) {
        scheduleTimer(() => {
          // pixiGame.showResultOverlay("win", mult, win);
          engageLockRef.current(d(2000));
        }, d(500));
      } else {
        // pixiGame.showResultOverlay("win", mult, win);
        engageLockRef.current(d(2000));
      }

      if (!gs().autoIsInfinite && gs().autoCount > 0) {
        gs().setAutoCount(gs().autoCount - 1);
        gs().setAuto({ autoCount: gs().auto.autoCount - 1 });
      }

      autoTimeoutRef.current = setTimeout(() => {
        pixiGame.hideResultOverlay();
        runNextAutoRoundRef.current();
      }, d(AUTO_WIN_DELAY));
    }
  }, [
    pixiGame,
    revealUnselectedEggs,
    scheduleTimer,
    showToast,
    finalizeAutoStop,
  ]);

  // ─────────────────────────────────────────────────────────
  // RUN NEXT AUTO ROUND — FIXED BET ADJUSTMENT LOGIC
  // ─────────────────────────────────────────────────────────
  const runNextAutoRound = useCallback(async () => {
    const s = gs();
    if (!s.autoRunning) return;

    const gen = autoGenRef.current;

    const settings = s.auto;
    const roundWon = s.autoLastRoundWon;

    // ── Adjust bet based on win/loss ──────────────────────────
    // Key rules:
    //   - "increase" compounds on the CURRENT bet each round it applies
    //   - "reset" always returns to autoInitialBetRef.current (the bet set when autobet started)
    //   - These two modes are independent per win/loss, so:
    //     onWin=increase + onLoss=reset → win: compound up, lose: snap back to start
    //     onWin=reset + onLoss=increase → win: snap back to start, lose: compound up
    let newBet = settings.autoBet;

    if (settings.autoAdvanced && autoHasPlayedRef.current) {
      const currentBet = settings.autoBet;
      const initialBet = autoInitialBetRef.current;
      newBet = currentBet;

      if (roundWon) {
        if (settings.onWinMode === "increase" && settings.winInc > 0) {
          const rawBet = parseFloat(
            (currentBet * (1 + settings.winInc / 100)).toFixed(2),
          );
          if (rawBet > gs().maxBet) {
            showToast("Limit reached!");
            stopAutobet();
            return;
          }
          newBet = Math.min(rawBet, gs().balance);
          if (newBet < gs().minBet) newBet = gs().minBet;
        } else if (settings.onWinMode === "reset") {
          newBet = initialBet;
        }
      } else {
        if (settings.onLossMode === "increase" && settings.lossInc > 0) {
          const rawBet = parseFloat(
            (currentBet * (1 + settings.lossInc / 100)).toFixed(2),
          );
          if (rawBet > gs().maxBet) {
            showToast("Limit reached!");
            stopAutobet();
            return;
          }
          newBet = Math.min(rawBet, gs().balance);
          if (newBet < gs().minBet) newBet = gs().minBet;
        } else if (settings.onLossMode === "reset") {
          newBet = initialBet;
        }
      }

      if (newBet !== currentBet) {
        gs().setAuto({ autoBet: newBet });
      }
    }
    autoHasPlayedRef.current = true;

    if (!s.autoIsInfinite && s.autoCount <= 0) {
      showToast("All rounds complete!");
      stopAutobet();
      return;
    }
    if (
      settings.autoAdvanced &&
      settings.stopProfit > 0 &&
      s.autoTotalProfit >= settings.stopProfit
    ) {
      showToast("Stop on Profit reached!");
      stopAutobet();
      return;
    }
    if (
      settings.autoAdvanced &&
      settings.stopLoss > 0 &&
      s.autoTotalProfit <= -settings.stopLoss
    ) {
      showToast("Stop on Loss reached!");
      stopAutobet();
      return;
    }
    if (settings.autoBet > s.balance) {
      showToast("Insufficient balance!");
      stopAutobet();
      return;
    }

    const betToUse = settings.autoAdvanced ? newBet : settings.autoBet;
    gs().setBet(betToUse);

    const ac = new AbortController();
    autoAbortRef.current = ac;
    await startGame(betToUse, settings.autoDiff, ac.signal);

    // Stale call from a previous auto session — bail out
    if (autoGenRef.current !== gen) return;

    if (gs().gstate !== "playing") {
      stopAutobet();
      return;
    }

    const pattern = gs().autoPattern;
    const hasPattern = pattern.some((col) => col !== null);
    if (hasPattern) {
      autoTimeoutRef.current = setTimeout(() => {
        autoPlayWithPattern();
      }, 100);
    } else {
      showToast("Select a pattern to start autobet!");
      stopAutobet();
      return;
    }
  }, [
    stopAutobet,
    finalizeAutoStop,
    showToast,
    startGame,
    autoPlayWithPattern,
  ]);

  useEffect(() => {
    runNextAutoRoundRef.current = runNextAutoRound;
  }, [runNextAutoRound]);

  const startAutobet = useCallback(() => {
    const pattern = gs().autoPattern;
    const hasPattern = pattern.some((col) => col !== null);
    if (!hasPattern) {
      showToast("Select a pattern on the grid to start autobet!");
      return;
    }

    const settings = gs().auto;

    gs().setAutoRunning(true);
    gs().setAutoStopRequested(false);
    gs().setAutoTotalProfit(0);
    gs().setAutoCount(settings.autoCount);
    gs().setAutoIsInfinite(settings.autoCount === 0);
    // Snapshot the starting bet — this is the value "reset" always returns to
    autoInitialBetRef.current = settings.autoBet;
    autoHasPlayedRef.current = false;
    runNextAutoRound();
  }, [runNextAutoRound]);

  const toggleAutobet = useCallback(() => {
    if (gs().autoRunning) stopAutobet();
    else startAutobet();
  }, [startAutobet, stopAutobet]);

  autoToggleCbRef.current = toggleAutobet;

  // ── Init grid on mount ─────────────────────────────────
  useEffect(() => {
    if (!sessionReady) return;

    const tid = setTimeout(async () => {
      await pixiGame.loadTextures();
      pixiGame.preloadSounds();
      pixiGame.buildVignette();
      // pixiGame.buildMobilePanel();

      const session = loadSession();

      const applyBalance = () => {
        if (gs().testMode) {
        } else {
          const savedBalance = loadBalance();
          if (savedBalance !== null) {
            gs().setBalance(savedBalance);
          }
        }
      };

      const wsRestore = wsRestoreRef.current;
      if (wsRestore) {
        wsRestoreRef.current = null;
        pixiGame.buildGrid(wsRestore.diff);
        pixiGame.refreshGrid(
          wsRestore.diff,
          "playing",
          wsRestore.curRow,
          wsRestore.revealed,
        );
      } else if (session && session.gstate === "playing") {
        gs().setTower(session.tower);
        gs().setBet(session.bet);
        gs().setCurMult(session.curMult);
        gs().setCurWin(session.curWin);
        gs().setDiff(session.diff);
        gs().setGstate("playing");
        gs().setCurRow(session.curRow);
        gs().setRevealed(session.revealed);

        applyBalance();

        pixiGame.buildGrid(session.diff);
        pixiGame.refreshGrid(
          session.diff,
          "playing",
          session.curRow,
          session.revealed,
        );
      } else {
        applyBalance();
        const s = gs();
        pixiGame.buildGrid(s.diff);
        pixiGame.refreshGrid(s.diff, s.gstate, s.curRow, s.revealed);
      }
      mountedRef.current = true;
      setMapReady(true);

      // Initial mobile panel sync (coin positions depend on rendered text width)
      const initState = gs();
      pixiGame.updateMobilePanel?.({
        balance: initState.balance,
        bet: initState.bet,
        diff: initState.diff,
        gstate: initState.gstate,
        curMult: initState.curMult,
        curWin: initState.curWin,
      });
    }, 100);
    return () => clearTimeout(tid);
  }, [sessionReady]); // eslint-disable-line

  // ── WS timeout fallback — don't block loading forever ──
  useEffect(() => {
    if (sessionReady && !wsReady) {
      const timeout = setTimeout(() => {
        setWsReady(true);
      }, 5000);
      return () => clearTimeout(timeout);
    }
  }, [sessionReady, wsReady]);

  // ── Dismiss external loading when fully loaded ──────────
  const autoResumedRef = useRef(false);
  useEffect(() => {
    if (fullyLoaded) {
      useSessionStore.getState().setLoading(false);
      pixiGame.playNormalBgSound();

      if (!autoResumedRef.current) {
        autoResumedRef.current = true;
        const saved = loadSettings();
        if (saved.autoRunning && !gs().autoRunning) {
          setTimeout(() => {
            autoToggleCbRef.current();
          }, 300);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullyLoaded]); // pixiGame intentionally omitted — must only fire once

  // ── Sync autoTabActive with instantBet (auto play from settings) ──
  useEffect(() => {
    // Always keep the ref in sync — this is cheap and must happen every render
    pixiGame.autoTabActiveRef.current = instantBet;

    // Only run the heavy logic when instantBet actually changed value
    const changed = prevInstantBetRef.current !== instantBet;
    prevInstantBetRef.current = instantBet;
    if (!changed) return;

    console.log(
      "[instantBet CHANGED] ->",
      instantBet,
      "| autoRunning=",
      gs().autoRunning,
    );

    if (!instantBet) {
      if (gs().mobileAutoTab) gs().setMobileAutoTab(false);
      // If a cycle is running, stop it immediately
      if (gs().autoRunning) {
        console.log("[instantBet effect] stopping running cycle");
        finalizeAutoStop();
        return;
      }
      // Pattern is kept in store (just hidden via ref=false) so it reappears when re-enabled
      const s = gs();
      pixiGame.buildGrid(s.diff);
      pixiGame.autoTabActiveRef.current = false;
      pixiGame.refreshGrid(s.diff, s.gstate, s.curRow, s.revealed);
      return;
    }

    // instantBet turned ON
    if (gs().autoRunning) return;
    if (gs().gstate === "ended") {
      if (endedResetRef.current) {
        clearTimeout(endedResetRef.current);
        endedResetRef.current = null;
      }
      clearPendingTimers();
      clearSession();
      gs().resetRound();
      gs().setGstate("idle");
      gs().setPlayLock(false);
      pixiGame.hideResultOverlay();
      pixiGame.resetAnimationState();
      pixiGame.swapDragonSprite(false);
      pixiGame.showFlameEffects(false);
      pixiGame.stopLoseSound();
    }
    const s = gs();
    pixiGame.buildGrid(s.diff);
    pixiGame.autoTabActiveRef.current = true;
    pixiGame.refreshGrid(s.diff, s.gstate, s.curRow, s.revealed);
  }, [instantBet, pixiGame, clearPendingTimers, finalizeAutoStop]);

  // ── Animations toggle: hide/show all visual effects ──────
  useEffect(() => {
    const s = gs();
    if (!animationsEnabled) {
      // Immediately hide all flame/glow effects
      pixiGame.showFlameEffects(false);
    } else {
      // Restore flame effects based on current game state
      if (s.gstate === "ended") {
        pixiGame.showFlameEffects(true, s.autoLastRoundWon);
        pixiGame.swapDragonSprite(true);
      }
    }
    pixiGame.refreshGrid(s.diff, s.gstate, s.curRow, s.revealed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animationsEnabled]); // pixiGame methods are stable useCallbacks — omitting prevents re-firing on every render

  // ── Sync volume changes to all active sounds immediately ──
  const storeVolume = useGameStore((s) => s.volume);
  useEffect(() => {
    pixiGame.updateAllSoundVolumes?.(storeVolume);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeVolume]); // pixiGame.updateAllSoundVolumes is a stable useCallback

  // ── Update PixiJS mobile panel on state changes ────────
  useEffect(() => {
    pixiGame.updateMobilePanel?.({
      balance,
      bet,
      diff,
      gstate,
      curMult,
      curWin,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    balance,
    bet,
    diff,
    gstate,
    curMult,
    curWin,
    autoRunning,
    mobileAutoTab,
    autoSettings,
  ]); // pixiGame.updateMobilePanel is a stable useCallback

  // ── Keyboard shortcuts ─────────────────────────────────
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const s = gs();
      if (s.playLock) return;
      if (!s.hotkeysEnabled) return;

      // ── "R": undo pattern selection (top to bottom) — works in auto tab ──
      if (
        e.code === "KeyR" &&
        pixiGame.autoTabActiveRef.current &&
        !s.autoRunning
      ) {
        e.preventDefault();
        const pattern = s.autoPattern;
        // find the highest row that has a selection
        let topRow = -1;
        for (let r = pattern.length - 1; r >= 0; r--) {
          if (pattern[r] !== null) {
            topRow = r;
            break;
          }
        }
        if (topRow >= 0) {
          gs().setAutoPattern(topRow, null);
          const updated = gs();
          pixiGame.refreshGrid(
            updated.diff,
            updated.gstate,
            updated.curRow,
            updated.revealed,
          );
        }
        return;
      }

      // ── All other hotkeys: manual tab only, never during autobet ──
      if (pixiGame.autoTabActiveRef.current) return;
      if (s.autoRunning) return;

      if (e.code === "Space") {
        e.preventDefault();
        if (s.gstate === "playing" && s.curMult > 1) cashOut();
        else if (s.gstate !== "playing") startGame();
        return;
      }

      const cols = DIFF[s.diff].cols;

      if (e.code >= "Digit1" && e.code <= "Digit4") {
        e.preventDefault();
        const col = parseInt(e.code.charAt(5)) - 1;
        if (s.gstate === "playing" && col < cols) {
          handleTileClick(s.curRow, col);
        }
        return;
      }

      if (e.code === "KeyQ" && s.gstate === "playing") {
        e.preventDefault();
        doRandom();
        return;
      }

      if (e.code === "KeyW" && s.gstate === "playing" && s.curMult > 1) {
        e.preventDefault();
        cashOut();
        return;
      }

      if (e.code === "KeyS" && s.gstate !== "playing") {
        e.preventDefault();
        const doubled = Math.min(s.bet * 2, s.balance);
        gs().setBet(parseFloat(doubled.toFixed(2)));
        return;
      }

      if (e.code === "KeyA" && s.gstate !== "playing") {
        e.preventDefault();
        const halved = Math.max(s.bet / 2, gs().minBet);
        gs().setBet(parseFloat(halved.toFixed(2)));
        return;
      }

      if (e.code === "KeyD" && s.gstate !== "playing") {
        e.preventDefault();
        gs().setBet(0);
        return;
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [cashOut, startGame, doRandom, handleTileClick]);

  // Suppress panel transitions while the viewport is being resized so the
  // desktop↔mobile layout switch doesn't produce a visible cross-animation.
  useEffect(() => {
    let tid: ReturnType<typeof setTimeout>;
    const onResize = () => {
      document.getElementById("dragon-app")?.classList.add("no-transitions");
      clearTimeout(tid);
      tid = setTimeout(() => {
        document
          .getElementById("dragon-app")
          ?.classList.remove("no-transitions");
      }, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(tid);
    };
  }, []);

  // ── Fullscreen toggle ────────────────────────────────────────────────────
  // Tries to style the <iframe> element itself (works when parent is same-origin).
  // Falls back to a CSS class on #dragon-app for standalone / top-level use.
  const origIframeStyleRef = useRef<string>("");

  const toggleFullscreen = useCallback(() => {
    const el = document.getElementById("dragon-app");
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(() => {
        setIsFullscreen((prev) => {
          const next = !prev;
          try {
            const frame = window.frameElement as HTMLElement | null;
            if (frame) {
              if (next) {
                origIframeStyleRef.current = frame.getAttribute("style") ?? "";
                frame.style.cssText =
                  "position:fixed !important;inset:0 !important;width:100vw !important;height:100vh !important;z-index:999999 !important;border:none !important;";
              } else {
                frame.style.cssText = origIframeStyleRef.current;
              }
              return next;
            }
          } catch (_) {}
          return next;
        });
      });
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // ── Parent ↔ Game postMessage API ────────────────────
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const { data } = event;
      if (!data || typeof data.type !== "string") return;
      // console.log("[postMessage]", data);

      const s = gs();

      switch (data.type) {
        case "max_bet":
          gs().setShowMaxBtn(!!data.show);
          break;

        case "animation":
          gs().setAnimations(!!data.enabled);
          break;

        case "instant_bet":
          gs().setInstantBet(!!data.enabled);
          break;

        case "volume": {
          const raw = data.value;
          let pct: number;
          if (typeof raw === "string") {
            pct = Math.round(Math.max(0, Math.min(100, parseFloat(raw) || 0)));
          } else if (typeof raw === "number") {
            pct = Math.round(Math.max(0, Math.min(1, raw)) * 100);
          } else {
            pct = 100;
          }
          gs().setVolume(pct);
          pixiGame.updateAllSoundVolumes(pct);
          break;
        }

        case "hotkeys":
          if (typeof data.enabled === "boolean") {
            gs().setHotkeysEnabled(data.enabled);
          }
          break;

        case "hotkey": {
          if (!s.hotkeysEnabled) break;
          const key = data.value;
          if (key === " ") {
            if (s.gstate === "playing" && s.curMult > 1) cashOut();
            else if (s.gstate !== "playing") startGame();
          } else if (key === "w") {
            if (s.gstate === "playing" && s.curMult > 1) cashOut();
          } else if (key === "q") {
            if (s.gstate === "playing") doRandom();
          } else if (key === "a" && s.gstate !== "playing") {
            const halved = Math.max(s.bet / 2, s.minBet);
            gs().setBet(parseFloat(halved.toFixed(2)));
          } else if (key === "s" && s.gstate !== "playing") {
            const doubled = Math.min(s.bet * 2, s.balance);
            gs().setBet(parseFloat(doubled.toFixed(2)));
          }
          break;
        }

        case "test":
          break;

        case "htp":
          if (data.show === false) setShowHowToPlay(false);
          else setShowHowToPlay(true);
          break;

        case "rules":
        case "game_info":
        case "gameinfo":
          if (data.show === false) setShowGameInfo(false);
          else {
            setShowGameInfo(true);
            setGameInfoTab("rules");
          }
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [cashOut, startGame, doRandom, pixiGame]);

  // Send loading progress to parent
  useEffect(() => {
    if (fullyLoaded) {
      window.parent.postMessage({ type: "progress", progress: 100 }, "*");
    }
  }, [fullyLoaded]);

  // ── Render ────────────────────────────────────────────
  return (
    <div
      id="dragon-app"
      className={`${isFullscreen ? "dt-fullscreen" : ""}${theaterMode ? " dt-theater" : ""}`}
      style={{ position: "relative" }}
    >
      {sessionError && <ErrorModal message={sessionError} />}
      {apiError && <ErrorModal message={apiError} />}

      {!fullyLoaded && !sessionError && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 9998,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#0e0c11",
            fontFamily: "Poppins, sans-serif",
            color: "#fff",
            fontSize: 16,
            borderRadius: 12,
          }}
        >
          Loading...
        </div>
      )}

      <div id="top-bar">
        <div className="tb-left">
          <img
            className="tb-logo"
            src={`${import.meta.env.BASE_URL}assets/dragontower/images/dragon-tower-icon-header.png`}
            alt=""
          />
          <span className="tb-title">Dragon Tower</span>
        </div>
        <div className="tb-right">
          <div className="tb-balance">
            <img
              className="tb-coin"
              src={`${import.meta.env.BASE_URL}assets/dragontower/images/Coins.png`}
              alt=""
            />
            <span className="tb-bal-amount">
              {balance.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span className="tb-currency">
              {currencySign === "$" ? "USD" : currencySign}
            </span>
            <span className="tb-dropdown">&#9662;</span>
          </div>
          <button className="tb-deposit">DEPOSIT</button>
        </div>
      </div>

      <div
        id="game-panel-outer"
        className={showGameInfo ? "settings-open" : ""}
      >
        <SettingsPanel
          open={showGameInfo}
          onClose={() => setShowGameInfo(false)}
          onDiffChange={handleDiffChange}
        />
        <div id="game-panel" className="">
          <div id="dragon-bg"></div>
          <div id="canvas-wrap" ref={canvasWrapRef}></div>
          <div
            id="bottom-bar"
            style={
              {
                bottom: `${BOTTOM_BAR_Y}px`,
                left: `calc(50% + ${BOTTOM_BAR_X}px)`,
                width: `${BOTTOM_BAR_WIDTH}%`,
                ...(BOTTOM_BAR_HEIGHT > 0
                  ? { height: `${BOTTOM_BAR_HEIGHT}px` }
                  : {}),
                ...(BOTTOM_BAR_MIN_WIDTH > 0
                  ? { minWidth: `${BOTTOM_BAR_MIN_WIDTH}px` }
                  : {}),
                ...(BOTTOM_BAR_MAX_WIDTH > 0
                  ? { maxWidth: `${BOTTOM_BAR_MAX_WIDTH}px` }
                  : {}),
                "--bb-input-h": `${BOTTOM_BAR_INPUT_HEIGHT}px`,
              } as React.CSSProperties
            }
          >
            <button
              className="bb-icon-btn"
              onClick={() => setShowGameInfo(!showGameInfo)}
              title="Settings"
            ></button>
            <div className="bb-bet-input">
              <img
                className="bb-coin-icon"
                src={`${import.meta.env.BASE_URL}assets/dragontower/images/Coins.png`}
                alt=""
              />
              <input
                type="text"
                inputMode="decimal"
                value={betRaw}
                onChange={(e) => {
                  if (gstate === "playing") return;
                  betEditingRef.current = true;
                  const raw = e.target.value.replace(/[^0-9.]/g, "");
                  const v = parseFloat(raw);
                  if (!isNaN(v) && v > effectiveMaxBet) {
                    const clamped = effectiveMaxBet.toFixed(2);
                    e.target.value = clamped;
                    setBetRaw(clamped);
                    gs().setBet(effectiveMaxBet);
                    return;
                  }
                  setBetRaw(raw);
                  if (!isNaN(v) && v > 0) gs().setBet(v);
                }}
                onFocus={() => {
                  betEditingRef.current = true;
                }}
                onBlur={() => {
                  betEditingRef.current = false;
                  const parsed = parseFloat(betRaw);
                  const fallback =
                    isNaN(parsed) || parsed <= 0 ? storeMinBet : parsed;
                  const clamped = parseFloat(
                    Math.min(Math.max(fallback, storeMinBet), effectiveMaxBet).toFixed(2),
                  );
                  setBetRaw(String(clamped));
                  gs().setBet(clamped);
                }}
                disabled={gstate === "playing"}
              />
              <button
                className="bb-mod bb-half"
                disabled={gstate === "playing"}
                onClick={() => {
                  const halved = Math.max(bet / 2, storeMinBet);
                  gs().setBet(parseFloat(halved.toFixed(2)));
                }}
              >
                0.5x
              </button>
              <button
                className="bb-mod"
                disabled={gstate === "playing"}
                onClick={() => {
                  const doubled = Math.min(bet * 2, balance, effectiveMaxBet);
                  gs().setBet(parseFloat(doubled.toFixed(2)));
                }}
              >
                2x
              </button>
              {gstate === "playing" && curMult > 1 ? (
                <button
                  className="bb-action bb-cashout"
                  onClick={() => (autoRunning ? stopAutobet() : cashOut())}
                >
                  {autoRunning ? "Stop" : "Cash Out"}
                </button>
              ) : (
                <button
                  className="bb-action bb-bet"
                  disabled={gstate === "playing" && !autoRunning}
                  onClick={() => {
                    if (gstate === "ended") {
                      if (endedResetRef.current) {
                        clearTimeout(endedResetRef.current);
                        endedResetRef.current = null;
                      }
                      resetGameRef.current();
                    }
                    if (instantBet) {
                      const pattern = gs().autoPattern;
                      const hasPattern = pattern.some(
                        (col: number | null) => col !== null,
                      );
                      if (!hasPattern) {
                        showToast("Select tiles on the grid first!");
                        return;
                      }
                      // Sync bottom-bar bet/diff into auto settings so the cycle uses them
                      gs().setAuto({ autoBet: gs().bet, autoDiff: gs().diff });
                      pixiGame.autoTabActiveRef.current = true;
                      setTimeout(() => toggleAutobet(), 50);
                    } else {
                      if (gstate === "ended") {
                        setTimeout(() => startGame(), 50);
                      } else {
                        startGame();
                      }
                    }
                  }}
                >
                  {autoRunning ? "Stop" : "Place Bet"}
                </button>
              )}
            </div>
            {gstate === "playing" && curMult > 1 ? (
              <button
                className="bb-action bb-cashout bb-action-mobile"
                onClick={() => (autoRunning ? stopAutobet() : cashOut())}
              >
                {autoRunning ? "Stop" : "Cash Out"}
              </button>
            ) : (
              <button
                className="bb-action bb-bet bb-action-mobile"
                disabled={gstate === "playing" && !autoRunning}
                onClick={() => {
                  if (gstate === "ended") {
                    if (endedResetRef.current) {
                      clearTimeout(endedResetRef.current);
                      endedResetRef.current = null;
                    }
                    resetGameRef.current();
                  }
                  if (instantBet) {
                    const pattern = gs().autoPattern;
                    const hasPattern = pattern.some(
                      (col: number | null) => col !== null,
                    );
                    if (!hasPattern) {
                      showToast("Select tiles on the grid first!");
                      return;
                    }
                    // Sync bottom-bar bet/diff into auto settings so the cycle uses them
                    gs().setAuto({ autoBet: gs().bet, autoDiff: gs().diff });
                    pixiGame.autoTabActiveRef.current = true;
                    setTimeout(() => toggleAutobet(), 50);
                  } else {
                    if (gstate === "ended") {
                      setTimeout(() => startGame(), 50);
                    } else {
                      startGame();
                    }
                  }
                }}
              >
                {autoRunning ? "Stop" : "Place Bet"}
              </button>
            )}
          </div>
          <div id="bottom-navbar">
            <div className="bn-left">
              <img
                className="bn-logo"
                src={`${import.meta.env.BASE_URL}assets/dragontower/images/spartan-icon.png`}
                alt=""
              />
              <div className="bn-info">
                <span className="bn-title">SPARTAN ORIGINALS</span>
                <span className="bn-playing">
                  <span className="bn-dot"></span>{" "}
                  <span className="bn-playing-count">20,502</span> PLAYING
                </span>
              </div>
            </div>
            <div className="bn-right">
              <button
                className={`bn-icon-btn${theaterMode ? " bn-icon-btn-active" : ""}`}
                data-tooltip={theaterMode ? "Exit Theater" : "Theater Mode"}
                onClick={() => {
                  setTheaterMode((v) => {
                    const next = !v;
                    sessionStorage.setItem("dt-theater", next ? "1" : "0");
                    return next;
                  });
                }}
              >
                <img
                  src={`${import.meta.env.BASE_URL}assets/theater.png`}
                  alt=""
                  width="16"
                  height="16"
                />
              </button>
              <button
                className="bn-icon-btn"
                data-tooltip="Picture in Picture"
                onClick={async () => {
                  const gameCanvas =
                    canvasWrapRef.current?.querySelector("canvas");
                  if (!gameCanvas) return;

                  const w = 360;
                  const tbH = 44;
                  const bbH = 40;
                  const bbBtnH = 40;
                  const bnH = 38;
                  const pad = 6;
                  const controlsH = bbH + 6 + bbBtnH + 6 + bnH;

                  const gcW = gameCanvas.width;
                  const gcH = gameCanvas.height;
                  const baseScale = (w - pad * 2) / gcW;
                  const baseScaledH = Math.round(gcH * baseScale);
                  const h = tbH + baseScaledH + pad;

                  const pipCanvas = document.createElement("canvas");
                  const dpr = 3;
                  pipCanvas.width = w * dpr;
                  pipCanvas.height = h * dpr;
                  const ctx = pipCanvas.getContext("2d")!;
                  ctx.scale(dpr, dpr);

                  const base = import.meta.env.BASE_URL || "/";
                  const loadImg = (p: string) => {
                    const i = new Image();
                    i.src = `${base}assets/dragontower/images/${p}`;
                    return i;
                  };
                  const bgImg = loadImg("dr_tower_bg_v2.png");
                  const logoImg = loadImg("dragon-tower-icon-header.png");
                  const coinImg = loadImg("Coins.png");
                  const settingImg = loadImg("dr-setting-btn.png");
                  const betBgImg = loadImg("bet-btm-bar-bg.png");
                  const spartanImg = loadImg("spartan-icon.png");

                  let running = true;
                  let lastDrawTime = 0;
                  const frameInterval = 1000 / 30;

                  const draw = (now: number = 0) => {
                    if (!running) return;
                    if (now - lastDrawTime < frameInterval) {
                      requestAnimationFrame(draw);
                      return;
                    }
                    lastDrawTime = now;
                    const s = gs();
                    const sign = useSessionStore.getState().currencySign || "$";

                    // ── Full background ──
                    ctx.fillStyle = "#02131b";
                    ctx.fillRect(0, 0, w, h);

                    // ── Game panel bg (covers everything below top bar) ──
                    const gpY = tbH;
                    const gpH = h - tbH;
                    const gpW = w - pad * 2;
                    if (bgImg.complete) {
                      ctx.save();
                      ctx.beginPath();
                      ctx.roundRect(pad, gpY, gpW, gpH, 10);
                      ctx.clip();
                      ctx.drawImage(bgImg, pad, gpY, gpW, gpH);
                      ctx.restore();
                    }

                    // ── Top bar ──
                    if (logoImg.complete) ctx.drawImage(logoImg, 10, 8, 26, 26);
                    ctx.font = "bold 13px Poppins, sans-serif";
                    ctx.fillStyle = "#e2e8f0";
                    ctx.textAlign = "left";
                    ctx.textBaseline = "middle";
                    ctx.fillText("Dragon Tower", 42, tbH / 2);
                    const balText = s.balance.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    });
                    ctx.font = "600 12px Poppins, sans-serif";
                    ctx.fillStyle = "#e2e8f0";
                    ctx.textAlign = "right";
                    if (coinImg.complete)
                      ctx.drawImage(
                        coinImg,
                        w - 12 - ctx.measureText(balText).width - 22,
                        tbH / 2 - 8,
                        16,
                        16,
                      );
                    ctx.fillText(balText, w - 12, tbH / 2);

                    // ── Live game canvas (replicate CSS scale on win) ──
                    const isWin = gameCanvas.style.transform.includes("scale");
                    const gcScale = isWin ? 0.8 : 1;
                    const drawW = gpW * gcScale;
                    const drawH = baseScaledH * gcScale;
                    const drawX = pad + (gpW - drawW) / 2;
                    ctx.drawImage(gameCanvas, drawX, gpY, drawW, drawH);

                    // ── Controls overlaid from bottom ──
                    const bnY = h - pad - bnH;
                    const betBtnY = bnY - 6 - bbBtnH;
                    const betRowY = betBtnY - 6 - bbH;
                    const inset = pad + 10;
                    const innerW = gpW - 20;

                    // Multiplier overlay (above bet row)
                    if (s.gstate === "playing" && s.curRow > 0) {
                      ctx.font = "bold 16px Poppins, sans-serif";
                      ctx.fillStyle = "#eaff00";
                      ctx.textAlign = "center";
                      ctx.textBaseline = "middle";
                      ctx.fillText(
                        `${s.curMult.toFixed(2)}x  ${sign}${s.curWin.toFixed(2)}`,
                        w / 2,
                        betRowY - 18,
                      );
                    }

                    // ── Bet input row ──
                    const sBtn = 34;
                    if (settingImg.complete)
                      ctx.drawImage(
                        settingImg,
                        inset,
                        betRowY + (bbH - sBtn) / 2,
                        sBtn,
                        sBtn,
                      );
                    const biX = inset + sBtn + 6;
                    const biW = innerW - sBtn - 6;
                    if (betBgImg.complete) {
                      ctx.drawImage(betBgImg, biX, betRowY, biW, bbH);
                    } else {
                      ctx.fillStyle = "#1a191d";
                      ctx.beginPath();
                      ctx.roundRect(biX, betRowY, biW, bbH, 10);
                      ctx.fill();
                    }
                    if (coinImg.complete)
                      ctx.drawImage(
                        coinImg,
                        biX + 8,
                        betRowY + (bbH - 16) / 2,
                        16,
                        16,
                      );
                    ctx.font = "600 14px Poppins, sans-serif";
                    ctx.fillStyle = "#ffffff";
                    ctx.textAlign = "left";
                    ctx.textBaseline = "middle";
                    ctx.fillText(s.bet.toFixed(2), biX + 28, betRowY + bbH / 2);
                    // 0.5x / 2x as pill buttons
                    const modY = betRowY + 5;
                    const modH = bbH - 10;
                    const modW = 32;
                    const mod2X = biX + biW - modW - 5;
                    const modHalfX = mod2X - modW - 4;
                    ctx.fillStyle = "rgba(255,255,255,0.08)";
                    ctx.beginPath();
                    ctx.roundRect(modHalfX, modY, modW, modH, 6);
                    ctx.fill();
                    ctx.beginPath();
                    ctx.roundRect(mod2X, modY, modW, modH, 6);
                    ctx.fill();
                    ctx.font = "600 11px Poppins, sans-serif";
                    ctx.fillStyle = "#a0b8c8";
                    ctx.textAlign = "center";
                    ctx.fillText(
                      "0.5x",
                      modHalfX + modW / 2,
                      betRowY + bbH / 2,
                    );
                    ctx.fillText("2x", mod2X + modW / 2, betRowY + bbH / 2);

                    // ── Place Bet / Cash Out ──
                    ctx.fillStyle = "#eaff00";
                    ctx.beginPath();
                    ctx.roundRect(inset, betBtnY, innerW, bbBtnH, 10);
                    ctx.fill();
                    ctx.font = "bold 15px Poppins, sans-serif";
                    ctx.fillStyle = "#111100";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    if (s.autoRunning) {
                      ctx.fillText("Stop", w / 2, betBtnY + bbBtnH / 2);
                    } else if (s.gstate === "playing" && s.curRow > 0) {
                      ctx.fillText("Cash Out", w / 2, betBtnY + bbBtnH / 2);
                    } else {
                      ctx.fillText("Place Bet", w / 2, betBtnY + bbBtnH / 2);
                    }

                    // ── Bottom navbar ──
                    ctx.fillStyle = "rgba(255,255,255,0.05)";
                    ctx.beginPath();
                    ctx.roundRect(pad, bnY, gpW, bnH, [0, 0, 10, 10]);
                    ctx.fill();
                    if (spartanImg.complete)
                      ctx.drawImage(spartanImg, pad + 10, bnY + 5, 26, 26);
                    ctx.font = "bold 10px Poppins, sans-serif";
                    ctx.fillStyle = "#e2e8f0";
                    ctx.textAlign = "left";
                    ctx.textBaseline = "top";
                    ctx.fillText("SPARTAN ORIGINALS", pad + 42, bnY + 5);
                    ctx.font = "500 9px Poppins, sans-serif";
                    ctx.fillStyle = "#5a6a7a";
                    ctx.fillText("● 20,502 PLAYING", pad + 42, bnY + 19);

                    requestAnimationFrame(draw);
                  };
                  draw();

                  const stream = pipCanvas.captureStream(30);
                  const video = document.createElement("video");
                  video.muted = true;
                  video.playsInline = true;
                  video.width = w * dpr;
                  video.height = h * dpr;
                  video.srcObject = stream;
                  await video.play();
                  await (video as any).requestPictureInPicture();
                  document
                    .getElementById("dragon-app")
                    ?.classList.add("dt-pip-active");
                  video.addEventListener("leavepictureinpicture", () => {
                    running = false;
                    document
                      .getElementById("dragon-app")
                      ?.classList.remove("dt-pip-active");
                  });
                }}
              >
                <img
                  src={`${import.meta.env.BASE_URL}assets/PiP.png`}
                  alt=""
                  width="16"
                  height="16"
                />
              </button>
              <button
                className={`bn-icon-btn${isFullscreen ? " bn-icon-btn-active" : ""}`}
                data-tooltip={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                onClick={toggleFullscreen}
              >
                <img
                  src={`${import.meta.env.BASE_URL}assets/fullscreen.png`}
                  alt=""
                  width="16"
                  height="16"
                />
              </button>
              <button
                className={`bn-fav${favActive ? " bn-fav-active" : ""}`}
                data-tooltip={favActive ? "Unfavorite" : "Add to Favorites"}
                onClick={() => {
                  const next = toggleFavorite();
                  setFavActive(next);
                }}
              >
                <img
                  src={`${import.meta.env.BASE_URL}assets/${favActive ? "favorite-red" : "favorite"}.png`}
                  alt=""
                  width="14"
                  height="14"
                />
                <span className="bn-fav-label">Favorite</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Game Info Modal — replaced by SettingsPanel */}
      {false && showGameInfo && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            paddingTop: "10vh",
          }}
          onClick={() => setShowGameInfo(false)}
        >
          <div
            style={{
              background: "#1A191D",
              borderRadius: 16,
              padding: "28px 32px",
              width: 420,
              maxWidth: "90%",
              boxShadow: "0 8px 40px rgba(0,0,0,0.6)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 20,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 20 }}>&#x1F4CB;</span>
                <span
                  style={{
                    color: "#fff",
                    fontFamily: "Poppins, sans-serif",
                    fontWeight: 700,
                    fontSize: 16,
                  }}
                >
                  Game Info
                </span>
              </div>
              <button
                onClick={() => setShowGameInfo(false)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#666",
                  cursor: "pointer",
                  fontSize: 18,
                  lineHeight: 1,
                }}
              >
                &#x2715;
              </button>
            </div>

            <div
              style={{
                display: "flex",
                background: "#100F13",
                borderRadius: 99,
                padding: 3,
                gap: 3,
                marginBottom: 20,
              }}
            >
              {(["rules", "limits"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setGameInfoTab(tab)}
                  style={{
                    flex: 1,
                    padding: "8px 0",
                    border: "none",
                    borderRadius: 99,
                    fontFamily: "Poppins, sans-serif",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    background: gameInfoTab === tab ? "#ffffff" : "transparent",
                    color: gameInfoTab === tab ? "#111200" : "#9ca3af",
                    transition: "all .18s",
                  }}
                >
                  {tab === "rules" ? "Rules" : "Betting Limits"}
                </button>
              ))}
            </div>

            {gameInfoTab === "rules" && (
              <ol
                style={{
                  paddingLeft: 0,
                  margin: 0,
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                {[
                  "Your selected difficulty level determines how the payout multiplier increases throughout the game.",
                  "Reveal tiles (eggs) to progressively increase your multiplier.",
                  "You can cash out at any time after revealing at least one safe tile to secure your winnings.",
                  "Selecting a losing tile will end the game immediately, and your bet will be forfeited.",
                  "The game consists of 9 rounds. Successfully completing all rounds yields the maximum possible payout.",
                ].map((rule, i) => (
                  <li
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      listStyle: "none",
                    }}
                  >
                    <span
                      style={{
                        color: "#eaff00",
                        fontFamily: "Poppins, sans-serif",
                        fontSize: 13,
                        fontWeight: 700,
                        flexShrink: 0,
                        minWidth: 18,
                      }}
                    >
                      {i + 1}.
                    </span>
                    <span
                      style={{
                        color: "#9ca3af",
                        fontFamily: "Poppins, sans-serif",
                        fontSize: 13,
                        lineHeight: 1.6,
                      }}
                    >
                      {rule}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            {gameInfoTab === "limits" && (
              <div
                style={{ display: "flex", flexDirection: "column", gap: 12 }}
              >
                {[
                  {
                    label: "Minimum Bet",
                    value: `${currencySign}${storeMinBet.toFixed(2)}`,
                  },
                  {
                    label: "Maximum Bet",
                    value: `${currencySign}${storeMaxBet.toLocaleString()}`,
                  },
                ].map(({ label, value }) => (
                  <div
                    key={label}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: "#100F13",
                      borderRadius: 9,
                      padding: "12px 16px",
                      border: "1.5px solid rgba(255,255,255,0.07)",
                    }}
                  >
                    <span
                      style={{
                        color: "#9ca3af",
                        fontFamily: "Poppins, sans-serif",
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      {label}
                    </span>
                    <span
                      style={{
                        color: "#eaff00",
                        fontFamily: "Poppins, sans-serif",
                        fontSize: 14,
                        fontWeight: 700,
                      }}
                    >
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => setShowGameInfo(false)}
              style={{
                width: "100%",
                marginTop: 24,
                padding: "12px 0",
                borderRadius: 8,
                border: "none",
                background: "#100F13",
                color: "#9ca3af",
                fontFamily: "Poppins, sans-serif",
                fontWeight: 700,
                fontSize: 14,
                cursor: "pointer",
                letterSpacing: 0.5,
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {showHowToPlay && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => setShowHowToPlay(false)}
        >
          <div
            style={{
              background: "#1A191D",
              borderRadius: 16,
              padding: "24px 28px",
              width: 440,
              maxWidth: "92%",
              maxHeight: "80%",
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 8px 40px rgba(0,0,0,0.6)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 20,
                flexShrink: 0,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 18, color: "#9ca3af" }}>&#x2139;</span>
                <span
                  style={{
                    color: "#fff",
                    fontFamily: "Poppins, sans-serif",
                    fontWeight: 700,
                    fontSize: 16,
                  }}
                >
                  How to play?
                </span>
              </div>
              <button
                onClick={() => setShowHowToPlay(false)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#666",
                  cursor: "pointer",
                  fontSize: 18,
                  lineHeight: 1,
                }}
              >
                &#x2715;
              </button>
            </div>

            {/* Game name pill */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginBottom: 18,
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  background: "#2a2a30",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 99,
                  padding: "8px 28px",
                  color: "#fff",
                  fontFamily: "Poppins, sans-serif",
                  fontWeight: 700,
                  fontSize: 13,
                  letterSpacing: 0.3,
                }}
              >
                Dragon Tower
              </span>
            </div>

            {/* Scrollable content */}
            <div
              className="htp-scroll"
              style={{ overflowY: "auto", flex: 1, minHeight: 0 }}
            >
              {/* Intro */}
              <p
                style={{
                  color: "#9ca3af",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 13,
                  lineHeight: 1.7,
                  margin: "0 0 6px",
                }}
              >
                Dragon Tower is a fast-paced tower-climbing game where you guess
                which tiles hide dragon eggs to advance up the levels. Correct
                guesses increase your multiplier, and you can cash out at any
                time. A wrong guess ends the round and you lose your stake.
              </p>

              {/* Bullet list */}
              <ul
                style={{
                  color: "#9ca3af",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 13,
                  lineHeight: 1.7,
                  margin: "0 0 16px",
                  paddingLeft: 18,
                }}
              >
                <li>
                  Place your bet and select difficulty (Easy, Medium, Hard,
                  Expert, or Master).
                </li>
                <li>
                  Click tiles to reveal dragon eggs and climb the tower — up to
                  9 levels.
                </li>
                <li>Each correct pick increases your multiplier.</li>
                <li>
                  A wrong tile (trap) ends the round and forfeits your bet.
                </li>
              </ul>

              {/* Divider */}
              <div
                style={{
                  height: 1,
                  background: "rgba(255,255,255,0.07)",
                  margin: "12px 0",
                }}
              />

              {/* Section: Cash Out */}
              <p
                style={{
                  color: "#9ca3af",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 13,
                  lineHeight: 1.7,
                  margin: "0 0 16px",
                }}
              >
                Cash out anytime after a successful pick to collect your
                winnings (bet &#xD7; current multiplier). You don't need to
                reach the top — even 2–4 correct guesses can deliver good
                returns.
              </p>

              {/* Section: Auto Mode */}
              <h3
                style={{
                  color: "#fff",
                  fontFamily: "Poppins, sans-serif",
                  fontWeight: 700,
                  fontSize: 14,
                  margin: "0 0 8px",
                }}
              >
                Auto Mode &amp; Smart Controls
              </h3>
              <p
                style={{
                  color: "#9ca3af",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 13,
                  lineHeight: 1.7,
                  margin: "0 0 6px",
                }}
              >
                Auto Mode lets the game auto-pick tiles for you based on your
                chosen settings:
              </p>
              <ul
                style={{
                  color: "#9ca3af",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 13,
                  lineHeight: 1.7,
                  margin: "0 0 16px",
                  paddingLeft: 18,
                }}
              >
                <li>Starting bet amount</li>
                <li>Number of rounds</li>
                <li>Adjust bet size on wins or losses (%)</li>
                <li>Stop on profit</li>
                <li>Stop on loss</li>
              </ul>

              {/* Divider */}
              <div
                style={{
                  height: 1,
                  background: "rgba(255,255,255,0.07)",
                  margin: "12px 0",
                }}
              />

              {/* Quick Tips */}
              <h3
                style={{
                  color: "#fff",
                  fontFamily: "Poppins, sans-serif",
                  fontWeight: 700,
                  fontSize: 14,
                  margin: "0 0 8px",
                }}
              >
                Quick Tips
              </h3>
              <ul
                style={{
                  color: "#9ca3af",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 13,
                  lineHeight: 1.7,
                  margin: "0 0 16px",
                  paddingLeft: 18,
                }}
              >
                <li>
                  Begin on Easy or Medium to get comfortable with the mechanics.
                </li>
                <li>Cash out early if you prefer lower risk.</li>
                <li>
                  Use strong bankroll management on higher difficulties due to
                  increased volatility.
                </li>
                <li>
                  The game is purely luck-based and provably fair on supported
                  platforms.
                </li>
              </ul>

              <p
                style={{
                  color: "#666",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 12,
                  lineHeight: 1.6,
                  margin: "0 0 4px",
                  textAlign: "center",
                }}
              >
                Always gamble responsibly and only with money you can afford to
                lose.
              </p>
            </div>
          </div>
        </div>
      )}

      <Toast message={toast} />
    </div>
  );
};

export default DragonTower;
