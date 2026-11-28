import { MeshBuilder, StandardMaterial, Color3, Vector3 } from '@babylonjs/core';

export class SpawnerComponent {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.spawnInterval = options.spawnInterval || 1.5;
    this.timer = 0;
    this.items = [];
    this.spawnArea = options.spawnArea || { minX: -12, maxX: 12, minZ: -12, maxZ: 12 };
    
    // Shared material for optimal performance
    this.hazardMaterial = new StandardMaterial('hazardMat', this.scene);
    this.hazardMaterial.diffuseColor = new Color3(0.9, 0.2, 0.2);
    this.hazardMaterial.emissiveColor = new Color3(0.3, 0.05, 0.05);

    this.pickupMaterial = new StandardMaterial('pickupMat', this.scene);
    this.pickupMaterial.diffuseColor = new Color3(0.2, 0.8, 0.3);
    this.pickupMaterial.emissiveColor = new Color3(0.05, 0.25, 0.05);
  }

  update(dt, onSpawnHazard, onSpawnPickup) {
    this.timer += dt;
    if (this.timer >= this.spawnInterval) {
      this.timer = 0;
      if (Math.random() > 0.35 && onSpawnHazard) {
        onSpawnHazard();
      } else if (onSpawnPickup) {
        onSpawnPickup();
      }
    }
  }

  createHazardShape(position) {
    const box = MeshBuilder.CreateBox('hazard', { size: 1.2 }, this.scene);
    box.position = position || new Vector3(
      this.randomRange(this.spawnArea.minX, this.spawnArea.maxX),
      8,
      this.randomRange(this.spawnArea.minZ, this.spawnArea.maxZ)
    );
    box.material = this.hazardMaterial;
    return box;
  }

  createPickupShape(position) {
    const sphere = MeshBuilder.CreateSphere('pickup', { diameter: 0.9 }, this.scene);
    sphere.position = position || new Vector3(
      this.randomRange(this.spawnArea.minX, this.spawnArea.maxX),
      0.5,
      this.randomRange(this.spawnArea.minZ, this.spawnArea.maxZ)
    );
    sphere.material = this.pickupMaterial;
    return sphere;
  }

  randomRange(min, max) {
    return Math.random() * (max - min) + min;
  }
}
