/**
 * Visor 3D interactivo de la ETSIIT usando Three.js + GLTFLoader (100% offline).
 * Compartido entre la portada animada y la pestaña Mapa 3D.
 */
import * as THREE from "three";
import { GLTFLoader } from "../vendor/GLTFLoader.js";

let sharedModelPromise = null;
let sharedGrassTexture = null;

function getGrassTexture() {
  if (sharedGrassTexture) return sharedGrassTexture;
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  // Base verde césped natural soleado
  ctx.fillStyle = "#5f9849";
  ctx.fillRect(0, 0, size, size);

  // Manchas orgánicas suaves para evitar repetición uniforme
  const patches = [
    "rgba(74, 126, 56, 0.26)",
    "rgba(116, 170, 86, 0.24)",
    "rgba(88, 140, 66, 0.24)",
    "rgba(134, 182, 98, 0.18)",
  ];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = patches[i % patches.length];
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 44;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Briznas finas de césped
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 3 + rand() * 6;
    const lean = (rand() - 0.5) * 3;
    const shade = 52 + Math.floor(rand() * 48);
    const green = 94 + Math.floor(rand() * 58);
    const blue = 40 + Math.floor(rand() * 28);
    ctx.strokeStyle = `rgba(${shade}, ${green}, ${blue}, 0.42)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean, y - h);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  sharedGrassTexture = tex;
  return tex;
}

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
      backgroundColor: 0x7bc3f5,
      fogColor: 0x9ad3fa,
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

    // Cielo azul natural con degradado suave hacia el horizonte
    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const skyCtx = skyCanvas.getContext("2d");
    const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
    skyGrad.addColorStop(0.0, "#3b9ae8");
    skyGrad.addColorStop(0.45, "#78c2f7");
    skyGrad.addColorStop(0.78, "#bce2ff");
    skyGrad.addColorStop(1.0, "#dff2ff");
    skyCtx.fillStyle = skyGrad;
    skyCtx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = skyTex;

    const fogHex = this.options.fogColor ?? 0x9ad3fa;
    this.scene.fog = new THREE.Fog(fogHex, 15.0, 40.0);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 80);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xe6f4ff, 0x6ba055, 1.75);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfffdf5, 1.95);
    dirLight.position.set(3.5, 6.2, 3.4);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 20;
    dirLight.shadow.camera.left = -4;
    dirLight.shadow.camera.right = 4;
    dirLight.shadow.camera.top = 4;
    dirLight.shadow.camera.bottom = -4;
    this.scene.add(dirLight);

    const accentLight = new THREE.DirectionalLight(0xdbeafe, 0.9);
    accentLight.position.set(-4, 2.8, -3);
    this.scene.add(accentLight);

    // Suelo extenso y continuo de césped (se funde suavemente con el horizonte)
    const groundGeom = new THREE.CircleGeometry(42, 72);
    const groundMat = new THREE.MeshStandardMaterial({
      map: getGrassTexture(),
      roughness: 0.94,
      metalness: 0.0,
    });
    const groundMesh = new THREE.Mesh(groundGeom, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.004;
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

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
