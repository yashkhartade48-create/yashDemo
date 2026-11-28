export class HealthComponent {
  constructor(maxHealth = 100, onDeath = null) {
    this.maxHealth = maxHealth;
    this.currentHealth = maxHealth;
    this.onDeath = onDeath;
    this.isDead = false;
  }

  takeDamage(amount) {
    if (this.isDead) return;
    this.currentHealth = Math.max(0, this.currentHealth - amount);

    if (this.currentHealth === 0) {
      this.isDead = true;
      if (this.onDeath) this.onDeath();
    }
  }

  heal(amount) {
    if (this.isDead) return;
    this.currentHealth = Math.min(this.maxHealth, this.currentHealth + amount);
  }

  reset() {
    this.currentHealth = this.maxHealth;
    this.isDead = false;
  }
}
