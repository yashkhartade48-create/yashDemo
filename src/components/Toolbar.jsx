import React from 'react';
import {
  CATEGORIES,
  ITEM_CONFIG,
  LAWS_CONFIG,
  RULE_COST,
  RULE_THEN_OPTIONS,
  RULE_WHEN_OPTIONS
} from '../data/items.js';
import { useGame } from '../state/GameContext.jsx';

export function Toolbar() {
  const {
    ui,
    dispatch,
    handleToggleLaw,
    handleUpdateRuleField,
    handleToggleRule
  } = useGame();

  if (ui.mode === 'play') {
    return (
      <aside className="left-toolbar">
        <div className="play-sidebar-notes">
          <div className="note-heading">Field Notes</div>
          <div>
            Move: <span className="mono-num">WASD / Arrows</span>
          </div>
          <div>
            Draw Plank: <span className="mono-num">Click (4 ink)</span>
          </div>
          <div className="note-heading">Active Laws</div>
          <div className="legend-list">
            {LAWS_CONFIG.filter((l) => ui.laws[l.id]).map((l) => (
              <span key={l.id}>· {l.name}</span>
            ))}
            {!LAWS_CONFIG.some((l) => ui.laws[l.id]) && <span>· Standard physics</span>}
            {ui.rule.enabled && (
              <span>
                · Rule: {RULE_WHEN_OPTIONS.find((w) => w.id === ui.rule.when)?.label} -&gt;{' '}
                {RULE_THEN_OPTIONS.find((t) => t.id === ui.rule.then)?.label}
              </span>
            )}
          </div>
          <div className="note-heading">Creature Marks</div>
          <div className="legend-list">
            <span>~ Wander / Dormant</span>
            <span>! Seeking / Hungry</span>
            <span>* Eating / Mature</span>
            <span>x Starving</span>
            <span>z Frozen</span>
          </div>
        </div>
      </aside>
    );
  }

  const activeItems = Object.values(ITEM_CONFIG).filter(
    (item) => item.category === ui.selectedCategory
  );

  return (
    <aside className="left-toolbar">
      <div className="cat-tabs">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`cat-btn ${ui.selectedCategory === cat.id ? 'cat-btn-active' : ''}`}
            onClick={() => dispatch({ type: 'SELECT_CATEGORY', category: cat.id })}
          >
            <span>{cat.label}</span>
          </button>
        ))}
      </div>

      <div className="cat-panel">
        {activeItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`tool-item ${ui.selectedItem === item.id ? 'tool-item-active' : ''}`}
            onClick={() => dispatch({ type: 'SELECT_ITEM', itemId: item.id })}
          >
            <div className="tool-item-head">
              <span>{item.name}</span>
              <span className="tool-cost">{item.costLabel}</span>
            </div>
            <div className="tool-desc">{item.hint}</div>
          </button>
        ))}

        {ui.selectedCategory === 'laws' &&
          LAWS_CONFIG.map((law) => {
            const active = ui.laws[law.id];
            return (
              <button
                key={law.id}
                type="button"
                className={`tool-item ${active ? 'tool-item-active' : ''}`}
                onClick={() => handleToggleLaw(law.id)}
              >
                <div className="tool-item-head">
                  <span>{active ? `[x] ${law.name}` : `[ ] ${law.name}`}</span>
                  <span className="tool-cost">{law.cost} ink</span>
                </div>
                <div className="tool-desc">{law.hint}</div>
              </button>
            );
          })}

        {ui.selectedCategory === 'rule' && (
          <div className="rule-card">
            <div className="tool-item-head">
              <span>World Rule</span>
              <span className="tool-cost">{RULE_COST} ink</span>
            </div>

            <label className="rule-label" htmlFor="rule-when">
              WHEN
            </label>
            <select
              id="rule-when"
              className="rule-select"
              value={ui.rule.when}
              onChange={(e) => handleUpdateRuleField('when', e.target.value)}
            >
              {RULE_WHEN_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            <label className="rule-label" htmlFor="rule-then">
              THEN
            </label>
            <select
              id="rule-then"
              className="rule-select"
              value={ui.rule.then}
              onChange={(e) => handleUpdateRuleField('then', e.target.value)}
            >
              {RULE_THEN_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`btn ${ui.rule.enabled ? 'btn-primary' : ''}`}
              onClick={handleToggleRule}
            >
              {ui.rule.enabled ? 'Rule Active (Refund)' : `Activate (${RULE_COST} ink)`}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
