import React, { useState, useEffect, useRef } from "react";
import { createPortal, flushSync } from "react-dom";
import { Difficulty } from "../types";
import { useGameStore } from "../store/useGameStore";
import { useSessionStore } from "../../../store/useSessionStore";
import { DIFF } from "../constants";

interface LeftPanelProps {
  onDiffChange: (v: Difficulty) => void;
  onStartGame: () => void;
  onCashOut: () => void;
  onRandom: () => void;
  onAutoToggle: () => void;
  onTabChange?: (tab: "manual" | "auto") => void;
  onPatternClear?: () => void;
}

const fmt = (v: number) =>
  useSessionStore.getState().currencySign +
  v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const normalizeBet = (
  raw: string,
  minBet: number,
  maxBet: number,
): { value: number; display: string; valid: boolean } => {
  const stripped = raw.replace(/^0+(\d)/, "$1");
  const parsed = parseFloat(stripped);
  if (isNaN(parsed) || stripped.trim() === "" || parsed < minBet) {
    return { value: 0, display: "0.00", valid: false };
  }
  const clamped = Math.min(parsed, maxBet);
  const fixed = parseFloat(clamped.toFixed(2));
  return { value: fixed, display: fixed.toString(), valid: true };
};

const fmtBtc = (v: number) =>
  v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtBetInput = (v: number) => parseFloat(v.toFixed(2)).toString();

const DIFF_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: "Easy", label: "Easy" },
  { value: "Medium", label: "Medium" },
  { value: "Hard", label: "Hard" },
  { value: "Expert", label: "Expert" },
  { value: "Master", label: "Master" },
];

// ── Color tokens matching screenshot ──
const C = {
  bg: "#1A191D", // panel background — near black
  surface: "#100F13", // input / card background
  border: "rgba(255,255,255,0.07)",
  borderFocus: "rgba(255,255,255,0.18)",
  tabBg: "#100F13", // inactive tab area
  tabActive: "#ffffff",
  tabInactive: "#9ca3af",
  labelColor: "#B5B5B5",
  valueColor: "#B5B5B5",
  textPrimary: "#e2e8f0",
  textDim: "#8a9ab0",
  accent: "#56FF07", // green — bet button
  accentDark: "#111200",
  btcOrange: "#f0a020",
  red: "#e84040",
  green: "#38d080",
  gold: "#c8a44a",
};

const S = {
  panel: {
    // width: 300,
    minWidth: 341,
    maxWidth: "22.3%",
    flexShrink: 0,
    background: C.bg,
    flexDirection: "column" as const,
    borderRadius: "18px 0 0 18px",
    fontFamily: "'Poppins', sans-serif",
    color: C.textPrimary,
    padding: "10px 12px 12px",
    gap: 7,
    boxSizing: "border-box" as const,
    overflowX: "hidden" as const,
    overflowY: "auto" as const,
    userSelect: "none" as const,
    WebkitUserSelect: "none" as const,
    scrollbarGutter: "stable" as const,
  },

  // ── Tabs ──
  tabRow: {
    display: "flex",
    background: C.tabBg,
    borderRadius: 99,
    padding: 3,
    gap: 3,
  },
  tab: (active: boolean, disabled = false): React.CSSProperties => ({
    flex: 1,
    padding: "8px 0",
    border: "none",
    borderRadius: 99,
    fontFamily: "'Poppins', sans-serif",
    fontSize: 14,
    fontWeight: 700,
    cursor: disabled ? "default" : "pointer",
    transition: "all .18s",
    background: active ? C.tabActive : "transparent",
    color: active ? C.accentDark : C.tabInactive,
    letterSpacing: 0.5,
    pointerEvents: disabled ? ("none" as const) : ("auto" as const),
  }),

  // ── Generic ──
  fieldWrap: { display: "flex", flexDirection: "column" as const, gap: 5 },
  fieldWrapDisabled: (disabled: boolean): React.CSSProperties => ({
    display: "flex",
    flexDirection: "column" as const,
    gap: 5,
    pointerEvents: disabled ? ("none" as const) : ("auto" as const),
  }),
  rowBetween: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },

  lbl: {
    fontSize: 13,
    color: C.labelColor,
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: 1.2,
  },
  lblRight: {
    fontSize: 13,
    color: C.valueColor,
    fontWeight: 600,
  },

  // ── Input box ──
  inputBox: (focused = false): React.CSSProperties => ({
    background: C.surface,
    borderRadius: 9,
    display: "flex",
    alignItems: "center",
    padding: "0 10px",
    height: 44,
    gap: 8,
    border: `1.5px solid ${focused ? C.borderFocus : C.border}`,
    transition: "border-color .15s",
  }),
  input: {
    flex: 1,
    background: "transparent",
    border: "none",
    outline: "none",
    color: C.textPrimary,
    fontFamily: "'Poppins', sans-serif",
    fontSize: 15,
    fontWeight: 700,
    minWidth: 0,
  },

  // ── Bitcoin coin icon ──
  coinIcon: {
    width: 22,
    height: 22,
    borderRadius: "50%",
    background: `linear-gradient(135deg, ${C.btcOrange}, #a05808)`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 11,
    fontWeight: 900,
    color: "#fff",
    flexShrink: 0,
    boxShadow: `0 0 6px rgba(240,160,32,0.4)`,
  },

  // ── ½ / 2× buttons ──
  modBtn: (disabled: boolean): React.CSSProperties => ({
    background: C.surface,
    border: "none",
    borderLeft: `1px solid ${C.border}`,
    borderRadius: 0,
    color: C.valueColor,
    fontFamily: "'Poppins', sans-serif",
    fontSize: 13,
    fontWeight: 700,
    padding: "0 10px",
    height: 44,
    cursor: disabled ? "not-allowed" : "pointer",
    whiteSpace: "nowrap" as const,
    transition: "all .15s",
    flexShrink: 0,
    textAlign: "center" as const,
    opacity: disabled ? 0.4 : 1,
  }),
  betRow: {
    display: "flex",
    gap: 0,
    width: "100%",
    boxSizing: "border-box" as const,
    background: C.surface,
    borderRadius: 9,
    border: `1.5px solid ${C.border}`,
    overflow: "hidden",
  },

  // ── Select ──
  selectWrap: { position: "relative" as const },
  select: {
    width: "100%",
    background: C.surface,
    border: `1.5px solid ${C.border}`,
    borderRadius: 9,
    color: C.textPrimary,
    fontFamily: "'Poppins', sans-serif",
    fontSize: 14,
    fontWeight: 600,
    padding: "11px 34px 11px 13px",
    appearance: "none" as const,
    cursor: "pointer",
    outline: "none",
    colorScheme: "dark" as const,
    accentColor: "#33333A",
  },
  selectArrow: {
    position: "absolute" as const,
    right: 11,
    top: "50%",
    transform: "translateY(-50%)",
    color: C.labelColor,
    pointerEvents: "none" as const,
    fontSize: 11,
  },

  // ── Action buttons ──
  betBtn: {
    width: "100%",
    border: "none",
    borderRadius: 11,
    fontFamily: "'Poppins', sans-serif",
    fontSize: 15,
    fontWeight: 900,
    padding: 14,
    cursor: "pointer",
    letterSpacing: 1,
    background: `linear-gradient(135deg, #3acc00, ${C.accent})`,
    color: C.accentDark,
    boxShadow: `0 3px 18px rgba(86,255,7,.28)`,
    transition: "filter .15s",
  },
  cashBtn: {
    width: "100%",
    border: "none",
    borderRadius: 11,
    fontFamily: "'Poppins', sans-serif",
    fontSize: 13,
    fontWeight: 900,
    padding: 14,
    cursor: "pointer",
    letterSpacing: 0.5,
    background: `linear-gradient(135deg, #3acc00, ${C.accent})`,
    color: C.accentDark,
    boxShadow: `0 3px 24px rgba(86,255,7,.4)`,
  },
  disabledBtn: {
    width: "100%",
    border: "none",
    borderRadius: 11,
    fontFamily: "'Poppins', sans-serif",
    fontSize: 15,
    fontWeight: 900,
    padding: 14,
    cursor: "not-allowed",
    letterSpacing: 1,
    background: "#161e06",
    color: "#2a3208",
  },
  rndBtn: (disabled: boolean): React.CSSProperties => ({
    width: "100%",
    background: "#33333A",
    border: "none",
    borderRadius: 11,
    fontFamily: "'Poppins', sans-serif",
    fontSize: 16,
    fontWeight: 600,
    padding: 11,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.4 : 1,
    transition: "all .18s",
    letterSpacing: 0.8,
  }),

  // ── Misc ──
  divider: { height: 1, background: C.border, margin: "2px 0" },
  balRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  balLbl: { fontSize: 13, color: C.labelColor, fontWeight: 700 },
  balVal: { fontSize: 13, fontWeight: 700, color: C.textPrimary },

  sectionBox: {
    background: C.surface,
    borderRadius: 9,
    padding: "7px 10px",
    border: `1.5px solid ${C.border}`,
    display: "flex",
    flexDirection: "column" as const,
    gap: 7,
    width: "100%",
    boxSizing: "border-box" as const,
    overflow: "hidden",
  },
  smallInput: {
    width: 50,
    background: C.bg,
    border: `1px solid ${C.border}`,
    borderRadius: 6,
    color: C.textPrimary,
    padding: "5px 7px",
    fontSize: 13,
    fontFamily: "'Poppins', sans-serif",
    outline: "none",
  },
  modeBtn: (active: boolean): React.CSSProperties => ({
    background: active ? "rgb(51, 51, 58)" : C.bg,
    border: "none",
    color: C.textPrimary,
    padding: "5px 11px",
    borderRadius: 6,
    fontSize: 12,
    cursor: "pointer",
    transition: ".18s",
    fontFamily: "'Poppins', sans-serif",
    fontWeight: 700,
  }),
};

