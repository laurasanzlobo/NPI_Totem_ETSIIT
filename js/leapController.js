/**
 * Controlador de interacción aérea Leap Motion (WebSocket local ws://localhost:6437/v6.json).
 *
 * Catálogo de gestos:
 * 1. Despertar portada: presencia de mano (hands.length > 0).
 * 2. Puntero aéreo + Dwell (0.9 s): dedo índice extendido (punta estabilizada, sin Screen/Key Tap).
 * 3. Desplazar 4 direcciones: mano abierta (4-5 dedos) -> scroll vertical continuo + swipe 4 direcciones.
 * 4. Cómo llegar (atajo rápido): dos dedos en «V» (índice + corazón extendidos ~0.5 s).
 * 5. QR contextual: puño cerrado mantenido ~0.6 s.
 * 6. Zoom / Pan: pellizco (Pinch) pulgar + índice.
 * 7. Volver atrás / Cerrar: palma abierta frontal («Stop») mantenida ~0.65 s.
 */

const RING_CIRCUMFERENCE = 2 * Math.PI * 26;

export class LeapController {
  constructor(totemFrameEl, callbacks = {}) {
    this.frameEl = totemFrameEl;
    this.callbacks = callbacks;

    this.ws = null;
    this.connected = false;
    this.reconnectTimer = null;

    this.cursorEl = document.getElementById("air-cursor");
    this.cursorRingEl = document.getElementById("cursor-ring-progress");
    this.cursorIconEl = document.getElementById("cursor-state-icon");
    this.cursorHandImgEl = document.getElementById("cursor-hand-img");
    this.currentCursorHand = "point";

    this.cursorEl2 = document.getElementById("air-cursor-2");
    this.cursorHandImgEl2 = document.getElementById("cursor-hand-img-2");
    this.currentCursorHand2 = "open";

    this.currentHoverEl = null;
    this.hoverStartTime = 0;
    this.dwellDurationMs = 900;

    // Suavizado exponencial del puntero (dedo índice)
    this.smoothX = null;
    this.smoothY = null;

    // Temporizadores y cooldowns
    this.lastSwipeAt = 0;
    this.lastFistAt = 0;
    this.lastPalmAt = 0;
    this.lastVGuideAt = 0;

    this.fistHoldStart = 0;
    this.palmHoldStart = 0;
    this.vGuideHoldStart = 0;

    this.lastVMapPos = null;
    this.lastOpenPalmPos = null;

    // Detector de agitar mano horizontal (izquierda-derecha repetido) para volver atrás
    this.shakeDir = 0;
    this.shakeLastExtremeX = null;
    this.shakeFlips = [];

    this.connect();
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    try {
      this.ws = new WebSocket("ws://localhost:6437/v6.json");

      this.ws.onopen = () => {
        this.connected = true;
        this.ws.send(JSON.stringify({ enableGestures: true }));
        this.ws.send(JSON.stringify({ background: true }));
      };

      this.ws.onmessage = (event) => {
        try {
          const frame = JSON.parse(event.data);
          this._processFrame(frame);
        } catch {
          // Ignorar paquetes de configuración
        }
      };

      this.ws.onclose = () => {
        this.connected = false;
        this._hideCursor();
        this._scheduleReconnect();
      };

      this.ws.onerror = () => {
        this.ws?.close();
      };
    } catch {
      this._scheduleReconnect();
    }
  }

