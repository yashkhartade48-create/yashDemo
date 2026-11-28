import {
  Vector3,
  Color3,
  MeshBuilder,
  StandardMaterial
} from '@babylonjs/core';
import { GameEngine } from './core/Engine.js';
import { GameState } from './core/GameState.js';
import { MovementComponent } from './components/Movement.js';
import { HealthComponent } from './components/Health.js';
import { SpawnerComponent } from './components/Spawner.js';

// Setup Core Engine & State
const gameEngine = new GameEngine('renderCanvas');
const scene = gameEngine.scene;
const gameState = new GameState();

// UI Elements
const scoreDisplay = document.getElementById('score-display');
const healthDisplay = document.getElementById('health-display');

gameState.addListener((state) => {
  if (scoreDisplay) scoreDisplay.textContent = state.score;
  if (healthDisplay) healthDisplay.textContent = playerHealth.currentHealth;
});

// 1. Arena / Floor (Shapes first for fast iteration)
const ground = MeshBuilder.CreateGround('ground', { width: 30, height: 30 }, scene);
const groundMat = new StandardMaterial('groundMat', scene);
groundMat.diffuseColor = new Color3(0.12, 0.16, 0.24);
groundMat.specularColor = new Color3(0.05, 0.05, 0.05);
ground.material = groundMat;

// Arena Boundary Walls
const createWall = (name, x, z, width, depth) => {
  const wall = MeshBuilder.CreateBox(name, { width, height: 1.5, depth }, scene);
  wall.position = new Vector3(x, 0.75, z);
  const wallMat = new StandardMaterial(name + 'Mat', scene);
  wallMat.diffuseColor = new Color3(0.2, 0.3, 0.45);
  wall.material = wallMat;
  return wall;
};
createWall('wallN', 0, 15, 30, 0.5);
createWall('wallS', 0, -15, 30, 0.5);
createWall('wallE', 15, 0, 0.5, 30);
createWall('wallW', -15, 0, 0.5, 30);

// 2. Player Mesh (Hero Box)
const playerMesh = MeshBuilder.CreateBox('player', { size: 1.2 }, scene);
playerMesh.position = new Vector3(0, 0.6, 0);
const playerMat = new StandardMaterial('playerMat', scene);
playerMat.diffuseColor = new Color3(0.2, 0.6, 1.0);
playerMat.emissiveColor = new Color3(0.05, 0.15, 0.3);
playerMesh.material = playerMat;

// Reusable Components
const playerMovement = new MovementComponent(playerMesh, { speed: 12 });
const playerHealth = new HealthComponent(100, () => {
  gameState.triggerGameOver();
  if (healthDisplay) healthDisplay.textContent = '0 (GAME OVER - Press R)';
});

// 3. Spawner & Game Entities
const spawner = new SpawnerComponent(scene, { spawnInterval: 0.8 });
let hazards = [];
let pickups = [];

function spawnHazard() {
  if (gameState.isGameOver) return;
  const h = spawner.createHazardShape();
  hazards.push({ mesh: h, fallSpeed: 6 + Math.random() * 4, rotSpeed: Math.random() * 2 });
}

function spawnPickup() {
  if (gameState.isGameOver || pickups.length >= 6) return;
  const p = spawner.createPickupShape();
  pickups.push({ mesh: p, bobTimer: Math.random() * Math.PI });
}

// Global Restart on 'R'
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') {
    restartGame();
  }
});

function restartGame() {
  gameState.restart();
  playerHealth.reset();
  playerMovement.reset();

  // Clear existing items
  hazards.forEach(h => h.mesh.dispose());
  hazards = [];
  pickups.forEach(p => p.mesh.dispose());
  pickups = [];

  gameState.notify();
}

// 4. Main Core Loop (Control, Goal, Danger, Score, Restart)
gameEngine.startRenderLoop((dt) => {
  if (gameState.isGameOver) return;

  // Control: Update Player
  playerMovement.update(dt);

  // Spawner: produce hazards & goals
  spawner.update(dt, spawnHazard, spawnPickup);

  // Danger: Update falling hazards
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.mesh.position.y -= h.fallSpeed * dt;
    h.mesh.rotation.x += h.rotSpeed * dt;
    h.mesh.rotation.y += h.rotSpeed * dt;

    // Check collision with player
    if (Vector3.Distance(h.mesh.position, playerMesh.position) < 1.3) {
      playerHealth.takeDamage(25);
      gameState.notify();
      h.mesh.dispose();
      hazards.splice(i, 1);
      continue;
    }

    // Floor contact: hazard cleared
    if (h.mesh.position.y <= 0.6) {
      h.mesh.dispose();
      hazards.splice(i, 1);
      gameState.addScore(5); // Survival bonus
    }
  }

  // Goal: Update pickups
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.bobTimer += dt * 3;
    p.mesh.position.y = 0.5 + Math.sin(p.bobTimer) * 0.2;
    p.mesh.rotation.y += dt * 2;

    // Player collects goal
    if (Vector3.Distance(p.mesh.position, playerMesh.position) < 1.3) {
      gameState.addScore(25);
      p.mesh.dispose();
      pickups.splice(i, 1);
    }
  }
});

console.log('🎮 3D Web Engine Game ready! Core loop initialized.');
