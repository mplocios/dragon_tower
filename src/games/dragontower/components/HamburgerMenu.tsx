import { useRef, useEffect } from "react";
import { useGameStore } from "../store/useGameStore";

const BASE = import.meta.env.BASE_URL;

interface Props {
  open: boolean;
  onClose: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onPlayNormalBg: () => void;
  onStopNormalBg: () => void;
  onShowGameRules: () => void;
  onShowHowToPlay: () => void;
  onShowHistory: () => void;
}

const Toggle: React.FC<{ checked: boolean; onChange: () => void }> = ({ checked, onChange }) => (
  <label className="sp-toggle">
    <input type="checkbox" checked={checked} onChange={onChange} />
    <span className="sp-slider" />
  </label>
);

const Icon: React.FC<{ src: string }> = ({ src }) => (
  <span className="hm-icon">
    <img src={src} alt="" width="20" height="20" />
  </span>
);

export const HamburgerMenu: React.FC<Props> = ({
  open,
  onClose,
  isFullscreen,
  onToggleFullscreen,
  onPlayNormalBg,
  onStopNormalBg,
  onShowGameRules,
  onShowHowToPlay,
  onShowHistory,
}) => {
  const volume = useGameStore((s) => s.volume);
  const musicEnabled = useGameStore((s) => s.musicEnabled);
  const fastMode = useGameStore((s) => s.fastMode);
  const lastVolumeRef = useRef(volume > 0 ? volume : 80);

  useEffect(() => {
    if (volume > 0) lastVolumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    if (musicEnabled) {
      onPlayNormalBg();
    } else {
      onStopNormalBg();
    }
  }, [musicEnabled]); // eslint-disable-line

  const soundOn = volume > 0;

  const toggleSound = () => {
    if (soundOn) {
      lastVolumeRef.current = volume;
      useGameStore.getState().setVolume(0);
    } else {
      useGameStore.getState().setVolume(lastVolumeRef.current || 80);
    }
  };

  return (
    <>
      {open && <div className="hm-backdrop" onClick={onClose} />}
      <div className={`hm-panel${open ? " hm-panel-open" : ""}`}>
        {/* Play in Full screen */}
        <button className="hm-item" onClick={() => { onToggleFullscreen(); onClose(); }}>
          <Icon src={`${BASE}assets/fullscreen2.png`} />
          <span className="hm-label">{isFullscreen ? "Exit Full screen" : "Play in Full screen"}</span>
        </button>

        <div className="hm-divider" />

        {/* Sound */}
        <div className="hm-item">
          <Icon src={`${BASE}assets/volume.png`} />
          <span className="hm-label">Sound</span>
          <Toggle checked={soundOn} onChange={toggleSound} />
        </div>

        {/* Music */}
        <div className="hm-item">
          <Icon src={`${BASE}assets/music.png`} />
          <span className="hm-label">Music</span>
          <Toggle
            checked={musicEnabled}
            onChange={() => useGameStore.getState().setMusicEnabled(!musicEnabled)}
          />
        </div>

        {/* Fast Mode */}
        <div className="hm-item">
          <Icon src={`${BASE}assets/animation.png`} />
          <span className="hm-label">Fast Mode</span>
          <Toggle
            checked={fastMode}
            onChange={() => useGameStore.getState().setFastMode(!fastMode)}
          />
        </div>

        <div className="hm-divider" />

        {/* Game rules */}
        <button className="hm-item" onClick={() => { onShowGameRules(); onClose(); }}>
          <Icon src={`${BASE}assets/gameinfo.png`} />
          <span className="hm-label">Game rules</span>
        </button>

        {/* My bet history */}
        <button className="hm-item" onClick={() => { onShowHistory(); onClose(); }}>
          <Icon src={`${BASE}assets/history.png`} />
          <span className="hm-label">My bet history</span>
        </button>

        <div className="hm-divider" />

        {/* How to play? */}
        <button className="hm-item" onClick={() => { onShowHowToPlay(); onClose(); }}>
          <Icon src={`${BASE}assets/Info.png`} />
          <span className="hm-label">How to play?</span>
        </button>
      </div>
    </>
  );
};
