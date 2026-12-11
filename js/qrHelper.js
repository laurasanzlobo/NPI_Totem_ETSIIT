/**
 * Generación de códigos QR dinámicos offline (vendor/qrcode.min.js).
 */

export function renderQrModal({ title, description, extraHtml = "", qrSize = 210, payload }) {
  const modal = document.getElementById("qr-modal");
  const card = modal?.querySelector(".modal-card");
  const titleEl = document.getElementById("qr-modal-title");
  const descEl = document.getElementById("qr-modal-desc");
  const container = document.getElementById("qr-canvas-container");

  if (!modal || !container) return;

  if (card) {
    card.classList.toggle("is-activity-modal", Boolean(extraHtml));
  }

  titleEl.textContent = title;
  if (extraHtml) {
    descEl.innerHTML = extraHtml;
  } else {
    descEl.textContent = description || "";
  }
  container.innerHTML = "";

  const renderPx = Math.max(260, Number(qrSize) || 260);
  if (typeof window.QRCode === "function") {
    new window.QRCode(container, {
      text: payload,
      width: renderPx,
      height: renderPx,
      colorDark: "#0f172a",
      colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.M,
    });
  } else {
    container.textContent = payload;
  }

  modal.classList.remove("hidden");
}

export function closeQrModal() {
  const modal = document.getElementById("qr-modal");
  if (modal) modal.classList.add("hidden");
}

export function isQrModalOpen() {
  const modal = document.getElementById("qr-modal");
  return Boolean(modal && !modal.classList.contains("hidden"));
}
