export class GameState {
  constructor() {
    this.score = 0;
    this.isGameOver = false;
    this.isPaused = false;
    this.listeners = new Set();
  }

  addListener(callback) {
    this.listeners.add(callback);
  }

  removeListener(callback) {
    this.listeners.delete(callback);
  }

  notify() {
    for (const listener of this.listeners) {
      listener(this);
    }
  }

  addScore(points) {
    if (this.isGameOver) return;
    this.score += points;
    this.notify();
  }

  triggerGameOver() {
    this.isGameOver = true;
    this.notify();
  }

  restart() {
    this.score = 0;
    this.isGameOver = false;
    this.isPaused = false;
    this.notify();
  }
}
