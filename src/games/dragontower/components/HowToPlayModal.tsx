const BASE = import.meta.env.BASE_URL;

interface Props {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<Props> = ({ onClose }) => (
  <div className="grm-overlay" onClick={onClose}>
    <div className="grm-panel htp-panel" onClick={(e) => e.stopPropagation()}>
      {/* Header */}
      <div className="grm-header">
        <img src={`${BASE}assets/Info.png`} alt="" className="grm-header-icon" />
        <span className="grm-title">How to play?</span>
        <button className="grm-close" onClick={onClose}>✕</button>
      </div>

      {/* Game name pill — centered */}
      <div className="grm-tab-row">
        <span className="grm-tab">DRAGON TOWER</span>
      </div>

      {/* Scrollable content */}
      <div className="htp-content">
        {/* Hero title */}
        <h2 className="htp-hero">Can You Find the Dragon's Eggs and Claim Fiery Rewards?</h2>

        {/* Intro */}
        <p className="htp-para">
          Dragon Tower is a fast-paced, risk-versus-reward game that challenges you to make the right choices as you climb the tower. Every correct selection increases your potential payout, but one wrong move will end the round and forfeit your current winnings.
        </p>

        {/* What is Dragon Tower? */}
        <h3 className="htp-section">What is Dragon Tower?</h3>
        <p className="htp-para">
          Dragon Tower is a game where you guess which tile hides a dragon egg in order to climb higher up the tower and increase your payout multiplier.
        </p>
        <p className="htp-para">
          Each correct guess advances you to the next level, where higher multipliers and greater rewards await. You may choose to Cash Out after any successful level to secure your winnings or continue climbing for the chance to earn even larger rewards. However, selecting an incorrect tile will immediately end the round and forfeit any winnings accumulated during that game.
        </p>
        <p className="htp-para">
          Dragon Tower uses a certified Random Number Generator (RNG), ensuring that every round is fair, random, and independent.
        </p>

        {/* Basics & Game Overview */}
        <h3 className="htp-section">Basics & Game Overview</h3>
        <p className="htp-para">
          Playing Dragon Tower is simple—you progress through multiple levels by selecting the correct tile containing a dragon egg.
        </p>
        <p className="htp-para">
          Each successful selection awards a higher multiplier and advances you to the next level. As you climb higher, your potential payout continues to increase.
        </p>
        <p className="htp-para">
          At any successful stage, you may choose to Cash Out and collect your current winnings instead of risking the next level.
        </p>

        {/* Dragon Tower Game Mechanics */}
        <h3 className="htp-section">Dragon Tower Game Mechanics</h3>
        <p className="htp-para">
          The objective of Dragon Tower is to correctly identify the tile containing a dragon egg on each level.
        </p>
        <p className="htp-para">
          The number of dragon eggs available on each row depends on the selected Difficulty Level. Lower difficulty levels provide more safe choices, while higher difficulty levels increase the challenge by reducing the number of dragon eggs and offering larger potential rewards.
        </p>
        <p className="htp-para">
          Each successful selection increases your payout multiplier until you either Cash Out or make an incorrect selection.
        </p>

        {/* Advanced Features */}
        <h3 className="htp-section">Advanced Features</h3>
        <p className="htp-para">
          Dragon Tower includes several gameplay customization options to enhance the player experience:
        </p>
        <ul className="htp-list">
          <li><span className="htp-feature-name">Difficulty Selection</span> – Adjust the game difficulty to increase or decrease the challenge and potential rewards.</li>
          <li><span className="htp-feature-name">Auto Play</span> – Automatically plays consecutive rounds using your configured settings.</li>
          <li><span className="htp-feature-name">Maximum Bet</span> – Allows players to set a maximum wager limit for Auto Play sessions.</li>
          <li><span className="htp-feature-name">Fast Mode</span> – Speeds up gameplay animations for a faster gaming experience.</li>
          <li><span className="htp-feature-name">Game Animations</span> – Enables or disables gameplay animations.</li>
          <li><span className="htp-feature-name">Game Sound</span> – Allows players to enable or disable in-game audio and adjust the sound volume.</li>
        </ul>

        {/* RTP & Max Wins */}
        <h3 className="htp-section">Return to Player (RTP) & Max Wins</h3>
        <p className="htp-para">
          Dragon Tower has a theoretical Return to Player (RTP) of 97%, equivalent to a 3% house edge.
        </p>
        <p className="htp-para">
          Your total winnings depend on the payout multipliers accumulated while climbing the tower, the selected difficulty level, and the point at which you decide to Cash Out. Higher levels offer greater potential rewards but also carry increased risk.
        </p>

        {/* Responsible Gaming */}
        <h3 className="htp-section">Responsible Gaming</h3>
        <p className="htp-para">
          Dragon Tower is a game of chance. While strategy may influence when you choose to Cash Out, every tile selection is determined independently by the game's certified Random Number Generator (RNG).
        </p>
        <p className="htp-para htp-para--last">
          Always play responsibly and only wager amounts that you are comfortable losing.
        </p>
      </div>
    </div>
  </div>
);
