import React from 'react';

export function JournalResult({ result, onBackToBuild, onPlayAgain, onNewBlank }) {
  if (!result) return null;

  return (
    <div className="journal-page">
      <div className="journal-sheet">
        <div className="journal-header">
          <span className="journal-stamp">{result.won ? 'EXPEDITION LOGGED' : 'EXPEDITION LOST'}</span>
          <span className="mono-num">SEEDS {result.seedsCollected}/3</span>
        </div>

        <h1 className="journal-title">{result.worldName}</h1>
        <p className="journal-verdict">
          {result.won
            ? 'You gathered the seeds and crossed the threshold before the ink ran dry.'
            : 'Time expired before you could harvest three seeds and reach the exit door.'}
        </p>

        <div className="journal-ledger">
          <div className="ledger-row">
            <span>Time remaining</span>
            <span className="mono-num">{result.timeLeft.toFixed(1)}s</span>
          </div>
          <div className="ledger-row">
            <span>Unspent ink left</span>
            <span className="mono-num">{result.inkLeft} / 100</span>
          </div>
          <div className="ledger-row">
            <span>Surviving plants</span>
            <span className="mono-num">{result.survivingPlants}</span>
          </div>
          <div className="ledger-row">
            <span>Surviving grazers</span>
            <span className="mono-num">{result.survivingGrazers}</span>
          </div>
          <div className="ledger-row">
            <span>Surviving hunters</span>
            <span className="mono-num">{result.survivingHunters}</span>
          </div>
          <div className="ledger-row ledger-total">
            <span>Final score</span>
            <span className="mono-num">{result.score}</span>
          </div>
        </div>

        <div className="journal-actions">
          <button type="button" className="btn btn-primary" onClick={onBackToBuild}>
            Back to Build
          </button>
          <button type="button" className="btn" onClick={onPlayAgain}>
            Breathe Life Again
          </button>
          <button type="button" className="btn btn-secondary" onClick={onNewBlank}>
            Clear Sheet
          </button>
        </div>
      </div>
    </div>
  );
}
