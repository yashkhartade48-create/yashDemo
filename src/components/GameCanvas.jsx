import React, { useEffect, useRef } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  TEMP_PLATFORM_COST,
  TILE_SIZE
} from '../data/items.js';
import { FIXED_DT, startGameLoop, stepFrame } from '../engine/loop.js';
import { drawEmergencyPlatform } from '../engine/physics.js';
import { renderWorld } from '../engine/render.js';
import { sound } from '../audio/sound.js';
import { useGame } from '../state/GameContext.jsx';
import { TouchControls } from './TouchControls.jsx';

export function GameCanvas() {
  const {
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
    placeAt,
    eraseTileAt
  } = useGame();

  const canvasRef = useRef(null);
  const placePulseRef = useRef(null);
  const dragRef = useRef({
    active: false,
    button: 0,
    didSnapshot: false,
    shookOnShort: false,
    lastCol: -1,
    lastRow: -1
  });

  useEffect(() => {
    const endDrag = () => {
      dragRef.current.active = false;
      dragRef.current.didSnapshot = false;
      dragRef.current.shookOnShort = false;
    };
    window.addEventListener('pointerup', endDrag);
    return () => window.removeEventListener('pointerup', endDrag);
  }, []);

  // Expose read-only inspection handle for headless smoke verification
  useEffect(() => {
    window.__INKWELL__ = {
      getState: () => ({
        screen: uiRef.current.screen,
        mode: uiRef.current.mode,
        inkLeft: uiRef.current.mode === 'play' && playWorldRef.current
          ? playWorldRef.current.inkLeft
          : buildWorldRef.current.inkLeft,
        buildWorld: buildWorldRef.current,
        play: playWorldRef.current
      })
    };
    return () => {
      delete window.__INKWELL__;
    };
  }, [buildWorldRef, playWorldRef, uiRef]);

  // Plain JS fixed-60Hz loop driving ref-backed world data & syncing UI values sparingly
  useEffect(() => {
    let hudSyncTimer = 0;

    const onSound = (name) => {
      if (name === 'jump') sound.playJump();
      else if (name === 'seed') sound.playSeed();
      else if (name === 'hurt') sound.playHurt();
      else if (name === 'rule') sound.playRuleTrigger();
    };

    return startGameLoop((frameDt, accumulator, timeSec) => {
      const currentUi = uiRef.current;

      if (noteTimerRef.current > 0) {
        noteTimerRef.current = Math.max(0, noteTimerRef.current - frameDt);
        if (noteTimerRef.current === 0 && currentUi.marginNote) {
          dispatch({ type: 'SET_MARGIN_NOTE', note: '' });
        }
      }

      if (placePulseRef.current) {
        placePulseRef.current.ttl -= frameDt;
        if (placePulseRef.current.ttl <= 0) placePulseRef.current = null;
      }

      let nextAcc = accumulator;
      const playWorld = playWorldRef.current;

      if (currentUi.mode === 'play' && playWorld && !currentUi.paused) {
        nextAcc += frameDt;
        let stepped = false;

        while (nextAcc >= FIXED_DT) {
          const result = stepFrame(playWorld, buildWorldRef.current, inputRef.current, {
            onMarginNote: showMarginNote,
            onSound
          });
          inputRef.current.jumpPressed = false;
          inputRef.current.jumpReleased = false;
          nextAcc -= FIXED_DT;
          stepped = true;

          if (result) {
            if (result.won) sound.playWin();
            else sound.playLose();
            dispatch({ type: 'SET_RESULT', result });
            break;
          }
        }

        if (stepped && !playWorld.outcome) {
          hudSyncTimer += frameDt;
          if (hudSyncTimer >= 0.08) {
            hudSyncTimer = 0;
            dispatch({
              type: 'SYNC_PLAY_HUD',
              inkLeft: playWorld.inkLeft,
              timeLeft: playWorld.timeLeft,
              seedsCollected: playWorld.seedsCollected,
              gravityFlippedTimer: playWorld.effects.gravityFlippedTimer
            });
          }
        }
      } else {
        nextAcc = 0;
      }

      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          renderWorld(ctx, {
            buildWorld: buildWorldRef.current,
            playWorld: playWorldRef.current,
            uiView: currentUi,
            hover: hoverRef.current,
            placePulse: placePulseRef.current,
            timeSec
          });
        }
      }

      return nextAcc;
    });
  }, [
    buildWorldRef,
    dispatch,
    hoverRef,
    inputRef,
    noteTimerRef,
    playWorldRef,
    showMarginNote,
    uiRef
  ]);

  // Keyboard controls for Play mode
  useEffect(() => {
    const onKeyDown = (e) => {
      if (uiRef.current.mode !== 'play') return;
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        inputRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        inputRef.current.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        if (!inputRef.current.jumpHeld) {
          inputRef.current.jumpPressed = true;
        }
        inputRef.current.jumpHeld = true;
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        dispatch({ type: 'TOGGLE_PAUSE' });
      }
    };

    const onKeyUp = (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        inputRef.current.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        inputRef.current.right = false;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        inputRef.current.jumpHeld = false;
        inputRef.current.jumpReleased = true;
      }
    };

    const clearKeys = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.jumpHeld = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
    };
  }, [dispatch, inputRef, uiRef]);

  const getGridCoords = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { col: -1, row: -1 };
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    return {
      col: Math.floor(x / TILE_SIZE),
      row: Math.floor(y / TILE_SIZE)
    };
  };

  const applyCanvasAction = (col, row, button, isInitialClick) => {
    const currentUi = uiRef.current;
    const playWorld = playWorldRef.current;

    if (currentUi.mode === 'play' && playWorld && !currentUi.paused) {
      if (button === 0 && isInitialClick) {
        const res = drawEmergencyPlatform(playWorld, col, row);
        if (res.ok) {
          sound.playPlatformDraw();
          dispatch({
            type: 'SYNC_PLAY_HUD',
            inkLeft: playWorld.inkLeft,
            timeLeft: playWorld.timeLeft,
            seedsCollected: playWorld.seedsCollected,
            gravityFlippedTimer: playWorld.effects.gravityFlippedTimer
          });
          showMarginNote(`Platform sketched (-${TEMP_PLATFORM_COST} ink)`);
        } else if (res.reason === 'no_ink') {
          triggerInkShake('Not enough ink for a 3-tile platform (4 ink).');
        }
      }
      return;
    }

    if (currentUi.mode !== 'build') return;

    const recordUndo = !dragRef.current.didSnapshot;
    if (button === 2) {
      if (eraseTileAt(col, row, recordUndo)) {
        dragRef.current.didSnapshot = true;
      }
    } else if (button === 0) {
      const res = placeAt(col, row, recordUndo, !dragRef.current.shookOnShort);
      if (res.changed) {
        dragRef.current.didSnapshot = true;
        placePulseRef.current = { col, row, ttl: 0.18, maxTtl: 0.18 };
      } else if (res.insufficientInk) {
        dragRef.current.shookOnShort = true;
      }
    }
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    const coords = getGridCoords(e);
    hoverRef.current = coords;
    dragRef.current = {
      active: true,
      button: e.button,
      didSnapshot: false,
      shookOnShort: false,
      lastCol: coords.col,
      lastRow: coords.row
    };
    applyCanvasAction(coords.col, coords.row, e.button, true);
  };

  const handlePointerMove = (e) => {
    const coords = getGridCoords(e);
    hoverRef.current = coords;

    if (dragRef.current.active && uiRef.current.mode === 'build') {
      if (coords.col !== dragRef.current.lastCol || coords.row !== dragRef.current.lastRow) {
        dragRef.current.lastCol = coords.col;
        dragRef.current.lastRow = coords.row;
        applyCanvasAction(coords.col, coords.row, dragRef.current.button, false);
      }
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    dragRef.current.didSnapshot = false;
    dragRef.current.shookOnShort = false;
  };

  const handlePointerLeave = () => {
    hoverRef.current = { col: -1, row: -1 };
    dragRef.current.active = false;
    dragRef.current.didSnapshot = false;
    dragRef.current.shookOnShort = false;
  };

  const handleTouchInput = (key, down) => {
    if (key === 'left') inputRef.current.left = down;
    else if (key === 'right') inputRef.current.right = down;
    else if (key === 'jump') {
      if (down && !inputRef.current.jumpHeld) inputRef.current.jumpPressed = true;
      if (!down && inputRef.current.jumpHeld) inputRef.current.jumpReleased = true;
      inputRef.current.jumpHeld = down;
    }
  };

  return (
    <main className="canvas-stage">
      <div className="canvas-frame">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="world-canvas"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
        />

        {ui.marginNote && <div className="margin-note">{ui.marginNote}</div>}

        {ui.mode === 'play' && ui.paused && (
          <div className="pause-overlay">
            <div className="pause-title">Notebook Closed (Paused)</div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => dispatch({ type: 'TOGGLE_PAUSE', paused: false })}
            >
              Resume
            </button>
          </div>
        )}
      </div>

      {ui.mode === 'play' && <TouchControls onInputChange={handleTouchInput} />}
    </main>
  );
}
