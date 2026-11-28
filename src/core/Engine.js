import {
  Engine as BjsEngine,
  Scene,
  Vector3,
  Color3,
  Color4,
  HemisphericLight,
  DirectionalLight,
  ArcRotateCamera,
  MeshBuilder,
  StandardMaterial
} from '@babylonjs/core';

export class GameEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) {
      throw new Error(`Canvas with id ${canvasId} not found.`);
    }

    this.engine = new BjsEngine(this.canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true
    });

    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.06, 0.09, 0.16, 1.0);

    this.setupCamera();
    this.setupLighting();
    this.setupWindowResize();
  }

  setupCamera() {
    this.camera = new ArcRotateCamera(
      'mainCamera',
      -Math.PI / 2,
      Math.PI / 3,
      22,
      new Vector3(0, 0, 0),
      this.scene
    );
    this.camera.lowerRadiusLimit = 5;
    this.camera.upperRadiusLimit = 50;
    this.camera.attachControl(this.canvas, true);
  }

  setupLighting() {
    const ambientLight = new HemisphericLight('ambientLight', new Vector3(0, 1, 0), this.scene);
    ambientLight.intensity = 0.65;
    ambientLight.groundColor = new Color3(0.15, 0.2, 0.3);

    const dirLight = new DirectionalLight('dirLight', new Vector3(-1, -2, -1), this.scene);
    dirLight.position = new Vector3(10, 20, 10);
    dirLight.intensity = 0.85;
  }

  setupWindowResize() {
    window.addEventListener('resize', () => {
      this.engine.resize();
    });
  }

  startRenderLoop(onTick) {
    this.engine.runRenderLoop(() => {
      const dt = this.engine.getDeltaTime() / 1000;
      if (onTick) onTick(dt);
      this.scene.render();
    });
  }
}
