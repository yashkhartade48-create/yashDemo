import React, { createContext, useCallback, useContext, useReducer, useRef } from 'react';
import {
  ITEM_CONFIG,
  MAX_INK,
  PLAY_TIME_SECONDS,
  RULE_COST,
  createSampleWorldBlueprint
} from '../data/items.js';
import {
  clearWorld,
  computeInkBreakdown,
  createInitialBuildWorld,
  createPlayWorld,
  eraseAt,
  loadWorldBlueprint,
  placeItemAt,
  toggleLaw,
  toggleRuleEnabled,
  undoBuild,
  validateCanBreatheLife
} from '../engine/rules.js';
import { sound } from '../audio/sound.js';

const GameContext = createContext(null);

function createInitialUiState() {
  return {
    screen: 'title', // 'title' | 'build' | 'play' | 'result'
    mode: 'build',
    worldName: 'Folio I: Fern Basin',
    inkLeft: MAX_INK,
    timeLeft: PLAY_TIME_SECONDS,
    seedsCollected: 0,
    gravityFlippedTimer: 0,
    selectedCategory: 'land',
    selectedItem: 'soil',
    laws: { lowGravity: false, bouncyGround: false, slipperyGround: false },
    rule: { enabled: false, when: 'every_15s', then: 'rain' },
    counts: { soilCount: 0, rockCount: 0, waterCount: 0 },
    canUndo: false,
    shakeTick: 0,
    marginNote: '',
    buildWarning: '',
    muted: false,
    paused: false,
    showTutorial: false,
    tutorialStep: 0,
    result: null
  };
}

function syncFieldsFromWorld(buildWorld) {
  const breakdown = computeInkBreakdown(buildWorld);
  return {
    worldName: buildWorld.worldName,
    inkLeft: buildWorld.inkLeft,
    laws: { ...buildWorld.laws },
    rule: { ...buildWorld.rule },
    counts: {
      soilCount: breakdown.soilCount,
      rockCount: breakdown.rockCount,
      waterCount: breakdown.waterCount
    },
    canUndo: buildWorld.undoStack.length > 0
  };
}

function uiReducer(state, action) {
  switch (action.type) {
    case 'SET_SCREEN_MODE':
      return {
        ...state,
        screen: action.screen,
        mode: action.mode,
        paused: false,
        buildWarning: action.clearWarning ? '' : state.buildWarning,
        marginNote: action.clearNote ? '' : state.marginNote
      };
    case 'SYNC_WORLD_UI':
      return { ...state, ...action.payload, buildWarning: '' };
    case 'SYNC_PLAY_HUD':
      return {
        ...state,
        inkLeft: action.inkLeft,
        timeLeft: action.timeLeft,
        seedsCollected: action.seedsCollected,
        gravityFlippedTimer: action.gravityFlippedTimer
      };
    case 'SET_WORLD_NAME':
      return { ...state, worldName: action.name };
    case 'SELECT_CATEGORY': {
      const firstItem = Object.values(ITEM_CONFIG).find((i) => i.category === action.category);
      return {
        ...state,
        selectedCategory: action.category,
        selectedItem: firstItem ? firstItem.id : state.selectedItem
      };
    }
    case 'SELECT_ITEM':
      return { ...state, selectedItem: action.itemId };
    case 'TRIGGER_SHAKE':
      return {
        ...state,
        shakeTick: state.shakeTick + 1,
        buildWarning: action.warning ?? state.buildWarning
      };
    case 'SET_MARGIN_NOTE':
      return { ...state, marginNote: action.note };
    case 'TOGGLE_PAUSE':
      return { ...state, paused: action.paused ?? !state.paused };
    case 'TOGGLE_MUTE':
      return { ...state, muted: action.muted };
    case 'SET_TUTORIAL':
      return {
        ...state,
        showTutorial: action.show ?? state.showTutorial,
        tutorialStep: action.step ?? state.tutorialStep
      };
    case 'SET_RESULT':
      return {
        ...state,
        result: action.result,
        screen: 'result',
        mode: 'result',
        paused: false
      };
    default:
      return state;
  }
}

