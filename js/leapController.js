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
    this.lastZoomStepAt = 0;

    this.fistHoldStart = 0;
    this.palmHoldStart = 0;
    this.vGuideHoldStart = 0;

    this.lastPinchPos = null;
    this.lastOpenPalmPos = null;
    this.twoHandAnchorDist = null;
    this.lastTwoHandDist = null;
    this.lastTwoHandTime = 0;
    this.lastZoomDir = null;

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
      this.lastPinchPos = null;
      this.lastOpenPalmPos = null;
      this.twoHandAnchorDist = null;
      this.lastTwoHandDist = null;
      this.lastTwoHandTime = 0;
      this.smoothX = null;
      this.smoothY = null;
      return;
    }

    // 1. Despertar portada automáticamente al acercar la mano
    this.callbacks.onHandPresent?.();

    // 1B. Gesto de DOS MANOS rectas en paralelo (a golpes discretos):
    // - Separar > 45 mm -> zoom-in (+1 nivel)
    // - Juntar < -45 mm -> zoom-out (-1 nivel)
    // - Margen de bloqueo de 1800 ms en la dirección contraria tras cada golpe
    if (frame.hands.length >= 2) {
      const h0 = frame.hands[0];
      const h1 = frame.hands[1];
      const p0 = h0.stabilizedPalmPosition || h0.palmPosition;
      const p1 = h1.stabilizedPalmPosition || h1.palmPosition;
      const open0 = (h0.grabStrength ?? 0) < 0.78;
      const open1 = (h1.grabStrength ?? 0) < 0.78;

      if (p0 && p1 && open0 && open1) {
        const dist = Math.hypot(p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]);
        const mid = [(p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5];

        const rect = this.frameEl.getBoundingClientRect();
        const nx = Math.max(0, Math.min(1, (mid[0] + 175) / 350));
        const ny = Math.max(0, Math.min(1, 1 - (mid[1] - 85) / 270));
        this._showCursor(nx * rect.width, ny * rect.height);
        this._setCursorIcon("⤢");
        this._resetHoldTimers();
        this._resetHover();
        this.lastOpenPalmPos = null;
        this.lastPinchPos = null;

        if (this.twoHandAnchorDist === null) {
          this.twoHandAnchorDist = dist;
          return;
        }

        const sinceLast = now - this.lastZoomStepAt;
        const diff = dist - this.twoHandAnchorDist;
        const sameDirReady = sinceLast > 650;
        const oppDirBlocked = sinceLast < 1800;

        if (diff > 45) {
          if (this.lastZoomDir === "out" && oppDirBlocked) {
            // Bloqueado el sentido contrario: reajustar ancla sin disparar
            this.twoHandAnchorDist = dist;
          } else if (sameDirReady) {
            this.lastZoomStepAt = now;
            this.lastZoomDir = "in";
            this.twoHandAnchorDist = dist;
            this.callbacks.onGesture?.("zoom-in");
          }
        } else if (diff < -45) {
          if (this.lastZoomDir === "in" && oppDirBlocked) {
            // Bloqueado el sentido contrario: reajustar ancla para permitir otro zoom-in
            this.twoHandAnchorDist = dist;
          } else if (sameDirReady) {
            this.lastZoomStepAt = now;
            this.lastZoomDir = "out";
            this.twoHandAnchorDist = dist;
            this.callbacks.onGesture?.("zoom-out");
          }
        }
        return;
      }
    }
    this.twoHandAnchorDist = null;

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

    // 3. Pellizco (Pinch): zoom/pan mapa interior o rotación 3D
    const isFist =
      (hand.grabStrength ?? 0) > 0.85 ||
      (extendedCount === 0 && (hand.sphereRadius ?? 99) < 48);

    let isPinching = !isFist && (hand.pinchStrength ?? 0) > 0.8;
    if (!isFist && thumb?.tipPosition && index?.tipPosition) {
      const distMm = Math.hypot(
        thumb.tipPosition[0] - index.tipPosition[0],
        thumb.tipPosition[1] - index.tipPosition[1],
        thumb.tipPosition[2] - index.tipPosition[2]
      );
      if (distMm < 34) isPinching = true;
    }

    if (isPinching) {
      this._setCursorIcon("◉");
      this._resetHoldTimers();
      this.lastOpenPalmPos = null;
      if (this.lastPinchPos) {
        this.callbacks.onPinchMove?.({
          dx: palmPos[0] - this.lastPinchPos[0],
          dy: palmPos[1] - this.lastPinchPos[1],
          dz: palmPos[2] - this.lastPinchPos[2],
        });
      }
      this.lastPinchPos = [...palmPos];
      this._resetHover();
      return;
    } else {
      this.lastPinchPos = null;
    }

    // 4. Puño cerrado (Fist): abrir QR contextual
    if (isFist) {
      this._setCursorIcon("◆");
      this._resetHoldTimers("fist");
      this.lastOpenPalmPos = null;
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

    // 5. Dos dedos en «V» (índice + corazón extendidos, anular + meñique plegados): Cómo llegar rápido
    const isVGuide =
      Boolean(index?.extended) &&
      Boolean(middle?.extended) &&
      !ring?.extended &&
      !pinky?.extended;

    if (isVGuide) {
      this._setCursorIcon("✌");
      this._resetHoldTimers("v-guide");
      this.lastOpenPalmPos = null;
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
    }

    // 6. Palma abierta frontal («Stop» quieta): Volver atrás / Cerrar modal
    const palmNormalZ = hand.palmNormal?.[2] ?? 0;
    const isPalmStop = extendedCount >= 4 && palmNormalZ > 0.68 && palmSpeed < 130;
    if (isPalmStop) {
      this._setCursorIcon("✋");
      this._resetHoldTimers("palm");
      this.lastOpenPalmPos = null;
      if (!this.palmHoldStart) this.palmHoldStart = now;
      const ratio = Math.min(1, (now - this.palmHoldStart) / 650);
      this._setRingProgress(ratio);
      if (ratio >= 1 && now - this.lastPalmAt > 1500) {
        this.lastPalmAt = now;
        this.palmHoldStart = 0;
        this._setRingProgress(0);
        this.callbacks.onGesture?.("palm");
      }
      this._resetHover(false);
      return;
    }

    // 7. Mano abierta (4-5 dedos): modo desplazar (arriba, abajo, izquierda, derecha)
    // Pausa el dwell para evitar pulsar botones accidentalmente mientras se desplaza
    if (extendedCount >= 4) {
      this._setCursorIcon("✥");
      this._resetHoldTimers();
      this._resetHover();

      if (this.lastOpenPalmPos) {
        const dx = palmPos[0] - this.lastOpenPalmPos[0];
        const dy = palmPos[1] - this.lastOpenPalmPos[1];

        // Scroll continuo si hay desplazamiento vertical perceptible
        if (Math.abs(dy) > 1.2 || Math.abs(dx) > 1.2) {
          this.callbacks.onScroll?.({ dx, dy });
        }

        // Swipe rápido por velocidad de palma abierta (respaldo al swipe nativo)
        if (now - this.lastSwipeAt > 650) {
          const vx = palmVel[0] || 0;
          const vy = palmVel[1] || 0;
          if (Math.abs(vx) > 420 && Math.abs(vx) > Math.abs(vy) * 1.35) {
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
    this._resetHover();
  }

  _setCursorIcon(icon) {
    if (this.cursorIconEl) this.cursorIconEl.textContent = icon;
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
