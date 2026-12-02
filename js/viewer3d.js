/**
 * Visor 3D interactivo de la ETSIIT usando Three.js + GLTFLoader (100% offline).
 * Compartido entre la portada animada y la pestaña Mapa 3D.
 */
import * as THREE from "three";
import { GLTFLoader } from "../vendor/GLTFLoader.js";

let sharedModelPromise = null;

function getNormalizedEtsiitModel() {
  if (sharedModelPromise) return sharedModelPromise;

  sharedModelPromise = new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.load(
      "assets/modelo3d/MODELOETSIIT.glb",
      (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.0 / maxDim;

        const wrapper = new THREE.Group();
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        root.scale.setScalar(scale);

        root.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        wrapper.add(root);
        const normalizedBounds = new THREE.Box3().setFromObject(wrapper);
        resolve({ scene: wrapper, bounds: normalizedBounds });
      },
      undefined,
      (err) => {
        sharedModelPromise = null;
        reject(err);
      }
    );
  });

  return sharedModelPromise;
}

export class EtsiitViewer3D {
  constructor(containerEl, loaderEl = null, options = {}) {
    this.container = containerEl;
    this.loaderEl = loaderEl;
    this.options = {
      interactive: true,
      autoRotateSpeed: 0.0025,
      oscillateYaw: true,
      oscillateRange: 0.52,
      oscillateSpeed: 0.22,
      cameraDistance: 3.75,
      cameraPitch: 0.24,
      cameraYaw: 1.15,
      lookAtY: 0.14,
      cinematicFloat: false,
      backgroundColor: 0x0f172a,
      modelColor: 0xe2e8f0,
      edgeColor: 0x334155,
      paused: false,
      ...options,
    };

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.modelGroup = null;
    this.floorSlice = null;
    this.modelBounds = null;

    this.targetYaw = this.options.cameraYaw;
    this.targetPitch = this.options.cameraPitch;
    this.targetDistance = this.options.cameraDistance;
    this.currentYaw = this.targetYaw;
    this.currentPitch = this.targetPitch;
    this.currentDistance = this.targetDistance;
    this.autoRotate = true;
    this.paused = this.options.paused;
    this.isDragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.startTime = performance.now();

    this._initScene();
    this._loadModel();
    if (this.options.interactive) {
      this._bindPointerFallback();
    }
    this._animate();
  }

  _initScene() {
    const width = this.container.clientWidth || 500;
    const height = this.container.clientHeight || 360;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.options.backgroundColor);
    this.scene.fog = new THREE.Fog(this.options.backgroundColor, 6.5, 16);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 50);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.2);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.3);
    dirLight.position.set(3.5, 5.5, 3.2);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    const accentLight = new THREE.DirectionalLight(0xe2e8f0, 0.5);
    accentLight.position.set(-4, 2.2, -3);
    this.scene.add(accentLight);

    this.modelGroup = new THREE.Group();
    this.scene.add(this.modelGroup);

    if (this.options.interactive) {
      const sliceGeom = new THREE.RingGeometry(0.92, 1.04, 48);
      const sliceMat = new THREE.MeshBasicMaterial({
        color: 0xa6192e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      });
      this.floorSlice = new THREE.Mesh(sliceGeom, sliceMat);
      this.floorSlice.rotation.x = -Math.PI / 2;
      this.floorSlice.visible = false;
      this.scene.add(this.floorSlice);
    }

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(this.container);
  }

  _loadModel() {
    getNormalizedEtsiitModel()
      .then(({ scene, bounds }) => {
        this.modelBounds = bounds.clone();
        const instance = scene.clone(true);
        this.modelGroup.add(instance);

        if (this.loaderEl) this.loaderEl.classList.add("hidden");
      })
      .catch((err) => {
        console.error("Error cargando MODELOETSIIT.glb:", err);
        if (this.loaderEl) {
          this.loaderEl.innerHTML =
            "<span style='color:#e2e8f0;font-size:0.85rem'>⚠️ Error 3D</span>";
        }
      });
  }

  _bindPointerFallback() {
    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", (e) => {
      this.isDragging = true;
      this.autoRotate = false;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener("pointerup", () => {
      this.isDragging = false;
    });
    window.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.rotateBy(dx * 0.008, dy * 0.006);
    });
    el.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.zoomBy(e.deltaY > 0 ? 0.2 : -0.2);
      },
      { passive: false }
    );
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (!this.paused) {
      this.resize();
    }
  }

  rotateBy(deltaYaw, deltaPitch = 0) {
    this.autoRotate = false;
    this.targetYaw += deltaYaw;
    this.targetPitch = Math.max(0.08, Math.min(1.25, this.targetPitch + deltaPitch));
  }

  zoomBy(deltaDistance) {
    this.targetDistance = Math.max(1.15, Math.min(6.0, this.targetDistance + deltaDistance));
  }

  resetCamera() {
    this.targetYaw = this.options.cameraYaw;
    this.targetPitch = this.options.cameraPitch;
    this.targetDistance = this.options.cameraDistance;
    this.autoRotate = true;
  }

  highlightFloor(yRatio, showSlice = true) {
    if (!this.floorSlice || !this.modelBounds) return;
    if (!showSlice) {
      this.floorSlice.visible = false;
      return;
    }
    const height = this.modelBounds.max.y - this.modelBounds.min.y;
    this.floorSlice.position.y = this.modelBounds.min.y + height * yRatio;
    this.floorSlice.visible = true;
  }

  resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    if (this.paused) return;

    const elapsedSec = (performance.now() - this.startTime) * 0.001;

    if (this.autoRotate) {
      if (this.options.oscillateYaw) {
        this.targetYaw =
          this.options.cameraYaw +
          Math.sin(elapsedSec * this.options.oscillateSpeed) * this.options.oscillateRange;
      } else {
        this.targetYaw += this.options.autoRotateSpeed;
      }
    }

    let pitchGoal = this.targetPitch;
    let distGoal = this.targetDistance;

    if (this.options.cinematicFloat) {
      pitchGoal += Math.sin(elapsedSec * 0.35) * 0.04;
      distGoal += Math.cos(elapsedSec * 0.28) * 0.12;
    }

    this.currentYaw += (this.targetYaw - this.currentYaw) * 0.08;
    this.currentPitch += (pitchGoal - this.currentPitch) * 0.08;
    this.currentDistance += (distGoal - this.currentDistance) * 0.08;

    const r = this.currentDistance;
    const y = Math.sin(this.currentPitch) * r;
    const horiz = Math.cos(this.currentPitch) * r;
    const x = Math.sin(this.currentYaw) * horiz;
    const z = Math.cos(this.currentYaw) * horiz;

    this.camera.position.set(x, y + 0.08, z);
    this.camera.lookAt(0, this.options.lookAtY, 0);

    this.renderer.render(this.scene, this.camera);
  }
}
