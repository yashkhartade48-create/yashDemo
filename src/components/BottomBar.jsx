import React from 'react';
import { ITEM_CONFIG, RULE_COST } from '../data/items.js';
import { getLandPackRemainder } from '../engine/rules.js';
import { useGame } from '../state/GameContext.jsx';

export function BottomBar() {
  const {
    ui,
    handleUndo,
    handleClear,
    loadSampleWorld,
    handleBreatheLife,
    handleBackToBuild
  } = useGame();

  const isPlay = ui.mode === 'play';
  const selectedItemObj = ITEM_CONFIG[ui.selectedItem];
  const packRemainder = selectedItemObj
    ? getLandPackRemainder(ui.counts, selectedItemObj.id)
    : 0;

  return (
    <footer className="bottom-bar">
      <div className="selection-readout">
        {ui.buildWarning ? (
          <span className="selection-warn">{ui.buildWarning}</span>
        ) : isPlay ? (
          <span>
            Click canvas to draw a 3-tile emergency platform (4 ink, fades 5s) ·{' '}
            {ui.gravityFlippedTimer > 0
              ? `Gravity inverted: ${ui.gravityFlippedTimer.toFixed(1)}s`
              : 'Collect 3 seeds, then reach the door'}
          </span>
        ) : selectedItemObj && ui.selectedCategory !== 'laws' && ui.selectedCategory !== 'rule' ? (
          <span>
            {selectedItemObj.name} · {selectedItemObj.costLabel}
            {packRemainder > 0 ? ` (${packRemainder} free in pack)` : ''} · Right-click erases
          </span>
        ) : (
          <span>
            Toggle Laws (8 ink each) or configure your Rule Card ({RULE_COST} ink)
          </span>
        )}
      </div>

      <div className="bottom-actions">
        {!isPlay ? (
          <>
            <button
              type="button"
              className="btn"
              disabled={!ui.canUndo}
              onClick={handleUndo}
            >
              Undo
            </button>
            <button type="button" className="btn btn-danger" onClick={handleClear}>
              Clear
            </button>
            <button type="button" className="btn" onClick={loadSampleWorld}>
              Sample World
            </button>
            <button type="button" className="btn btn-primary" onClick={handleBreatheLife}>
              Breathe Life
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-primary" onClick={handleBackToBuild}>
            Back to Build
          </button>
        )}
      </div>
    </footer>
  );
}
