import Phaser from 'phaser';
import { GameSimulation } from '../core/GameSimulation';
import { storage } from '../core/Storage';
import { soundSynth } from '../audio/SoundSynth';

export class HudScene extends Phaser.Scene {
  private sim!: GameSimulation;
  private timerText!: Phaser.GameObjects.Text;
  private loopBadgeText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private penaltyText!: Phaser.GameObjects.Text;

  // Terminal UI
  private terminalContainer!: Phaser.GameObjects.Container;
  private terminalInputText!: Phaser.GameObjects.Text;
  private terminalStatusText!: Phaser.GameObjects.Text;
  private terminalInputBuffer = '';
  private isTerminalOpen = false;

  // Journal UI
  private journalContainer!: Phaser.GameObjects.Container;
  private isJournalOpen = false;

  constructor() {
    super('HudScene');
  }

  init(data: { sim: GameSimulation }): void {
    this.sim = data.sim;
  }

  create(): void {
    // 1. Top HUD Bar Background (Retro Arcade Style)
    const topBar = this.add.graphics();
    topBar.fillStyle(0x0c0a09, 0.9);
    topBar.fillRect(0, 0, 960, 48);
    topBar.lineStyle(2, 0xb45309, 1);
    topBar.lineBetween(0, 48, 960, 48);

    // 2. Large Central Countdown Timer
    this.timerText = this.add.text(480, 24, 'TIME 00:60.0', {
      fontFamily: 'Courier, monospace',
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#facc15'
    }).setOrigin(0.5);

    // 3. Loop Count & Controls HUD (Classic Mario Score Header)
    this.loopBadgeText = this.add.text(24, 24, `MARIO  ★ LOOPS: ${storage.getData().loopsCount}`, {
      fontFamily: 'monospace',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0, 0.5);

    // Quick Guide & Buttons
    const journalBtn = this.add.text(810, 24, '★ [J] JOURNAL', {
      fontFamily: 'monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fde047',
      backgroundColor: '#78350f',
      padding: { x: 8, y: 4 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    journalBtn.on('pointerdown', () => this.toggleJournal());

    const restartBtn = this.add.text(915, 24, '[R] RETRY', {
      fontFamily: 'monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#dc2626',
      padding: { x: 8, y: 4 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    restartBtn.on('pointerdown', () => {
      this.scene.get('GameScene').events.emit('restart-loop');
      (this.scene.get('GameScene') as any).restartLoop();
    });

    // 4. Proximity Action Prompt
    this.promptText = this.add.text(480, 505, '', {
      fontFamily: 'monospace',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: 'rgba(15, 23, 42, 0.85)',
      padding: { x: 14, y: 6 }
    }).setOrigin(0.5).setVisible(false);

    // 5. Floating Penalty Text
    this.penaltyText = this.add.text(480, 75, '', {
      fontFamily: 'monospace',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#ef4444'
    }).setOrigin(0.5).setAlpha(0);

    // 6. Setup Dialogs
    this.setupTerminalUI();
    this.setupJournalUI();

    // 7. Event Subscriptions
    this.events.on('update-prompt', (text: string) => {
      if (text && !this.isTerminalOpen && !this.isJournalOpen) {
        this.promptText.setText(text).setVisible(true);
      } else {
        this.promptText.setVisible(false);
      }
    });

    this.events.on('time-penalty', (sec: number) => {
      this.showPenaltyNotice(`-${sec}s PENALTY!`);
    });

    this.events.on('open-terminal', () => {
      this.openTerminal();
    });

    this.events.on('terminal-error', (msg: string) => {
      this.showPenaltyNotice(msg);
    });

    this.events.on('show-notice', (msg: string) => {
      this.showPenaltyNotice(msg);
    });

    this.events.on('toggle-journal', () => {
      this.toggleJournal();
    });

    // Keypad Input for Terminal
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (this.isTerminalOpen) {
        if (event.key >= '0' && event.key <= '9') {
          if (this.terminalInputBuffer.length < 4) {
            this.terminalInputBuffer += event.key;
            soundSynth.playBeep();
            this.updateTerminalDisplay();
          }
        } else if (event.key === 'Backspace') {
          this.terminalInputBuffer = this.terminalInputBuffer.slice(0, -1);
          soundSynth.playBeep();
          this.updateTerminalDisplay();
        } else if (event.key === 'Enter') {
          this.submitTerminalCode();
        } else if (event.key === 'Escape') {
          this.closeTerminal();
        }
      } else if (this.isJournalOpen && event.key === 'Escape') {
        this.toggleJournal();
      }
    });
  }

  update(): void {
    if (!this.sim || this.sim.state.isGameOver) return;

    // Update Countdown Display
    const timeLeft = Math.max(0, this.sim.state.timeLeft);
    const secs = Math.floor(timeLeft);
    const ms = Math.floor((timeLeft - secs) * 10);
    const formatted = `00:${secs < 10 ? '0' : ''}${secs}.${ms}`;
    this.timerText.setText('TIME ' + formatted);

    // Color shift on low time
    if (timeLeft <= 10) {
      this.timerText.setColor('#ef4444');
      this.timerText.setScale(1 + Math.sin(this.time.now * 0.015) * 0.08);
    } else if (timeLeft <= 20) {
      this.timerText.setColor('#f97316');
      this.timerText.setScale(1);
    } else {
      this.timerText.setColor('#facc15');
      this.timerText.setScale(1);
    }
  }

  private showPenaltyNotice(text: string): void {
    this.penaltyText.setText(text);
    this.tweens.killTweensOf(this.penaltyText);
    this.penaltyText.setAlpha(1).setY(75);
    this.tweens.add({
      targets: this.penaltyText,
      y: 95,
      alpha: 0,
      duration: 1400,
      ease: 'Power2'
    });
  }

  // --- Terminal Modal ---
  private setupTerminalUI(): void {
    this.terminalContainer = this.add.container(480, 270).setDepth(100).setVisible(false);

    // Backdrop
    const bg = this.add.graphics();
    bg.fillStyle(0x020617, 0.94);
    bg.fillRoundedRect(-160, -140, 320, 280, 10);
    bg.lineStyle(2, 0x10b981, 0.9);
    bg.strokeRoundedRect(-160, -140, 320, 280, 10);
    this.terminalContainer.add(bg);

    const title = this.add.text(0, -110, 'FACILITY EXIT TERMINAL', {
      fontFamily: 'monospace',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#34d399'
    }).setOrigin(0.5);
    this.terminalContainer.add(title);

    const desc = this.add.text(0, -85, 'Enter 4-Digit Security Passcode:', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#94a3b8'
    }).setOrigin(0.5);
    this.terminalContainer.add(desc);

    // Code Display Box
    const box = this.add.graphics();
    box.fillStyle(0x0f172a, 1);
    box.fillRoundedRect(-100, -65, 200, 42, 6);
    box.lineStyle(1.5, 0x334155, 1);
    box.strokeRoundedRect(-100, -65, 200, 42, 6);
    this.terminalContainer.add(box);

    this.terminalInputText = this.add.text(0, -44, '_ _ _ _', {
      fontFamily: 'Courier, monospace',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#10b981'
    }).setOrigin(0.5);
    this.terminalContainer.add(this.terminalInputText);

    this.terminalStatusText = this.add.text(0, -5, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#ef4444'
    }).setOrigin(0.5);
    this.terminalContainer.add(this.terminalStatusText);

    // Action buttons
    const submitBtn = this.add.text(-50, 45, 'SUBMIT [ENTER]', {
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#059669',
      padding: { x: 10, y: 6 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    submitBtn.on('pointerdown', () => this.submitTerminalCode());
    this.terminalContainer.add(submitBtn);

    const cancelBtn = this.add.text(65, 45, 'CLOSE [ESC]', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#cbd5e1',
      backgroundColor: '#334155',
      padding: { x: 10, y: 6 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    cancelBtn.on('pointerdown', () => this.closeTerminal());
    this.terminalContainer.add(cancelBtn);

    const hint = this.add.text(0, 95, 'Type digits on keyboard or numpad\nWrong code penalty: -10s', {
      fontFamily: 'monospace',
      fontSize: '10px',
      align: 'center',
      color: '#64748b'
    }).setOrigin(0.5);
    this.terminalContainer.add(hint);
  }

  private openTerminal(): void {
    this.isTerminalOpen = true;
    this.terminalInputBuffer = '';
    this.terminalStatusText.setText('');
    this.updateTerminalDisplay();
    this.terminalContainer.setVisible(true);
  }

  private closeTerminal(): void {
    this.isTerminalOpen = false;
    this.terminalContainer.setVisible(false);
    this.input.keyboard?.resetKeys();
    this.scene.get('GameScene').input.keyboard?.resetKeys();
  }

  private updateTerminalDisplay(): void {
    let display = '';
    for (let i = 0; i < 4; i++) {
      if (i < this.terminalInputBuffer.length) {
        display += this.terminalInputBuffer[i] + ' ';
      } else {
        display += '_ ';
      }
    }
    this.terminalInputText.setText(display.trim());
  }

  private submitTerminalCode(): void {
    if (this.terminalInputBuffer.length !== 4) {
      this.terminalStatusText.setText('MUST ENTER 4 DIGITS');
      soundSynth.playAccessDenied();
      return;
    }

    const success = this.sim.submitDoorCode(this.terminalInputBuffer);
    if (success) {
      this.terminalStatusText.setColor('#10b981').setText('ACCESS GRANTED! EXIT UNLOCKED');
      this.time.delayedCall(400, () => {
        this.closeTerminal();
      });
    } else {
      this.terminalStatusText.setColor('#ef4444').setText('ACCESS DENIED (-10s)');
      this.terminalInputBuffer = '';
      this.updateTerminalDisplay();
    }
  }

  // --- Journal Modal ---
  private setupJournalUI(): void {
    this.journalContainer = this.add.container(480, 270).setDepth(150).setVisible(false);

    // Dim Background
    const dim = this.add.graphics();
    dim.fillStyle(0x000000, 0.85);
    dim.fillRect(-480, -270, 960, 540);
    this.journalContainer.add(dim);

    // Panel Window
    const panel = this.add.graphics();
    panel.fillStyle(0x0f172a, 0.98);
    panel.fillRoundedRect(-320, -200, 640, 400, 8);
    panel.lineStyle(2, 0x38bdf8, 0.8);
    panel.strokeRoundedRect(-320, -200, 640, 400, 8);
    this.journalContainer.add(panel);

    const title = this.add.text(0, -170, 'FACILITY SURVIVAL JOURNAL (PERSISTENT)', {
      fontFamily: 'monospace',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#38bdf8'
    }).setOrigin(0.5);
    this.journalContainer.add(title);

    // Close button
    const closeBtn = this.add.text(285, -175, '✕', {
      fontFamily: 'monospace',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#94a3b8'
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.toggleJournal());
    this.journalContainer.add(closeBtn);

    // Dynamic Content holder will update on open
  }

  private toggleJournal(): void {
    this.isJournalOpen = !this.isJournalOpen;
    if (this.isJournalOpen) {
      this.renderJournalContent();
      this.journalContainer.setVisible(true);
    } else {
      this.journalContainer.setVisible(false);
    }
  }

  private renderJournalContent(): void {
    // Clear old text inside journal (keep dim, panel, title, closeBtn)
    while (this.journalContainer.list.length > 4) {
      this.journalContainer.remove(this.journalContainer.list[this.journalContainer.list.length - 1], true);
    }

    const data = storage.getData();

    // 1. Passcode Status
    const codeStr = data.codeDiscovered
      ? `KNOWN DOOR CODE: [ ${data.doorCode} ]`
      : 'KNOWN DOOR CODE: [ ? ? ? ? ] (Hint: Toggle power off to read phosphor writing)';
    const codeText = this.add.text(-290, -130, codeStr, {
      fontFamily: 'monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: data.codeDiscovered ? '#4ade80' : '#f59e0b'
    });
    this.journalContainer.add(codeText);

    // 2. Memory Chips Lore
    const chipsHeader = this.add.text(-290, -95, 'MEMORY CHIPS COLLECTED:', {
      fontFamily: 'monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#e2e8f0'
    });
    this.journalContainer.add(chipsHeader);

    const chipList = [
      { id: 'CHIP_CONTROL', name: 'Chip 1 (Control Console)', status: data.collectedChips.CHIP_CONTROL },
      { id: 'CHIP_PUMP', name: 'Chip 2 (Pump Pipes)', status: data.collectedChips.CHIP_PUMP },
      { id: 'CHIP_EXIT', name: 'Chip 3 (Corridor Locker)', status: data.collectedChips.CHIP_EXIT }
    ];

    chipList.forEach((c, idx) => {
      const line = this.add.text(-270, -65 + idx * 24, `${c.status ? '▣ [FOUND]' : '□ [MISSING]'} ${c.name}`, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: c.status ? '#fbbf24' : '#64748b'
      });
      this.journalContainer.add(line);
    });

    const secretHint = this.add.text(-290, 15, 'SECRET DIRECTIVE:\nWith all 3 chips in possession, pull the power lever to shut down reactor.', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#38bdf8'
    });
    this.journalContainer.add(secretHint);

    // 3. Known Endings Discovered
    const endHeader = this.add.text(-290, 60, 'DISCOVERED ENDINGS:', {
      fontFamily: 'monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#e2e8f0'
    });
    this.journalContainer.add(endHeader);

    const endingLabels = [
      { id: 'ESCAPED', name: 'Escaped Facility (Win)' },
      { id: 'EXPLODED', name: 'Explosion: Timer Reached Zero' },
      { id: 'ELECTROCUTED', name: 'Electrocution: Power On + Flooded' },
      { id: 'BURNED', name: 'Burned: Stepped into Fire' },
      { id: 'SECRET', name: 'Secret: The Creator Shutdown' }
    ];

    endingLabels.forEach((e, idx) => {
      const found = data.discoveredEndings[e.id as keyof typeof data.discoveredEndings];
      const line = this.add.text(-270, 85 + idx * 18, `${found ? '✔' : '✘'} ${e.name}`, {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: found ? '#10b981' : '#64748b'
      });
      this.journalContainer.add(line);
    });

    const closeTip = this.add.text(0, 180, 'Press [J] or [ESC] to Resume Loop', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#94a3b8'
    }).setOrigin(0.5);
    this.journalContainer.add(closeTip);
  }
}
