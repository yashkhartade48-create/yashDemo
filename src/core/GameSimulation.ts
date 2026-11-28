import { ChipId, EndingType, FacilityState, GhostPoint, RoomId } from './types';
import { storage } from './Storage';

export interface SimulationEvents {
  onTimePenalty: (seconds: number) => void;
  onCodeDiscovered: () => void;
  onChipCollected: (chip: ChipId) => void;
  onGameOver: (ending: EndingType) => void;
  onSoundTrigger: (soundName: string) => void;
}

export class GameSimulation {
  public state: FacilityState;
  public ghostTrail: GhostPoint[] = [];
  private ghostRecordTimer = 0;
  private events: SimulationEvents;

  // Room Bounding Boxes (Canvas is 960 x 540)
  // Left: Control Room (x: 40 - 320, y: 100 - 480)
  // Center: Pump Room (x: 340 - 620, y: 100 - 480)
  // Right: Exit Corridor (x: 640 - 920, y: 100 - 480)
  // Doorways: y: 250 - 330 at x=320..340 and x=620..640
  public static readonly ROOMS: Record<RoomId, { x: number; y: number; w: number; h: number; name: string }> = {
    CONTROL_ROOM: { x: 40, y: 100, w: 280, h: 380, name: 'Control Room' },
    PUMP_ROOM: { x: 340, y: 100, w: 280, h: 380, name: 'Pump Room' },
    EXIT_CORRIDOR: { x: 640, y: 100, w: 280, h: 380, name: 'Exit Corridor' }
  };

  constructor(events: SimulationEvents) {
    this.events = events;
    this.state = this.getInitialState();
  }

  public getInitialState(): FacilityState {
    return {
      powerOn: true,
      valveOpen: false,
      floorFlooded: false,
      fireBurning: true,
      doorUnlocked: false,
      timeLeft: 60.0,
      isGameOver: false,
      activeEnding: null,
      player: {
        x: 100,
        y: 290,
        vx: 0,
        vy: 0,
        speed: 180
      }
    };
  }

  public resetLoop(): void {
    const currentGhost = [...this.ghostTrail];
    storage.incrementLoop(currentGhost);
    this.ghostTrail = [];
    this.ghostRecordTimer = 0;
    this.state = this.getInitialState();
  }

  public update(dt: number, input: { left: boolean; right: boolean; up: boolean; down: boolean }): void {
    if (this.state.isGameOver) return;

    // Countdown timer step
    this.state.timeLeft -= dt;
    if (this.state.timeLeft <= 0) {
      this.state.timeLeft = 0;
      this.triggerEnding('EXPLODED');
      return;
    }

    // Movement calculation
    let dx = 0;
    let dy = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    const currentSpeed = this.state.floorFlooded ? this.state.player.speed * 0.75 : this.state.player.speed;
    const targetX = this.state.player.x + dx * currentSpeed * dt;
    const targetY = this.state.player.y + dy * currentSpeed * dt;

    // Constrain player within navigable facility bounds
    this.applyPlayerMovement(targetX, targetY);

    // Hazard Checks
    this.checkHazards();

    // Ghost recording (every 100ms)
    this.ghostRecordTimer += dt;
    if (this.ghostRecordTimer >= 0.1) {
      this.ghostRecordTimer = 0;
      this.ghostTrail.push({
        x: Math.round(this.state.player.x),
        y: Math.round(this.state.player.y),
        time: Math.round((60 - this.state.timeLeft) * 10) / 10
      });
    }

    // Code revelation when power is OFF and player is in Control Room
    if (!this.state.powerOn && this.getRoomForPosition(this.state.player.x, this.state.player.y) === 'CONTROL_ROOM') {
      if (!storage.getData().codeDiscovered) {
        storage.discoverCode();
        this.events.onCodeDiscovered();
      }
    }
  }

  private applyPlayerMovement(targetX: number, targetY: number): void {
    // Check if target position is inside any room or doorway corridor
    const valid = this.isNavigable(targetX, targetY);
    if (valid) {
      this.state.player.x = targetX;
      this.state.player.y = targetY;
    } else {
      // Try sliding X
      if (this.isNavigable(targetX, this.state.player.y)) {
        this.state.player.x = targetX;
      } else if (this.isNavigable(this.state.player.x, targetY)) {
        this.state.player.y = targetY;
      }
    }
  }

