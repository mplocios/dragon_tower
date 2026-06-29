const BASE = import.meta.env.BASE_URL;

const RULES = [
  "Choose your preferred Bet Amount.",
  "Select your desired Difficulty Level.",
  "Click Place Bet to start the game.",
  "Select one tile from the first row.",
  "If the selected tile contains a dragon egg, you advance to the next level and receive a higher payout multiplier.",
  "Continue selecting the correct tiles to climb the tower.",
  "You may Cash Out after any successful level to secure your winnings.",
  "If you select a tile without a dragon egg, the round immediately ends and your current winnings are lost.",
];

interface Props {
  onClose: () => void;
}

export const GameRulesModal: React.FC<Props> = ({ onClose }) => (
  <div className="grm-overlay" onClick={onClose}>
    <div className="grm-panel" onClick={(e) => e.stopPropagation()}>
      {/* Header */}
      <div className="grm-header">
        <img src={`${BASE}assets/gameinfo.png`} alt="" className="grm-header-icon" />
        <span className="grm-title">Game rules</span>
        <button className="grm-close" onClick={onClose}>✕</button>
      </div>

      {/* Rules tab — centered */}
      <div className="grm-tab-row">
        <span className="grm-tab">Rules</span>
      </div>

      {/* Numbered list */}
      <ul className="grm-list">
        {RULES.map((rule, i) => (
          <li key={i} className="grm-list-item">
            <span className="grm-num">{i + 1}.</span>
            <span className="grm-text">{rule}</span>
          </li>
        ))}
      </ul>

      {/* Footer note */}
      <p className="grm-footer">
        You can also use the Auto Play feature to automatically play consecutive rounds based on your configured settings.
      </p>
    </div>
  </div>
);
