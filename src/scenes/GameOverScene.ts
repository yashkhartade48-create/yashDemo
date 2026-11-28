import Phaser from 'phaser';
import { EndingType } from '../core/types';
import { storage } from '../core/Storage';

interface GameOverData {
  ending: EndingType;
  timeLeft: number;
  loopsCount: number;
}

export class GameOverScene extends Phaser.Scene {
  private endingData!: GameOverData;
  private canRestart = false;

  constructor() {
    super('GameOverScene');
  }

  init(data: GameOverData): void {
    this.endingData = data;
    this.canRestart = false;
  }

  create(): void {
    // 900ms protection so accidental key presses don't instantly skip the GameOver screen
    this.time.delayedCall(900, () => {
      this.canRestart = true;
    });
    const { ending, timeLeft, loopsCount } = this.endingData;
    const isWin = ending === 'ESCAPED' || ending === 'SECRET';
    const score = isWin ? Math.round(timeLeft * 100) : 0;

    // Background
    const bg = this.add.graphics();
    bg.fillStyle(0x050811, 1);
    bg.fillRect(0, 0, 960, 540);

    // Title & Color configuration per ending
    let title = '';
    let titleColor = '#ef4444';
    let loreText = '';

    switch (ending) {
      case 'ESCAPED':
        title = 'ESCAPE SUCCESSFUL';
        titleColor = '#22c55e';
        loreText = 'You unlocked the heavy blast doors and evacuated just as the reactor went critical.';
        break;
      case 'SECRET':
        title = 'SECRET ENDING: THE CREATOR';
        titleColor = '#eab308';
        loreText =
          'You reassembled your memory chips. You built this loop as an emergency failsafe test.\nWith core access restored, the reactor peacefully shuts down. You remember everything.';
        break;
      case 'EXPLODED':
        title = 'FACILITY EXPLODED';
        titleColor = '#f97316';
        loreText = 'The 60-second countdown reached zero. The reactor core breached and consumed the sector.';
        break;
      case 'ELECTROCUTED':
        title = 'ELECTROCUTED';
        titleColor = '#38bdf8';
        loreText = 'High-voltage circuits met flooded standing water. Lethal current discharged across the floor.';
        break;
      case 'BURNED':
        title = 'INCINERATED';
        titleColor = '#ef4444';
        loreText = 'You attempted to rush through the roaring fire in the corridor without extinguishing it.';
        break;
    }

    // Title
    this.add.text(480, 80, title, {
      fontFamily: 'monospace',
      fontSize: '28px',
      fontStyle: 'bold',
      color: titleColor
    }).setOrigin(0.5);

    // Lore Description
    this.add.text(480, 135, loreText, {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#cbd5e1',
      align: 'center',
      wordWrap: { width: 700 }
    }).setOrigin(0.5);

    // Stats Box
    const statsBox = this.add.graphics();
    statsBox.fillStyle(0x0f172a, 0.9);
    statsBox.fillRoundedRect(230, 180, 500, 95, 8);
    statsBox.lineStyle(1, 0x334155, 1);
    statsBox.strokeRoundedRect(230, 180, 500, 95, 8);

    this.add.text(260, 205, `TIME REMAINING: ${timeLeft.toFixed(1)}s`, {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#94a3b8'
    });

    this.add.text(260, 235, `LOOPS ATTEMPTED: ${loopsCount}`, {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#94a3b8'
    });

    this.add.text(500, 220, `SCORE: ${score}`, {
      fontFamily: 'Courier, monospace',
      fontSize: '22px',
      fontStyle: 'bold',
      color: isWin ? '#fbbf24' : '#64748b'
    });

    // Endings Checklist
    this.renderEndingsSummary();

    // Action Buttons
    // 1. Restart Loop [R] (Mario 1-UP Green)
    const restartBtn = this.add.text(370, 470, '★ RETRY LOOP [R] ★', {
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#16a34a',
      padding: { x: 16, y: 10 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    restartBtn.on('pointerdown', () => this.restartLoop());

    // 2. New Game Button (Wipe persistent storage - Castle Red)
    const newGameBtn = this.add.text(580, 470, 'NEW GAME (RESET)', {
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#fde047',
      backgroundColor: '#991b1b',
      padding: { x: 16, y: 10 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    newGameBtn.on('pointerdown', () => this.startNewGame());

    // Keyboard Shortcuts (Only deliberate R press after screen loads)
    this.input.keyboard?.on('keydown-R', () => this.restartLoop());
  }

  private renderEndingsSummary(): void {
    const data = storage.getData();

    this.add.text(480, 305, 'ENDINGS DISCOVERED ACROSS TIMELINES:', {
      fontFamily: 'monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#38bdf8'
    }).setOrigin(0.5);

    const endings = [
      { id: 'ESCAPED', label: 'Escaped Blast' },
      { id: 'EXPLODED', label: 'Exploded (Timer)' },
      { id: 'ELECTROCUTED', label: 'Electrocuted' },
      { id: 'BURNED', label: 'Burned by Fire' },
      { id: 'SECRET', label: 'Secret (Creator)' }
    ];

    endings.forEach((e, idx) => {
      const found = data.discoveredEndings[e.id as EndingType];
      const x = 160 + idx * 160;
      const y = 350;

      const badge = this.add.graphics();
      badge.fillStyle(found ? 0x064e3b : 0x1e293b, 1);
      badge.fillRoundedRect(x - 70, y - 18, 140, 36, 6);
      badge.lineStyle(1, found ? 0x10b981 : 0x334155, 1);
      badge.strokeRoundedRect(x - 70, y - 18, 140, 36, 6);

      this.add.text(x, y, `${found ? '✔' : '✘'} ${e.label}`, {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: found ? '#34d399' : '#64748b'
      }).setOrigin(0.5);
    });

    const memoryCount = Object.values(data.collectedChips).filter(Boolean).length;
    this.add.text(480, 410, `Memory Chips Restored: ${memoryCount} / 3`, {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: memoryCount === 3 ? '#eab308' : '#94a3b8'
    }).setOrigin(0.5);
  }

  private restartLoop(): void {
    if (!this.canRestart) return;
    this.scene.start('GameScene');
  }

  private startNewGame(): void {
    if (!this.canRestart) return;
    storage.resetNewGame();
    this.scene.start('GameScene');
  }
}
