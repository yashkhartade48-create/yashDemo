import { Vector3 } from '@babylonjs/core';

export class MovementComponent {
  constructor(mesh, options = {}) {
    this.mesh = mesh;
    this.speed = options.speed || 10;
    this.bounds = options.bounds || { minX: -14, maxX: 14, minZ: -14, maxZ: 14 };
    this.keys = { forward: false, backward: false, left: false, right: false };

    this.bindInputs();
  }

  bindInputs() {
    window.addEventListener('keydown', (e) => {
      this.setKey(e.code, true);
    });

    window.addEventListener('keyup', (e) => {
      this.setKey(e.code, false);
    });
  }

  setKey(code, isPressed) {
    if (code === 'KeyW' || code === 'ArrowUp') this.keys.forward = isPressed;
    if (code === 'KeyS' || code === 'ArrowDown') this.keys.backward = isPressed;
    if (code === 'KeyA' || code === 'ArrowLeft') this.keys.left = isPressed;
    if (code === 'KeyD' || code === 'ArrowRight') this.keys.right = isPressed;
  }

  update(dt) {
    if (!this.mesh) return;

    let moveX = 0;
    let moveZ = 0;

    if (this.keys.forward) moveZ += 1;
    if (this.keys.backward) moveZ -= 1;
    if (this.keys.left) moveX -= 1;
    if (this.keys.right) moveX += 1;

    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      const dirX = (moveX / len) * this.speed * dt;
      const dirZ = (moveZ / len) * this.speed * dt;

      this.mesh.position.x = Math.max(this.bounds.minX, Math.min(this.bounds.maxX, this.mesh.position.x + dirX));
      this.mesh.position.z = Math.max(this.bounds.minZ, Math.min(this.bounds.maxZ, this.mesh.position.z + dirZ));
    }
  }

  reset(position = new Vector3(0, 0.5, 0)) {
    this.mesh.position.copyFrom(position);
  }
}