  public isNavigable(x: number, y: number): boolean {
    const r = 10; // player collision radius

    // Rooms
    for (const key of Object.keys(GameSimulation.ROOMS) as RoomId[]) {
      const room = GameSimulation.ROOMS[key];
      if (
        x - r >= room.x &&
        x + r <= room.x + room.w &&
        y - r >= room.y &&
        y + r <= room.y + room.h
      ) {
        return true;
      }
    }

    // Doorway 1 (Control Room <-> Pump Room): Seamless bridge across x=320..340
    if (x >= 295 && x <= 365 && y >= 225 && y <= 355) {
      return true;
    }

    // Doorway 2 (Pump Room <-> Exit Corridor): Seamless bridge across x=620..640
    if (x >= 595 && x <= 665 && y >= 225 && y <= 355) {
      return true;
    }

    // Exit Door Threshold at far right (x: 880..935, y: 225..355)
    if (this.state.doorUnlocked && x >= 880 && x <= 935 && y >= 225 && y <= 355) {
      return true;
    }

    return false;
  }

  private checkHazards(): void {
    // 1. Electrocution: Power ON while floor is flooded
    if (this.state.powerOn && this.state.floorFlooded) {
      this.triggerEnding('ELECTROCUTED');
      return;
    }

    // 2. Fire: Player touches burning fire wall in Exit Corridor (blocks corridor at x: 740..795)
    if (this.state.fireBurning) {
      if (this.state.player.x >= 735 && this.state.player.x <= 800) {
        this.triggerEnding('BURNED');
        return;
      }
    }

    // 3. Escape: Player reaches unlocked Exit Door at far right
    if (this.state.doorUnlocked && this.state.player.x >= 895 && this.state.player.y >= 235 && this.state.player.y <= 345) {
      this.triggerEnding('ESCAPED');
      return;
    }
  }

  public getRoomForPosition(x: number, y: number): RoomId {
    if (x < 330) return 'CONTROL_ROOM';
    if (x < 630) return 'PUMP_ROOM';
    return 'EXIT_CORRIDOR';
  }

  // --- Object Interactions ---

  // Power Lever
  public interactLever(): void {
    if (this.state.isGameOver) return;

    // Check if player has all 3 memory chips
    const chips = storage.getData().collectedChips;
    const allChips = chips.CHIP_CONTROL && chips.CHIP_PUMP && chips.CHIP_EXIT;

    if (allChips) {
      // Secret ending triggered!
      this.triggerEnding('SECRET');
      return;
    }

    // Normal power toggle
    this.state.powerOn = !this.state.powerOn;
    this.events.onSoundTrigger(this.state.powerOn ? 'lever_on' : 'lever_off');

    // If power turned ON while flooded -> Instant Electrocution!
    if (this.state.powerOn && this.state.floorFlooded) {
      this.triggerEnding('ELECTROCUTED');
    }
  }

  // Water Valve
  public interactValve(): void {
    if (this.state.isGameOver) return;
    this.state.valveOpen = true;
    this.state.fireBurning = false; // Extinguishes fire!
    this.state.floorFlooded = true; // Floods facility!
    this.events.onSoundTrigger('valve_turn');

    // If power was ON when flooding occurs -> Instant Electrocution!
    if (this.state.powerOn) {
      this.triggerEnding('ELECTROCUTED');
    }
  }

  // Floor Drain
  public interactDrain(): void {
    if (this.state.isGameOver) return;
    if (this.state.floorFlooded) {
      this.state.floorFlooded = false;
      this.state.timeLeft = Math.max(0, this.state.timeLeft - 5);
      this.events.onSoundTrigger('drain_suction');
      this.events.onTimePenalty(5);
      if (this.state.timeLeft <= 0) {
        this.triggerEnding('EXPLODED');
      }
    }
  }

  // Exit Terminal Code Submission
  public submitDoorCode(enteredCode: string): boolean {
    if (this.state.isGameOver) return false;
    if (!this.state.powerOn) {
      this.events.onSoundTrigger('terminal_offline');
      return false;
    }

    const actualCode = storage.getData().doorCode;
    if (enteredCode === actualCode) {
      this.state.doorUnlocked = true;
      this.events.onSoundTrigger('access_granted');
      return true;
    } else {
      this.state.timeLeft = Math.max(0, this.state.timeLeft - 10);
      this.events.onSoundTrigger('access_denied');
      this.events.onTimePenalty(10);
      if (this.state.timeLeft <= 0) {
        this.triggerEnding('EXPLODED');
      }
      return false;
    }
  }

  // Pick up Chip
  public collectChip(chip: ChipId): void {
    if (!storage.getData().collectedChips[chip]) {
      storage.collectChip(chip);
      this.events.onChipCollected(chip);
      this.events.onSoundTrigger('chip_pickup');
    }
  }

  public triggerEnding(ending: EndingType): void {
    if (this.state.isGameOver) return;
    this.state.isGameOver = true;
    this.state.activeEnding = ending;
    storage.unlockEnding(ending);
    this.events.onGameOver(ending);
  }
}
