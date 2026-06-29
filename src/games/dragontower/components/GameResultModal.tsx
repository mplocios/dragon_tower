import { useState } from "react";
import type { HistoryEntry } from "./BetHistoryModal";

const BASE = import.meta.env.BASE_URL;

function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr.replace(" ", "T"));
  return d.toLocaleString("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="gr-field-wrap">
      <span className="gr-field-label">{label}</span>
      <div className="gr-field-row">
        <span className="gr-field-value">{value}</span>
        <button className="gr-copy-btn" onClick={copy} title="Copy">
          {copied ? (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 8l4 4 6-7" stroke="#EAFF00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="5" y="5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M11 5V4a1 1 0 00-1-1H4a1 1 0 00-1 1v6a1 1 0 001 1h1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

function CopyRoundId({ drawId }: { drawId: number }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(String(drawId)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <button className="gr-round-copy" onClick={copy} title="Copy Round ID">
      {copied ? (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path d="M3 8l4 4 6-7" stroke="#EAFF00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <rect x="5" y="5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M11 5V4a1 1 0 00-1-1H4a1 1 0 00-1 1v6a1 1 0 001 1h1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}

interface Props {
  entry: HistoryEntry;
  onClose: () => void;
}

export const GameResultModal: React.FC<Props> = ({ entry, onClose }) => {
  const win = parseFloat(entry.result) > 0;
  const mult = win ? parseFloat(entry.result).toFixed(2) : "0.00";

  return (
    <div className="grm-overlay gr-overlay" onClick={onClose}>
      <div className="grm-panel gr-panel" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="grm-header">
          <img src={`${BASE}assets/history.png`} alt="" className="grm-header-icon" />
          <span className="grm-title">Game Result</span>
          <button className="grm-close" onClick={onClose}>✕</button>
        </div>

        {/* Round ID row */}
        <div className="gr-round-row">
          <div className="gr-round-id-line">
            <span className="gr-round-label">Round ID: </span>
            <span className="gr-round-num">{entry.drawId}</span>
            <CopyRoundId drawId={entry.drawId} />
          </div>
          <div className="gr-round-date">on {formatDateTime(entry.date)}</div>
        </div>

        {/* Result pill */}
        <div className="grm-tab-row">
          <span className="grm-tab">Result</span>
        </div>

        {/* Multiplier */}
        <div className="gr-mult-row">
          <span className={`gr-mult${win ? " gr-mult--win" : " gr-mult--loss"}`}>{mult}×</span>
        </div>

        {/* Seeds */}
        <div className="gr-seeds">
          <CopyField label="Client Seed" value={entry.provablyFair.clientSeed} />
          <CopyField label="Server Seed" value={entry.provablyFair.serverSeed} />
        </div>

        {/* Verify */}
        <div className="gr-verify-row">
          <span className="gr-verify">Verify Game</span>
        </div>
      </div>
    </div>
  );
};