const NumberInput: React.FC<{
  value: string;
  onChange: (val: string) => void;
  onBlur?: () => void;
  onExceedMax?: () => void;
  onBelowMin?: () => void;
  disabled?: boolean;
  placeholder?: string;
  step?: number;
  min?: number;
  max?: number;
  style?: React.CSSProperties;
  inputStyle?: React.CSSProperties;
  maxLabel?: string;
  minLabel?: string;
}> = ({
  value,
  onChange,
  onBlur,
  onExceedMax,
  onBelowMin,
  disabled,
  placeholder,
  step = 1,
  min = 0,
  max,
  style,
  inputStyle,
  maxLabel,
  minLabel,
}) => {
  const [tooltip, setTooltip] = useState<{
    msg: string;
    side: "up" | "down";
  } | null>(null);
  const tooltipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const upBtnRef = useRef<HTMLButtonElement>(null);
  const downBtnRef = useRef<HTMLButtonElement>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(
    null,
  );
  const rafRef = useRef<number | null>(null);
  const tooltipSideRef = useRef<"up" | "down" | null>(null);

  // Continuously update position via RAF so tooltip follows on scroll
  const trackPosition = () => {
    const btn =
      tooltipSideRef.current === "up" ? upBtnRef.current : downBtnRef.current;
    if (btn && tooltipSideRef.current) {
      const r = btn.getBoundingClientRect();
      setTooltipPos({
        x: r.left + r.width / 2,
        y: tooltipSideRef.current === "up" ? r.top : r.bottom,
      });
    }
    rafRef.current = requestAnimationFrame(trackPosition);
  };

  const showTooltip = (msg: string, side: "up" | "down") => {
    if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    tooltipSideRef.current = side;
    setTooltip({ msg, side });
    rafRef.current = requestAnimationFrame(trackPosition);
    tooltipTimer.current = setTimeout(() => {
      setTooltip(null);
      tooltipSideRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    }, 2200);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    };
  }, []);

  const fmtPreserve = (v: number) => {
    const dotIdx = value.indexOf(".");
    const decimals = dotIdx !== -1 ? value.length - dotIdx - 1 : 0;
    return decimals > 0 ? v.toFixed(decimals) : fmtBetInput(v);
  };
  const handleUp = () => {
    const parsed = parseFloat(value) || 0;
    if (parsed < min) {
      const label = minLabel ?? `${min.toFixed(2)}`;
      showTooltip(`The minimum bet size is ${label}`, "down");
      onChange(fmtPreserve(min));
      return;
    }
    const next = parseFloat((parsed + step).toFixed(2));
    if (max !== undefined && next > max + 0.001) {
      onExceedMax?.();
      const label = maxLabel ?? `${max.toLocaleString()}`;
      showTooltip(`The maximum bet size is ${label}`, "up");
      return;
    }
    onChange(fmtPreserve(next));
  };
  const handleDown = () => {
    const parsed = parseFloat(value) || 0;
    if (parsed <= min) {
      onBelowMin?.();
      const label = minLabel ?? `${min.toFixed(2)}`;
      showTooltip(`The minimum bet size is ${label}`, "down");
      onChange(fmtPreserve(min));
      return;
    }
    const next = parseFloat((parsed - step).toFixed(2));
    if (next < min - 0.001) {
      onBelowMin?.();
      const label = minLabel ?? `${min.toFixed(2)}`;
      showTooltip(`The minimum bet size is ${label}`, "down");
      onChange(fmtPreserve(min));
      return;
    }
    onChange(fmtPreserve(next));
  };

  const parsed = parseFloat(value) || 0;
  const upDisabled = disabled || (max !== undefined && parseFloat((parsed + step).toFixed(2)) > max + 0.001);
  const downDisabled = disabled || parsed <= min;

  return (
    <div
      className="number-input-wrap"
      style={{
        position: "relative",
        display: "flex",
        alignItems: "stretch",
        alignSelf: "stretch",
        ...style,
      }}
    >
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          let raw = e.target.value.replace(/[^0-9.]/g, "");
          const firstDot = raw.indexOf(".");
          if (firstDot !== -1) raw = raw.slice(0, firstDot + 1) + raw.slice(firstDot + 1).replace(/\./g, "");
          raw = raw.replace(/^0+(\d)/, "$1");
          if (raw === "00" || /^0{2,}$/.test(raw)) raw = "0";
          const parsed = parseFloat(raw);
          if (!isNaN(parsed) && max !== undefined && parsed > max) {
            const clamped = fmtBetInput(max);
            const label = maxLabel ?? `${max.toLocaleString()}`;
            flushSync(() => {
              showTooltip(`The maximum bet size is ${label}`, "up");
              onExceedMax?.();
              onChange(clamped);
            });
            e.target.value = clamped;
            return;
          }
          if (!isNaN(parsed) && parsed > 0 && parsed < min) {
            const label = minLabel ?? `${min.toFixed(2)}`;
            showTooltip(`The minimum bet size is ${label}`, "down");
            onBelowMin?.();
            onChange(raw);
            return;
          }
          if (raw === "" || raw === ".") {
            const label = minLabel ?? `${min.toFixed(2)}`;
            showTooltip(`The minimum bet size is ${label}`, "down");
            onChange(raw);
            return;
          }
          onChange(raw);
        }}
        onKeyDown={(e) => {
          if (["e", "E", "-", "+"].includes(e.key)) e.preventDefault();
        }}
        onBlur={() => {
          const parsed = parseFloat(value);
          if (!isNaN(parsed) && parsed < min) {
            const label = minLabel ?? `${min.toFixed(2)}`;
            showTooltip(`The minimum bet size is ${label}`, "down");
            onBelowMin?.();
          }
          onBlur?.();
        }}
        disabled={disabled}
        placeholder={placeholder}
        style={{
          flex: 1,
          width: "100%",
          background: "transparent",
          border: "none",
          outline: "none",
          color: "#e2e8f0",
          fontFamily: "'Poppins', sans-serif",
          fontSize: 15,
          fontWeight: 700,
          paddingRight: 30,
          ...inputStyle,
        }}
      />
      <div
        className="number-input-arrows"
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          display: "flex",
          flexDirection: "column",
          padding: "4px 0",
        }}
      >
        {/* Portal tooltip — renders at body level to escape overflow:hidden */}
        {tooltip &&
          tooltipPos &&
          createPortal(
            <div
              style={{
                position: "fixed",
                left: tooltipPos.x,
                top:
                  tooltip.side === "up" ? tooltipPos.y - 8 : tooltipPos.y + 8,
                transform:
                  tooltip.side === "up"
                    ? "translate(-50%, -100%)"
                    : "translate(-50%, 0%)",
                pointerEvents: "none",
                zIndex: 99999,
                background: "#1e2530",
                border: "1.5px solid rgba(255,255,255,0.18)",
                borderRadius: 8,
                padding: "7px 12px",
                whiteSpace: "nowrap",
                boxShadow: "0 4px 24px rgba(0,0,0,0.5)",
                display: "flex",
                alignItems: "center",
                gap: 7,
              }}
            >
              {/* Caret pointing toward the button */}
              {tooltip.side === "up" ? (
                <>
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      transform: "translateX(-50%)",
                      bottom: -8,
                      width: 0,
                      height: 0,
                      borderLeft: "7px solid transparent",
                      borderRight: "7px solid transparent",
                      borderTop: "8px solid rgba(255,255,255,0.18)",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      transform: "translateX(-50%)",
                      bottom: -6,
                      width: 0,
                      height: 0,
                      borderLeft: "6px solid transparent",
                      borderRight: "6px solid transparent",
                      borderTop: "7px solid #1e2530",
                    }}
                  />
                </>
              ) : (
                <>
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      transform: "translateX(-50%)",
                      top: -8,
                      width: 0,
                      height: 0,
                      borderLeft: "7px solid transparent",
                      borderRight: "7px solid transparent",
                      borderBottom: "8px solid rgba(255,255,255,0.18)",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      transform: "translateX(-50%)",
                      top: -6,
                      width: 0,
                      height: 0,
                      borderLeft: "6px solid transparent",
                      borderRight: "6px solid transparent",
                      borderBottom: "7px solid #1e2530",
                    }}
                  />
                </>
              )}
              <span style={{ fontSize: 13, color: "#f1c05d" }}>⚠</span>
              <span
                style={{
                  fontSize: 12,
                  fontFamily: "'Poppins', sans-serif",
                  fontWeight: 500,
                  color: "#e2e8f0",
                  letterSpacing: 0.1,
                }}
              >
                {tooltip.msg}
              </span>
            </div>,
            document.body,
          )}
        <button
          ref={upBtnRef}
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            if (!disabled) handleUp();
          }}
          disabled={disabled}
          style={{
            flex: 1,
            width: 26,
            background: "rgba(255,255,255,0.06)",
            border: "none",
            borderLeft: "1px solid rgba(255,255,255,0.08)",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "0 3px 0 0",
            cursor: upDisabled ? "not-allowed" : "pointer",
            opacity: upDisabled ? 0.3 : 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 4px",
            color: "#9ca3af",
            fontSize: 11,
            lineHeight: 1,
          }}
        >
          ▲
        </button>
        <button
          ref={downBtnRef}
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            if (!disabled) handleDown();
          }}
          disabled={disabled}
          style={{
            flex: 1,
            width: 26,
            background: "rgba(255,255,255,0.06)",
            border: "none",
            borderLeft: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "0 0 3px 0",
            cursor: downDisabled ? "not-allowed" : "pointer",
            opacity: downDisabled ? 0.3 : 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 4px",
            color: "#9ca3af",
            fontSize: 11,
            lineHeight: 1,
          }}
        >
          ▼
        </button>
      </div>
    </div>
  );
};

