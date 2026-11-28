import Phaser from 'phaser';
import { GameSimulation } from '../core/GameSimulation';
import { ChipId, EndingType } from '../core/types';
import { storage } from '../core/Storage';
import { soundSynth } from '../audio/SoundSynth';

export class GameScene extends Phaser.Scene {
  public sim!: GameSimulation;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasdKeys!: { W: Phaser.Input.Keyboard.Key; A: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key };
  private interactKey!: Phaser.Input.Keyboard.Key;
  private journalKey!: Phaser.Input.Keyboard.Key;
  private restartKey!: Phaser.Input.Keyboard.Key;

  // Visual Objects
  private playerGfx!: Phaser.GameObjects.Graphics;
  private ghostGfx!: Phaser.GameObjects.Graphics;
  private darknessLayer!: Phaser.GameObjects.Graphics;
  private waterLayer!: Phaser.GameObjects.Graphics;
  private fireGfx!: Phaser.GameObjects.Graphics;
  private glowingCodeText!: Phaser.GameObjects.Text;
  private objectHighlights!: Phaser.GameObjects.Graphics;

  // Chips
  private chipGfx: Record<ChipId, Phaser.GameObjects.Graphics | null> = {
    CHIP_CONTROL: null,
    CHIP_PUMP: null,
    CHIP_EXIT: null
  };

  // State caches for rendering
  private activePromptObject: string | null = null;
  private waterAnimTimer = 0;
  private fireAnimTimer = 0;
  private heartbeatTimer = 0;
  private walkCycleTimer = 0;
  private isWalking = false;
  private facingRight = true;

  constructor() {
    super('GameScene');
  }

