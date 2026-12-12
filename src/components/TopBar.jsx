import React from 'react';
import { MAX_INK, SEEDS_TO_WIN } from '../data/items.js';
import { useGame } from '../state/GameContext.jsx';

export function TopBar() {
  const { ui, dispatch, setWorldName, handleMuteToggle } = useGame();
  const isPlay = ui.mode === 'play';
  const inkPercent = Math.max(0, Math.min(100, (ui.inkLeft / MAX_INK) * 100));

  return (
    <header className="top-bar">
      <div className="brand-group">
        <h1 className="brand-title">INKWELL</h1>
        <input
          type="text"
          className="world-name-input"
          aria-label="World name"
          value={ui.worldName}
          disabled={isPlay}
          maxLength={32}
          onChange={(e) => setWorldName(e.target.value)}
        />
      </div>

      <div className="status-group">
        <div
          key={ui.shakeTick}
          className={`ink-meter-wrap ${ui.shakeTick > 0 ? 'shake-meter' : ''}`}
        >
          <span className="ink-label">Ink</span>
          <div className="ink-bar" aria-label={`Ink ${ui.inkLeft} of ${MAX_INK}`}>
            <div className="ink-fill" style={{ width: `${inkPercent}%` }} />
          </div>
          <span className="mono-num ink-count">
            {ui.inkLeft}/{MAX_INK}
          </span>
        </div>

        {isPlay && (
          <>
            <div className={`hud-pill ${ui.timeLeft <= 15 ? 'hud-pill-danger' : ''}`}>
              Time {ui.timeLeft.toFixed(1)}s
            </div>
            <div className="hud-pill">
              Seeds {ui.seedsCollected}/{SEEDS_TO_WIN}
            </div>
          </>
        )}

        <div className="top-actions">
          {isPlay && (
            <button
              type="button"
              className="btn"
              onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}
            >
              {ui.paused ? 'Resume' : 'Pause'}
            </button>
          )}
          <button type="button" className="btn" onClick={handleMuteToggle}>
            {ui.muted ? 'Sound: Off' : 'Sound: On'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => dispatch({ type: 'SET_TUTORIAL', show: true, step: 0 })}
          >
            Guide
          </button>
        </div>
      </div>
    </header>
  );
}