const LeftPanel: React.FC<LeftPanelProps> = ({
  onDiffChange,
  onStartGame,
  onCashOut,
  onRandom,
  onAutoToggle,
  onTabChange,
  onPatternClear,
}) => {
  // ── Read state from Zustand store ──
  const MIN_BET = useGameStore((s) => s.minBet);
  const MAX_BET_SERVER = useGameStore((s) => s.maxBet);
  const userMaxBet = useGameStore((s) => s.userMaxBet);
  const MAX_BET = userMaxBet > 0 ? Math.min(userMaxBet, MAX_BET_SERVER) : MAX_BET_SERVER;
  const balance = useGameStore((s) => s.balance);
  const bet = useGameStore((s) => s.bet);
  const diff = useGameStore((s) => s.diff);
  const gstate = useGameStore((s) => s.gstate);
  const curMult = useGameStore((s) => s.curMult);
  const curWin = useGameStore((s) => s.curWin);
  const auto = useGameStore((s) => s.auto);
  const autoRunning = useGameStore((s) => s.autoRunning);
  const autoStopRequested = useGameStore((s) => s.autoStopRequested);
  const playLock = useGameStore((s) => s.playLock);
  const maxBetActive = useGameStore((s) => s.showMaxBtn);
  const autoTotalProfit = useGameStore((s) => s.autoTotalProfit);
  const autoCount = useGameStore((s) => s.autoCount);

  const setBet = useGameStore((s) => s.setBet);
  const setDiff = useGameStore((s) => s.setDiff);
  const setAuto = useGameStore((s) => s.setAuto);
  const autoPattern = useGameStore((s) => s.autoPattern);
  const clearAutoPattern = useGameStore((s) => s.clearAutoPattern);

  const mobileAutoTab = useGameStore((s) => s.mobileAutoTab);
  const setMobileAutoTab = useGameStore((s) => s.setMobileAutoTab);
  const activeTab = mobileAutoTab ? "auto" : "manual";
  const setActiveTab = (tab: "manual" | "auto") =>
    setMobileAutoTab(tab === "auto");
  const [cooldown, setCooldown] = useState(false);
  const cooldownEverSet = useRef(false);
  const [betInputVal, setBetInputVal] = useState("0.00000000");
  const [betExceedsBalance, setBetExceedsBalance] = useState(false);
  const [autoBetInputVal, setAutoBetInputVal] = useState("0.00000000");
  const [autoBetExceedsBalance, setAutoBetExceedsBalance] = useState(false);
  const [betInvalid, setBetInvalid] = useState(false);
  const [autoBetInvalid, setAutoBetInvalid] = useState(false);
  const [betExceedsMax, setBetExceedsMax] = useState(false);
  const [autoBetExceedsMax, setAutoBetExceedsMax] = useState(false);

  const playing = gstate === "playing";
  const canCash = playing && curMult > 1;
  const isInfinite = auto.autoCount === 0;
  const [autoCashoutInput, setAutoCashoutInput] = useState("");
  const [autoCountInput, setAutoCountInput] = useState("");

  // ── Tappable inline-edit for mobile ──
  const [editingField, setEditingField] = useState<string | null>(null);
  const editInputRef = useRef<HTMLInputElement | null>(null);

  // Callback ref that auto-focuses and selects on mount
  const editInputCallbackRef = (node: HTMLInputElement | null) => {
    editInputRef.current = node;
    if (node) {
      // Delay focus slightly so mobile keyboard opens reliably
      requestAnimationFrame(() => {
        node.focus();
        node.select();
      });
    }
  };

  useEffect(() => {
    if (gstate === "playing") {
      setCooldown(false);
      cooldownEverSet.current = false;
    } else if (gstate === "ended") {
      setCooldown(true);
      cooldownEverSet.current = true;
      const timer = setTimeout(() => {
        setCooldown(false);
      }, 2000);
      return () => clearTimeout(timer);
    } else if (gstate === "idle") {
      setCooldown(false);
      cooldownEverSet.current = false;
    }
  }, [gstate]);

  useEffect(() => {
    setBetInputVal((v) => {
      const parsed = parseFloat(v);
      if (isNaN(parsed) || parsed === bet) return v;
      return fmtBetInput(bet);
    });
  }, [bet]);

  useEffect(() => {
    setAutoBetInputVal((v) => {
      const parsed = parseFloat(v);
      if (isNaN(parsed) || parsed === auto.autoBet) return v;
      return fmtBetInput(auto.autoBet);
    });
  }, [auto.autoBet]);

  useEffect(() => {
    setAutoCashoutInput(
      auto.autoCashoutRow === 0 ? "" : String(auto.autoCashoutRow),
    );
  }, [auto.autoCashoutRow]);

  useEffect(() => {
    setAutoCountInput(auto.autoCount === 0 ? "" : String(auto.autoCount));
  }, [auto.autoCount]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (editingField === "diffManual" || editingField === "diffAuto") {
        const target = e.target as HTMLElement;
        if (!target.closest("[data-diff-dropdown]")) {
          setEditingField(null);
        }
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [editingField]);

  const onBetChange = (v: number) => {
    setBet(v);
    setAuto({ autoBet: v });
    setAutoBetInputVal(fmtBetInput(v));
    setAutoBetExceedsBalance(false);
    setAutoBetExceedsMax(false);
    setAutoBetInvalid(false);
  };
  const onAutoBetChange = (v: number) => {
    setAuto({ autoBet: v });
    setBet(v);
    setBetInputVal(fmtBetInput(v));
    setBetExceedsBalance(false);
    setBetExceedsMax(false);
    setBetInvalid(false);
  };
  const onAutoSettingsChange = (s: Record<string, unknown>) =>
    setAuto(s as Record<string, never>);

  return (
    <div id="left-panel" style={S.panel}>
      {/* ── Tabs ── */}
      <div style={S.tabRow}>
        <button
          style={{
            ...S.tab(activeTab === "manual"),
            opacity: autoRunning || playing || playLock ? 0.35 : 1,
            pointerEvents: autoRunning || playing || playLock ? "none" : "auto",
          }}
          disabled={autoRunning || playing || playLock}
          onClick={() => {
            if (!autoRunning && !playing && !playLock) {
              setActiveTab("manual");
              onTabChange?.("manual");
            }
          }}
          title={autoRunning || playing || playLock ? "Stop autoplay first" : undefined}
        >
          Manual
        </button>
        <button
          style={{
            ...S.tab(activeTab === "auto"),
            opacity: playing || autoRunning || playLock ? 0.35 : 1,
            pointerEvents: playing || autoRunning || playLock ? "none" : "auto",
          }}
          disabled={playing || autoRunning || playLock}
          onClick={() => {
            if (!playing && !autoRunning && !playLock) {
              setActiveTab("auto");
              onTabChange?.("auto");
            }
          }}
          title={playing || autoRunning ? "Stop autoplay first" : undefined}
        >
          Auto
        </button>
      </div>

      {/* ══════════════ MANUAL ══════════════ */}
      {activeTab === "manual" && (
        <>
          {/* Bet */}
          <div style={S.fieldWrapDisabled(playing || autoRunning)}>
            <div style={S.rowBetween}>
              <span style={S.lbl}>Bet</span>
              <span style={S.lblRight}>Balance: {fmt(balance)}</span>
            </div>
            <div style={S.betRow}>
              <div
                style={{
                  ...S.inputBox(),
                  flex: 1,
                  minWidth: 0,
                  overflow: "hidden",
                  border: "none",
                  borderColor:
                    betExceedsBalance || betInvalid || betExceedsMax
                      ? "#e84040"
                      : undefined,
                  outline:
                    betExceedsBalance || betInvalid || betExceedsMax
                      ? "1.5px solid #e84040"
                      : "none",
                  borderRadius: 0,
                  background: "transparent",
                }}
              >
                <NumberInput
                  value={betInputVal}
                  step={1}
                  min={MIN_BET}
                  max={Math.min(MAX_BET, balance)}
                  disabled={playing || autoRunning}
                  inputStyle={{ fontSize: 15 }}
                  maxLabel={`${Math.min(MAX_BET, balance).toLocaleString()}`}
                  minLabel={`${MIN_BET.toFixed(2)}`}
                  onExceedMax={() => {
                    setBetExceedsMax(true);
                    setBetExceedsBalance(false);
                    setBetInvalid(false);
                    setTimeout(() => setBetExceedsMax(false), 2000);
                  }}
                  onBelowMin={() => {
                    setBetInvalid(true);
                    setBetExceedsBalance(false);
                    setBetExceedsMax(false);
                    setTimeout(() => setBetInvalid(false), 2000);
                  }}
                  onChange={(raw) => {
                    // Block more than 2 decimal places
                    const dotIdx = raw.indexOf(".");
                    if (dotIdx !== -1 && raw.length - dotIdx - 1 > 2) return;
                    const parsed = parseFloat(raw);
                    if (!isNaN(parsed) && parsed > MAX_BET) {
                      const clamped = fmtBetInput(MAX_BET);
                      setBetInputVal(clamped);
                      setBetExceedsMax(false);
                      setBetExceedsBalance(false);
                      setBetInvalid(false);
                      setBet(MAX_BET);
                      setAuto({ autoBet: MAX_BET });
                      setAutoBetInputVal(clamped);
                      return;
                    }
                    setBetInputVal(raw);
                    if (!isNaN(parsed) && parsed >= MIN_BET) {
                      const rounded = parseFloat(parsed.toFixed(2));
                      const exceedsBalance =
                        rounded > parseFloat(balance.toFixed(2)) + 0.001;
                      setBetExceedsBalance(exceedsBalance);
                      setBetExceedsMax(false);
                      setBetInvalid(false);
                      if (!exceedsBalance) {
                        setBet(rounded);
                        setAuto({ autoBet: rounded });
                        setAutoBetInputVal(fmtBetInput(rounded));
                      }
                    } else {
                      const belowMin = !isNaN(parsed) && parsed < MIN_BET;
                      setBetExceedsBalance(false);
                      setBetExceedsMax(false);
                      setBetInvalid(belowMin || isNaN(parsed) || raw.trim() === "");
                      setBet(isNaN(parsed) ? 0 : parsed);
                      setAuto({ autoBet: isNaN(parsed) ? 0 : parsed });
                    }
                  }}
                  onBlur={() => {
                    const { value, valid } = normalizeBet(betInputVal, MIN_BET, MAX_BET);
                    if (valid) {
                      const clamped = Math.min(
                        parseFloat(value.toFixed(2)) <=
                          parseFloat(balance.toFixed(2))
                          ? value
                          : balance,
                        MAX_BET,
                      );
                      if (clamped !== value) setBetInputVal(fmtBetInput(clamped));
                      setBetExceedsBalance(false);
                      setBetExceedsMax(false);
                      setBetInvalid(false);
                      onBetChange(clamped);
                    }
                  }}
                />
              </div>
              <button
                style={S.modBtn(playing || autoRunning || parseFloat((bet * 0.5).toFixed(2)) < MIN_BET)}
                disabled={playing || autoRunning || parseFloat((bet * 0.5).toFixed(2)) < MIN_BET}
                onClick={() => {
                  const next = parseFloat((bet * 0.5).toFixed(2));
                  onBetChange(next);
                  setBetInputVal(fmtBetInput(next));
                  setBetExceedsBalance(false);
                }}
              >
                ½
              </button>
              <button
                style={S.modBtn(playing || autoRunning || bet * 2 > Math.min(MAX_BET, balance))}
                disabled={playing || autoRunning || bet * 2 > Math.min(MAX_BET, balance)}
                onClick={() => {
                  const next = parseFloat((bet * 2).toFixed(2));
                  setBetExceedsBalance(false);
                  setBetExceedsMax(false);
                  onBetChange(next);
                  setBetInputVal(fmtBetInput(next));
                }}
              >
                2×
              </button>
              {maxBetActive && (
                <button
                  style={S.modBtn(playing || autoRunning || bet >= Math.min(MAX_BET, balance))}
                  disabled={playing || autoRunning || bet >= Math.min(MAX_BET, balance)}
                  onClick={() => {
                    const maxVal = Math.min(balance, MAX_BET);
                    onBetChange(maxVal);
                    setBetInputVal(fmtBetInput(maxVal));
                    setBetExceedsBalance(false);
                    setBetExceedsMax(false);
                  }}
                >
                  Max
                </button>
              )}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 4,
              }}
            >
              <span style={{ fontSize: 11, color: C.textDim }}>
                Min: {MIN_BET.toFixed(2)}
              </span>
              <span style={{ fontSize: 11, color: C.textDim }}>
                Max: {MAX_BET.toLocaleString()}
              </span>
            </div>
            {/* betExceedsBalance && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  marginTop: 2,
                }}
              >
                <span style={{ color: "#e84040", fontSize: 12 }}>⚠</span>
                <span
                  style={{
                    color: "#e84040",
                    fontSize: 12,
                    fontFamily: "'Poppins', sans-serif",
                    fontWeight: 600,
                  }}
                >
                  Can't bet more than your balance!
                </span>
              </div>
            ) */}
            {/* betExceedsMax && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  marginTop: 2,
                }}
              >
                <span style={{ color: "#e84040", fontSize: 12 }}>⚠</span>
                <span
                  style={{
                    color: "#e84040",
                    fontSize: 12,
                    fontFamily: "'Poppins', sans-serif",
                    fontWeight: 600,
                  }}
                >
                  Max bet is {MAX_BET.toLocaleString()}!
                </span>
              </div>
            ) */}
            {/* betInvalid && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  marginTop: 2,
                }}
              >
                <span style={{ color: "#e84040", fontSize: 12 }}>⚠</span>
                <span
                  style={{
                    color: "#e84040",
                    fontSize: 12,
                    fontFamily: "'Poppins', sans-serif",
                    fontWeight: 600,
                  }}
                >
                  Min bet is {MIN_BET.toFixed(2)}!
                </span>
              </div>
            ) */}
          </div>

          {/* Difficulty */}
          <div style={S.fieldWrapDisabled(playing)}>
            <span style={S.lbl}>Difficulty</span>
            <div style={{ position: "relative" }} data-diff-dropdown>
              <div
                style={{
                  width: "100%",
                  background: C.surface,
                  border: `1.5px solid ${C.border}`,
                  borderRadius: 9,
                  color: C.textPrimary,
                  fontFamily: "'Poppins', sans-serif",
                  fontSize: 14,
                  fontWeight: 600,
                  padding: "11px 34px 11px 13px",
                  cursor: playing ? "default" : "pointer",
                  userSelect: "none" as const,
                  display: "flex",
                  alignItems: "center",
                }}
                onClick={() => {
                  if (!playing) {
                    setEditingField(
                      editingField === "diffManual" ? null : "diffManual",
                    );
                  }
                }}
              >
                {DIFF_OPTIONS.find((o) => o.value === diff)?.label ?? diff}
              </div>
              <span style={{ ...S.selectArrow, pointerEvents: "none" }}>
                {editingField === "diffManual" ? "▲" : "▼"}
              </span>
              {editingField === "diffManual" && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(100% + 4px)",
                    left: 0,
                    right: 0,
                    background: C.surface,
                    border: `1.5px solid rgba(255,255,255,0.25)`,
                    borderRadius: 9,
                    overflow: "hidden",
                    zIndex: 100,
                  }}
                >
                  {DIFF_OPTIONS.map((o) => (
                    <div
                      key={o.value}
                      style={{
                        padding: "10px 13px",
                        fontSize: 14,
                        fontWeight: 600,
                        fontFamily: "'Poppins', sans-serif",
                        color: o.value === diff ? C.gold : C.textPrimary,
                        background:
                          o.value === diff
                            ? "rgba(200,164,74,0.1)"
                            : "transparent",
                        cursor: "pointer",
                        transition: "background 0.15s",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background =
                          "rgba(255,255,255,0.06)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background =
                          o.value === diff
                            ? "rgba(200,164,74,0.1)"
                            : "transparent")
                      }
                      onClick={() => {
                        setDiff(o.value);
                        setAuto({ autoDiff: o.value });
                        onDiffChange(o.value);
                        setEditingField(null);
                      }}
                    >
                      {o.label}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Action */}
          {(() => {
            const betDisabled =
              cooldown ||
              betExceedsBalance ||
              betInvalid ||
              bet < MIN_BET ||
              bet > MAX_BET + 0.001;
            // While ended + cooldown active, OR the very first render after
            // gstate flips to "ended" (cooldown useEffect hasn't fired yet)
            const endedLocked =
              gstate === "ended" && (cooldown || !cooldownEverSet.current);

            if (canCash) {
              return (
                <button style={S.cashBtn} onClick={onCashOut}>
                  Cash Out {fmt(curWin)}
                </button>
              );
            }
            if (playing || endedLocked) {
              return (
                <button style={S.disabledBtn} disabled>
                  {playing ? "Pick a tile..." : "Bet"}
                </button>
              );
            }
            return (
              <button
                style={betDisabled ? S.disabledBtn : S.betBtn}
                onClick={onStartGame}
                disabled={betDisabled}
              >
                Bet
              </button>
            );
          })()}

          {/* Random */}
          <button
            style={S.rndBtn(!playing)}
            disabled={!playing}
            onClick={onRandom}
          >
            Random Pick
          </button>

          {/* Profit */}
          <div style={S.fieldWrap}>
            <div style={S.rowBetween}>
              <span style={S.lbl}>Total Profit ({curMult.toFixed(2)}×)</span>
              <span
                style={{
                  ...S.lblRight,
                  color: curWin > 0 ? C.green : C.valueColor,
                }}
              >
                {fmt(curWin)}
              </span>
            </div>
            <div
              style={{ ...S.inputBox(), background: "#33333A", border: "none" }}
            >
              <span style={{ ...S.input, cursor: "default" }}>
                {fmt(curWin)}
              </span>
              <div style={S.coinIcon}>₿</div>
            </div>
          </div>
        </>
      )}

      {/* ══════════════ AUTO ══════════════ */}
      {activeTab === "auto" && (
        <>
          {/* Bet */}
          <div style={S.fieldWrapDisabled(autoRunning)}>
            <div style={S.rowBetween}>
              <span style={S.lbl}>Bet</span>
              <span style={S.lblRight}>Balance: {fmt(balance)}</span>
            </div>
            <div style={S.betRow}>
              <div
                style={{
                  ...S.inputBox(),
                  flex: 1,
                  minWidth: 0,
                  overflow: "hidden",
                  border: "none",
                  borderColor:
                    autoBetExceedsBalance || autoBetInvalid || autoBetExceedsMax
                      ? "#e84040"
                      : undefined,
                  outline:
                    autoBetExceedsBalance || autoBetInvalid || autoBetExceedsMax
                      ? "1.5px solid #e84040"
                      : "none",
                  borderRadius: 0,
                  background: "transparent",
                }}
              >
                <NumberInput
                  value={autoBetInputVal}
                  step={1}
                  min={MIN_BET}
                  max={Math.min(MAX_BET, balance)}
                  disabled={autoRunning}
                  inputStyle={{ fontSize: 15 }}
                  maxLabel={`${Math.min(MAX_BET, balance).toLocaleString()}`}
                  minLabel={`${MIN_BET.toFixed(2)}`}
                  onExceedMax={() => {
                    setAutoBetExceedsMax(true);
                    setAutoBetExceedsBalance(false);
                    setAutoBetInvalid(false);
                    setTimeout(() => setAutoBetExceedsMax(false), 2000);
                  }}
                  onBelowMin={() => {
                    setAutoBetInvalid(true);
                    setAutoBetExceedsBalance(false);
                    setAutoBetExceedsMax(false);
                    setTimeout(() => setAutoBetInvalid(false), 2000);
                  }}
                  onChange={(raw) => {
                    // Block more than 2 decimal places
                    const dotIdx = raw.indexOf(".");
                    if (dotIdx !== -1 && raw.length - dotIdx - 1 > 2) return;
                    const parsed = parseFloat(raw);
                    if (!isNaN(parsed) && parsed > MAX_BET) {
                      const clamped = fmtBetInput(MAX_BET);
                      setAutoBetInputVal(clamped);
                      setAutoBetExceedsMax(false);
                      setAutoBetExceedsBalance(false);
                      setAutoBetInvalid(false);
                      setAuto({ autoBet: MAX_BET });
                      setBet(MAX_BET);
                      setBetInputVal(clamped);
                      return;
                    }
                    setAutoBetInputVal(raw);
                    if (!isNaN(parsed) && parsed >= MIN_BET) {
                      const rounded = parseFloat(parsed.toFixed(2));
                      const exceedsBalance =
                        rounded > parseFloat(balance.toFixed(2)) + 0.001;
                      setAutoBetExceedsBalance(exceedsBalance);
                      setAutoBetExceedsMax(false);
                      setAutoBetInvalid(false);
                      if (!exceedsBalance) {
                        setAuto({ autoBet: rounded });
                        setBet(rounded);
                        setBetInputVal(fmtBetInput(rounded));
                      }
                    } else {
                      setAutoBetExceedsBalance(false);
                      setAutoBetExceedsMax(false);
                      const belowMin = !isNaN(parsed) && parsed < MIN_BET;
                      setAutoBetInvalid(belowMin || isNaN(parsed) || raw.trim() === "");
                      setAuto({ autoBet: isNaN(parsed) ? 0 : parsed });
                      setBet(isNaN(parsed) ? 0 : parsed);
                    }
                  }}
                  onBlur={() => {
                    const { value, valid } =
                      normalizeBet(autoBetInputVal, MIN_BET, MAX_BET);
                    if (valid) {
                      const clamped = Math.min(
                        parseFloat(value.toFixed(2)) <=
                          parseFloat(balance.toFixed(2))
                          ? value
                          : balance,
                        MAX_BET,
                      );
                      if (clamped !== value) setAutoBetInputVal(fmtBetInput(clamped));
                      setAutoBetExceedsBalance(false);
                      setAutoBetExceedsMax(false);
                      setAutoBetInvalid(false);
                      onAutoBetChange(clamped);
                    }
                  }}
                />
              </div>
              <button
                style={S.modBtn(autoRunning || parseFloat((auto.autoBet * 0.5).toFixed(2)) < MIN_BET)}
                disabled={autoRunning || parseFloat((auto.autoBet * 0.5).toFixed(2)) < MIN_BET}
                onClick={() => {
                  const next = parseFloat((auto.autoBet * 0.5).toFixed(2));
                  onAutoBetChange(next);
                  setAutoBetExceedsBalance(false);
                }}
              >
                ½
              </button>
              <button
                style={S.modBtn(autoRunning || auto.autoBet * 2 > Math.min(MAX_BET, balance))}
                disabled={autoRunning || auto.autoBet * 2 > Math.min(MAX_BET, balance)}
                onClick={() => {
                  const next = parseFloat((auto.autoBet * 2).toFixed(2));
                  setAutoBetExceedsBalance(false);
                  setAutoBetExceedsMax(false);
                  onAutoBetChange(next);
                }}
              >
                2×
              </button>
              {maxBetActive && (
                <button
                  style={S.modBtn(autoRunning || auto.autoBet >= Math.min(MAX_BET, balance))}
                  disabled={autoRunning || auto.autoBet >= Math.min(MAX_BET, balance)}
                  onClick={() => {
                    const maxVal = Math.min(balance, MAX_BET);
                    onAutoBetChange(maxVal);
                    setAutoBetExceedsBalance(false);
                    setAutoBetExceedsMax(false);
                  }}
                >
                  Max
                </button>
              )}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 4,
              }}
            >
              <span style={{ fontSize: 11, color: C.textDim }}>
                Min: {MIN_BET.toFixed(2)}
              </span>
              <span style={{ fontSize: 11, color: C.textDim }}>
                Max: {MAX_BET.toLocaleString()}
              </span>
            </div>
            {/* autoBetExceedsBalance && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  marginTop: 2,
                }}
              >
                <span style={{ color: "#e84040", fontSize: 12 }}>⚠</span>
                <span
                  style={{
                    color: "#e84040",
                    fontSize: 12,
                    fontFamily: "'Poppins', sans-serif",
                    fontWeight: 600,
                  }}
                >
                  Can't bet more than your balance!
                </span>
              </div>
            ) */}
            {/* autoBetExceedsMax && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  marginTop: 2,
                }}
              >
                <span style={{ color: "#e84040", fontSize: 12 }}>⚠</span>
                <span
                  style={{
                    color: "#e84040",
                    fontSize: 12,
                    fontFamily: "'Poppins', sans-serif",
                    fontWeight: 600,
                  }}
                >
                  Max bet is {MAX_BET.toLocaleString()}!
                </span>
              </div>
            ) */}
            {/* autoBetInvalid && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  marginTop: 2,
                }}
              >
                <span style={{ color: "#e84040", fontSize: 12 }}>⚠</span>
                <span
                  style={{
                    color: "#e84040",
                    fontSize: 12,
                    fontFamily: "'Poppins', sans-serif",
                    fontWeight: 600,
                  }}
                >
                  Min bet is {MIN_BET.toFixed(2)}!
                </span>
              </div>
            ) */}
          </div>

          {/* Difficulty */}
          <div style={S.fieldWrapDisabled(autoRunning)}>
            <span style={S.lbl}>Difficulty</span>
            <div style={{ position: "relative" }} data-diff-dropdown>
              <div
                style={{
                  width: "100%",
                  background: C.surface,
                  border: `1.5px solid ${C.border}`,
                  borderRadius: 9,
                  color: C.textPrimary,
                  fontFamily: "'Poppins', sans-serif",
                  fontSize: 14,
                  fontWeight: 600,
                  padding: "11px 34px 11px 13px",
                  cursor: autoRunning ? "default" : "pointer",
                  userSelect: "none" as const,
                  display: "flex",
                  alignItems: "center",
                }}
                onClick={() => {
                  if (!autoRunning) {
                    setEditingField(
                      editingField === "diffAuto" ? null : "diffAuto",
                    );
                  }
                }}
              >
                {DIFF_OPTIONS.find((o) => o.value === auto.autoDiff)?.label ??
                  auto.autoDiff}
              </div>
              <span style={{ ...S.selectArrow, pointerEvents: "none" }}>
                {editingField === "diffAuto" ? "▲" : "▼"}
              </span>
              {editingField === "diffAuto" && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(100% + 4px)",
                    left: 0,
                    right: 0,
                    background: C.surface,
                    border: `1.5px solid rgba(255,255,255,0.25)`,
                    borderRadius: 9,
                    overflow: "hidden",
                    zIndex: 100,
                  }}
                >
                  {DIFF_OPTIONS.map((o) => (
                    <div
                      key={o.value}
                      style={{
                        padding: "10px 13px",
                        fontSize: 14,
                        fontWeight: 600,
                        fontFamily: "'Poppins', sans-serif",
                        color:
                          o.value === auto.autoDiff ? C.gold : C.textPrimary,
                        background:
                          o.value === auto.autoDiff
                            ? "rgba(200,164,74,0.1)"
                            : "transparent",
                        cursor: "pointer",
                        transition: "background 0.15s",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background =
                          "rgba(255,255,255,0.06)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background =
                          o.value === auto.autoDiff
                            ? "rgba(200,164,74,0.1)"
                            : "transparent")
                      }
                      onClick={() => {
                        setDiff(o.value);
                        setAuto({ autoDiff: o.value });
                        onDiffChange(o.value);
                        setEditingField(null);
                      }}
                    >
                      {o.label}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Auto Cashout Row — commented out for later use
          {true &&
            (() => {
              const maxRow = DIFF[auto.autoDiff]?.rows ?? 9;
              const hasPattern = autoPattern.some((c) => c !== null);
              return (
                <div
                  style={{ ...S.fieldWrapDisabled(autoRunning || hasPattern) }}
                >
                  <div style={S.rowBetween}>
                    <span style={S.lbl}>Auto Cashout At Row</span>
                    <span
                      style={{
                        ...S.lblRight,
                        color: hasPattern
                          ? C.textDim
                          : auto.autoCashoutRow === 0
                            ? C.textDim
                            : C.gold,
                      }}
                    >
                      {hasPattern
                        ? "Pattern active"
                        : auto.autoCashoutRow === 0
                          ? "Disabled"
                          : `Row ${auto.autoCashoutRow} / ${maxRow}`}
                    </span>
                  </div>
                  <div style={S.inputBox()}>
                    <NumberInput
                      value={hasPattern ? "" : autoCashoutInput}
                      step={1}
                      min={0}
                      disabled={autoRunning || hasPattern}
                      placeholder={hasPattern ? "0" : `0`}
                      inputStyle={{ fontSize: 15 }}
                      onChange={(raw) => {
                        if (raw === "" || raw === "0") {
                          setAutoCashoutInput(raw);
                          onAutoSettingsChange({ autoCashoutRow: 0 });
                          return;
                        }
                        const parsed = parseInt(parseFloat(raw).toString(), 10);
                        if (isNaN(parsed) || parsed < 0) return;
                        const clamped = Math.min(parsed, maxRow);
                        setAutoCashoutInput(String(clamped));
                        onAutoSettingsChange({ autoCashoutRow: clamped });
                      }}
                      onBlur={() => {
                        if (
                          autoCashoutInput === "" ||
                          autoCashoutInput === "0"
                        ) {
                          setAutoCashoutInput("");
                          onAutoSettingsChange({ autoCashoutRow: 0 });
                        } else {
                          const parsed = parseInt(autoCashoutInput, 10);
                          const clamped = isNaN(parsed)
                            ? 0
                            : Math.min(Math.max(0, parsed), maxRow);
                          setAutoCashoutInput(
                            clamped === 0 ? "" : String(clamped),
                          );
                          onAutoSettingsChange({ autoCashoutRow: clamped });
                        }
                      }}
                    />
                    <span
                      style={{
                        fontSize: 11,
                        color: C.labelColor,
                        flexShrink: 0,
                      }}
                    >
                      / {maxRow}
                    </span>
                  </div>
                </div>
              );
            })()} */}

          {/* Number of bets */}
          <div style={S.fieldWrapDisabled(autoRunning)}>
            <span style={S.lbl}>Number of Bets</span>
            <div
              style={{
                ...S.inputBox(),
                padding: "0 0 0 10px",
                position: "relative",
              }}
            >
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={autoCountInput}
                placeholder="0"
                disabled={autoRunning}
                onKeyDown={(e) => {
                  if (["e", "E", "-", "+", "."].includes(e.key)) {
                    e.preventDefault();
                  }
                }}
                onChange={(e) => {
                  const intOnly = e.target.value.replace(/[^0-9]/g, "");
                  if (intOnly === "" || intOnly === "0") {
                    setAutoCountInput(intOnly);
                    onAutoSettingsChange({ autoCount: 0 });
                    return;
                  }
                  const parsed = parseInt(intOnly, 10);
                  if (isNaN(parsed) || parsed < 0) return;
                  const clamped = Math.min(parsed, 99999);
                  setAutoCountInput(String(clamped));
                  onAutoSettingsChange({ autoCount: clamped });
                }}
                onBlur={() => {
                  if (autoCountInput === "" || autoCountInput === "0") {
                    setAutoCountInput("");
                    onAutoSettingsChange({ autoCount: 0 });
                  } else {
                    const parsed = parseInt(autoCountInput, 10);
                    const val = isNaN(parsed)
                      ? 0
                      : Math.min(Math.max(0, parsed), 99999);
                    setAutoCountInput(val === 0 ? "" : String(val));
                    onAutoSettingsChange({ autoCount: val });
                  }
                }}
                style={{
                  flex: 1,
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: C.textPrimary,
                  fontFamily: "'Poppins', sans-serif",
                  fontSize: 15,
                  fontWeight: 700,
                  minWidth: 0,
                  paddingRight: isInfinite ? 62 : 32,
                }}
              />
              <span
                style={{
                  position: "absolute",
                  right: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: 20,
                  color: C.gold,
                  pointerEvents: "none",
                  opacity: isInfinite ? 1 : 0,
                  transition: "opacity 0.2s ease",
                }}
              >
                ∞
              </span>
              <div
                style={{
                  position: "absolute",
                  right: isInfinite ? 36 : 4,
                  top: 0,
                  bottom: 0,
                  display: "flex",
                  flexDirection: "column",
                  padding: "4px 0",
                  transition: "right 0.2s ease",
                }}
              >
                <button
                  type="button"
                  disabled={autoRunning || auto.autoCount >= 99999}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (autoRunning || auto.autoCount >= 99999) return;
                    const cur = parseInt(autoCountInput || "0", 10);
                    const next = Math.min(cur + 1, 99999);
                    setAutoCountInput(String(next));
                    onAutoSettingsChange({ autoCount: next });
                  }}
                  style={{
                    flex: 1,
                    width: 26,
                    background: "rgba(255,255,255,0.06)",
                    border: "none",
                    borderLeft: "1px solid rgba(255,255,255,0.08)",
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: isInfinite ? "0" : "0 8px 0 0",
                    cursor: (autoRunning || auto.autoCount >= 99999) ? "not-allowed" : "pointer",
                    opacity: auto.autoCount >= 99999 ? 0.3 : 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "0 4px",
                    color: "#9ca3af",
                    fontSize: 11,
                    lineHeight: 1,
                  }}
                >
                  ▲
                </button>
                <button
                  type="button"
                  disabled={autoRunning || auto.autoCount === 0}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (autoRunning || auto.autoCount === 0) return;
                    const cur = parseInt(autoCountInput || "0", 10);
                    const next = Math.max(cur - 1, 0);
                    setAutoCountInput(next === 0 ? "" : String(next));
                    onAutoSettingsChange({ autoCount: next });
                  }}
                  style={{
                    flex: 1,
                    width: 26,
                    background: "rgba(255,255,255,0.06)",
                    border: "none",
                    borderLeft: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: isInfinite ? "0" : "0 0 8px 0",
                    cursor: (autoRunning || auto.autoCount === 0) ? "not-allowed" : "pointer",
                    opacity: auto.autoCount === 0 ? 0.3 : 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "0 4px",
                    color: "#9ca3af",
                    fontSize: 11,
                    lineHeight: 1,
                  }}
                >
                  ▼
                </button>
              </div>
            </div>
          </div>

          {/* Advanced toggle */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span style={S.lbl}>Advanced Settings</span>
            <label
              className="auto-toggle"
              style={{
                pointerEvents: autoRunning ? "none" : "auto",
              }}
            >
              <input
                type="checkbox"
                checked={auto.autoAdvanced}
                disabled={autoRunning}
                onChange={(e) =>
                  onAutoSettingsChange({ autoAdvanced: e.target.checked })
                }
              />
              <span className="auto-slider"></span>
            </label>
          </div>

          {auto.autoAdvanced && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 7,
                width: "100%",
                boxSizing: "border-box",
                pointerEvents: autoRunning ? "none" : "auto",
              }}
            >
              {/* On Win */}
              <div style={S.sectionBox}>
                <span style={S.lbl}>On Win</span>
                <div
                  style={{
                    display: "flex",
                    gap: 5,
                    alignItems: "center",
                    flexWrap: "wrap" as const,
                    width: "100%",
                    boxSizing: "border-box" as const,
                  }}
                >
                  <button
                    style={{
                      ...S.modeBtn(auto.onWinMode === "reset"),
                    }}
                    disabled={autoRunning}
                    onClick={() => onAutoSettingsChange({ onWinMode: "reset" })}
                  >
                    Reset
                  </button>
                  <button
                    style={{
                      ...S.modeBtn(auto.onWinMode === "increase"),
                    }}
                    disabled={autoRunning}
                    onClick={() =>
                      onAutoSettingsChange({ onWinMode: "increase" })
                    }
                  >
                    Increase
                  </button>
                  <span style={{ color: C.labelColor, fontSize: 13 }}>by</span>
                  {editingField === "winInc" ? (
                    <input
                      ref={editInputCallbackRef}
                      type="text"
                      inputMode="decimal"
                      defaultValue={
                        auto.winInc === 0 ? "" : String(auto.winInc)
                      }
                      placeholder="0"
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      style={{
                        ...S.smallInput,
                        width: 70,
                        border: `1.5px solid ${C.gold}`,
                        padding: "8px 10px",
                        fontSize: 14,
                        userSelect: "text" as const,
                        WebkitUserSelect: "text" as const,
                        touchAction: "manipulation" as const,
                      }}
                      onBlur={(e) => {
                        const raw = e.target.value;
                        const dotIdx = raw.indexOf(".");
                        const trimmed =
                          dotIdx !== -1 ? raw.slice(0, dotIdx + 3) : raw;
                        const parsed = parseFloat(trimmed);
                        const clamped = isNaN(parsed)
                          ? 0
                          : Math.min(Math.max(0, parsed), 1000);
                        onAutoSettingsChange({
                          winInc: parseFloat(clamped.toFixed(2)),
                        });
                        setEditingField(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          (e.target as HTMLInputElement).blur();
                        if (["e", "E", "-", "+"].includes(e.key))
                          e.preventDefault();
                      }}
                      onInput={(e) => {
                        const el = e.target as HTMLInputElement;
                        el.value = el.value.replace(/[^0-9.]/g, "");
                        const firstDot = el.value.indexOf(".");
                        if (firstDot !== -1) el.value = el.value.slice(0, firstDot + 1) + el.value.slice(firstDot + 1).replace(/\./g, "");
                        const dotIdx = el.value.indexOf(".");
                        if (dotIdx !== -1 && el.value.length - dotIdx - 1 > 2) {
                          el.value = el.value.slice(0, dotIdx + 3);
                        }
                        if (parseFloat(el.value) > 999.99) {
                          el.value = "999.99";
                        }
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        ...S.smallInput,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        minWidth: 50,
                        minHeight: 32,
                        cursor:
                          autoRunning || auto.onWinMode === "reset"
                            ? "default"
                            : "pointer",
                        opacity:
                          autoRunning || auto.onWinMode === "reset" ? 0.35 : 1,
                        borderBottom: undefined,
                      }}
                      onTouchEnd={(e) => {
                        if (!autoRunning && auto.onWinMode !== "reset") {
                          e.preventDefault();
                          setEditingField("winInc");
                        }
                      }}
                      onClick={() => {
                        if (!autoRunning && auto.onWinMode !== "reset") {
                          setEditingField("winInc");
                        }
                      }}
                    >
                      {auto.winInc === 0 ? "0" : auto.winInc}
                    </span>
                  )}
                  <span style={{ color: C.labelColor, fontSize: 13 }}>%</span>
                </div>
              </div>

              {/* On Loss */}
              <div style={S.sectionBox}>
                <span style={S.lbl}>On Loss</span>
                <div
                  style={{
                    display: "flex",
                    gap: 5,
                    alignItems: "center",
                    flexWrap: "wrap" as const,
                    width: "100%",
                    boxSizing: "border-box" as const,
                  }}
                >
                  <button
                    style={{
                      ...S.modeBtn(auto.onLossMode === "reset"),
                    }}
                    disabled={autoRunning}
                    onClick={() =>
                      onAutoSettingsChange({ onLossMode: "reset" })
                    }
                  >
                    Reset
                  </button>
                  <button
                    style={{
                      ...S.modeBtn(auto.onLossMode === "increase"),
                    }}
                    disabled={autoRunning}
                    onClick={() =>
                      onAutoSettingsChange({ onLossMode: "increase" })
                    }
                  >
                    Increase
                  </button>
                  <span style={{ color: C.labelColor, fontSize: 13 }}>by</span>
                  {editingField === "lossInc" ? (
                    <input
                      ref={editInputCallbackRef}
                      type="text"
                      inputMode="decimal"
                      defaultValue={
                        auto.lossInc === 0 ? "" : String(auto.lossInc)
                      }
                      placeholder="0"
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      style={{
                        ...S.smallInput,
                        width: 70,
                        border: `1.5px solid ${C.gold}`,
                        padding: "8px 10px",
                        fontSize: 14,
                        userSelect: "text" as const,
                        WebkitUserSelect: "text" as const,
                        touchAction: "manipulation" as const,
                      }}
                      onBlur={(e) => {
                        const raw = e.target.value;
                        const dotIdx = raw.indexOf(".");
                        const trimmed =
                          dotIdx !== -1 ? raw.slice(0, dotIdx + 3) : raw;
                        const parsed = parseFloat(trimmed);
                        const clamped = isNaN(parsed)
                          ? 0
                          : Math.min(Math.max(0, parsed), 1000);
                        onAutoSettingsChange({
                          lossInc: parseFloat(clamped.toFixed(2)),
                        });
                        setEditingField(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          (e.target as HTMLInputElement).blur();
                        if (["e", "E", "-", "+"].includes(e.key))
                          e.preventDefault();
                      }}
                      onInput={(e) => {
                        const el = e.target as HTMLInputElement;
                        el.value = el.value.replace(/[^0-9.]/g, "");
                        const firstDot = el.value.indexOf(".");
                        if (firstDot !== -1) el.value = el.value.slice(0, firstDot + 1) + el.value.slice(firstDot + 1).replace(/\./g, "");
                        const dotIdx = el.value.indexOf(".");
                        if (dotIdx !== -1 && el.value.length - dotIdx - 1 > 2) {
                          el.value = el.value.slice(0, dotIdx + 3);
                        }
                        if (parseFloat(el.value) > 999.99) {
                          el.value = "999.99";
                        }
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        ...S.smallInput,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        minWidth: 50,
                        minHeight: 32,
                        cursor:
                          autoRunning || auto.onLossMode === "reset"
                            ? "default"
                            : "pointer",
                        opacity:
                          autoRunning || auto.onLossMode === "reset" ? 0.35 : 1,
                        borderBottom: undefined,
                      }}
                      onTouchEnd={(e) => {
                        if (!autoRunning && auto.onLossMode !== "reset") {
                          e.preventDefault();
                          setEditingField("lossInc");
                        }
                      }}
                      onClick={() => {
                        if (!autoRunning && auto.onLossMode !== "reset") {
                          setEditingField("lossInc");
                        }
                      }}
                    >
                      {auto.lossInc === 0 ? "0" : auto.lossInc}
                    </span>
                  )}
                  <span style={{ color: C.labelColor, fontSize: 13 }}>%</span>
                </div>
              </div>

              {/* Stop conditions */}
              <div
                style={{
                  display: "flex",
                  gap: 7,
                  width: "100%",
                  boxSizing: "border-box",
                }}
              >
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  <span style={S.lbl}>Stop Profit ({useSessionStore.getState().currencySign})</span>
                  <div
                    style={{
                      ...S.inputBox(),
                      height: 38,
                      cursor: autoRunning ? "default" : "pointer",
                    }}
                    onTouchEnd={(e) => {
                      if (!autoRunning && editingField !== "stopProfit") {
                        e.preventDefault();
                        setEditingField("stopProfit");
                      }
                    }}
                    onClick={() => {
                      if (!autoRunning && editingField !== "stopProfit") {
                        setEditingField("stopProfit");
                      }
                    }}
                  >
                    {editingField === "stopProfit" ? (
                      <input
                        ref={editInputCallbackRef}
                        type="text"
                        inputMode="decimal"
                        defaultValue={
                          auto.stopProfit === 0 ? "" : String(auto.stopProfit)
                        }
                        placeholder="0"
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        style={{
                          ...S.input,
                          fontSize: 14,
                          userSelect: "text" as const,
                          WebkitUserSelect: "text" as const,
                          touchAction: "manipulation" as const,
                        }}
                        onBlur={(e) => {
                          const raw = e.target.value;
                          const dotIdx = raw.indexOf(".");
                          const trimmed =
                            dotIdx !== -1 ? raw.slice(0, dotIdx + 3) : raw;
                          const parsed = parseFloat(trimmed);
                          const clamped = isNaN(parsed)
                            ? 0
                            : Math.min(Math.max(0, parsed), 999999.99);
                          onAutoSettingsChange({
                            stopProfit: parseFloat(clamped.toFixed(2)),
                          });
                          setEditingField(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter")
                            (e.target as HTMLInputElement).blur();
                          if (["e", "E", "-", "+"].includes(e.key))
                            e.preventDefault();
                        }}
                        onInput={(e) => {
                          const el = e.target as HTMLInputElement;
                          el.value = el.value.replace(/[^0-9.]/g, "");
                          const firstDot = el.value.indexOf(".");
                          if (firstDot !== -1) el.value = el.value.slice(0, firstDot + 1) + el.value.slice(firstDot + 1).replace(/\./g, "");
                          const dotIdx = el.value.indexOf(".");
                          if (
                            dotIdx !== -1 &&
                            el.value.length - dotIdx - 1 > 2
                          ) {
                            el.value = el.value.slice(0, dotIdx + 3);
                          }
                          if (parseFloat(el.value) > 999999.99) {
                            el.value = "999999.99";
                          }
                        }}
                      />
                    ) : (
                      <span
                        style={{
                          flex: 1,
                          fontSize: 13,
                          fontFamily: "'Poppins', sans-serif",
                          fontWeight: 600,
                          color:
                            auto.stopProfit === 0 ? C.textDim : C.textPrimary,
                          cursor: autoRunning ? "default" : "pointer",
                          paddingBottom: 1,
                          userSelect: "none",
                        }}
                      >
                        {auto.stopProfit === 0
                          ? "Tap to set"
                          : `${useSessionStore.getState().currencySign}${auto.stopProfit}`}
                      </span>
                    )}
                  </div>
                </div>
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  <span style={S.lbl}>Stop Loss ({useSessionStore.getState().currencySign})</span>
                  <div
                    style={{
                      ...S.inputBox(),
                      height: 38,
                      cursor: autoRunning ? "default" : "pointer",
                    }}
                    onTouchEnd={(e) => {
                      if (!autoRunning && editingField !== "stopLoss") {
                        e.preventDefault();
                        setEditingField("stopLoss");
                      }
                    }}
                    onClick={() => {
                      if (!autoRunning && editingField !== "stopLoss") {
                        setEditingField("stopLoss");
                      }
                    }}
                  >
                    {editingField === "stopLoss" ? (
                      <input
                        ref={editInputCallbackRef}
                        type="text"
                        inputMode="decimal"
                        defaultValue={
                          auto.stopLoss === 0 ? "" : String(auto.stopLoss)
                        }
                        placeholder="0"
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        style={{
                          ...S.input,
                          fontSize: 14,
                          userSelect: "text" as const,
                          WebkitUserSelect: "text" as const,
                          touchAction: "manipulation" as const,
                        }}
                        onBlur={(e) => {
                          const raw = e.target.value;
                          const dotIdx = raw.indexOf(".");
                          const trimmed =
                            dotIdx !== -1 ? raw.slice(0, dotIdx + 3) : raw;
                          const parsed = parseFloat(trimmed);
                          const clamped = isNaN(parsed)
                            ? 0
                            : Math.min(Math.max(0, parsed), 999999.99);
                          onAutoSettingsChange({
                            stopLoss: parseFloat(clamped.toFixed(2)),
                          });
                          setEditingField(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter")
                            (e.target as HTMLInputElement).blur();
                          if (["e", "E", "-", "+"].includes(e.key))
                            e.preventDefault();
                        }}
                        onInput={(e) => {
                          const el = e.target as HTMLInputElement;
                          el.value = el.value.replace(/[^0-9.]/g, "");
                          const firstDot = el.value.indexOf(".");
                          if (firstDot !== -1) el.value = el.value.slice(0, firstDot + 1) + el.value.slice(firstDot + 1).replace(/\./g, "");
                          const dotIdx = el.value.indexOf(".");
                          if (
                            dotIdx !== -1 &&
                            el.value.length - dotIdx - 1 > 2
                          ) {
                            el.value = el.value.slice(0, dotIdx + 3);
                          }
                          if (parseFloat(el.value) > 999999.99) {
                            el.value = "999999.99";
                          }
                        }}
                      />
                    ) : (
                      <span
                        style={{
                          flex: 1,
                          fontSize: 13,
                          fontFamily: "'Poppins', sans-serif",
                          fontWeight: 600,
                          color:
                            auto.stopLoss === 0 ? C.textDim : C.textPrimary,
                          cursor: autoRunning ? "default" : "pointer",
                          paddingBottom: 1,
                          userSelect: "none",
                        }}
                      >
                        {auto.stopLoss === 0
                          ? "Tap to set"
                          : `${useSessionStore.getState().currencySign}${auto.stopLoss}`}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stop condition warning */}
          {!autoRunning && !auto.autoAdvanced && auto.autoCount === 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ color: "#c8a44a", fontSize: 11 }}>⚠</span>
              <span
                style={{
                  color: "#c8a44a",
                  fontSize: 11,
                  fontFamily: "'Poppins', sans-serif",
                  fontWeight: 600,
                }}
              >
                No stop condition set — will run infinitely.
              </span>
            </div>
          )}

          {/* Pattern indicator */}
          {/* Pattern indicator — hidden for now
          {(() => {
            const selectedRows = autoPattern.filter((c) => c !== null).length;
            if (selectedRows > 0) {
              return (
                <div style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  background: "rgba(124,58,237,0.12)", borderRadius: 8, padding: "8px 12px",
                  marginBottom: 8, border: "1px solid rgba(124,58,237,0.3)",
                }}>
                  <span style={{ color: "#b366ff", fontSize: 12, fontFamily: "'Poppins', sans-serif", fontWeight: 700 }}>
                    Pattern: {selectedRows} row{selectedRows > 1 ? "s" : ""} selected
                  </span>
                  <button
                    onClick={() => { clearAutoPattern(); onPatternClear?.(); }}
                    disabled={autoRunning}
                    style={{
                      background: "rgba(124,58,237,0.2)", border: "1px solid rgba(124,58,237,0.4)",
                      borderRadius: 6, color: "#b366ff", fontSize: 11, fontFamily: "'Poppins', sans-serif",
                      fontWeight: 700, padding: "3px 10px", cursor: autoRunning ? "not-allowed" : "pointer",
                    }}
                  >
                    Clear
                  </button>
                </div>
              );
            }
            return (
              <div style={{
                color: "#4a5568", fontSize: 11, fontFamily: "'Poppins', sans-serif", fontWeight: 600,
                textAlign: "center", marginBottom: 8, padding: "4px 0",
              }}>
                Click tiles on the grid to set a pattern (bottom to top)
              </div>
            );
          })()}
          */}

          {/* Start / Stop */}
          <button
            style={{
              width: "100%",
              border: "none",
              borderRadius: 11,
              fontFamily: "'Poppins', sans-serif",
              fontSize: 14,
              fontWeight: 900,
              padding: 13,
              cursor:
                (playing && !autoRunning) ||
                (!autoRunning &&
                  (auto.autoBet < MIN_BET ||
                    bet < MIN_BET ||
                    autoBetExceedsBalance ||
                    autoBetInvalid ||
                    !autoPattern.some((c) => c !== null)))
                  ? "not-allowed"
                  : "pointer",
              letterSpacing: 0.8,
              marginTop: 2,
              background: autoRunning
                ? "linear-gradient(135deg, #7a1414, #4a0a0a)"
                : playing
                  ? "#161e06"
                  : `linear-gradient(135deg, #3acc00, ${C.accent})`,
              color: autoRunning
                ? "#ffaaaa"
                : playing
                  ? "#2a3208"
                  : C.accentDark,
              boxShadow: autoRunning
                ? "0 3px 14px rgba(160,20,0,.3)"
                : playing
                  ? "none"
                  : "0 3px 18px rgba(200,216,0,.28)",
              opacity:
                (playing && !autoRunning) ||
                (!autoRunning &&
                  (auto.autoBet < MIN_BET ||
                    bet < MIN_BET ||
                    autoBetExceedsBalance ||
                    autoBetInvalid ||
                    !autoPattern.some((c) => c !== null)))
                  ? 0.5
                  : 1,
            }}
            disabled={
              (playing && !autoRunning) ||
              (!autoRunning &&
                (auto.autoBet < MIN_BET ||
                  bet < MIN_BET ||
                  autoBetExceedsBalance ||
                  autoBetInvalid ||
                  !autoPattern.some((c) => c !== null)))
            }
            onClick={() => {
              if (autoStopRequested) return;
              if (
                !autoRunning &&
                (auto.autoBet < MIN_BET ||
                  bet < MIN_BET ||
                  autoBetExceedsBalance ||
                  autoBetInvalid ||
                  !autoPattern.some((c) => c !== null))
              )
                return;
              onAutoToggle();
            }}
            title={
              playing && !autoRunning
                ? "Finish the current manual round first"
                : !autoRunning && !autoPattern.some((c) => c !== null)
                  ? "Select a pattern on the grid to start autoplay"
                  : !autoRunning && auto.autoBet < MIN_BET
                    ? "Enter a valid bet amount to start autoplay"
                    : autoRunning
                      ? "Stops after current round resolves"
                      : undefined
            }
          >
            {autoRunning
              ? autoStopRequested
                ? "⏳ Stopping..."
                : "⏹ Stop Autobet"
              : "▶ Start Autobet"}
          </button>

          {/* Session Profit — commented out for later use
          {autoRunning && (
            <div style={S.balRow}>
              <span style={{ ...S.balLbl, color: "#3a6a8a" }}>
                Session Profit
              </span>
              <span
                style={{
                  ...S.balVal,
                  color: autoTotalProfit >= 0 ? C.green : C.red,
                }}
              >
                {autoTotalProfit >= 0 ? "+" : ""}
                {fmt(autoTotalProfit)}
              </span>
            </div>
          )}
          */}

          {/* Live rounds indicator */}
          {autoRunning && (
            <div
              style={{
                background: C.surface,
                borderRadius: 8,
                padding: "7px 12px",
                border: `1px solid rgba(200,164,74,0.18)`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={S.balLbl}>Rounds Left</span>
              <span style={{ fontSize: 15, fontWeight: 700, color: C.gold }}>
                {isInfinite ? "∞" : autoCount}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default LeftPanel;
