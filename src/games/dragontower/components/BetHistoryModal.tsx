import { useState, useEffect } from "react";
import { fetchHistory } from "../../../services/dragonTowerApi";
import { useSessionStore } from "../../../store/useSessionStore";
import { GameResultModal } from "./GameResultModal";

const BASE = import.meta.env.BASE_URL;

export interface HistoryEntry {
  drawId: number;
  result: string;
  provablyFair: {
    serverSeed: string;
    clientSeed: string;
  };
  date: string;
  sessionId: string;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr.replace(" ", "T"));
  return d.toLocaleString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
}

interface Props {
  onClose: () => void;
}

export const BetHistoryModal: React.FC<Props> = ({ onClose }) => {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<HistoryEntry | null>(null);

  useEffect(() => {
    const token = useSessionStore.getState().gameToken;
    if (!token) { setLoading(false); setError("No session token."); return; }
    fetchHistory(token)
      .then((json) => {
        const data: HistoryEntry[] = json?.ResponseData?.data ?? json?.data ?? [];
        setEntries([...data].reverse());
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="grm-overlay" onClick={onClose}>
        <div className="grm-panel bh-panel" onClick={(e) => e.stopPropagation()}>
          {/* Header */}
          <div className="grm-header">
            <img src={`${BASE}assets/history.png`} alt="" className="grm-header-icon" />
            <span className="grm-title">Bet History</span>
            <button className="grm-close" onClick={onClose}>✕</button>
          </div>

          {/* Column headers */}
          <div className="bh-col-row">
            <span className="bh-col-time">Time</span>
            <span className="bh-col-mult">Multiplier</span>
            <span className="bh-col-det">Details</span>
          </div>

          {/* Rows */}
          <div className="bh-list">
            {loading && <p className="bh-status">Loading...</p>}
            {error && <p className="bh-status bh-status--err">{error}</p>}
            {!loading && !error && entries.length === 0 && (
              <p className="bh-status">No history found.</p>
            )}
            {entries.map((entry, i) => {
              const win = parseFloat(entry.result) > 0;
              const mult = win ? parseFloat(entry.result).toFixed(2) : "0.00";
              return (
                <div key={entry.drawId} className={`bh-row${i % 2 === 0 ? " bh-row--alt" : ""}`}>
                  <span className="bh-cell-time">{formatDate(entry.date)}</span>
                  <span className={`bh-cell-mult${win ? " bh-cell-mult--win" : " bh-cell-mult--loss"}`}>
                    {mult}×
                  </span>
                  <button className="bh-view-btn" onClick={() => setSelected(entry)}>View</button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {selected && (
        <GameResultModal entry={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
};
