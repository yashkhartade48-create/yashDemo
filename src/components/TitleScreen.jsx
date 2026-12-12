import React from 'react';

export function TitleScreen({ onStartBlank, onStartSample, onOpenTutorial }) {
  return (
    <div className="cover-page">
      <div className="cover-frame">
        <div className="cover-folio">FIELD NOTEBOOK · NO. 01</div>
        <h1 className="cover-title">INKWELL</h1>
        <p className="cover-subtitle">Draw a world on blank paper. Spend ink wisely. Survive inside it.</p>

        <div className="cover-divider" />

        <div className="cover-summary">
          <div className="cover-row">
            <span className="mono-num">100</span>
            <span>Drops of ink shared between creation and emergency platforms.</span>
          </div>
          <div className="cover-row">
            <span className="mono-num">3</span>
            <span>Seeds to gather from sun-lit, watered plants within 90 seconds.</span>
          </div>
          <div className="cover-row">
            <span className="mono-num">1</span>
            <span>Exit door waiting once your ecosystem bears fruit.</span>
          </div>
        </div>

        <div className="cover-actions">
          <button type="button" className="btn btn-primary" onClick={onStartBlank}>
            Open Blank Sheet
          </button>
          <button type="button" className="btn" onClick={onStartSample}>
            Sample World
          </button>
          <button type="button" className="btn btn-secondary" onClick={onOpenTutorial}>
            Field Guide (3 Steps)
          </button>
        </div>

        <div className="cover-footer">
          Arrows / WASD to move and jump · Left-click to ink · Right-click to erase
        </div>
      </div>
    </div>
  );
}
