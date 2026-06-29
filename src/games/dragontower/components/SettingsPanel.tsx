import React, { useState, useEffect } from "react";
import { Difficulty } from "../types";
import { useGameStore } from "../store/useGameStore";
import { MIN_BET, MAX_BET as CONST_MAX_BET } from "../constants";

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
  onDiffChange: (v: Difficulty) => void;
}

const DIFF_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: "Easy", label: "Easy" },
  { value: "Medium", label: "Normal" },
  { value: "Hard", label: "Hard" },
  { value: "Expert", label: "Expert" },
  { value: "Master", label: "Master" },
];

const SettingsPanel: React.FC<SettingsPanelProps> = ({ open, onClose, onDiffChange }) => {
  const gstate = useGameStore((s) => s.gstate);
  const autoRunning = useGameStore((s) => s.autoRunning);
  const isLocked = autoRunning || gstate === "playing";

  const [localAutoPlay, setLocalAutoPlay] = useState(false);
  const [localAutoCount, setLocalAutoCount] = useState(0);
  const [localAutoCountRaw, setLocalAutoCountRaw] = useState('0');
  const [localAdvanced, setLocalAdvanced] = useState(false);
  const [localOnWin, setLocalOnWin] = useState<'reset'|'increase'>('reset');
  const [localWinInc, setLocalWinInc] = useState(0);
  const [localWinIncRaw, setLocalWinIncRaw] = useState('0');
  const [localOnLoss, setLocalOnLoss] = useState<'reset'|'increase'>('reset');
  const [localLossInc, setLocalLossInc] = useState(0);
  const [localLossIncRaw, setLocalLossIncRaw] = useState('0');
  const [localStopProfit, setLocalStopProfit] = useState(0);
  const [localStopProfitRaw, setLocalStopProfitRaw] = useState('');
  const [localStopLoss, setLocalStopLoss] = useState(0);
  const [localStopLossRaw, setLocalStopLossRaw] = useState('');
  const [localMaxBet, setLocalMaxBet] = useState(false);
  const [localMaxBetValue, setLocalMaxBetValue] = useState(CONST_MAX_BET);
  const [localMaxBetRaw, setLocalMaxBetRaw] = useState(String(CONST_MAX_BET));
  const [localDiff, setLocalDiff] = useState<Difficulty>("Medium");
  const [localSound, setLocalSound] = useState(true);
  const [localVolume, setLocalVolume] = useState(100);
  const [localAnimations, setLocalAnimations] = useState(true);
  const [localFastMode, setLocalFastMode] = useState(false);

  const syncFromStore = () => {
    const s = useGameStore.getState();
    setLocalAutoPlay(s.instantBet);
    setLocalAutoCount(s.auto.autoCount);
    setLocalAutoCountRaw(String(s.auto.autoCount));
    setLocalAdvanced(s.auto.autoAdvanced);
    setLocalOnWin(s.auto.onWinMode as 'reset'|'increase');
    setLocalWinInc(s.auto.winInc);
    setLocalWinIncRaw(String(s.auto.winInc));
    setLocalOnLoss(s.auto.onLossMode as 'reset'|'increase');
    setLocalLossInc(s.auto.lossInc);
    setLocalLossIncRaw(String(s.auto.lossInc));
    setLocalStopProfit(s.auto.stopProfit);
    setLocalStopProfitRaw(s.auto.stopProfit > 0 ? String(s.auto.stopProfit) : '');
    setLocalStopLoss(s.auto.stopLoss);
    setLocalStopLossRaw(s.auto.stopLoss > 0 ? String(s.auto.stopLoss) : '');
    const serverMax = s.maxBet ?? CONST_MAX_BET;
    setLocalMaxBet(s.showMaxBtn);
    const savedMaxBetVal = s.userMaxBet > 0 ? s.userMaxBet : serverMax;
    setLocalMaxBetValue(savedMaxBetVal);
    setLocalMaxBetRaw(savedMaxBetVal.toFixed(2));
    setLocalDiff(s.diff);
    setLocalSound(s.volume > 0);
    setLocalVolume(s.volume > 0 ? s.volume : 100);
    setLocalAnimations(s.animations);
    setLocalFastMode(s.fastMode);
  };

  // Sync on every open/close — opening loads from store, closing discards unsaved edits
  useEffect(() => {
    syncFromStore();
  }, [open]);

  const handleApply = () => {
    const store = useGameStore.getState();
    store.setInstantBet(localAutoPlay);
    store.setAuto({
      autoCount: localAutoCount,
      autoAdvanced: localAdvanced,
      autoBet: localMaxBet ? localMaxBetValue : store.bet,
      onWinMode: localOnWin,
      winInc: localWinInc,
      onLossMode: localOnLoss,
      lossInc: localLossInc,
      stopProfit: localStopProfit,
      stopLoss: localStopLoss,
    });
    store.setAutoCount(localAutoCount);
    store.setShowMaxBtn(localMaxBet);
    store.setUserMaxBet(localMaxBet && localMaxBetValue > 0 ? parseFloat(localMaxBetValue.toFixed(2)) : 0);
    if (localMaxBet && localMaxBetValue > 0) {
      store.setBet(parseFloat(localMaxBetValue.toFixed(2)));
    }
    if (localDiff !== store.diff) {
      onDiffChange(localDiff);
    }
    const finalVol = localSound ? localVolume : 0;
    store.setVolume(finalVol);
    store.setAnimations(localAnimations);
    store.setFastMode(localFastMode);
    onClose();
  };

  return (
    <>
      <div className={`sp-overlay-dim ${open ? "sp-dim-active" : ""}`} onClick={onClose} />
      <div className={`sp-panel ${open ? "sp-open" : ""}`}>
        <div className="sp-panel-inner">
        <div className="sp-header">
          <span className="sp-title">SETTINGS</span>
          <button className="sp-close" onClick={onClose}>&times;</button>
        </div>

        <div className="sp-body">
        <div className="sp-section-label">BET SETTINGS</div>

        {/* Auto Play */}
        <div className="sp-row">
          <span className="sp-row-label">Auto Play</span>
          <label className="sp-toggle">
            <input
              type="checkbox"
              checked={localAutoPlay}
              onChange={(e) => {
                if (isLocked) return;
                setLocalAutoPlay(e.target.checked);
              }}
            />
            <span className="sp-slider" />
          </label>
        </div>

        {localAutoPlay && (
          <>
            <div className="sp-input-group">
              <span className="sp-input-label">Number of Bets (0 = infinite)</span>
              <input
                className="sp-input"
                type="text"
                inputMode="numeric"
                value={localAutoCountRaw}
                onChange={(e) => {
                  if (isLocked) return;
                  const raw = e.target.value.replace(/[^0-9]/g, '');
                  setLocalAutoCountRaw(raw);
                  setLocalAutoCount(raw === '' ? 0 : parseInt(raw));
                }}
                onBlur={() => setLocalAutoCountRaw(String(localAutoCount))}
              />
            </div>

            <div className="sp-row">
              <span className="sp-row-label">Advance Settings</span>
              <label className="sp-toggle">
                <input
                  type="checkbox"
                  checked={localAdvanced}
                  onChange={(e) => {
                    if (isLocked) return;
                    setLocalAdvanced(e.target.checked);
                  }}
                />
                <span className="sp-slider" />
              </label>
            </div>

            {localAdvanced && (
              <div className="sp-advanced-block">
                {/* ON WIN */}
                <div className="sp-adv-section-label">ON WIN</div>
                <div className="sp-adv-row">
                  <button
                    className={`sp-adv-btn ${localOnWin === 'reset' ? 'active' : ''}`}
                    onClick={() => { if (isLocked) return; setLocalOnWin('reset'); }}
                  >Reset</button>
                  <button
                    className={`sp-adv-btn ${localOnWin === 'increase' ? 'active' : ''}`}
                    onClick={() => { if (isLocked) return; setLocalOnWin('increase'); }}
                  >Increase</button>
                  {localOnWin === 'increase' && (
                    <div className="sp-adv-by">
                      <span className="sp-adv-by-label">by</span>
                      <input
                        className="sp-adv-inc-input"
                        type="text"
                        inputMode="decimal"
                        value={localWinIncRaw}
                        onChange={(e) => {
                          if (isLocked) return;
                          const raw = e.target.value.replace(/[^0-9.]/g, '');
                          setLocalWinIncRaw(raw);
                          const n = parseFloat(raw);
                          if (!isNaN(n)) setLocalWinInc(n);
                        }}
                        onBlur={() => setLocalWinIncRaw(String(localWinInc))}
                      />
                      <span className="sp-adv-pct">%</span>
                    </div>
                  )}
                </div>

                {/* ON LOSS */}
                <div className="sp-adv-section-label" style={{ marginTop: 12 }}>ON LOSS</div>
                <div className="sp-adv-row">
                  <button
                    className={`sp-adv-btn ${localOnLoss === 'reset' ? 'active' : ''}`}
                    onClick={() => { if (isLocked) return; setLocalOnLoss('reset'); }}
                  >Reset</button>
                  <button
                    className={`sp-adv-btn ${localOnLoss === 'increase' ? 'active' : ''}`}
                    onClick={() => { if (isLocked) return; setLocalOnLoss('increase'); }}
                  >Increase</button>
                  {localOnLoss === 'increase' && (
                    <div className="sp-adv-by">
                      <span className="sp-adv-by-label">by</span>
                      <input
                        className="sp-adv-inc-input"
                        type="text"
                        inputMode="decimal"
                        value={localLossIncRaw}
                        onChange={(e) => {
                          if (isLocked) return;
                          const raw = e.target.value.replace(/[^0-9.]/g, '');
                          setLocalLossIncRaw(raw);
                          const n = parseFloat(raw);
                          if (!isNaN(n)) setLocalLossInc(n);
                        }}
                        onBlur={() => setLocalLossIncRaw(String(localLossInc))}
                      />
                      <span className="sp-adv-pct">%</span>
                    </div>
                  )}
                </div>

                {/* STOP PROFIT / STOP LOSS */}
                <div className="sp-adv-stop-row">
                  <div className="sp-adv-stop-col">
                    <div className="sp-adv-section-label">STOP PROFIT</div>
                    <div className="sp-adv-stop-input-wrap">
                      <input
                        className="sp-adv-stop-input"
                        type="text"
                        inputMode="decimal"
                        placeholder="Tap to set"
                        value={localStopProfitRaw}
                        onChange={(e) => {
                          if (isLocked) return;
                          const raw = e.target.value.replace(/[^0-9.]/g, '');
                          setLocalStopProfitRaw(raw);
                          const n = parseFloat(raw);
                          setLocalStopProfit(isNaN(n) ? 0 : n);
                        }}
                        onBlur={() => {
                          if (localStopProfit > 0) setLocalStopProfitRaw(String(localStopProfit));
                          else setLocalStopProfitRaw('');
                        }}
                      />
                    </div>
                  </div>
                  <div className="sp-adv-stop-col">
                    <div className="sp-adv-section-label">STOP LOSS</div>
                    <div className="sp-adv-stop-input-wrap">
                      <input
                        className="sp-adv-stop-input"
                        type="text"
                        inputMode="decimal"
                        placeholder="Tap to set"
                        value={localStopLossRaw}
                        onChange={(e) => {
                          if (isLocked) return;
                          const raw = e.target.value.replace(/[^0-9.]/g, '');
                          setLocalStopLossRaw(raw);
                          const n = parseFloat(raw);
                          setLocalStopLoss(isNaN(n) ? 0 : n);
                        }}
                        onBlur={() => {
                          if (localStopLoss > 0) setLocalStopLossRaw(String(localStopLoss));
                          else setLocalStopLossRaw('');
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Max Bet */}
        <div className="sp-row">
          <span className="sp-row-label">Max. Bet</span>
          <label className="sp-toggle">
            <input
              type="checkbox"
              checked={localMaxBet}
              onChange={(e) => {
                if (isLocked) return;
                const on = e.target.checked;
                setLocalMaxBet(on);
                if (on) {
                  const serverMax = useGameStore.getState().maxBet ?? CONST_MAX_BET;
                  const cap = localMaxBetValue > 0 ? localMaxBetValue : serverMax;
                  setLocalMaxBetValue(cap);
                  setLocalMaxBetRaw(cap.toFixed(2));
                }
              }}
            />
            <span className="sp-slider" />
          </label>
        </div>

        {localMaxBet && (
          <div className="sp-input-group">
            <div className="sp-input-coin-wrap">
              <input
                className="sp-input sp-input-coin"
                type="text"
                inputMode="decimal"
                value={localMaxBetRaw}
                onChange={(e) => {
                  if (isLocked) return;
                  const raw = e.target.value.replace(/[^0-9.]/g, '');
                  const serverMax = useGameStore.getState().maxBet ?? CONST_MAX_BET;
                  const n = parseFloat(raw);
                  if (!isNaN(n) && n > serverMax) {
                    const clamped = serverMax.toFixed(2);
                    e.target.value = clamped;
                    setLocalMaxBetRaw(clamped);
                    setLocalMaxBetValue(serverMax);
                    return;
                  }
                  setLocalMaxBetRaw(raw);
                  if (!isNaN(n)) setLocalMaxBetValue(n);
                }}
                onBlur={() => {
                  if (isLocked) return;
                  const serverMax = useGameStore.getState().maxBet ?? CONST_MAX_BET;
                  const raw = localMaxBetRaw.trim();
                  const parsed = parseFloat(raw);
                  const clamped = parseFloat(
                    (!raw || isNaN(parsed) || parsed <= 0)
                      ? serverMax.toFixed(2)
                      : Math.min(Math.max(parsed, MIN_BET), serverMax).toFixed(2)
                  );
                  setLocalMaxBetValue(clamped);
                  setLocalMaxBetRaw(clamped.toFixed(2));
                }}
              />
              <img className="sp-input-coin-icon" src={`${import.meta.env.BASE_URL}assets/dragontower/images/Coins.png`} alt="" />
            </div>
          </div>
        )}

        <div className="sp-divider" />

        <div className="sp-section-label">Difficulty</div>
        <div className="sp-select-wrap">
          <select
            className="sp-select"
            value={localDiff}
            disabled={isLocked}
            onChange={(e) => {
              setLocalDiff(e.target.value as Difficulty);
            }}
          >
            {DIFF_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <span className="sp-select-arrow">&#9662;</span>
        </div>

        <div className="sp-divider" />

        <div className="sp-section-label">GAMEPLAY SETTINGS</div>

        <div className="sp-row">
          <span className="sp-row-label">Game Sound</span>
          <label className="sp-toggle">
            <input
              type="checkbox"
              checked={localSound}
              onChange={(e) => {
                const on = e.target.checked;
                setLocalSound(on);
              }}
            />
            <span className="sp-slider" />
          </label>
        </div>
        {localSound && (
          <div className="sp-slider-group">
            <span className="sp-slider-icon">
              <img src={`${import.meta.env.BASE_URL}assets/valume-icon.png`} alt="" style={{ width: 18, height: 18 }} />
            </span>
            <input
              className="sp-range"
              type="range"
              min={0}
              max={100}
              value={localVolume}
              style={{ background: `linear-gradient(to right, #EAFF00 ${localVolume}%, #192b37 ${localVolume}%)` }}
              onChange={(e) => {
                setLocalVolume(parseInt(e.target.value));
              }}
            />
          </div>
        )}

        <div className="sp-row">
          <span className="sp-row-label">Game Animations</span>
          <label className="sp-toggle">
            <input
              type="checkbox"
              checked={localAnimations}
              onChange={(e) => {
                setLocalAnimations(e.target.checked);
              }}
            />
            <span className="sp-slider" />
          </label>
        </div>

        <div className="sp-row">
          <span className="sp-row-label">Fast Mode</span>
          <label className="sp-toggle">
            <input
              type="checkbox"
              checked={localFastMode}
              onChange={(e) => setLocalFastMode(e.target.checked)}
            />
            <span className="sp-slider" />
          </label>
        </div>

        <div className="sp-spacer" />

        <button className="sp-apply" onClick={handleApply}>Apply Settings</button>
        </div>{/* sp-body */}
        </div>{/* sp-panel-inner */}
      </div>
    </>
  );
};

export default SettingsPanel;
