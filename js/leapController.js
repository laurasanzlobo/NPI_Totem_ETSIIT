/**
 * Controlador de interacción aérea (WebSocket local ws://localhost:6437/v6.json).
 *
 * Gestos soportados:
 * - Estándar: Swipe (horizontal), Screen Tap / Key Tap + cursor aéreo con dwell click.
 * - Propios:
 *   1. Pellizco (Pinch): distancia euclídea pulgar–índice < 36 mm -> rotar/zoom 3D.
 *   2. Puño cerrado (Fist): grabStrength > 0.85 mantenido 600 ms -> abrir QR contextual.
 *   3. Palma abierta frontal (Palm Stop): >=4 dedos extendidos y palmNormal.z > 0.65 -> cerrar/volver.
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

    this.lastSwipeAt = 0;
    this.lastTapAt = 0;
    this.lastFistAt = 0;
    this.lastPalmAt = 0;
    this.fistHoldStart = 0;
    this.palmHoldStart = 0;
    this.lastPinchPos = null;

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

  _processFrame(frame) {
    if (!frame || !Array.isArray(frame.hands)) return;

    const now = performance.now();

    if (frame.hands.length === 0) {
      this._hideCursor();
      this.fistHoldStart = 0;
      this.palmHoldStart = 0;
      this.lastPinchPos = null;
      return;
    }

    // Despertar portada automáticamente al acercar la mano
    this.callbacks.onHandPresent?.();

    // 1. Gestos estándar (Swipe, ScreenTap, KeyTap)
    if (Array.isArray(frame.gestures)) {
      for (const g of frame.gestures) {
        if (g.type === "swipe" && g.state === "stop" && now - this.lastSwipeAt > 650) {
          const dirX = g.direction?.[0] ?? 0;
          if (Math.abs(dirX) > 0.55) {
            this.lastSwipeAt = now;
            this.callbacks.onGesture?.(dirX > 0 ? "swipe-right" : "swipe-left");
          }
        } else if ((g.type === "screenTap" || g.type === "keyTap") && now - this.lastTapAt > 500) {
          this.lastTapAt = now;
          this._triggerHoveredElement();
        }
      }
    }

    const hand = frame.hands[0];
    const pos = hand.stabilizedPalmPosition || hand.palmPosition || [0, 200, 0];
    const pointables = (frame.pointables || []).filter((p) => p.handId === hand.id);
    const extendedCount = pointables.filter((p) => p.extended).length;

    const rect = this.frameEl.getBoundingClientRect();
    const normX = Math.max(0, Math.min(1, (pos[0] + 180) / 360));
    const normY = Math.max(0, Math.min(1, 1 - (pos[1] - 80) / 280));
    const localX = normX * rect.width;
    const localY = normY * rect.height;

    this._showCursor(localX, localY);

    // 2. Gesto propio 1: Pellizco (Pinch)
    const thumb = pointables.find((p) => p.type === 0);
    const index = pointables.find((p) => p.type === 1);
    let isPinching = (hand.pinchStrength ?? 0) > 0.78;
    if (thumb?.tipPosition && index?.tipPosition) {
      const distMm = Math.hypot(
        thumb.tipPosition[0] - index.tipPosition[0],
        thumb.tipPosition[1] - index.tipPosition[1],
        thumb.tipPosition[2] - index.tipPosition[2]
      );
      if (distMm < 36) isPinching = true;
    }

    if (isPinching) {
      this._setCursorIcon("◉");
      if (this.lastPinchPos) {
        this.callbacks.onPinchMove?.({
          dx: pos[0] - this.lastPinchPos[0],
          dy: pos[1] - this.lastPinchPos[1],
          dz: pos[2] - this.lastPinchPos[2],
        });
      }
      this.lastPinchPos = [...pos];
      this._resetHover();
      return;
    } else {
      this.lastPinchPos = null;
    }

    // 3. Gesto propio 2: Puño cerrado (QR contextual)
    const isFist = (hand.grabStrength ?? 0) > 0.85 || (extendedCount === 0 && (hand.sphereRadius ?? 99) < 46);
    if (isFist) {
      this._setCursorIcon("◆");
      if (!this.fistHoldStart) this.fistHoldStart = now;
      if (now - this.fistHoldStart > 600 && now - this.lastFistAt > 1500) {
        this.lastFistAt = now;
        this.fistHoldStart = 0;
        this.callbacks.onGesture?.("fist");
      }
      this._resetHover();
      return;
    } else {
      this.fistHoldStart = 0;
    }

    // 4. Gesto propio 3: Palma abierta frontal (Volver / Cerrar)
    const palmNormalZ = hand.palmNormal?.[2] ?? 0;
    const isPalmStop = extendedCount >= 4 && palmNormalZ > 0.65;
    if (isPalmStop) {
      this._setCursorIcon("○");
      if (!this.palmHoldStart) this.palmHoldStart = now;
      if (now - this.palmHoldStart > 650 && now - this.lastPalmAt > 1500) {
        this.lastPalmAt = now;
        this.palmHoldStart = 0;
        this.callbacks.onGesture?.("palm");
      }
      this._resetHover();
      return;
    } else {
      this.palmHoldStart = 0;
    }

    // 5. Hover aéreo + Dwell Click
    this._setCursorIcon("●");
    const clientX = rect.left + localX;
    const clientY = rect.top + localY;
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

  _resetHover() {
    if (this.currentHoverEl) {
      this.currentHoverEl.classList.remove("gesture-hover");
      this.currentHoverEl.style.setProperty("--dwell", "0");
      this.currentHoverEl = null;
    }
    this._setRingProgress(0);
  }
}
