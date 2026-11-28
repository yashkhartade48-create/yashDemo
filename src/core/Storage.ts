import { ChipId, EndingType, GhostPoint, PersistentData } from './types';

const STORAGE_KEY = 'loop60_persistent_save';

export class StorageManager {
  private data: PersistentData;

  constructor() {
    this.data = this.load();
  }

  private generateDoorCode(): string {
    const digits = Math.floor(1000 + Math.random() * 9000).toString();
    return digits;
  }

  private createDefaultData(): PersistentData {
    return {
      doorCode: this.generateDoorCode(),
      codeDiscovered: false,
      collectedChips: {
        CHIP_CONTROL: false,
        CHIP_PUMP: false,
        CHIP_EXIT: false
      },
      discoveredEndings: {
        ESCAPED: false,
        EXPLODED: false,
        ELECTROCUTED: false,
        BURNED: false,
        SECRET: false
      },
      loopsCount: 1,
      previousGhost: [],
      journalNotes: [
        'FACILITY PROTOCOL: Emergency override sequence initiates a 60-second self-destruct cycle.',
        'LOG: The reactor lever toggles main power.',
        'LOG: Exit corridor is blocked by high-intensity fire.',
        'LOG: Central pump system controls drainage and sprinkler valves.'
      ]
    };
  }

  public load(): PersistentData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.doorCode) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Storage read failed, creating new game state:', e);
    }
    const def = this.createDefaultData();
    this.save(def);
    return def;
  }

  public save(data?: PersistentData): void {
    if (data) this.data = data;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) {
      console.warn('Storage write failed:', e);
    }
  }

  public getData(): PersistentData {
    return this.data;
  }

  public incrementLoop(newGhost: GhostPoint[]): void {
    this.data.loopsCount += 1;
    this.data.previousGhost = newGhost;
    this.save();
  }

  public discoverCode(): void {
    if (!this.data.codeDiscovered) {
      this.data.codeDiscovered = true;
      this.data.journalNotes.push(
        `[LOOP CLUE] Glowing Phosphor Code discovered on Control Room wall: ${this.data.doorCode}`
      );
      this.save();
    }
  }

  public collectChip(chip: ChipId): void {
    if (!this.data.collectedChips[chip]) {
      this.data.collectedChips[chip] = true;
      const chipNames: Record<ChipId, string> = {
        CHIP_CONTROL: 'Memory Chip 01 (Found in Control Console)',
        CHIP_PUMP: 'Memory Chip 02 (Found behind Pump Pipes)',
        CHIP_EXIT: 'Memory Chip 03 (Found in Exit Locker)'
      };
      this.data.journalNotes.push(
        `[RECOVERED FRAGMENT] ${chipNames[chip]}: "...We designed the Loop 60 test to prove survival under extreme crisis..."`
      );
      this.save();
    }
  }

  public unlockEnding(ending: EndingType): void {
    if (!this.data.discoveredEndings[ending]) {
      this.data.discoveredEndings[ending] = true;
      this.save();
    }
  }

  public resetNewGame(): PersistentData {
    this.data = this.createDefaultData();
    this.save();
    return this.data;
  }
}

export const storage = new StorageManager();
