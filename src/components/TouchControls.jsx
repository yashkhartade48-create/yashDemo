import React from 'react';

export function TouchControls({ onInputChange }) {
  const bindHold = (key) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      onInputChange(key, true);
    },
    onPointerUp: (e) => {
      e.preventDefault();
      onInputChange(key, false);
    },
    onPointerLeave: () => onInputChange(key, false),
    onPointerCancel: () => onInputChange(key, false)
  });

  return (
    <div className="touch-bar" aria-label="Touch Controls">
      <div className="touch-group">
        <button type="button" className="touch-btn" {...bindHold('left')}>
          Left
        </button>
        <button type="button" className="touch-btn" {...bindHold('right')}>
          Right
        </button>
      </div>
      <div className="touch-group">
        <button type="button" className="touch-btn touch-jump" {...bindHold('jump')}>
          Jump
        </button>
      </div>
    </div>
  );
}