  create(): void {
    // 1. Initialize Simulation with Event Listeners
    this.sim = new GameSimulation({
      onTimePenalty: (seconds) => {
        this.cameras.main.shake(300, 0.015);
        this.scene.get('HudScene').events.emit('time-penalty', seconds);
      },
      onCodeDiscovered: () => {
        this.scene.get('HudScene').events.emit('code-discovered');
      },
      onChipCollected: (chip) => {
        this.scene.get('HudScene').events.emit('chip-collected', chip);
        if (this.chipGfx[chip]) {
          this.chipGfx[chip]!.setVisible(false);
        }
      },
      onGameOver: (ending) => {
        this.handleGameOver(ending);
      },
      onSoundTrigger: (sound) => {
        this.playSimulationSound(sound);
      }
    });

    // 2. Setup Input
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasdKeys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D)
      };
      this.interactKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      this.journalKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J);
      this.restartKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);

      this.interactKey.on('down', () => this.tryInteract());
      this.journalKey.on('down', () => {
        this.scene.get('HudScene').events.emit('toggle-journal');
      });

      // Require double-tap R to prevent accidental restarts when pressing E
      let lastRTap = 0;
      this.restartKey.on('down', () => {
        const now = Date.now();
        if (now - lastRTap < 600) {
          this.restartLoop();
        } else {
          lastRTap = now;
          this.scene.get('HudScene').events.emit('time-penalty', 0); // triggers notice
          this.scene.get('HudScene').events.emit('show-notice', 'PRESS [R] AGAIN TO RETRY');
        }
      });
    }

    // 3. Draw Facility Environment
    this.drawFacilityLayout();

    // 4. Object Highlights & Water Layer
    this.waterLayer = this.add.graphics().setDepth(5);
    this.fireGfx = this.add.graphics().setDepth(6);
    this.objectHighlights = this.add.graphics().setDepth(7);

    // 5. Memory Chips (Golden Microchips)
    this.setupMemoryChips();

    // 6. Ghost Replay
    this.ghostGfx = this.add.graphics().setDepth(8);

    // 7. Player Graphics
    this.playerGfx = this.add.graphics().setDepth(10);

    // 8. Darkness & Glowing Code Layer
    this.darknessLayer = this.add.graphics().setDepth(15);
    this.glowingCodeText = this.add.text(180, 150, storage.getData().doorCode, {
      fontFamily: 'Courier, monospace',
      fontSize: '28px',
      color: '#4ade80',
      stroke: '#16a34a',
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(16).setAlpha(0);

    // Launch HUD Scene concurrently
    if (!this.scene.isActive('HudScene')) {
      this.scene.launch('HudScene', { sim: this.sim });
    }
  }

  private drawFacilityLayout(): void {
    const bgGfx = this.add.graphics().setDepth(0);

    // Outer background: Underground Castle Stone
    bgGfx.fillStyle(0x0c0a09, 1);
    bgGfx.fillRect(0, 0, 960, 540);

    // Facility Rooms (Classic Mario Castle / Underground Theme)
    const rooms = GameSimulation.ROOMS;
    for (const key of Object.keys(rooms) as (keyof typeof rooms)[]) {
      const r = rooms[key];

      // Room floor: Stone Cobblestone Tiles
      bgGfx.fillStyle(0x1c1917, 1);
      bgGfx.fillRect(r.x, r.y, r.w, r.h);

      // Floor Brick Grid
      for (let x = r.x; x < r.x + r.w; x += 35) {
        for (let y = r.y; y < r.y + r.h; y += 35) {
          const isEven = (Math.floor(x / 35) + Math.floor(y / 35)) % 2 === 0;
          bgGfx.fillStyle(isEven ? 0x292524 : 0x1f1d1a, 1);
          bgGfx.fillRect(x + 1, y + 1, 33, 33);
        }
      }

      // Walls: Classic Mario Terracotta/Castle Bricks (12px thick borders)
      const brickW = 20;
      const brickH = 10;

      // Top & Bottom Walls
      for (let x = r.x; x < r.x + r.w; x += brickW) {
        // Top Wall
        bgGfx.fillStyle(0xb45309, 1); // Brick Face
        bgGfx.fillRect(x, r.y - 12, brickW - 2, brickH);
        bgGfx.fillStyle(0x78350f, 1); // Brick Shadow
        bgGfx.fillRect(x, r.y - 4, brickW - 2, 2);

        // Bottom Wall
        bgGfx.fillStyle(0xb45309, 1);
        bgGfx.fillRect(x, r.y + r.h + 2, brickW - 2, brickH);
        bgGfx.fillStyle(0x78350f, 1);
        bgGfx.fillRect(x, r.y + r.h + brickH, brickW - 2, 2);
      }

      // Left & Right Walls
      for (let y = r.y; y < r.y + r.h; y += brickH + 2) {
        // Skip doorways on right wall of Control Room and left/right of Pump Room
        const isDoorwayY = y >= 220 && y <= 360;

        // Left Wall
        if (key === 'CONTROL_ROOM' || !isDoorwayY) {
          bgGfx.fillStyle(0x92400e, 1);
          bgGfx.fillRect(r.x - 12, y, 10, brickH);
          bgGfx.fillStyle(0x451a03, 1);
          bgGfx.fillRect(r.x - 12, y + brickH - 2, 10, 2);
        }

        // Right Wall
        if (key === 'EXIT_CORRIDOR' || !isDoorwayY) {
          bgGfx.fillStyle(0x92400e, 1);
          bgGfx.fillRect(r.x + r.w + 2, y, 10, brickH);
          bgGfx.fillStyle(0x451a03, 1);
          bgGfx.fillRect(r.x + r.w + 2, y + brickH - 2, 10, 2);
        }
      }

      // Castle Wall Dark Border
      bgGfx.lineStyle(3, 0x451a03, 1);
      bgGfx.strokeRect(r.x, r.y, r.w, r.h);
    }

    // Doorway Corridors: Iconic Mario Green Warp Pipe Gateways
    // Doorway 1: Control to Pump (x: 316..344, y: 225..355)
    bgGfx.fillStyle(0x15803d, 1); // Dark Pipe Interior
    bgGfx.fillRect(316, 225, 28, 130);
    // Green Pipe Flanges / Collars
    bgGfx.fillStyle(0x16a34a, 1); // Mario Green Pipe
    bgGfx.fillRect(313, 218, 10, 144);
    bgGfx.fillRect(337, 218, 10, 144);
    // Highlights
    bgGfx.fillStyle(0x4ade80, 0.8);
    bgGfx.fillRect(315, 220, 3, 140);
    bgGfx.fillRect(339, 220, 3, 140);

    // Doorway 2: Pump to Exit (x: 616..644, y: 225..355)
    bgGfx.fillStyle(0x15803d, 1);
    bgGfx.fillRect(616, 225, 28, 130);
    // Green Pipe Flanges
    bgGfx.fillStyle(0x16a34a, 1);
    bgGfx.fillRect(613, 218, 10, 144);
    bgGfx.fillRect(637, 218, 10, 144);
    // Highlights
    bgGfx.fillStyle(0x4ade80, 0.8);
    bgGfx.fillRect(615, 220, 3, 140);
    bgGfx.fillRect(639, 220, 3, 140);

    // Mario World Level Headers
    this.add.text(180, 115, '★ WORLD 1-1: CONTROL ROOM ★', {
      fontFamily: 'monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#facc15'
    }).setOrigin(0.5).setDepth(2);

    this.add.text(480, 115, '★ WORLD 1-2: PUMP CAVERN ★', {
      fontFamily: 'monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#4ade80'
    }).setOrigin(0.5).setDepth(2);

    this.add.text(780, 115, "★ WORLD 1-3: BOWSER'S HALL ★", {
      fontFamily: 'monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ef4444'
    }).setOrigin(0.5).setDepth(2);

    // Draw Mario-Themed Interactive Room Objects
    this.drawRoomObjects();
  }

  private drawRoomObjects(): void {
    const objGfx = this.add.graphics().setDepth(3);

    // 1. Power Lever (Styled as Mario P-Switch / Industrial Switch: x=100, y=180)
    // Blue/Red Switch Block base
    objGfx.fillStyle(0xdc2626, 1);
    objGfx.fillRoundedRect(84, 164, 32, 32, 5);
    objGfx.fillStyle(0xfacc15, 1);
    objGfx.fillCircle(100, 180, 10);
    objGfx.lineStyle(2, 0x78350f, 1);
    objGfx.strokeRoundedRect(84, 164, 32, 32, 5);
    // Chunky Switch Handle
    objGfx.fillStyle(0xffffff, 1);
    objGfx.fillRect(98, 172, 4, 16);
    this.add.text(100, 207, 'P-SWITCH LEVER', {
      fontSize: '10px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: '#fde047'
    }).setOrigin(0.5).setDepth(3);

    // 2. Exit Terminal (Styled as Classic Golden Question Mark Block [?]: x=240, y=180)
    // Golden Cube Block
    objGfx.fillStyle(0xf59e0b, 1); // Gold block body
    objGfx.fillRoundedRect(224, 164, 32, 32, 3);
    // Darker Beveled edge
    objGfx.lineStyle(2, 0xb45309, 1);
    objGfx.strokeRoundedRect(224, 164, 32, 32, 3);
    // 4 Corner Rivets
    objGfx.fillStyle(0x78350f, 1);
    objGfx.fillRect(226, 166, 3, 3);
    objGfx.fillRect(251, 166, 3, 3);
    objGfx.fillRect(226, 191, 3, 3);
    objGfx.fillRect(251, 191, 3, 3);
    // White Question Mark [?]
    this.add.text(240, 180, '?', {
      fontSize: '20px',
      fontFamily: 'Impact, monospace',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#b45309',
      strokeThickness: 2
    }).setOrigin(0.5).setDepth(4);
    this.add.text(240, 207, '[?] TERMINAL', {
      fontSize: '10px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: '#fde047'
    }).setOrigin(0.5).setDepth(3);

    // 3. Water Valve (Styled as Green Warp Pipe with Brass Valve: x=435, y=180)
    // Green Pipe Base
    objGfx.fillStyle(0x16a34a, 1);
    objGfx.fillRect(422, 175, 26, 18);
    objGfx.fillStyle(0x22c55e, 1);
    objGfx.fillRect(420, 168, 30, 8); // Rim
    // Brass Valve Wheel
    objGfx.fillStyle(0xd97706, 1);
    objGfx.fillCircle(435, 162, 11);
    objGfx.lineStyle(2, 0xfde047, 1);
    objGfx.strokeCircle(435, 162, 11);
    objGfx.lineBetween(426, 162, 444, 162);
    objGfx.lineBetween(435, 153, 435, 171);
    this.add.text(435, 207, 'PIPE VALVE', {
      fontSize: '10px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: '#86efac'
    }).setOrigin(0.5).setDepth(3);

    // 4. Floor Drain (Styled as Sewer Warp Pipe Grate: x=540, y=380)
    objGfx.fillStyle(0x15803d, 1);
    objGfx.fillCircle(540, 380, 22);
    objGfx.lineStyle(3, 0x16a34a, 1);
    objGfx.strokeCircle(540, 380, 22);
    // Dark Iron Grate bars
    objGfx.lineStyle(2, 0x1e293b, 1);
    objGfx.lineBetween(524, 380, 556, 380);
    objGfx.lineBetween(540, 364, 540, 396);
    objGfx.lineBetween(528, 370, 552, 370);
    objGfx.lineBetween(528, 390, 552, 390);
    this.add.text(540, 412, 'DRAIN PIPE (-5s)', {
      fontSize: '10px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: '#86efac'
    }).setOrigin(0.5).setDepth(3);

    // 5. Exit Door
    this.updateExitDoorGraphics();
  }

  private updateExitDoorGraphics(): void {
    const doorGfx = this.add.graphics().setDepth(4);
    doorGfx.clear();
    const unlocked = this.sim ? this.sim.state.doorUnlocked : false;

    // Mario Castle Archway & Portcullis
    // Stone Arch Frame
    doorGfx.fillStyle(0x44403c, 1);
    doorGfx.fillRoundedRect(906, 240, 16, 96, 4);
    doorGfx.lineStyle(2, 0x78716c, 1);
    doorGfx.strokeRoundedRect(906, 240, 16, 96, 4);

    // Door Portal / Iron Gate
    doorGfx.fillStyle(unlocked ? 0x16a34a : 0x7f1d1d, 1);
    doorGfx.fillRect(912, 246, 8, 84);

    // Gate Bars if locked
    if (!unlocked) {
      doorGfx.lineStyle(1.5, 0xdc2626, 1);
      for (let y = 250; y < 330; y += 12) {
        doorGfx.lineBetween(910, y, 920, y);
      }
    } else {
      // Golden Castle Victory Glow
      doorGfx.lineStyle(2, 0xfacc15, 1);
      doorGfx.lineBetween(912, 246, 912, 330);
    }

    this.add.text(900, 230, unlocked ? 'CASTLE GATE [OPEN]' : 'CASTLE GATE [LOCKED]', {
      fontSize: '9px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: unlocked ? '#86efac' : '#fca5a5'
    }).setOrigin(0.5).setDepth(4);
  }

  private setupMemoryChips(): void {
    const chips = storage.getData().collectedChips;

    // Chip 1: Control Room (x=90, y=430)
    if (!chips.CHIP_CONTROL) {
      this.chipGfx.CHIP_CONTROL = this.createChipGraphic(90, 430);
    }
    // Chip 2: Pump Room (x=380, y=430)
    if (!chips.CHIP_PUMP) {
      this.chipGfx.CHIP_PUMP = this.createChipGraphic(380, 430);
    }
    // Chip 3: Exit Corridor (x=870, y=160)
    if (!chips.CHIP_EXIT) {
      this.chipGfx.CHIP_EXIT = this.createChipGraphic(870, 160);
    }
  }

  private createChipGraphic(x: number, y: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics().setDepth(6);

    // Mario Super Star (★ Power Star)
    // Golden Aura
    g.fillStyle(0xfde047, 0.4);
    g.fillCircle(x, y, 14);

    // Five-pointed Gold Star
    g.fillStyle(0xfacc15, 1);
    const points = 5;
    const outerR = 11;
    const innerR = 5;
    const starPts: { x: number; y: number }[] = [];
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / points - Math.PI / 2;
      starPts.push({ x: x + Math.cos(angle) * r, y: y + Math.sin(angle) * r });
    }
    g.beginPath();
    g.moveTo(starPts[0].x, starPts[0].y);
    for (let i = 1; i < starPts.length; i++) {
      g.lineTo(starPts[i].x, starPts[i].y);
    }
    g.closePath();
    g.fillPath();
    g.lineStyle(1.5, 0xd97706, 1);
    g.strokePath();

    // Classic Star Eyes
    g.fillStyle(0x000000, 1);
    g.fillRect(x - 3, y - 2, 2, 4);
    g.fillRect(x + 1, y - 2, 2, 4);

    return g;
  }

  update(_time: number, delta: number): void {
    // Clamp dt to 0.1s max to prevent tab-switch delta time spikes from draining the clock
    const dt = Math.min(delta / 1000, 0.1);
    if (this.sim.state.isGameOver) return;

    // Read Input
    const left = this.cursors.left.isDown || this.wasdKeys.A.isDown;
    const right = this.cursors.right.isDown || this.wasdKeys.D.isDown;
    const up = this.cursors.up.isDown || this.wasdKeys.W.isDown;
    const down = this.cursors.down.isDown || this.wasdKeys.S.isDown;

    if (left) this.facingRight = false;
    else if (right) this.facingRight = true;

    this.isWalking = left || right || up || down;
    if (this.isWalking) {
      this.walkCycleTimer += dt * 11;
    } else {
      this.walkCycleTimer = 0;
    }

    // Step Pure Simulation
    this.sim.update(dt, { left, right, up, down });

    // Render Dynamic Elements
    this.renderPlayer();
    this.renderGhostReplay();
    this.renderEnvironmentalEffects(dt);
    this.checkProximityHighlights();
    this.updateExitDoorGraphics();

    // Critical 10s Screen Shake & Heartbeat
    if (this.sim.state.timeLeft <= 10.0 && this.sim.state.timeLeft > 0) {
      this.heartbeatTimer += dt;
      if (this.heartbeatTimer >= 0.95) {
        this.heartbeatTimer = 0;
        this.cameras.main.shake(180, 0.008);
        soundSynth.playHeartbeat();
      }
    }
  }

  private renderPlayer(): void {
    this.playerGfx.clear();
    const p = this.sim.state.player;

    const dir = this.facingRight ? 1 : -1;
    const walkBob = this.isWalking ? Math.sin(this.walkCycleTimer) * 2.5 : 0;
    const legSwing = this.isWalking ? Math.cos(this.walkCycleTimer) * 3.5 : 0;

    const px = p.x;
    const py = p.y + walkBob;

    // 1. Ground Shadow
    this.playerGfx.fillStyle(0x000000, 0.4);
    this.playerGfx.fillEllipse(px, p.y + 15, 24, 10);

    // 2. Work Boots (Animated Walk Cycle)
    this.playerGfx.fillStyle(0x59280d, 1);
    this.playerGfx.fillRoundedRect(px - 9, py + 8 + legSwing, 8, 7, 2);
    this.playerGfx.fillRoundedRect(px + 1, py + 8 - legSwing, 8, 7, 2);

    // 3. Blue Denim Overalls (Torso + Legs)
    this.playerGfx.fillStyle(0x1d4ed8, 1);
    this.playerGfx.fillRect(px - 8, py + 2, 16, 8); // pants waist/hips
    this.playerGfx.fillRect(px - 6, py - 4, 12, 7); // front bib

    // Suspenders
    this.playerGfx.fillRect(px - 7, py - 6, 3, 7);
    this.playerGfx.fillRect(px + 4, py - 6, 3, 7);

    // Golden Yellow Brass Buttons
    this.playerGfx.fillStyle(0xfacc15, 1);
    this.playerGfx.fillCircle(px - 5.5, py - 2, 1.8);
    this.playerGfx.fillCircle(px + 5.5, py - 2, 1.8);

    // 4. Red Undershirt & Sleeves
    this.playerGfx.fillStyle(0xdc2626, 1);
    this.playerGfx.fillRect(px - 3, py - 7, 6, 3);
    this.playerGfx.fillRect(px - 11, py - 4, 4, 7);
    this.playerGfx.fillRect(px + 7, py - 4, 4, 7);

    // 5. White Cartoon Work Gloves
    this.playerGfx.fillStyle(0xffffff, 1);
    this.playerGfx.fillCircle(px - 9, py + 4, 3.2);
    this.playerGfx.fillCircle(px + 9, py + 4, 3.2);

    // 6. Head & Face (Peach Skin Tone)
    this.playerGfx.fillStyle(0xfbd38d, 1);
    this.playerGfx.fillRoundedRect(px - 8, py - 17, 16, 11, 3);

    // Big Cartoon Nose (faces movement direction)
    this.playerGfx.fillStyle(0xf6ad55, 1);
    this.playerGfx.fillCircle(px + dir * 6, py - 11, 3.8);

    // Iconic Bushy Mustache
    this.playerGfx.fillStyle(0x451a03, 1);
    this.playerGfx.fillRoundedRect(px + dir * 2 - 5, py - 9, 10, 4, 2);

    // Eye (White + Dark Pupil)
    this.playerGfx.fillStyle(0xffffff, 1);
    this.playerGfx.fillRect(px + dir * 2, py - 15, 4, 4);
    this.playerGfx.fillStyle(0x000000, 1);
    this.playerGfx.fillRect(px + dir * 3.5, py - 14, 2, 2.5);

    // Sideburn
    this.playerGfx.fillStyle(0x451a03, 1);
    this.playerGfx.fillRect(px - dir * 6, py - 14, 3, 4);

    // 7. Red Cap with Forward Visor
    this.playerGfx.fillStyle(0xdc2626, 1);
    this.playerGfx.fillRoundedRect(px - 10, py - 22, 20, 8, 4);
    this.playerGfx.fillRoundedRect(px + dir * 3 - 5, py - 16, 12, 3, 1.5);

    // White cap emblem badge
    this.playerGfx.fillStyle(0xffffff, 0.95);
    this.playerGfx.fillCircle(px - dir * 1, py - 19, 3);
    // Red Initial
    this.playerGfx.fillStyle(0xdc2626, 1);
    this.playerGfx.fillRect(px - dir * 1 - 1.2, py - 20.2, 2.4, 2.4);
  }

  private renderGhostReplay(): void {
    this.ghostGfx.clear();
    const previousGhost = storage.getData().previousGhost;
    if (!previousGhost || previousGhost.length === 0) return;

    const currentElapsedTime = 60 - this.sim.state.timeLeft;
    // Find matching ghost frame
    let closestPoint = previousGhost[0];
    let minDiff = 999;
    for (const pt of previousGhost) {
      const diff = Math.abs(pt.time - currentElapsedTime);
      if (diff < minDiff) {
        minDiff = diff;
        closestPoint = pt;
      }
    }

    if (closestPoint && minDiff < 0.5) {
      // Golden Amber Timeline Echo (NO generic AI purple)
      this.ghostGfx.fillStyle(0xd97706, 0.35);
      this.ghostGfx.fillRoundedRect(closestPoint.x - 8, closestPoint.y - 18, 16, 28, 4);
      this.ghostGfx.lineStyle(1.5, 0xf59e0b, 0.7);
      this.ghostGfx.strokeRoundedRect(closestPoint.x - 8, closestPoint.y - 18, 16, 28, 4);
    }
  }

  private renderEnvironmentalEffects(dt: number): void {
    // 1. Water Flooding
    this.waterLayer.clear();
    if (this.sim.state.floorFlooded) {
      this.waterAnimTimer += dt * 3;
      const rooms = GameSimulation.ROOMS;
      for (const key of Object.keys(rooms) as (keyof typeof rooms)[]) {
        const r = rooms[key];
        this.waterLayer.fillStyle(0x0284c7, 0.35);
        this.waterLayer.fillRect(r.x, r.y, r.w, r.h);

        // Animated ripple lines
        this.waterLayer.lineStyle(1.5, 0x38bdf8, 0.4);
        for (let y = r.y + 20; y < r.y + r.h; y += 45) {
          const waveOffset = Math.sin(this.waterAnimTimer + y * 0.05) * 8;
          this.waterLayer.lineBetween(r.x + 10, y + waveOffset, r.x + r.w - 10, y + waveOffset);
        }
      }
      // Fill doorways
      this.waterLayer.fillStyle(0x0284c7, 0.35);
      this.waterLayer.fillRect(318, 250, 24, 80);
      this.waterLayer.fillRect(618, 250, 24, 80);
    }

    // 2. Fire Hazard Wall in Exit Corridor
    this.fireGfx.clear();
    if (this.sim.state.fireBurning) {
      this.fireAnimTimer += dt * 10;
      // Draw a continuous wall of fire spanning across the corridor from y=110 to y=470
      for (let y = 118; y < 470; y += 24) {
        const pulse = Math.sin(this.fireAnimTimer + y * 0.25) * 4;
        const fx = 765 + Math.cos(this.fireAnimTimer * 0.8 + y) * 3;

        this.fireGfx.fillStyle(0xdc2626, 0.85); // Outer Red Flame
        this.fireGfx.fillCircle(fx, y, 22 + pulse);
        this.fireGfx.fillStyle(0xf97316, 0.9);  // Mid Orange Flame
        this.fireGfx.fillCircle(fx + (Math.sin(y) * 2), y, 14 + pulse * 0.7);
        this.fireGfx.fillStyle(0xfef08a, 0.95); // White-Hot Yellow Core
        this.fireGfx.fillCircle(fx, y, 7 + pulse * 0.4);
      }

      // Safety warning stripes
      this.fireGfx.lineStyle(2, 0xf59e0b, 0.8);
      this.fireGfx.lineBetween(735, 105, 735, 475);
      this.fireGfx.lineBetween(795, 105, 795, 475);
    }

    // 3. Darkness Layer when Power is OFF
    this.darknessLayer.clear();
    if (!this.sim.state.powerOn) {
      // Dark overlay
      this.darknessLayer.fillStyle(0x020408, 0.88);
      this.darknessLayer.fillRect(0, 0, 960, 540);

      // Player Flashlight circle
      const p = this.sim.state.player;
      this.darknessLayer.fillStyle(0x1e293b, 0.3);
      this.darknessLayer.fillCircle(p.x, p.y, 80);

      // Reveal glowing phosphor code in Control Room
      this.glowingCodeText.setAlpha(0.95);
    } else {
      this.glowingCodeText.setAlpha(0);
    }
  }

  private checkProximityHighlights(): void {
    this.objectHighlights.clear();
    const p = this.sim.state.player;
    let nearestObj: string | null = null;
    let promptText = '';

    // Proximity targets
    const targets = [
      { id: 'lever', x: 100, y: 180, name: 'Power Lever', action: 'Press [E] to Toggle Power' },
      { id: 'terminal', x: 240, y: 180, name: 'Exit Terminal', action: 'Press [E] to Enter Exit Code' },
      { id: 'valve', x: 435, y: 180, name: 'Water Valve', action: 'Press [E] to Open Sprinkler Valve' },
      { id: 'drain', x: 540, y: 380, name: 'Floor Drain', action: 'Press [E] to Drain Water (-5s)' },
      { id: 'chip_ctrl', x: 90, y: 430, name: 'Chip 1', action: 'Press [E] to Collect Memory Chip' },
      { id: 'chip_pump', x: 380, y: 430, name: 'Chip 2', action: 'Press [E] to Collect Memory Chip' },
      { id: 'chip_exit', x: 870, y: 160, name: 'Chip 3', action: 'Press [E] to Collect Memory Chip' }
    ];

    for (const t of targets) {
      // Don't prompt for already collected chips
      if (t.id === 'chip_ctrl' && storage.getData().collectedChips.CHIP_CONTROL) continue;
      if (t.id === 'chip_pump' && storage.getData().collectedChips.CHIP_PUMP) continue;
      if (t.id === 'chip_exit' && storage.getData().collectedChips.CHIP_EXIT) continue;

      const dist = Math.hypot(p.x - t.x, p.y - t.y);
      if (dist < 42) {
        nearestObj = t.id;
        promptText = t.action;

        // Draw pulsing highlight ring
        const pulse = 24 + Math.sin(this.time.now * 0.008) * 3;
        this.objectHighlights.lineStyle(2, 0x38bdf8, 0.8);
        this.objectHighlights.strokeCircle(t.x, t.y, pulse);
        break;
      }
    }

    this.activePromptObject = nearestObj;
    this.scene.get('HudScene').events.emit('update-prompt', promptText);
  }

  private tryInteract(): void {
    if (!this.activePromptObject || this.sim.state.isGameOver) return;

    switch (this.activePromptObject) {
      case 'lever':
        this.sim.interactLever();
        break;
      case 'valve':
        this.sim.interactValve();
        break;
      case 'drain':
        this.sim.interactDrain();
        break;
      case 'terminal':
        if (!this.sim.state.powerOn) {
          soundSynth.playAccessDenied();
          this.scene.get('HudScene').events.emit('terminal-error', 'TERMINAL OFFLINE - Power Required');
        } else {
          this.scene.get('HudScene').events.emit('open-terminal');
        }
        break;
      case 'chip_ctrl':
        this.sim.collectChip('CHIP_CONTROL');
        break;
      case 'chip_pump':
        this.sim.collectChip('CHIP_PUMP');
        break;
      case 'chip_exit':
        this.sim.collectChip('CHIP_EXIT');
        break;
    }
  }

  private playSimulationSound(sound: string): void {
    switch (sound) {
      case 'lever_on':
        soundSynth.playLever(true);
        break;
      case 'lever_off':
        soundSynth.playLever(false);
        break;
      case 'valve_turn':
        soundSynth.playValve();
        break;
      case 'drain_suction':
        soundSynth.playDrain();
        break;
      case 'access_granted':
        soundSynth.playAccessGranted();
        break;
      case 'access_denied':
        soundSynth.playAccessDenied();
        break;
      case 'terminal_offline':
        soundSynth.playAccessDenied();
        break;
      case 'chip_pickup':
        soundSynth.playChipPickup();
        break;
    }
  }

  private handleGameOver(ending: EndingType): void {
    let deathMsg = '';
    switch (ending) {
      case 'ELECTROCUTED':
        soundSynth.playElectrocute();
        this.cameras.main.shake(400, 0.025);
        deathMsg = '⚡ ELECTROCUTED! (Power was ON while floor was flooded)';
        break;
      case 'BURNED':
        soundSynth.playBurn();
        this.cameras.main.shake(400, 0.025);
        deathMsg = '🔥 BURNED! (Turn water valve to put out fire)';
        break;
      case 'EXPLODED':
        soundSynth.playExplosion();
        this.cameras.main.shake(600, 0.035);
        deathMsg = '💥 60 SECONDS EXPIRED! (Facility Exploded)';
        break;
      case 'SECRET':
        soundSynth.playSecretShutdown();
        deathMsg = '★ SECRET SHUTDOWN ACTIVATED! ★';
        break;
      case 'ESCAPED':
        soundSynth.playAccessGranted();
        deathMsg = '★ ESCAPE SUCCESSFUL! ★';
        break;
    }

    if (deathMsg) {
      const banner = this.add.text(480, 270, deathMsg, {
        fontFamily: 'monospace',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#7f1d1d',
        padding: { x: 18, y: 10 }
      }).setOrigin(0.5).setDepth(200);
      this.tweens.add({
        targets: banner,
        scale: { from: 0.85, to: 1.05 },
        duration: 300,
        yoyo: true,
        repeat: 2
      });
    }

    this.time.delayedCall(1600, () => {
      this.scene.stop('HudScene');
      this.scene.start('GameOverScene', {
        ending,
        timeLeft: this.sim.state.timeLeft,
        loopsCount: storage.getData().loopsCount
      });
    });
  }

  public restartLoop(): void {
    this.sim.resetLoop();
    this.scene.restart();
  }
}
