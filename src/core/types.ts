export type EndingType =
  | 'ESCAPED'
  | 'EXPLODED'
  | 'ELECTROCUTED'
  | 'BURNED'
  | 'SECRET';

export type RoomId = 'CONTROL_ROOM' | 'PUMP_ROOM' | 'EXIT_CORRIDOR';

export type ChipId = 'CHIP_CONTROL' | 'CHIP_PUMP' | 'CHIP_EXIT';

export interface GhostPoint {
  x: number;
  y: number;
  time: number;
}

export interface PersistentData {
  doorCode: string;
  codeDiscovered: boolean;
  collectedChips: Record<ChipId, boolean>;
  discoveredEndings: Record<EndingType, boolean>;
  loopsCount: number;
  previousGhost: GhostPoint[];
  journalNotes: string[];
}

export interface InteractiveObject {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  actionText: string;
}

export interface FacilityState {
  powerOn: boolean;
  valveOpen: boolean;
  floorFlooded: boolean;
  fireBurning: boolean;
  doorUnlocked: boolean;
  timeLeft: number;
  isGameOver: boolean;
  activeEnding: EndingType | null;
  player: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    speed: number;
  };
}