export function GameProvider({ children }) {
  const [ui, dispatch] = useReducer(uiReducer, undefined, createInitialUiState);

  // Per-frame mutable data stored in useRef (never React state)
  const buildWorldRef = useRef(createInitialBuildWorld(0));
  const playWorldRef = useRef(null);
  const hoverRef = useRef({ col: -1, row: -1 });
  const inputRef = useRef({
    left: false,
    right: false,
    jumpHeld: false,
    jumpPressed: false,
    jumpReleased: false
  });
  const noteTimerRef = useRef(0);
  const uiRef = useRef(ui);
  uiRef.current = ui;

  const showMarginNote = useCallback((note) => {
    noteTimerRef.current = 2.6;
    dispatch({ type: 'SET_MARGIN_NOTE', note });
  }, []);

  const triggerInkShake = useCallback((warning) => {
    sound.playNoInk();
    dispatch({ type: 'TRIGGER_SHAKE', warning });
  }, []);

  const startBlankBuild = useCallback(() => {
    buildWorldRef.current = createInitialBuildWorld(0);
    playWorldRef.current = null;
    dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(buildWorldRef.current) });
    dispatch({ type: 'SET_SCREEN_MODE', screen: 'build', mode: 'build', clearWarning: true, clearNote: true });
  }, []);

  const loadSampleWorld = useCallback(() => {
    const next = loadWorldBlueprint(buildWorldRef.current, createSampleWorldBlueprint());
    buildWorldRef.current = next;
    playWorldRef.current = null;
    sound.playPlace();
    dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(next) });
    dispatch({ type: 'SET_SCREEN_MODE', screen: 'build', mode: 'build', clearWarning: true, clearNote: true });
  }, []);

  const setWorldName = useCallback((name) => {
    buildWorldRef.current.worldName = name;
    dispatch({ type: 'SET_WORLD_NAME', name });
  }, []);

  const placeAt = useCallback((col, row, recordUndo, allowShakeOnShort = recordUndo) => {
    const { selectedCategory, selectedItem } = uiRef.current;
    if (selectedCategory === 'laws' || selectedCategory === 'rule') return { changed: false, insufficientInk: false };
    const res = placeItemAt(buildWorldRef.current, selectedItem, col, row, recordUndo);
    if (res.changed) {
      buildWorldRef.current = res.world;
      sound.playPlace();
      dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(res.world) });
      return { changed: true, insufficientInk: false };
    }
    if (res.insufficientInk && allowShakeOnShort) {
      triggerInkShake('Not enough ink remaining.');
    }
    return { changed: false, insufficientInk: res.insufficientInk };
  }, [triggerInkShake]);

  const eraseTileAt = useCallback((col, row, recordUndo) => {
    const res = eraseAt(buildWorldRef.current, col, row, recordUndo);
    if (res.changed) {
      buildWorldRef.current = res.world;
      sound.playErase();
      dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(res.world) });
      return true;
    }
    return false;
  }, []);

  const handleToggleLaw = useCallback((lawId) => {
    const res = toggleLaw(buildWorldRef.current, lawId);
    if (res.changed) {
      buildWorldRef.current = res.world;
      sound.playPlace();
      dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(res.world) });
    } else if (res.insufficientInk) {
      triggerInkShake('Not enough ink for this law (8 ink).');
    }
  }, [triggerInkShake]);

  const handleUpdateRuleField = useCallback((field, value) => {
    buildWorldRef.current = {
      ...buildWorldRef.current,
      rule: { ...buildWorldRef.current.rule, [field]: value }
    };
    dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(buildWorldRef.current) });
  }, []);

  const handleToggleRule = useCallback(() => {
    const res = toggleRuleEnabled(buildWorldRef.current);
    if (res.changed) {
      buildWorldRef.current = res.world;
      sound.playPlace();
      dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(res.world) });
    } else if (res.insufficientInk) {
      triggerInkShake(`Not enough ink for rule card (${RULE_COST} ink).`);
    }
  }, [triggerInkShake]);

  const handleUndo = useCallback(() => {
    const next = undoBuild(buildWorldRef.current);
    buildWorldRef.current = next;
    sound.playErase();
    dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(next) });
  }, []);

  const handleClear = useCallback(() => {
    const next = clearWorld(buildWorldRef.current);
    buildWorldRef.current = next;
    sound.playErase();
    dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(next) });
  }, []);

  const handleBreatheLife = useCallback(() => {
    const check = validateCanBreatheLife(buildWorldRef.current);
    if (!check.ok) {
      triggerInkShake(check.message);
      return;
    }
    const play = createPlayWorld(buildWorldRef.current);
    playWorldRef.current = play;
    inputRef.current = {
      left: false,
      right: false,
      jumpHeld: false,
      jumpPressed: false,
      jumpReleased: false
    };
    noteTimerRef.current = 0;
    sound.playRuleTrigger();
    dispatch({
      type: 'SYNC_PLAY_HUD',
      inkLeft: play.inkLeft,
      timeLeft: play.timeLeft,
      seedsCollected: play.seedsCollected,
      gravityFlippedTimer: 0
    });
    dispatch({ type: 'SET_SCREEN_MODE', screen: 'play', mode: 'play', clearWarning: true, clearNote: true });
  }, [triggerInkShake]);

  const handleBackToBuild = useCallback(() => {
    playWorldRef.current = null;
    noteTimerRef.current = 0;
    dispatch({ type: 'SYNC_WORLD_UI', payload: syncFieldsFromWorld(buildWorldRef.current) });
    dispatch({ type: 'SET_SCREEN_MODE', screen: 'build', mode: 'build', clearWarning: true, clearNote: true });
  }, []);

  const handleMuteToggle = useCallback(() => {
    const nextMuted = !uiRef.current.muted;
    sound.setMuted(nextMuted);
    dispatch({ type: 'TOGGLE_MUTE', muted: nextMuted });
  }, []);

  const value = {
    ui,
    uiRef,
    dispatch,
    buildWorldRef,
    playWorldRef,
    hoverRef,
    inputRef,
    noteTimerRef,
    showMarginNote,
    triggerInkShake,
    startBlankBuild,
    loadSampleWorld,
    setWorldName,
    placeAt,
    eraseTileAt,
    handleToggleLaw,
    handleUpdateRuleField,
    handleToggleRule,
    handleUndo,
    handleClear,
    handleBreatheLife,
    handleBackToBuild,
    handleMuteToggle
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
