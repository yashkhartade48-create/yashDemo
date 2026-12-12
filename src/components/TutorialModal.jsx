import React from 'react';

const STEPS = [
  {
    title: 'Step 1 of 3 · Sketch with 100 Ink',
    body: 'Draw Soil, Rock, and Water tiles (right-click erases with a full refund). Place a Sun, a Rain cloud, and at least 3 Plants before clicking Breathe Life.'
  },
  {
    title: 'Step 2 of 3 · Balance the Ecosystem',
    body: 'Plants only grow if a Sun exists and they sit within 4 tiles of Water or under a Rain cloud. Grown plants drop 1 seed every 12s. Grazers eat plants; Hunters chase grazers and you.'
  },
  {
    title: 'Step 3 of 3 · Save Ink to Survive',
    body: 'Unspent ink comes with you! Click anywhere while playing to sketch a 3-tile temporary platform for 4 ink (fades after 5s). Collect 3 seeds and reach the door before 90s expire.'
  }
];

export function TutorialModal({ step, onNext, onPrev, onClose }) {
  const current = STEPS[step] || STEPS[0];
  const isLast = step >= STEPS.length - 1;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Field Guide">
      <div className="modal-card">
        <div className="modal-meta mono-num">FIELD GUIDE · {step + 1}/{STEPS.length}</div>
        <h2 className="modal-heading">{current.title}</h2>
        <p className="modal-body">{current.body}</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Skip
          </button>
          <div className="modal-nav">
            {step > 0 && (
              <button type="button" className="btn" onClick={onPrev}>
                Back
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={isLast ? onClose : onNext}
            >
              {isLast ? 'Begin' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