  _scheduleReconnect() {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connect(), 4000);
  }

  _resetHoldTimers(except = null) {
    if (except !== "fist") this.fistHoldStart = 0;
    if (except !== "palm") this.palmHoldStart = 0;
    if (except !== "v-guide") this.vGuideHoldStart = 0;
  }

  _processFrame(frame) {
    if (!frame || !Array.isArray(frame.hands)) return;

    const now = performance.now();

    if (frame.hands.length === 0) {
      this._hideCursor();
      this._resetHoldTimers();
      this.lastVMapPos = null;
      this.lastOpenPalmPos = null;
      this.shakeDir = 0;
      this.shakeLastExtremeX = null;
      this.shakeFlips = [];
      this.smoothX = null;
      this.smoothY = null;
      return;
    }

    // 1. Despertar portada automáticamente al acercar la mano
    this.callbacks.onHandPresent?.();

    // Mostrar segundo cursor rojo invertido si hay 2 manos visibles (solo visual)
    if (frame.hands.length >= 2) {
      const h0 = frame.hands[0];
      const h1 = frame.hands[1];
      const p0 = h0.stabilizedPalmPosition || h0.palmPosition;
      const p1 = h1.stabilizedPalmPosition || h1.palmPosition;
      if (p0 && p1) {
        const leftPos =
          h0.type === "left" || (h0.type !== "right" && p0[0] < p1[0]) ? p0 : p1;
        const rect = this.frameEl.getBoundingClientRect();
        const lx = Math.max(0, Math.min(1, (leftPos[0] + 175) / 350)) * rect.width;
        const ly = Math.max(0, Math.min(1, 1 - (leftPos[1] - 85) / 270)) * rect.height;
        this._showCursor2(lx, ly, "open");
      }
    } else {
      this._hideCursor2();
    }

    const hand = frame.hands[0];
    const pointables = (frame.pointables || []).filter((p) => p.handId === hand.id);
    const thumb = pointables.find((p) => p.type === 0);
    const index = pointables.find((p) => p.type === 1);
    const middle = pointables.find((p) => p.type === 2);
    const ring = pointables.find((p) => p.type === 3);
    const pinky = pointables.find((p) => p.type === 4);
    const extendedCount = pointables.filter((p) => p.extended).length;

    const palmPos = hand.stabilizedPalmPosition || hand.palmPosition || [0, 200, 0];
    const palmVel = hand.palmVelocity || [0, 0, 0];
    const palmSpeed = Math.hypot(palmVel[0] || 0, palmVel[1] || 0, palmVel[2] || 0);

    // 2. Gestos nativos Swipe en 4 direcciones (sin Screen Tap / Key Tap)
    if (Array.isArray(frame.gestures) && now - this.lastSwipeAt > 650) {
      for (const g of frame.gestures) {
        if (g.type === "swipe" && g.state === "stop") {
          const dirX = g.direction?.[0] ?? 0;
          const dirY = g.direction?.[1] ?? 0;
          if (Math.abs(dirX) >= Math.abs(dirY) && Math.abs(dirX) > 0.55) {
            this.lastSwipeAt = now;
            this.callbacks.onGesture?.(dirX > 0 ? "swipe-right" : "swipe-left");
            break;
          } else if (Math.abs(dirY) > Math.abs(dirX) && Math.abs(dirY) > 0.55) {
            this.lastSwipeAt = now;
            this.callbacks.onGesture?.(dirY > 0 ? "swipe-up" : "swipe-down");
            break;
          }
        }
      }
    }

    // Posición en pantalla: usar la punta estabilizada del dedo índice para apuntar con precisión
    const pointer3D =
      index && index.extended
        ? index.stabilizedTipPosition || index.tipPosition || palmPos
        : palmPos;

    const rect = this.frameEl.getBoundingClientRect();
    const normX = Math.max(0, Math.min(1, (pointer3D[0] + 175) / 350));
    const normY = Math.max(0, Math.min(1, 1 - (pointer3D[1] - 85) / 270));
    const rawX = normX * rect.width;
    const rawY = normY * rect.height;

    const alpha = 0.28;
    this.smoothX = this.smoothX === null ? rawX : this.smoothX + (rawX - this.smoothX) * alpha;
    this.smoothY = this.smoothY === null ? rawY : this.smoothY + (rawY - this.smoothY) * alpha;

    this._showCursor(this.smoothX, this.smoothY);

    // 3. Puño cerrado (Fist): abrir QR contextual
    const isFist =
      (hand.grabStrength ?? 0) > 0.85 ||
      (extendedCount === 0 && (hand.sphereRadius ?? 99) < 48);

    if (isFist) {
      this._setCursorIcon("◆");
      this._resetHoldTimers("fist");
      this.lastOpenPalmPos = null;
      this.lastVMapPos = null;
      if (!this.fistHoldStart) this.fistHoldStart = now;
      const ratio = Math.min(1, (now - this.fistHoldStart) / 600);
      this._setRingProgress(ratio);
      if (ratio >= 1 && now - this.lastFistAt > 1500) {
        this.lastFistAt = now;
        this.fistHoldStart = 0;
        this._setRingProgress(0);
        this.callbacks.onGesture?.("fist");
      }
      this._resetHover(false);
      return;
    }

    // 4. Dos dedos en «V» (índice + corazón extendidos, anular + meñique plegados):
    // - En el mapa interior: acercar/alejar = zoom y mover = desplazar el plano
    // - En Comedor, Biblioteca y Profesores: atajo rápido «Cómo llegar» (~0.5 s)
    const isVGesture =
      Boolean(index?.extended) &&
      Boolean(middle?.extended) &&
      !ring?.extended &&
      !pinky?.extended;

    if (isVGesture) {
      this._setCursorIcon("✌");
      this._resetHoldTimers("v-guide");
      this.lastOpenPalmPos = null;

      if (this.callbacks.isMapActive?.()) {
        this._resetHover();
        if (this.lastVMapPos) {
          const dx = palmPos[0] - this.lastVMapPos[0];
          const dy = palmPos[1] - this.lastVMapPos[1];
          const dz = palmPos[2] - this.lastVMapPos[2];
          if (Math.abs(dz) > 0.2 || Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4) {
            this.callbacks.onMapVControl?.({ dx, dy, dz });
          }
        }
        this.lastVMapPos = [...palmPos];
        return;
      }

      this.lastVMapPos = null;
      if (!this.vGuideHoldStart) this.vGuideHoldStart = now;
      const ratio = Math.min(1, (now - this.vGuideHoldStart) / 500);
      this._setRingProgress(ratio);
      if (ratio >= 1 && now - this.lastVGuideAt > 1500) {
        this.lastVGuideAt = now;
        this.vGuideHoldStart = 0;
        this._setRingProgress(0);
        this.callbacks.onGesture?.("v-guide");
      }
      this._resetHover(false);
      return;
    } else {
      this.lastVMapPos = null;
    }

    // 6. Mano abierta (4-5 dedos):
    //    - Agitar horizontalmente izquierda-derecha (3 cambios de dirección en < 1 s) -> Volver atrás / Cerrar
    //    - Desplazar suave (arriba/abajo) -> scroll continuo
    //    - 1 movimiento rápido (swipe) -> cambiar día / planta
    //    Pausa el dwell para evitar pulsar botones accidentalmente mientras se desplaza
    if (extendedCount >= 4) {
      this._setCursorIcon("✥");
      this._resetHoldTimers();
      this._resetHover();

      const vx = palmVel[0] || 0;
      const vy = palmVel[1] || 0;

      // Detectar agitado horizontal (izquierda <-> derecha repetido, 3 inversiones en <= 1050 ms)
      if (Math.abs(vx) > 210 && Math.abs(vx) > Math.abs(vy) * 1.15) {
        const curDir = vx > 0 ? 1 : -1;
        if (this.shakeLastExtremeX === null) {
          this.shakeLastExtremeX = palmPos[0];
          this.shakeDir = curDir;
        } else if (curDir !== this.shakeDir) {
          const travel = Math.abs(palmPos[0] - this.shakeLastExtremeX);
          if (travel > 26) {
            this.shakeFlips.push(now);
            this.shakeFlips = this.shakeFlips.filter((t) => now - t <= 1050);
            this.shakeDir = curDir;
            this.shakeLastExtremeX = palmPos[0];

            if (this.shakeFlips.length >= 3 && now - this.lastPalmAt > 1400) {
              this.lastPalmAt = now;
              this.lastSwipeAt = now + 450;
              this.shakeFlips = [];
              this.shakeDir = 0;
              this.shakeLastExtremeX = null;
              this.callbacks.onGesture?.("palm");
              this.lastOpenPalmPos = [...palmPos];
              return;
            }
          }
        } else {
          // Seguir el extremo en la dirección actual
          if (curDir > 0) {
            this.shakeLastExtremeX = Math.max(this.shakeLastExtremeX, palmPos[0]);
          } else {
            this.shakeLastExtremeX = Math.min(this.shakeLastExtremeX, palmPos[0]);
          }
        }
      } else {
        // Limpiar flips antiguos si se detiene el agitado
        this.shakeFlips = this.shakeFlips.filter((t) => now - t <= 1050);
        if (this.shakeFlips.length === 0) {
          this.shakeDir = 0;
          this.shakeLastExtremeX = null;
        }
      }

      if (this.lastOpenPalmPos) {
        const dx = palmPos[0] - this.lastOpenPalmPos[0];
        const dy = palmPos[1] - this.lastOpenPalmPos[1];

        // Scroll continuo si hay desplazamiento vertical perceptible
        if (Math.abs(dy) > 1.2 || Math.abs(dx) > 1.2) {
          this.callbacks.onScroll?.({ dx, dy });
        }

        // Swipe rápido único (solo si NO está en medio de un agitado horizontal)
        if (now - this.lastSwipeAt > 650 && this.shakeFlips.length === 0) {
          if (Math.abs(vx) > 450 && Math.abs(vx) > Math.abs(vy) * 1.35) {
            this.lastSwipeAt = now;
            this.callbacks.onGesture?.(vx > 0 ? "swipe-right" : "swipe-left");
          } else if (Math.abs(vy) > 420 && Math.abs(vy) > Math.abs(vx) * 1.35) {
            this.lastSwipeAt = now;
            this.callbacks.onGesture?.(vy > 0 ? "swipe-up" : "swipe-down");
          }
        }
      }
      this.lastOpenPalmPos = [...palmPos];
      return;
    } else {
      this.lastOpenPalmPos = null;
      this.shakeDir = 0;
      this.shakeLastExtremeX = null;
      this.shakeFlips = [];
    }

    // 8. Puntero aéreo con dedo índice + Dwell Click (0.9 s)
    this._resetHoldTimers();
    this._setCursorIcon("●");

    const clientX = rect.left + this.smoothX;
    const clientY = rect.top + this.smoothY;
    const elUnder = document.elementFromPoint(clientX, clientY)?.closest(".gesture-target") ?? null;

    if (elUnder !== this.currentHoverEl) {
      this._resetHover();
      this.currentHoverEl = elUnder;
      if (this.currentHoverEl && !this.currentHoverEl.disabled) {
        this.currentHoverEl.classList.add("gesture-hover");
        this.currentHoverEl.style.setProperty("--dwell", "0");
        this.hoverStartTime = now;
      } else {
        this.currentHoverEl = null;
      }
    } else if (this.currentHoverEl) {
      const elapsed = now - this.hoverStartTime;
      const progress = Math.min(1, Math.max(0, elapsed / this.dwellDurationMs));
      this._setRingProgress(progress);
      this.currentHoverEl.style.setProperty("--dwell", progress.toFixed(3));
      if (progress >= 1) {
        this._triggerHoveredElement();
        this.hoverStartTime = now + 750;
      }
    }
  }

  _triggerHoveredElement() {
    if (!this.currentHoverEl) return;
    this.currentHoverEl.click();
    this._setRingProgress(0);
  }

  _showCursor(x, y) {
    if (!this.cursorEl) return;
    this.cursorEl.classList.remove("hidden");
    this.cursorEl.style.left = `${x}px`;
    this.cursorEl.style.top = `${y}px`;
  }

  _hideCursor() {
    if (this.cursorEl) this.cursorEl.classList.add("hidden");
    this._hideCursor2();
    this._resetHover();
  }

  _showCursor2(x, y, mode = "open") {
    if (!this.cursorEl2) return;
    if (this.cursorHandImgEl2 && this.currentCursorHand2 !== mode) {
      this.currentCursorHand2 = mode;
      this.cursorHandImgEl2.src =
        mode === "open"
          ? "assets/cursors/hand2_open.png"
          : "assets/cursors/hand2_point.png";
    }
    this.cursorEl2.classList.toggle("is-open", mode === "open");
    this.cursorEl2.classList.remove("hidden");
    this.cursorEl2.style.left = `${x}px`;
    this.cursorEl2.style.top = `${y}px`;
  }

  _hideCursor2() {
    if (this.cursorEl2) this.cursorEl2.classList.add("hidden");
  }

  _setCursorIcon(icon) {
    const useOpenHand = icon === "✥" || icon === "✋" || icon === "⤢";
    const nextHand = useOpenHand ? "open" : "point";
    if (this.cursorHandImgEl && this.currentCursorHand !== nextHand) {
      this.currentCursorHand = nextHand;
      this.cursorHandImgEl.src =
        nextHand === "open"
          ? "assets/cursors/hand_open.png"
          : "assets/cursors/hand_point.png";
      this.cursorEl?.classList.toggle("is-open", nextHand === "open");
    }
  }

  _setRingProgress(ratio) {
    if (!this.cursorRingEl) return;
    const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, ratio)));
    this.cursorRingEl.style.strokeDashoffset = String(offset);
  }

  _resetHover(resetRing = true) {
    if (this.currentHoverEl) {
      this.currentHoverEl.classList.remove("gesture-hover");
      this.currentHoverEl.style.setProperty("--dwell", "0");
      this.currentHoverEl = null;
    }
    if (resetRing) this._setRingProgress(0);
  }
}
