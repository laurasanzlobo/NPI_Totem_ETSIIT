/**
 * Aplicación principal del Tótem Vertical ETSIIT (basada en NPI_PuntoInfo_ETSIIT).
 */
import { getLang, setLang, toggleLang, t } from "./i18n.js";
import {
  WEEKLY_MENUS,
  OTHER_DINING_HALLS,
  LIBRARIES_DATA,
  CLUBS_DATA,
  ADMIN_SERVICES_DATA,
} from "./data.js";
import { EtsiitViewer3D } from "./viewer3d.js";
import { LeapController } from "./leapController.js";
import { renderQrModal, closeQrModal, isQrModalOpen } from "./qrHelper.js";
import {
  indoorGraph,
  formatearPlanta,
  etiquetaCortaPlanta,
  generarPasosRuta,
  renderIndoorMapSvg,
} from "./indoorNav.js";

const TAB_ORDER = ["home", "dining", "other-dining", "libraries", "other-libraries", "activities", "services", "professors", "indoor-nav"];
const PROFS_PER_PAGE = 6;
const IDLE_TIMEOUT_MS = 35_000;
const IDLE_WARNING_MS = 15_000;
const IDLE_RING_CIRCUMFERENCE = 2 * Math.PI * 23;
const DWELL_DURATION_MS = 900;
const SHOW_HOME_NEWS = false;

const JPEG_AVATARS = new Set([
  "avatar_01",
  "avatar_02",
  "avatar_03",
  "avatar_05",
  "avatar_06",
  "avatar_07",
  "avatar_08",
]);

const NEWS_ITEMS = [
  {
    img: "assets/news/noticia_olimpiada.png",
    tag: { es: "EVENTO ETSIIT", en: "ETSIIT EVENT" },
    title: {
      es: "Olimpiada Informática de Andalucía",
      en: "Andalusian Informatics Olympiad",
    },
    subtitle: {
      es: "La ETSIIT acoge a estudiantes de toda Andalucía en el reto de programación.",
      en: "ETSIIT welcomes students from across Andalusia for the coding challenge.",
    },
  },
  {
    img: "assets/news/noticia_shanghai.jpg",
    tag: { es: "EXCELENCIA UGR", en: "UGR EXCELLENCE" },
    title: {
      es: "UGR líder en Informática (Ranking Shanghái)",
      en: "UGR leads Computer Science (Shanghai Ranking)",
    },
    subtitle: {
      es: "Entre las mejores universidades de España en Ingeniería Informática e IA.",
      en: "Among the top Spanish universities in Computer Science & AI.",
    },
  },
  {
    img: "assets/news/noticia_tui.jpg",
    tag: { es: "SERVICIOS", en: "SERVICES" },
    title: {
      es: "Tarjeta Universitaria Inteligente (TUI)",
      en: "Smart University Card (TUI)",
    },
    subtitle: {
      es: "Accede a bibliotecas, comedores y servicios del campus desde tu móvil.",
      en: "Access libraries, dining halls and campus services from your phone.",
    },
  },
  {
    img: "assets/news/noticia_tutorizacion.jpg",
    tag: { es: "ESTUDIANTES", en: "STUDENTS" },
    title: {
      es: "Plan de Acción Tutorial ETSIIT",
      en: "ETSIIT Mentoring Program",
    },
    subtitle: {
      es: "Acompañamiento para nuevos estudiantes de Informática y Telecomunicación.",
      en: "Peer and faculty guidance for incoming CS & Telecom students.",
    },
  },
];

const ICON_QR = `<svg class="qr-mini-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2"/></svg>`;
const ICON_ROUTE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>`;

const GESTURE_SVGS = {
  point: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M16 26V11a2.8 2.8 0 0 1 5.6 0v14"/>
    <path d="M21.6 22.5a2.7 2.7 0 0 1 5.4 0v4.5"/>
    <path d="M27 23.5a2.7 2.7 0 0 1 5.4 0v4.5"/>
    <path d="M32.4 25.5a2.5 2.5 0 0 1 5 0v5a10.5 10.5 0 0 1-10.5 10.5h-1.8A10.1 10.1 0 0 1 16 31v-5"/>
  </svg>`,
  open: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M16 25V12.5a2.4 2.4 0 0 1 4.8 0V22"/>
    <path d="M20.8 22V9.5a2.4 2.4 0 0 1 4.8 0V22"/>
    <path d="M25.6 22V11.5a2.4 2.4 0 0 1 4.8 0V23.5"/>
    <path d="M30.4 23.5V16a2.4 2.4 0 0 1 4.8 0v13.5a11.5 11.5 0 0 1-11.5 11.5h-2.5c-3.9 0-7-1.6-9.3-4.6l-3.8-5.1a2.5 2.5 0 0 1 3.9-3.1l4 3.3"/>
  </svg>`,
  v: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M19.5 24.5 15.2 10.6a2.6 2.6 0 0 1 5-1.5l3.8 12.4"/>
    <path d="M24 21.5 27.8 9.1a2.6 2.6 0 0 1 5 1.5l-3.9 13.4"/>
    <path d="M28.9 24a2.6 2.6 0 0 1 4.9 1.1v1.4"/>
    <path d="M33.8 26.5a2.5 2.5 0 0 1 4.4 1.6v2.9a10.8 10.8 0 0 1-10.8 10.8h-4.2c-3.7 0-6.7-1.7-8.7-4.7l-3.3-4.9a2.5 2.5 0 0 1 3.9-3.1l3.7 3.1V24.5"/>
  </svg>`,
  fist: `<svg viewBox="7.25 10.4 34 34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="13" y="15" width="5.5" height="10.5" rx="2.7"/>
    <rect x="18.5" y="13.5" width="5.8" height="12" rx="2.8"/>
    <rect x="24.3" y="14" width="5.8" height="11.5" rx="2.8"/>
    <rect x="30.1" y="16" width="5.4" height="10.5" rx="2.7"/>
    <path d="M13 24.5v5.8a11 11 0 0 0 11 11h1.5a10 10 0 0 0 10-10v-5"/>
    <path d="M13 26.5h11.5a3 3 0 0 1 0 6H19"/>
  </svg>`,
  horns: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14.5 25V10.5a2.6 2.6 0 0 1 5.2 0V23"/>
    <rect x="19.7" y="21" width="5.3" height="8" rx="2.6"/>
    <rect x="25" y="21" width="5.3" height="8" rx="2.6"/>
    <path d="M30.3 24V12a2.6 2.6 0 0 1 5.2 0v18.5a10.5 10.5 0 0 1-10.5 10.5h-2.8a10.2 10.2 0 0 1-9.7-7.1l-1.5-4.7a2.5 2.5 0 0 1 4.4-2.1l2.1 2.2"/>
  </svg>`,
  call: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M16 27.5l-5.2-4.6a2.8 2.8 0 0 0-3.8 4.1l6.4 6.6c2.5 2.6 5.9 4.4 9.7 4.4h3.2c6 0 10.8-4.8 10.8-10.8V12.5a2.7 2.7 0 0 0-5.4 0v11.5"/>
    <path d="M16 27.5V20.5a2.6 2.6 0 0 1 5.2 0V24"/>
    <path d="M21.2 21.5a2.6 2.6 0 0 1 5.2 0V24.5"/>
    <path d="M26.4 22.2a2.6 2.6 0 0 1 5.3 0V25"/>
  </svg>`,
  help: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5"/>
    <path d="M9.4 9.3a2.8 2.8 0 0 1 5.3 1c0 1.8-2.7 2.2-2.7 3.7"/>
    <circle cx="12" cy="17.2" r="0.9" fill="currentColor" stroke="none"/>
  </svg>`,
};

const HOME_ICONS = {
  professors: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`,
  dining: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`,
  libraries: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>`,
  activities: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  services: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
};

const SERVICE_SVGS = {
  librelab: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
  juegos_mesa: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>`,
  robotica: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="7" width="16" height="12" rx="2"/><path d="M12 7V3"/><circle cx="9" cy="13" r="1.3" fill="currentColor"/><circle cx="15" cy="13" r="1.3" fill="currentColor"/></svg>`,
  crochet: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M4.5 9.5c4.5 0 7.5 3 15 3"/><path d="M6 16c4-2 8-4 12-8"/></svg>`,
  secretaria: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
  conserjeria: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  erasmus: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/></svg>`,
  practicas: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>`,
};

const SERVICE_ACCENTS = {
  librelab: "accent-blue",
  juegos_mesa: "accent-amber",
  robotica: "accent-purple",
  crochet: "accent-red",
  secretaria: "accent-red",
  conserjeria: "accent-teal",
  erasmus: "accent-blue",
  practicas: "accent-green",
};

const state = {
  isCoverVisible: true,
  activeTab: "home",
  newsIndex: 0,
  professors: [],
  selectedDept: "ALL",
  profPage: 0,
  selectedProfessorId: null,
  diningDayIndex: 0,
  diningSlideDir: "",
  libOthersOpen: false,
  servicesMode: "clubs",
  activeActivityId: null,
  indoorNav: {
    route: null,
    title: "",
    selectedFloor: "PB",
    returnTab: "home",
    showSteps: false,
    zoom: 1,
    panX: 0,
    panY: 0,
  },
};

let coverViewer3D = null;
let idleTimer = null;
let idleCountdownRaf = null;
let idleWarningDeadline = 0;
let newsTimer = null;
let mapControlHideTimer = null;
let cursorPulseTimer = null;
let coverWakeBlockedUntil = 0;
let activeVoiceRec = null;
let voiceHideTimer = null;
let swipeScrollLockUntil = 0;

const CURSOR_RING_CIRCUMFERENCE = 2 * Math.PI * 28;

/* ============================================================================
   INICIALIZACIÓN
   ============================================================================ */
document.addEventListener("DOMContentLoaded", async () => {
  setLang("es");
  startClock();
  bindGlobalEvents();
  initPointerDwellPreview();

  const cover3DContainer = document.getElementById("cover-3d-container");
  if (cover3DContainer) {
    coverViewer3D = new EtsiitViewer3D(cover3DContainer, null, {
      interactive: false,
      oscillateYaw: true,
      oscillateRange: 0.52,
      oscillateSpeed: 0.22,
      cameraDistance: 3.85,
      cameraPitch: 0.22,
      cameraYaw: 1.15,
      lookAtY: 0.14,
      cinematicFloat: true,
      backgroundColor: 0x78c2f7,
      fogColor: 0x9ad3fa,
      paused: false,
    });
  }

  await loadExternalData();

  renderDeptFilters();
  renderProfessors();
  renderDining();
  renderLibraries();
  renderOtherLibraries();
  renderActivities();
  renderServices();
  renderIndoorNav();
  renderGuide();
  renderGestureGuide();
  if (SHOW_HOME_NEWS) {
    startNewsCarousel();
  }
  startConstellationLinesLoop();

  const totemFrame = document.getElementById("totem-app");
  new LeapController(totemFrame, {
    onHandPresent: () => {
      if (state.isCoverVisible) {
        if (performance.now() < coverWakeBlockedUntil) return;
        hideCover();
      }
      resetIdleTimer();
    },
    onGesture: handleGestureEvent,
    onGestureProgress: updateGestureProgressUI,
    onScroll: handleGestureScroll,
    isMapActive: () => state.activeTab === "indoor-nav" && !isQrModalOpen() && !isHelpModalOpen(),
    onMapVControl: handleMapVControl,
  });
});

async function loadExternalData() {
  try {
    const docRes = await fetch("assets/data/docentes.json");
    if (docRes.ok) {
      const docJson = await docRes.json();
      state.professors = Array.isArray(docJson.profesores) ? docJson.profesores : [];
    }
  } catch (err) {
    console.warn("No se pudo cargar docentes.json:", err);
  }
}

/* ============================================================================
   DWELL PROGRESS BAR EN HOVER (SIMULA INTERACCIÓN CON LA MANO AL SEÑALAR)
   ============================================================================ */
function initPointerDwellPreview() {
  const appEl = document.getElementById("totem-app");
  if (!appEl) return;

  let activeTarget = null;
  let rafId = null;
  let startTs = 0;

  const stopDwell = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (activeTarget) {
      activeTarget.classList.remove("gesture-hover");
      activeTarget.style.setProperty("--dwell", "0");
      activeTarget = null;
    }
  };

  appEl.addEventListener("pointerover", (e) => {
    const target = e.target.closest(".gesture-target");
    if (!target || target === activeTarget || target.disabled) return;
    // En la portada no disparamos dwell automático solo por pasar el ratón por el fondo
    if (target.id === "cover-screen") return;

    stopDwell();
    activeTarget = target;
    activeTarget.classList.add("gesture-hover");
    activeTarget.style.setProperty("--dwell", "0");
    startTs = performance.now();

    const step = (now) => {
      if (!activeTarget || !document.body.contains(activeTarget) || activeTarget.disabled) {
        stopDwell();
        return;
      }
      const progress = Math.min(1, (now - startTs) / DWELL_DURATION_MS);
      activeTarget.style.setProperty("--dwell", progress.toFixed(3));
      if (progress >= 1) {
        const toClick = activeTarget;
        stopDwell();
        toClick.click();
        return;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  });

  appEl.addEventListener("pointerout", (e) => {
    if (!activeTarget) return;
    const related = e.relatedTarget?.closest?.(".gesture-target");
    if (related !== activeTarget) {
      stopDwell();
    }
  });

  appEl.addEventListener("pointerdown", () => {
    stopDwell();
  });
}

/* ============================================================================
   PORTADA E INACTIVIDAD
   ============================================================================ */
function hideCover() {
  state.isCoverVisible = false;
  document.getElementById("cover-screen")?.classList.add("cover-hidden");
  coverViewer3D?.setPaused(true);
  resetIdleTimer();
}

function showCover() {
  state.isCoverVisible = true;
  coverWakeBlockedUntil = performance.now() + 3000;
  stopVoiceDestinationSearch();
  hideIdleWarning();
  resetGestureFeedback();
  closeHelpModal();
  closeQrModal();
  switchTab("home");
  document.getElementById("cover-screen")?.classList.remove("cover-hidden");
  coverViewer3D?.setPaused(false);
  clearTimeout(idleTimer);
}

function hideIdleWarning() {
  if (idleCountdownRaf) {
    cancelAnimationFrame(idleCountdownRaf);
    idleCountdownRaf = null;
  }
  const toast = document.getElementById("idle-warning-toast");
  if (toast && !toast.classList.contains("hidden")) {
    toast.classList.add("hidden");
    toast.classList.remove("is-urgent");
  }
}

function startIdleWarning() {
  if (state.isCoverVisible) return;
  const toast = document.getElementById("idle-warning-toast");
  const ring = document.getElementById("idle-ring-progress");
  const secEl = document.getElementById("idle-warning-seconds");
  if (!toast || !ring || !secEl) {
    showCover();
    return;
  }

  ring.style.strokeDasharray = `${IDLE_RING_CIRCUMFERENCE}`;
  ring.style.strokeDashoffset = "0";
  secEl.textContent = String(Math.ceil(IDLE_WARNING_MS / 1000));
  toast.classList.remove("hidden", "is-urgent");

  idleWarningDeadline = performance.now() + IDLE_WARNING_MS;

  const tick = (now) => {
    if (state.isCoverVisible) {
      hideIdleWarning();
      return;
    }
    const remainingMs = Math.max(0, idleWarningDeadline - now);
    const fraction = remainingMs / IDLE_WARNING_MS;
    ring.style.strokeDashoffset = String(IDLE_RING_CIRCUMFERENCE * (1 - fraction));

    const secs = Math.max(1, Math.ceil(remainingMs / 1000));
    if (secEl.textContent !== String(secs)) {
      secEl.textContent = String(secs);
    }
    toast.classList.toggle("is-urgent", remainingMs <= 5000);

    if (remainingMs <= 0) {
      hideIdleWarning();
      showCover();
      return;
    }
    idleCountdownRaf = requestAnimationFrame(tick);
  };

  idleCountdownRaf = requestAnimationFrame(tick);
}

function resetIdleTimer() {
  clearTimeout(idleTimer);
  hideIdleWarning();
  if (!state.isCoverVisible) {
    const delayUntilWarning = Math.max(0, IDLE_TIMEOUT_MS - IDLE_WARNING_MS);
    idleTimer = setTimeout(() => startIdleWarning(), delayUntilWarning);
  }
}

/* ============================================================================
   RELOJ Y CARRUSEL DE NOTICIAS
   ============================================================================ */
function startClock() {
  const tick = () => {
    const now = new Date();
    const locale = getLang() === "en" ? "en-GB" : "es-ES";
    const timeStr = now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
    const dateStr = now.toLocaleDateString(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
    });

    const headerTime = document.getElementById("clock-time");
    const coverTime = document.getElementById("cover-time");
    const coverDate = document.getElementById("cover-date");
    if (headerTime) headerTime.textContent = timeStr;
    if (coverTime) coverTime.textContent = timeStr;
    if (coverDate) coverDate.textContent = dateStr;
  };
  tick();
  setInterval(tick, 15000);
}

function startNewsCarousel() {
  clearInterval(newsTimer);
  if (!SHOW_HOME_NEWS) return;
  newsTimer = setInterval(() => {
    if (!state.isCoverVisible && state.activeTab === "home") {
      state.newsIndex = (state.newsIndex + 1) % NEWS_ITEMS.length;
      updateNewsBanner();
    }
  }, 5500);
}

function updateNewsBanner() {
  const banner = document.getElementById("home-news-banner");
  if (!banner) return;
  const lang = getLang();
  const item = NEWS_ITEMS[state.newsIndex];
  const img = banner.querySelector(".news-bg-img");
  const tag = banner.querySelector(".news-tag");
  const title = banner.querySelector(".news-title");
  const sub = banner.querySelector(".news-sub");
  if (img) img.src = item.img;
  if (tag) tag.textContent = item.tag[lang];
  if (title) title.textContent = item.title[lang];
  if (sub) sub.textContent = item.subtitle[lang];
  banner.querySelectorAll(".news-dot").forEach((d, idx) => {
    d.classList.toggle("active", idx === state.newsIndex);
  });
}

/* ============================================================================
   EVENTOS GLOBALES Y GESTOS
   ============================================================================ */
function handleGestureEvent(gestureType) {
  resetIdleTimer();
  if (state.isCoverVisible) {
    if (performance.now() < coverWakeBlockedUntil) return;
    hideCover();
    return;
  }

  // Cuernos (evento "palm"): volver atrás / cerrar modales (en Inicio no sale al salvapantallas)
  if (gestureType === "palm") {
    if (activeVoiceRec) {
      triggerCursorCompletePulse();
      stopVoiceDestinationSearch();
      return;
    }
    if (isHelpModalOpen()) {
      triggerCursorCompletePulse();
      closeHelpModal();
    } else if (isQrModalOpen()) {
      triggerCursorCompletePulse();
      closeQrModal();
      resetGestureFeedback();
    } else if (state.activeTab === "indoor-nav" && state.indoorNav.showSteps) {
      triggerCursorCompletePulse();
      state.indoorNav.showSteps = false;
      renderIndoorNav();
    } else if (state.activeTab === "indoor-nav") {
      triggerCursorCompletePulse();
      switchTab(state.indoorNav.returnTab || "home");
    } else if (state.activeTab === "professors" && state.selectedProfessorId) {
      triggerCursorCompletePulse();
      closeProfessorDetailAnimated();
    } else if (state.activeTab === "professors") {
      triggerCursorCompletePulse();
      switchTab("services");
    } else if (state.activeTab === "other-libraries") {
      triggerCursorCompletePulse();
      switchTab("libraries");
    } else if (state.activeTab === "other-dining") {
      triggerCursorCompletePulse();
      switchTab("dining");
    } else if (state.activeTab !== "home") {
      triggerCursorCompletePulse();
      switchTab("home");
    }
    return;
  }

  // Pulgar y meñique (🤙): activar guiado directo por voz hacia cualquier aula, despacho o servicio
  if (gestureType === "voice-guide") {
    triggerCursorCompletePulse();
    startVoiceDestinationSearch();
    return;
  }

  // Dos dedos en «V»: Cómo llegar rápido según la pantalla o actividad abierta
  if (gestureType === "v-guide") {
    const en = getLang() === "en";
    if (isQrModalOpen() && state.activeTab === "activities" && state.activeActivityId) {
      const item = CLUBS_DATA.find((c) => c.id === state.activeActivityId);
      if (item?.guideQuery) {
        triggerCursorCompletePulse();
        closeQrModal();
        state.activeActivityId = null;
        openIndoorGuide(item.guideQuery, `${item.title[getLang()]} (${item.location})`, "activities");
      }
      return;
    }
    if (isHelpModalOpen() || isQrModalOpen()) return;
    if (state.activeTab === "dining") {
      triggerCursorCompletePulse();
      openIndoorGuide("Comedor_PSS", en ? "Aynadamar Dining Hall" : "Comedor Aynadamar", "dining");
    } else if (state.activeTab === "libraries") {
      triggerCursorCompletePulse();
      openIndoorGuide("Biblioteca", en ? "ETSIIT Library" : "Biblioteca ETSIIT", "libraries");
    } else if (state.activeTab === "professors" && state.selectedProfessorId) {
      const prof = state.professors.find((p) => p.id === state.selectedProfessorId);
      if (prof) {
        triggerCursorCompletePulse();
        const officeLabel = (prof.despacho || "ETSIIT").replaceAll("_", " ");
        openIndoorGuide(prof.despacho || "", `${prof.nombre} (${officeLabel})`, "professors");
      }
    }
    return;
  }

  // Mientras hay un modal abierto (Ayuda o QR), bloquear gestos del fondo
  if (isHelpModalOpen() || isQrModalOpen()) {
    return;
  }

  // Puño cerrado: sacar QR contextual
  if (gestureType === "fist") {
    if (getHoldGestureFeedbackLabel("fist")) {
      triggerCursorCompletePulse();
      openContextualQr();
    }
    return;
  }

  // Dos manos en paralelo (a golpes): ampliar / reducir el mapa por niveles discretos
  if (gestureType === "zoom-in" || gestureType === "zoom-out") {
    if (state.activeTab !== "indoor-nav") return;
    const svg = document.querySelector("#indoor-nav-stage .indoor-map-svg");
    if (!svg) return;
    const levels = [1, 1.5, 2.1, 2.8];
    const cur = state.indoorNav.zoom || 1;
    let idx = levels.findIndex((lv) => Math.abs(lv - cur) < 0.15);
    if (idx === -1) idx = 0;
    const nextIdx =
      gestureType === "zoom-in"
        ? Math.min(levels.length - 1, idx + 1)
        : Math.max(0, idx - 1);
    state.indoorNav.zoom = levels[nextIdx];
    if (state.indoorNav.zoom <= 1) {
      state.indoorNav.panX = 0;
      state.indoorNav.panY = 0;
    }
    svg.style.transform = `translate(${state.indoorNav.panX}px, ${state.indoorNav.panY}px) scale(${state.indoorNav.zoom})`;
    return;
  }

  // Desplazamiento horizontal (izquierda / derecha)
  if (gestureType === "swipe-left" || gestureType === "swipe-right") {
    const dir = gestureType === "swipe-left" ? 1 : -1;
    if (state.activeTab === "dining") {
      state.diningSlideDir = dir > 0 ? "next" : "prev";
      state.diningDayIndex = (state.diningDayIndex + dir + 6) % 6;
      renderDining();
    } else if (state.activeTab === "home" && SHOW_HOME_NEWS) {
      state.newsIndex = (state.newsIndex + dir + NEWS_ITEMS.length) % NEWS_ITEMS.length;
      updateNewsBanner();
    }
    return;
  }

  // Desplazamiento vertical (arriba / abajo)
  if (gestureType === "swipe-up" || gestureType === "swipe-down") {
    const stepDir = gestureType === "swipe-up" ? 1 : -1;
    if (state.activeTab === "professors" && !state.selectedProfessorId) {
      const vp = document.getElementById("professors-grid");
      const totalPages = Math.max(1, Math.ceil(getFilteredProfessors().length / PROFS_PER_PAGE));
      const nextPage = Math.max(0, Math.min(totalPages - 1, state.profPage + stepDir));
      if (vp && nextPage !== state.profPage) {
        state.profPage = nextPage;
        swipeScrollLockUntil = performance.now() + 550;
        vp.scrollTo({ top: nextPage * vp.clientHeight, behavior: "smooth" });
      }
    } else if (state.activeTab === "activities") {
      const act = document.getElementById("activities-content");
      if (act) {
        swipeScrollLockUntil = performance.now() + 550;
        act.scrollBy({ top: stepDir * act.clientHeight * 0.85, behavior: "smooth" });
      }
    } else if (state.activeTab === "indoor-nav" && state.indoorNav.route) {
      const rank = { PSS: -1, PB: 0, P1: 1, P2: 2, P3: 3, P4: 4 };
      const floorsAsc = [...(state.indoorNav.route.plantas || ["PB"])].sort(
        (a, b) => (rank[a] ?? 0) - (rank[b] ?? 0)
      );
      if (floorsAsc.length > 1) {
        const curIdx = Math.max(0, floorsAsc.indexOf(state.indoorNav.selectedFloor));
        const nextIdx = Math.max(0, Math.min(floorsAsc.length - 1, curIdx + stepDir));
        if (nextIdx !== curIdx) {
          state.indoorNav.selectedFloor = floorsAsc[nextIdx];
          state.indoorNav.zoom = 1;
          state.indoorNav.panX = 0;
          state.indoorNav.panY = 0;
          renderIndoorNav();
        }
      }
    }
  }
}

function handleMapVControl({ dx, dy, dz }) {
  resetIdleTimer();
  if (state.activeTab !== "indoor-nav" || isQrModalOpen() || isHelpModalOpen()) return;
  const svg = document.querySelector("#indoor-nav-stage .indoor-map-svg");
  if (!svg) return;

  showMapControlIndicator();

  // Dos dedos en «V»: acercar a la pantalla (-Z) => ampliar; alejar (+Z) => reducir; mover => desplazar
  const nextZoom = Math.max(1, Math.min(3.2, (state.indoorNav.zoom || 1) - dz * 0.014));
  state.indoorNav.zoom = nextZoom;
  if (nextZoom <= 1.02) {
    state.indoorNav.zoom = 1;
    state.indoorNav.panX = 0;
    state.indoorNav.panY = 0;
  } else {
    const maxPanX = 280 * (nextZoom - 1);
    const maxPanY = 300 * (nextZoom - 1);
    state.indoorNav.panX = Math.max(-maxPanX, Math.min(maxPanX, (state.indoorNav.panX || 0) + dx * 3.0));
    state.indoorNav.panY = Math.max(-maxPanY, Math.min(maxPanY, (state.indoorNav.panY || 0) - dy * 3.0));
  }
  svg.style.transform = `translate(${state.indoorNav.panX}px, ${state.indoorNav.panY}px) scale(${state.indoorNav.zoom})`;
}

function handleGestureScroll({ dy, dz = 0 }) {
  resetIdleTimer();
  if (state.isCoverVisible || isQrModalOpen() || isHelpModalOpen()) return;
  if (performance.now() < swipeScrollLockUntil) return;
  const axisDelta = Math.abs(dy) >= Math.abs(dz) ? -dy : dz;
  const deltaPx = axisDelta * 4.2;
  if (state.activeTab === "activities") {
    const act = document.getElementById("activities-content");
    if (act) act.scrollTop += deltaPx;
  }
}

function handleGesturePinch({ dx, dy, dz }) {
  resetIdleTimer();
  if (state.activeTab !== "indoor-nav") return;
  const svg = document.querySelector("#indoor-nav-stage .indoor-map-svg");
  if (!svg) return;

  const nextZoom = Math.max(1, Math.min(2.8, (state.indoorNav.zoom || 1) - dz * 0.012));
  state.indoorNav.zoom = nextZoom;
  if (nextZoom <= 1.02) {
    state.indoorNav.zoom = 1;
    state.indoorNav.panX = 0;
    state.indoorNav.panY = 0;
  } else {
    const maxPan = 140 * (nextZoom - 1);
    state.indoorNav.panX = Math.max(-maxPan, Math.min(maxPan, (state.indoorNav.panX || 0) + dx * 1.4));
    state.indoorNav.panY = Math.max(-maxPan, Math.min(maxPan, (state.indoorNav.panY || 0) - dy * 1.4));
  }
  svg.style.transform = `translate(${state.indoorNav.panX}px, ${state.indoorNav.panY}px) scale(${state.indoorNav.zoom})`;
}

function bindGlobalEvents() {
  const onUserActivity = () => {
    if (!state.isCoverVisible) resetIdleTimer();
  };
  document.addEventListener("pointermove", onUserActivity, { passive: true });
  document.addEventListener("pointerdown", onUserActivity, { passive: true });
  document.addEventListener("wheel", onUserActivity, { passive: true });
  document.addEventListener("keydown", onUserActivity);

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn || btn.disabled) return;
    resetIdleTimer();

    const action = btn.dataset.action;
    switch (action) {
      case "enter-app":
        if (performance.now() < coverWakeBlockedUntil) break;
        hideCover();
        break;
      case "go-back":
        if (isHelpModalOpen()) {
          closeHelpModal();
        } else if (isQrModalOpen()) {
          closeQrModal();
        } else if (state.activeTab === "indoor-nav") {
          switchTab(state.indoorNav.returnTab || "home");
        } else if (state.activeTab === "professors" && state.selectedProfessorId) {
          closeProfessorDetailAnimated();
        } else if (state.activeTab === "professors") {
          switchTab("services");
        } else if (state.activeTab === "other-libraries") {
          switchTab("libraries");
        } else if (state.activeTab === "other-dining") {
          switchTab("dining");
        } else if (state.activeTab !== "home") {
          switchTab("home");
        } else {
          showCover();
        }
        break;
      case "open-help":
        openHelpModal();
        break;
      case "close-help":
        closeHelpModal();
        break;
      case "goto-cover":
        showCover();
        break;
      case "toggle-lang":
        toggleLang();
        rerenderAll();
        break;
      case "goto-tab":
        if (btn.dataset.service) {
          state.servicesMode = btn.dataset.service;
          document.querySelectorAll('#tab-services [data-action="serv-mode"]').forEach((b) => {
            b.classList.toggle("active", b.dataset.mode === state.servicesMode);
          });
          renderServices();
        }
        switchTab(btn.dataset.target);
        break;
      case "next-news":
        if (!SHOW_HOME_NEWS) break;
        state.newsIndex = (state.newsIndex + 1) % NEWS_ITEMS.length;
        updateNewsBanner();
        break;
      case "close-qr":
        closeQrModal();
        resetGestureFeedback();
        break;
      case "filter-dept":
        state.selectedDept = btn.dataset.dept;
        state.profPage = 0;
        state.selectedProfessorId = null;
        renderDeptFilters();
        renderProfessors();
        break;
      case "prof-prev":
        changeProfPage(-1);
        break;
      case "prof-next":
        changeProfPage(1);
        break;
      case "select-prof":
        if (state.selectedProfessorId === btn.dataset.id) {
          closeProfessorDetailAnimated();
        } else {
          state.selectedProfessorId = btn.dataset.id;
          renderProfessors();
        }
        break;
      case "close-prof-detail":
        closeProfessorDetailAnimated();
        break;
      case "prof-qr":
        renderQrModal({
          title: btn.dataset.name,
          description: `${t("prof.office")} ${btn.dataset.office}`,
          payload: `etsiit://professor?id=${encodeURIComponent(btn.dataset.id)}&office=${encodeURIComponent(btn.dataset.office)}`,
        });
        break;
      case "prof-email-qr": {
        const lang = getLang();
        const en = lang === "en";
        renderQrModal({
          title: btn.dataset.name,
          qrSize: 135,
          extraHtml: `
            <div class="event-pass-cards">
              <div class="event-pass-box event-pass-box-wide">
                <span class="event-pass-label">EMAIL</span>
                <strong style="word-break: break-all;">${btn.dataset.email}</strong>
              </div>
            </div>
            <div class="event-pass-qr-hint" style="margin-top: 2.4cqw;">
              <strong>${en ? "Send an email from your phone" : "Enviar correo desde tu móvil"}</strong>
              <small>${en ? "Scan the QR to compose an email" : "Escanea el QR para abrir tu app de correo"}</small>
            </div>
          `,
          payload: `mailto:${btn.dataset.email}`,
        });
        break;
      }
      case "open-indoor-guide":
        if (isQrModalOpen()) {
          closeQrModal();
          state.activeActivityId = null;
        }
        openIndoorGuide(btn.dataset.query, btn.dataset.title || btn.dataset.query, state.activeTab);
        break;
      case "select-indoor-floor":
        state.indoorNav.selectedFloor = btn.dataset.floor;
        state.indoorNav.zoom = 1;
        state.indoorNav.panX = 0;
        state.indoorNav.panY = 0;
        renderIndoorNav();
        break;
      case "toggle-indoor-steps":
        state.indoorNav.showSteps = !state.indoorNav.showSteps;
        renderIndoorNav();
        break;
      case "open-route-qr": {
        const nav = state.indoorNav;
        if (!nav.route) break;
        const lang = getLang();
        const en = lang === "en";
        const destFloor = formatearPlanta(nav.route.destino.planta, lang);
        const qrTitle = getLocalizedIndoorTitle(nav.title, lang);
        renderQrModal({
          title: en ? `Route to ${qrTitle}` : `Ruta a ${qrTitle}`,
          qrSize: 135,
          extraHtml: `
            <div class="event-pass-cards">
              <div class="event-pass-box event-pass-box-wide">
                <span class="event-pass-label">${en ? "ORIGIN" : "ORIGEN"}</span>
                <strong>${en ? "Information Totem" : "Este Tótem"}</strong>
              </div>
              <div class="event-pass-box">
                <span class="event-pass-label">${en ? "LOCATION" : "UBICACIÓN"}</span>
                <strong>${destFloor}</strong>
              </div>
              <div class="event-pass-box">
                <span class="event-pass-label">${en ? "WALK" : "DISTANCIA"}</span>
                <strong>${nav.route.distanciaMetros} m · ~${nav.route.minutos} min</strong>
              </div>
            </div>
            <div class="event-pass-qr-hint" style="margin-top: 2.4cqw;">
              <strong>${en ? "Take the route on your phone" : "Llévate la ruta en tu móvil"}</strong>
              <small>${en ? "Scan the QR to open step-by-step guidance" : "Escanea el QR para seguir el guiado paso a paso"}</small>
            </div>
          `,
          payload: `etsiit://route?from=Totem_ETSIIT&to=${encodeURIComponent(nav.route.destino.nombre)}`,
        });
        break;
      }
      case "dining-prev":
        state.diningSlideDir = "prev";
        state.diningDayIndex = (state.diningDayIndex - 1 + WEEKLY_MENUS.length) % WEEKLY_MENUS.length;
        renderDining();
        break;
      case "dining-next":
        state.diningSlideDir = "next";
        state.diningDayIndex = (state.diningDayIndex + 1) % WEEKLY_MENUS.length;
        renderDining();
        break;
      case "dining-day": {
        const nextDay = Number(btn.dataset.day);
        if (nextDay !== state.diningDayIndex) {
          state.diningSlideDir = nextDay > state.diningDayIndex ? "next" : "prev";
          state.diningDayIndex = nextDay;
          renderDining();
        }
        break;
      }
      case "dining-open-others":
        renderOtherDining();
        switchTab("other-dining");
        break;
      case "qr-dining": {
        const lang = getLang();
        const en = lang === "en";
        const upcoming = getUpcomingDiningDays(lang);
        const item = upcoming[state.diningDayIndex] || upcoming[0];
        const dayOnly = `${item.menu.day[lang]} ${item.dayNum}`;
        renderQrModal({
          title: en ? "Book Menu" : "Reservar Menú",
          qrSize: 130,
          extraHtml: `
            <div class="event-pass-cards">
              <div class="event-pass-box event-pass-box-wide">
                <span class="event-pass-label">${en ? "DAY" : "DÍA"}</span>
                <strong>${dayOnly}</strong>
              </div>
              <div class="event-pass-box">
                <span class="event-pass-label">${en ? "HOURS" : "HORARIO"}</span>
                <strong>13:00 – 15:30</strong>
              </div>
              <div class="event-pass-box">
                <span class="event-pass-label">${en ? "PRICE" : "PRECIO"}</span>
                <strong>4,00 €</strong>
              </div>
            </div>
            <div class="event-pass-qr-hint" style="margin-top: 2.4cqw;">
              <strong>${en ? "Reserve from your phone" : "Reserva desde tu móvil"}</strong>
              <small>${en ? "Scan the QR code to confirm" : "Escanea el código QR para confirmar"}</small>
            </div>
          `,
          payload: `etsiit://dining/reserve?hall=aynadamar&day=${state.diningDayIndex}`,
        });
        break;
      }
      case "lib-open-others":
        renderOtherLibraries();
        switchTab("other-libraries");
        break;
      case "qr-library":
        renderQrModal({
          title: btn.dataset.name,
          description: "Universidad de Granada",
          payload: `etsiit://library?id=${encodeURIComponent(btn.dataset.id)}`,
        });
        break;
      case "serv-mode":
        state.servicesMode = btn.dataset.mode;
        document.querySelectorAll('#tab-services [data-action="serv-mode"]').forEach((b) => {
          b.classList.toggle("active", b.dataset.mode === state.servicesMode);
        });
        renderServices();
        break;
      case "qr-activity": {
        const item = CLUBS_DATA.find((c) => c.id === btn.dataset.id);
        const lang = getLang();
        const en = lang === "en";
        if (item) {
          state.activeActivityId = item.id;
          const rawSched = item.schedule[lang] || "";
          const [rawDayPart, timePart] = rawSched.includes("·")
            ? rawSched.split("·").map((s) => s.trim())
            : [rawSched, ""];
          const dayPart = formatActivityDayWithDate(item, rawDayPart, en);
          renderQrModal({
            title: item.title[lang],
            qrSize: 160,
            extraHtml: `
              <div class="event-pass-cards">
                <div class="event-pass-box">
                  <span class="event-pass-label">${en ? "DAY" : "DÍA"}</span>
                  <strong>${dayPart}</strong>
                </div>
                <div class="event-pass-box">
                  <span class="event-pass-label">${en ? "TIME" : "HORA"}</span>
                  <strong>${timePart || "—"}</strong>
                </div>
                <button type="button" class="event-pass-box event-pass-box-wide event-pass-loc-btn gesture-target"
                        data-action="open-indoor-guide"
                        data-query="${item.guideQuery || "Vestibulo"}"
                        data-title="${item.title[lang]} (${item.location})">
                  <div class="event-pass-loc-copy">
                    <span class="event-pass-label">${en ? "LOCATION" : "UBICACIÓN"}</span>
                    <strong>${item.location}</strong>
                  </div>
                  <span class="event-pass-loc-pill" aria-hidden="true">${GESTURE_SVGS.v}</span>
                </button>
              </div>
              <p class="event-pass-desc">${item.desc[lang]}</p>
              <div class="event-pass-qr-hint">
                <strong>${en ? "Sign up from your phone" : "Inscripción rápida"}</strong>
                <small>${en ? "Scan the QR code below" : "Escanea el código QR inferior"}</small>
              </div>
            `,
            payload: `etsiit://activity?id=${encodeURIComponent(item.id)}`,
          });
        }
        break;
      }
        renderQrModal({
          title: btn.dataset.name,
          description: "ETSIIT · UGR",
          payload: `etsiit://service?id=${encodeURIComponent(btn.dataset.id)}`,
        });
        break;
    }
  });
}

function switchTab(tabId) {
  if (!TAB_ORDER.includes(tabId)) return;
  resetGestureFeedback();
  closeHelpModal();
  if (state.activeTab === "professors" && tabId !== "professors" && state.selectedProfessorId) {
    state.selectedProfessorId = null;
    renderProfessors();
  }
  state.activeTab = tabId;

  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("active", p.dataset.tab === tabId);
  });
  const homeBtn = document.querySelector(".guide-nav [data-target=home]");
  if (homeBtn) homeBtn.disabled = tabId === "home";
  renderGestureGuide();
}

function rerenderAll() {
  renderDeptFilters();
  renderProfessors();
  renderDining();
  renderLibraries();
  renderOtherLibraries();
  renderActivities();
  renderServices();
  renderIndoorNav();
  renderGuide();
  renderGestureGuide();
  if (isHelpModalOpen()) {
    renderHelpModalContent();
  }
}

/* ============================================================================
   AYUDA GESTUAL HÍBRIDA (BARRA BÁSICA PERMANENTE + GUÍA VISUAL CONTEXTUAL)
   ============================================================================ */
function getContextualBackKey() {
  if (state.activeTab === "home") return null;
  if (state.activeTab === "professors" && state.selectedProfessorId) return "gestures.backCloseCard";
  if (state.activeTab === "indoor-nav" && state.indoorNav.showSteps) return "gestures.backCloseSteps";
  return "gestures.back";
}

function getHelpContextKey() {
  if (state.activeTab === "professors" && state.selectedProfessorId) {
    return "help.ctx.professor-detail";
  }
  return `help.ctx.${state.activeTab}`;
}

function getContextualGestureCards() {
  const tab = state.activeTab;

  if (tab === "home") {
    const cards = [
      { icon: "point", nameKey: "help.name.point", actionKey: "help.act.select", hintKey: "help.hint.dwell" },
    ];
    if (SHOW_HOME_NEWS) {
      cards.push({ icon: "open", nameKey: "help.name.open", actionKey: "help.act.swipeNews", hintKey: "help.hint.swipeH" });
    }
    return cards;
  }

  if (tab === "dining") {
    return [
      { icon: "point", nameKey: "help.name.point", actionKey: "help.act.select", hintKey: "help.hint.dwell" },
      { icon: "open", nameKey: "help.name.open", actionKey: "help.act.swipeDay", hintKey: "help.hint.swipeH" },
      { icon: "v", nameKey: "help.name.v", actionKey: "help.act.vDining", hintKey: "help.hint.hold05" },
      { icon: "fist", nameKey: "help.name.fist", actionKey: "help.act.fistDining", hintKey: "help.hint.hold05" },
      { icon: "horns", nameKey: "help.name.horns", actionKey: "help.act.hornsBack", hintKey: "help.hint.hold05" },
    ];
  }

  if (tab === "other-dining" || tab === "other-libraries") {
    return [
      { icon: "horns", nameKey: "help.name.horns", actionKey: "help.act.hornsBack", hintKey: "help.hint.hold05" },
    ];
  }

  if (tab === "libraries") {
    return [
      { icon: "point", nameKey: "help.name.point", actionKey: "help.act.select", hintKey: "help.hint.dwell" },
      { icon: "v", nameKey: "help.name.v", actionKey: "help.act.vLibrary", hintKey: "help.hint.hold05" },
      { icon: "horns", nameKey: "help.name.horns", actionKey: "help.act.hornsBack", hintKey: "help.hint.hold05" },
    ];
  }

  if (tab === "activities") {
    return [
      { icon: "point", nameKey: "help.name.point", actionKey: "help.act.selectEvent", hintKey: "help.hint.dwell" },
      { icon: "open", nameKey: "help.name.open", actionKey: "help.act.scrollList", hintKey: "help.hint.scrollV" },
      { icon: "horns", nameKey: "help.name.horns", actionKey: "help.act.hornsBack", hintKey: "help.hint.hold05" },
    ];
  }

  if (tab === "services") {
    return [
      { icon: "point", nameKey: "help.name.point", actionKey: "help.act.select", hintKey: "help.hint.dwell" },
      { icon: "horns", nameKey: "help.name.horns", actionKey: "help.act.hornsBack", hintKey: "help.hint.hold05" },
    ];
  }

  if (tab === "professors") {
    if (state.selectedProfessorId) {
      return [
        { icon: "point", nameKey: "help.name.point", actionKey: "help.act.select", hintKey: "help.hint.dwell" },
        { icon: "v", nameKey: "help.name.v", actionKey: "help.act.vProf", hintKey: "help.hint.hold05" },
        { icon: "fist", nameKey: "help.name.fist", actionKey: "help.act.fistProf", hintKey: "help.hint.hold05" },
        { icon: "horns", nameKey: "help.name.horns", actionKey: "help.act.hornsCloseCard", hintKey: "help.hint.hold05" },
      ];
    }
    return [
      { icon: "point", nameKey: "help.name.point", actionKey: "help.act.selectProf", hintKey: "help.hint.dwell" },
      { icon: "open", nameKey: "help.name.open", actionKey: "help.act.scrollList", hintKey: "help.hint.scrollV" },
      { icon: "horns", nameKey: "help.name.horns", actionKey: "help.act.hornsBack", hintKey: "help.hint.hold05" },
    ];
  }

  if (tab === "indoor-nav") {
    const cards = [
      { icon: "point", nameKey: "help.name.point", actionKey: "help.act.selectMap", hintKey: "help.hint.dwell" },
      { icon: "v", nameKey: "help.name.v", actionKey: "help.act.vMap", hintKey: "help.hint.mapV" },
    ];
    const floorsCount = state.indoorNav.route?.plantas?.length || 0;
    if (floorsCount > 1) {
      cards.push({ icon: "open", nameKey: "help.name.open", actionKey: "help.act.swipeFloor", hintKey: "help.hint.swipeV" });
    }
    cards.push({ icon: "fist", nameKey: "help.name.fist", actionKey: "help.act.fistRoute", hintKey: "help.hint.hold05" });
    cards.push({
      icon: "horns",
      nameKey: "help.name.horns",
      actionKey: state.indoorNav.showSteps ? "help.act.hornsCloseSteps" : "help.act.hornsBack",
      hintKey: "help.hint.hold05",
    });
    return cards;
  }

  return [
    { icon: "point", nameKey: "help.name.point", actionKey: "help.act.select", hintKey: "help.hint.dwell" },
    { icon: "horns", nameKey: "help.name.horns", actionKey: "help.act.hornsBack", hintKey: "help.hint.hold05" },
  ];
}

function getGeneralGestureCards() {
  return [
    { icon: "point", nameKey: "help.name.point", actionKey: "help.act.genPoint", hintKey: "help.hint.dwell" },
    { icon: "open", nameKey: "help.name.open", actionKey: "help.act.genOpen", hintKey: "help.hint.genOpen" },
    { icon: "v", nameKey: "help.name.v", actionKey: "help.act.genV", hintKey: "help.hint.genV" },
    { icon: "fist", nameKey: "help.name.fist", actionKey: "help.act.genFist", hintKey: "help.hint.hold05" },
    { icon: "horns", nameKey: "help.name.horns", actionKey: "help.act.genHorns", hintKey: "help.hint.hold05" },
    { icon: "call", nameKey: "help.name.call", actionKey: "help.act.genCall", hintKey: "help.hint.hold05" },
  ];
}

function getActiveBarGestures() {
  const tab = state.activeTab;

  if (tab === "home") {
    const items = [
      { icon: "point", labelKey: "gestures.short.select" },
      { icon: "call", labelKey: "gestures.short.voice" },
    ];
    if (SHOW_HOME_NEWS) items.push({ icon: "open", labelKey: "gestures.short.scrollH" });
    return items;
  }

  if (tab === "dining") {
    return [
      { icon: "point", labelKey: "gestures.short.select" },
      { icon: "open", labelKey: "gestures.short.scrollH" },
      { icon: "v", labelKey: "gestures.short.directions" },
      { icon: "fist", labelKey: "gestures.short.qr" },
      { icon: "horns", labelKey: "gestures.back" },
    ];
  }

  if (tab === "other-dining" || tab === "other-libraries") {
    return [{ icon: "horns", labelKey: "gestures.back" }];
  }

  if (tab === "libraries") {
    return [
      { icon: "point", labelKey: "gestures.short.select" },
      { icon: "v", labelKey: "gestures.short.directions" },
      { icon: "horns", labelKey: "gestures.back" },
    ];
  }

  if (tab === "activities") {
    return [
      { icon: "point", labelKey: "gestures.short.select" },
      { icon: "open", labelKey: "gestures.short.scrollV" },
      { icon: "horns", labelKey: "gestures.back" },
    ];
  }

  if (tab === "services") {
    return [
      { icon: "point", labelKey: "gestures.short.select" },
      { icon: "horns", labelKey: "gestures.back" },
    ];
  }

  if (tab === "professors") {
    if (state.selectedProfessorId) {
      return [
        { icon: "point", labelKey: "gestures.short.select" },
        { icon: "v", labelKey: "gestures.short.directions" },
        { icon: "fist", labelKey: "gestures.short.email" },
        { icon: "horns", labelKey: "gestures.back" },
      ];
    }
    return [
      { icon: "point", labelKey: "gestures.short.select" },
      { icon: "open", labelKey: "gestures.short.scrollV" },
      { icon: "horns", labelKey: "gestures.back" },
    ];
  }

  if (tab === "indoor-nav") {
    const items = [{ icon: "point", labelKey: "gestures.short.select" }];
    const floorsCount = state.indoorNav.route?.plantas?.length || 0;
    if (floorsCount > 1) items.push({ icon: "open", labelKey: "gestures.short.scrollV" });
    items.push({ icon: "v", labelKey: "gestures.short.map" });
    items.push({ icon: "fist", labelKey: "gestures.short.qr" });
    items.push({
      icon: "horns",
      labelKey: state.indoorNav.showSteps ? "gestures.backCloseSteps" : "gestures.back",
    });
    return items;
  }

  return [
    { icon: "point", labelKey: "gestures.short.select" },
    { icon: "horns", labelKey: "gestures.back" },
  ];
}

function renderGestureGuide() {
  const bar = document.getElementById("gesture-guide-bar");
  const helpBtn = document.getElementById("btn-gesture-help");
  if (helpBtn) {
    helpBtn.setAttribute("aria-label", t("gestures.barHelpAria"));
    helpBtn.setAttribute("aria-expanded", isHelpModalOpen() ? "true" : "false");
  }
  if (!bar) return;

  bar.setAttribute("aria-label", t("gestures.barLabel"));
  const items = getActiveBarGestures();
  bar.innerHTML = `
    <div class="gesture-bar-hints ${items.length >= 4 ? "is-dense" : ""}">
      ${items
        .map(
          (item, idx) => `
        ${idx > 0 ? '<span class="gesture-bar-sep" aria-hidden="true"></span>' : ""}
        <span class="gesture-hint-item">
          <span class="gesture-hint-svg" aria-hidden="true">${GESTURE_SVGS[item.icon] || ""}</span>
          <span class="gesture-hint-label">${t(item.labelKey).replace(/\s*([↔↕])/, ' <span class="gesture-dir-arrow" aria-hidden="true">$1</span>')}</span>
        </span>
      `
        )
        .join("")}
    </div>
  `;
}

function isHelpModalOpen() {
  const modal = document.getElementById("gesture-help-modal");
  return Boolean(modal && !modal.classList.contains("hidden"));
}

function setBackgroundInert(isInert) {
  const selectors = [".totem-header", "#totem-main", "#gesture-guide-bar"];
  selectors.forEach((sel) => {
    const el = document.querySelector(sel);
    if (el) el.inert = isInert;
  });
}

function renderHelpModalContent() {
  const ctxEl = document.getElementById("help-modal-context");
  const gridEl = document.getElementById("gesture-help-cards");
  if (!gridEl) return;

  if (ctxEl) {
    ctxEl.textContent = t("help.ctx.general");
  }

  const cards = getGeneralGestureCards();
  gridEl.classList.toggle("is-single", cards.length === 1);
  gridEl.classList.toggle("is-odd-many", cards.length >= 3 && cards.length % 2 === 1);
  gridEl.innerHTML = cards
    .map(
      (c) => `
      <article class="gesture-help-card">
        <div class="gesture-card-visual is-${c.icon}" aria-hidden="true">
          ${GESTURE_SVGS[c.icon] || ""}
        </div>
        <div class="gesture-card-body">
          <strong class="gesture-card-name">${t(c.nameKey)}</strong>
          <span class="gesture-card-action">${t(c.actionKey)}</span>
        </div>
      </article>
    `
    )
    .join("");
}

function openHelpModal() {
  if (state.isCoverVisible || isQrModalOpen() || isHelpModalOpen()) return;
  const modal = document.getElementById("gesture-help-modal");
  if (!modal) return;

  resetGestureFeedback();
  renderHelpModalContent();
  modal.classList.remove("hidden");
  setBackgroundInert(true);

  const helpBtn = document.getElementById("btn-gesture-help");
  if (helpBtn) helpBtn.setAttribute("aria-expanded", "true");

  const closeBtn = document.getElementById("btn-close-help");
  if (closeBtn) closeBtn.focus({ preventScroll: true });
}

function closeHelpModal() {
  const modal = document.getElementById("gesture-help-modal");
  if (!modal || modal.classList.contains("hidden")) return;

  resetGestureFeedback();
  modal.classList.add("hidden");
  setBackgroundInert(false);

  const helpBtn = document.getElementById("btn-gesture-help");
  if (helpBtn) {
    helpBtn.setAttribute("aria-expanded", "false");
    helpBtn.focus({ preventScroll: true });
  }
}

/* ============================================================================
   FEEDBACK VISUAL DE GESTOS MANTENIDOS Y CONTROL CONTINUO DE MAPA
   ============================================================================ */
function getHoldGestureFeedbackLabel(type) {
  if (state.isCoverVisible) return null;

  if (type === "palm") {
    if (isHelpModalOpen()) return t("feedback.closeHelp");
    if (isQrModalOpen()) return t("feedback.closeQr");
    if (state.activeTab === "home") return null;
    if (state.activeTab === "professors" && state.selectedProfessorId) return t("feedback.closeCard");
    if (state.activeTab === "indoor-nav" && state.indoorNav.showSteps) return t("feedback.closeSteps");
    return t("feedback.back");
  }

  if (type === "voice") {
    return t("feedback.voice");
  }

  if (isQrModalOpen() && state.activeTab === "activities" && state.activeActivityId && type === "v-guide") {
    return t("feedback.directions");
  }

  if (isHelpModalOpen() || isQrModalOpen()) return null;

  if (type === "fist") {
    const canOpenQr =
      state.activeTab === "dining" ||
      (state.activeTab === "indoor-nav" && Boolean(state.indoorNav.route)) ||
      (state.activeTab === "professors" && Boolean(state.selectedProfessorId));
    return canOpenQr ? t("feedback.qr") : null;
  }

  if (type === "v-guide") {
    const canOpenRoute =
      state.activeTab === "dining" ||
      state.activeTab === "libraries" ||
      (state.activeTab === "professors" && Boolean(state.selectedProfessorId));
    return canOpenRoute ? t("feedback.directions") : null;
  }

  return null;
}

function updateGestureProgressUI({ type, ratio }) {
  const ringSvg = document.getElementById("cursor-ring-svg");
  const ringProg = document.getElementById("cursor-ring-progress");
  const labelEl = document.getElementById("cursor-gesture-label");
  if (!ringSvg || !ringProg || !labelEl) return;

  const label = type && ratio > 0 ? getHoldGestureFeedbackLabel(type) : null;
  if (!label) {
    ringSvg.classList.add("hidden");
    ringSvg.removeAttribute("data-gesture");
    ringProg.style.strokeDashoffset = String(CURSOR_RING_CIRCUMFERENCE);
    labelEl.classList.add("hidden");
    labelEl.textContent = "";
    return;
  }

  const clamped = Math.max(0, Math.min(1, ratio));
  ringSvg.classList.remove("hidden");
  ringSvg.setAttribute("data-gesture", type);
  ringProg.style.strokeDashoffset = String(CURSOR_RING_CIRCUMFERENCE * (1 - clamped));

  labelEl.textContent = label;
  labelEl.classList.remove("hidden");
}

function triggerCursorCompletePulse() {
  const cursorEl = document.getElementById("air-cursor");
  if (!cursorEl || cursorEl.classList.contains("hidden")) return;
  cursorEl.classList.remove("is-gesture-complete");
  void cursorEl.offsetWidth;
  cursorEl.classList.add("is-gesture-complete");
  clearTimeout(cursorPulseTimer);
  cursorPulseTimer = setTimeout(() => {
    cursorEl.classList.remove("is-gesture-complete");
  }, 240);
}

function showMapControlIndicator() {
  const pill = document.getElementById("map-v-status-pill");
  if (!pill) return;
  pill.textContent = t("feedback.mapControl");
  pill.classList.remove("hidden");
  clearTimeout(mapControlHideTimer);
  mapControlHideTimer = setTimeout(() => {
    pill.classList.add("hidden");
  }, 380);
}

function hideMapControlIndicator() {
  clearTimeout(mapControlHideTimer);
  const pill = document.getElementById("map-v-status-pill");
  if (pill) pill.classList.add("hidden");
}

function resetGestureFeedback() {
  updateGestureProgressUI({ type: null, ratio: 0 });
  hideMapControlIndicator();
}

function openContextualQr() {
  if (state.activeTab === "indoor-nav" && state.indoorNav.route) {
    document.querySelector('#indoor-nav-stage [data-action="open-route-qr"]')?.click();
    return;
  }
  if (state.activeTab === "dining") {
    document.querySelector('#dining-stage [data-action="qr-dining"]')?.click();
    return;
  }
  if (state.activeTab === "professors" && state.selectedProfessorId) {
    document.querySelector('#professors-grid [data-action="prof-email-qr"]')?.click();
    return;
  }
}

/* ============================================================================
   1. INICIO — NOTICIAS ETSIIT + RECUADROS COLORIDOS (BASADO EN HomeScreen.kt)
   ============================================================================ */
function renderGuide() {
  const container = document.getElementById("campus-guide");
  if (!container) return;

  const lang = getLang();
  const en = lang === "en";
  const news = NEWS_ITEMS[state.newsIndex];
  const todayMenu = WEEKLY_MENUS[state.diningDayIndex];
  const lib = LIBRARIES_DATA.main;
  const occ = state.libraryPeakSim ? lib.peakOccupancy : lib.normalOccupancy;
  const freeSeats = Math.round(lib.totalSeats * (1 - occ / 100));

  container.classList.toggle("has-news", SHOW_HOME_NEWS);

  const newsHtml = SHOW_HOME_NEWS
    ? `
    <div id="home-news-banner" class="home-news-banner">
      <img class="news-bg-img" src="${news.img}" alt="${news.title[lang]}" />
      <div class="news-scrim"></div>
      <div class="news-content">
        <span class="news-tag">${news.tag[lang]}</span>
        <h3 class="news-title">${news.title[lang]}</h3>
        <p class="news-sub">${news.subtitle[lang]}</p>
        <div class="news-dots">
          ${NEWS_ITEMS.map((_, idx) => `<span class="news-dot ${idx === state.newsIndex ? "active" : ""}"></span>`).join("")}
        </div>
      </div>
    </div>
    `
    : "";

  container.innerHTML = `
    <div class="home-welcome-card">
      <span class="home-welcome-wave" aria-hidden="true">
        <svg viewBox="0 0 80 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <g class="wave-motion-left">
            <path d="M18.5 16.5C15 20.5 14 25.5 15 30.5" stroke="#A6192E" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M13 14.5C9 20 8 26.5 9.5 33" stroke="#A6192E" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
          </g>
          <g class="wave-motion-right">
            <path d="M57 16.5C60.5 20.5 61.5 25.5 60.5 30.5" stroke="#A6192E" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M62.5 14.5C66.5 20 67.5 26.5 66 33" stroke="#A6192E" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
          </g>
          <g class="wave-hand-body">
            <path d="M27 36V18a3 3 0 0 1 6 0v13V13a3.1 3.1 0 0 1 6.2 0v17V15.5a3 3 0 0 1 6 0v16V22a2.9 2.9 0 0 1 5.8 0v20c0 10-6.5 16-14 16-6.5 0-11-3-13.5-7.5l-5.5-9a3.1 3.1 0 0 1 5.1-3.5L27 42.5Z" fill="#FFDFB8" stroke="#A6192E" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M29.5 39.5c3.8-1.4 10.2-1.4 14.5 0.5" stroke="#A6192E" stroke-width="1.8" stroke-linecap="round" opacity="0.35"/>
          </g>
        </svg>
      </span>
      <div class="home-welcome-text">
        <h2 class="home-welcome-title">${t("home.welcomeTitle")}</h2>
        <p class="home-welcome-subtitle">${t("home.welcomeSubtitle")}</p>
      </div>
    </div>

    ${newsHtml}

    <div class="constellation-stage">
      <svg class="constellation-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <line data-pair="dining-library" x1="24" y1="23" x2="74" y2="36" />
        <line data-pair="dining-activities" x1="24" y1="23" x2="33" y2="73" />
        <line data-pair="library-services" x1="74" y1="36" x2="76" y2="80" />
        <line data-pair="activities-services" x1="33" y1="73" x2="76" y2="80" />
        <line data-pair="dining-services" x1="24" y1="23" x2="76" y2="80" class="constellation-diag" />
        <line data-pair="library-activities" x1="74" y1="36" x2="33" y2="73" class="constellation-diag" />
      </svg>

      <div class="cnode-float-wrap node-dining">
        <button class="constellation-node gesture-target" data-action="goto-tab" data-target="dining">
          <svg class="orbit-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /></svg>
          <span class="cnode-icon">${HOME_ICONS.dining}</span>
          <strong class="cnode-title">${en ? "Dining Hall" : "Comedor"}</strong>
        </button>
      </div>

      <div class="cnode-float-wrap node-library">
        <button class="constellation-node gesture-target" data-action="goto-tab" data-target="libraries">
          <svg class="orbit-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /></svg>
          <span class="cnode-icon">${HOME_ICONS.libraries}</span>
          <strong class="cnode-title">${en ? "Library" : "Biblioteca"}</strong>
        </button>
      </div>

      <div class="cnode-float-wrap node-activities">
        <button class="constellation-node gesture-target" data-action="goto-tab" data-target="activities">
          <svg class="orbit-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /></svg>
          <span class="cnode-icon">${HOME_ICONS.activities}</span>
          <strong class="cnode-title">${en ? "Activities" : "Actividades"}</strong>
        </button>
      </div>

      <div class="cnode-float-wrap node-services">
        <button class="constellation-node gesture-target" data-action="goto-tab" data-target="services">
          <svg class="orbit-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /></svg>
          <span class="cnode-icon">${HOME_ICONS.services}</span>
          <strong class="cnode-title">${en ? "Services" : "Servicios"}</strong>
        </button>
      </div>
    </div>
  `;
}

let constellationRafId = null;

function startConstellationLinesLoop() {
  if (constellationRafId) return;
  const pairs = [
    ["dining-library", ".node-dining", ".node-library"],
    ["dining-activities", ".node-dining", ".node-activities"],
    ["library-services", ".node-library", ".node-services"],
    ["activities-services", ".node-activities", ".node-services"],
    ["dining-services", ".node-dining", ".node-services"],
    ["library-activities", ".node-library", ".node-activities"],
  ];

  const tick = () => {
    constellationRafId = requestAnimationFrame(tick);
    if (state.isCoverVisible || state.activeTab !== "home") return;
    const stage = document.querySelector(".constellation-stage");
    if (!stage) return;
    const sRect = stage.getBoundingClientRect();
    if (!sRect.width || !sRect.height) return;

    const getCenterPct = (sel) => {
      const el = stage.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: (((r.left + r.width * 0.5) - sRect.left) / sRect.width) * 100,
        y: (((r.top + r.height * 0.5) - sRect.top) / sRect.height) * 100,
      };
    };

    for (const [pairKey, selA, selB] of pairs) {
      const line = stage.querySelector(`line[data-pair="${pairKey}"]`);
      const a = getCenterPct(selA);
      const b = getCenterPct(selB);
      if (line && a && b) {
        line.setAttribute("x1", a.x.toFixed(2));
        line.setAttribute("y1", a.y.toFixed(2));
        line.setAttribute("x2", b.x.toFixed(2));
        line.setAttribute("y2", b.y.toFixed(2));
      }
    }
  };

  constellationRafId = requestAnimationFrame(tick);
}

/* ============================================================================
   2. PROFESORADO (FOTOS REALES, SOLO NOMBRE + 1º APELLIDO, SIN DESPACHO EN GRID)
   ============================================================================ */
function getAvatarSrc(avatarKey = "") {
  if (!avatarKey) return "";
  const ext = JPEG_AVATARS.has(avatarKey) ? "jpeg" : "jpg";
  return `assets/avatars/${avatarKey}.${ext}`;
}

function formatShortProfName(fullName = "") {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(" ");
  // En nombres españoles estándar (ej. "Marcelino José Cabrera Cuevas" o "Zoraida Callejas Carrión"):
  // 3 palabras -> Nombre + 1º Apellido (parts[0] + parts[1])
  // 4+ palabras -> Nombre + 1º Apellido (saltando segundo nombre compuesto: parts[0] + parts[parts.length - 2])
  if (parts.length === 3) {
    return `${parts[0]} ${parts[1]}`;
  }
  const surname1 = parts[parts.length - 2];
  // Si el primer apellido va precedido de partícula ("de", "del", "la")
  const prev = parts[parts.length - 3]?.toLowerCase();
  if (prev === "de" || prev === "del" || prev === "la" || prev === "los") {
    return `${parts[0]} ${parts[parts.length - 3]} ${surname1}`;
  }
  return `${parts[0]} ${surname1}`;
}

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "ET";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getShortDept(deptName = "", isExternal = false) {
  if (isExternal) return getLang() === "en" ? "OTHER FAC." : "OTRAS ÁREAS";
  if (deptName.includes("Lenguajes")) return "LSI";
  if (deptName.includes("Inteligencia Artificial")) return "DECSAI";
  if (deptName.includes("Arquitectura")) return "ATC";
  if (deptName.includes("Teoría de la Señal")) return "TSTC";
  if (deptName.includes("Electrónica")) return "ETC";
  if (deptName.includes("Estadística")) return "EIO";
  if (deptName.includes("Empresas")) return "OE II";
  return getLang() === "en" ? "OTHER" : "OTROS";
}

function getDeptColorClass(deptCode) {
  switch (deptCode) {
    case "LSI": return "dept-blue";
    case "DECSAI": return "dept-purple";
    case "ATC": return "dept-amber";
    case "TSTC": return "dept-teal";
    default: return "dept-red";
  }
}

function getFilteredProfessors() {
  if (state.selectedDept === "ALL") return state.professors;
  return state.professors.filter((p) => getShortDept(p.departamento, p.es_externo) === state.selectedDept);
}

function renderDeptFilters() {
  const wrap = document.getElementById("dept-filter-chips");
  if (!wrap) return;
  const depts = ["ALL", "LSI", "DECSAI", "ATC", "TSTC"];
  wrap.innerHTML = depts
    .map(
      (d) => `
        <button class="chip gesture-target ${state.selectedDept === d ? "active" : ""}"
                data-action="filter-dept" data-dept="${d}">
          ${d === "ALL" ? t("common.all") : d}
        </button>
      `
    )
    .join("");
}

function changeProfPage(delta) {
  const viewport = document.getElementById("professors-grid");
  const list = getFilteredProfessors();
  const totalPages = Math.max(1, Math.ceil(list.length / PROFS_PER_PAGE));
  state.profPage = (state.profPage + delta + totalPages) % totalPages;
  if (state.selectedProfessorId) {
    state.selectedProfessorId = null;
    renderProfessors();
    return;
  }
  if (viewport) {
    viewport.scrollTo({
      top: state.profPage * viewport.clientHeight,
      behavior: "smooth",
    });
  }
}

function closeProfessorDetailAnimated() {
  const inlineDrawer = document.querySelector(".detail-drawer-inline");
  if (!inlineDrawer || inlineDrawer.classList.contains("is-closing")) {
    state.selectedProfessorId = null;
    renderProfessors();
    return;
  }
  inlineDrawer.classList.add("is-closing");
  setTimeout(() => {
    state.selectedProfessorId = null;
    renderProfessors();
  }, 400);
}

function renderProfessors() {
  const viewport = document.getElementById("professors-grid");
  const detailEl = document.getElementById("professor-detail-card");
  if (!viewport || !detailEl) return;

  const list = getFilteredProfessors();
  const totalPages = Math.max(1, Math.ceil(list.length / PROFS_PER_PAGE));
  if (state.profPage >= totalPages) state.profPage = 0;

  const renderCard = (p) => {
    const dept = getShortDept(p.departamento, p.es_externo);
    const deptCls = getDeptColorClass(dept);
    const avatarUrl = getAvatarSrc(p.avatar);
    const shortName = formatShortProfName(p.nombre);
    return `
      <button class="prof-card ${deptCls} gesture-target ${state.selectedProfessorId === p.id ? "selected" : ""}"
              data-action="select-prof" data-id="${p.id}">
        <div class="prof-avatar-ring">
          ${
            avatarUrl
              ? `<img class="prof-avatar-img" src="${avatarUrl}" alt="${shortName}" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" /><span class="avatar-monogram" style="display:none">${getInitials(p.nombre)}</span>`
              : `<span class="avatar-monogram">${getInitials(p.nombre)}</span>`
          }
        </div>
        <h4 class="prof-short-name">${shortName}</h4>
        <span class="dept-pill ${deptCls}">${dept}</span>
      </button>
    `;
  };

  const selectedProf = state.professors.find((p) => p.id === state.selectedProfessorId) || null;
  detailEl.classList.add("hidden");

  const renderInlineDetail = (selected) => {
    const selAvatar = getAvatarSrc(selected.avatar);
    const selDept = getShortDept(selected.departamento, selected.es_externo);
    const deptCls = getDeptColorClass(selDept);
    const en = getLang() === "en";
    return `
      <div class="detail-drawer detail-drawer-inline ${deptCls}">
        <div class="prof-banner-head">
          ${selAvatar ? `<img class="detail-avatar" src="${selAvatar}" alt="${selected.nombre}" />` : ""}
          <div class="detail-title-col">
            <span class="prof-banner-dept">${selDept}</span>
            <strong>${selected.nombre}</strong>
          </div>
          <button class="detail-close-btn gesture-target" data-action="close-prof-detail" aria-label="Cerrar">
            <svg class="close-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /></svg>
            ✕
          </button>
        </div>

        <div class="prof-banner-body">
          <div class="prof-detail-grid">
            <button class="prof-detail-box prof-detail-action is-office gesture-target"
                    data-action="open-indoor-guide"
                    data-query="${selected.despacho || ""}"
                    data-title="${selected.nombre} (${(selected.despacho || "ETSIIT").replaceAll("_", " ")})">
              <div class="prof-detail-action-head">
                <span class="prof-detail-label">${en ? "OFFICE" : "DESPACHO"}</span>
                <span class="prof-detail-action-pill" aria-label="${en ? "Directions" : "Cómo llegar"}"><span class="prof-gesture-icon" aria-hidden="true">${GESTURE_SVGS.v}</span></span>
              </div>
              <strong>${(selected.despacho || "ETSIIT").replaceAll("_", " ")}</strong>
            </button>

            <button class="prof-detail-box prof-detail-action is-email gesture-target"
                    data-action="prof-email-qr"
                    data-name="${selected.nombre}"
                    data-email="${selected.email}">
              <div class="prof-detail-action-head">
                <span class="prof-detail-label">EMAIL</span>
                <span class="prof-detail-action-pill" aria-label="${en ? "Send email" : "Enviar correo"}"><span class="prof-gesture-icon" aria-hidden="true">${GESTURE_SVGS.fist}</span></span>
              </div>
              <strong class="prof-detail-email">${selected.email}</strong>
            </button>

            <div class="prof-detail-box prof-detail-box-wide prof-detail-tutoring">
              <span class="prof-detail-label">${en ? "TUTORING HOURS" : "TUTORÍAS"}</span>
              <strong>${selected.tutorias}</strong>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  const blocks = [];
  for (let i = 0; i < totalPages; i++) {
    const slice = list.slice(i * PROFS_PER_PAGE, (i + 1) * PROFS_PER_PAGE);
    const selIdxInSlice = selectedProf ? slice.findIndex((p) => p.id === selectedProf.id) : -1;
    const hasSelection = selIdxInSlice !== -1;
    const selRow = hasSelection ? Math.floor(selIdxInSlice / 2) : -1;

    // Agrupar en filas de 2; si hay selección, envolver cada fila para anclar arriba/abajo y expandir la ficha
    const itemsHtml = [];
    for (let r = 0; r < Math.ceil(slice.length / 2); r++) {
      const rowProfs = slice.slice(r * 2, r * 2 + 2);
      if (hasSelection) {
        itemsHtml.push(`<div class="prof-row-pair">${rowProfs.map(renderCard).join("")}</div>`);
        if (r === selRow) {
          itemsHtml.push(renderInlineDetail(selectedProf));
        }
      } else {
        rowProfs.forEach((p) => itemsHtml.push(renderCard(p)));
      }
    }

    blocks.push(
      `<div class="prof-page-block ${hasSelection ? "has-selection" : ""}" data-page="${i}">${itemsHtml.join("")}</div>`
    );
  }
  viewport.innerHTML = blocks.join("");

  // Mantener posición del bloque actual y cerrar la ficha si se desliza a otro bloque
  viewport.scrollTop = state.profPage * viewport.clientHeight;
  viewport.onscroll = () => {
    if (!viewport.clientHeight) return;
    const idx = Math.round(viewport.scrollTop / viewport.clientHeight);
    if (idx !== state.profPage && idx >= 0 && idx < totalPages) {
      state.profPage = idx;
      if (state.selectedProfessorId) {
        state.selectedProfessorId = null;
        renderProfessors();
      }
    }
  };
  if (state.activeTab === "professors") {
    renderGestureGuide();
  }
}

/* ============================================================================
   3. COMEDOR (DE HOY A 5 DÍAS EN ADELANTE + OTROS COMEDORES)
   ============================================================================ */
function getUpcomingDiningDays(lang) {
  const en = lang === "en";
  const locale = en ? "en-GB" : "es-ES";
  const result = [];
  let offset = 0;
  while (result.length < 6) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    const dow = d.getDay(); // 0=Dom, 1=Lun .. 6=Sáb
    if (dow !== 0) {
      const menu = WEEKLY_MENUS[dow - 1];
      const dayNum = d.getDate();
      const shortLabel =
        result.length === 0 ? (en ? "TODAY" : "HOY") : `${menu.short[lang]} ${dayNum}`;
      const fullDay =
        result.length === 0
          ? `${en ? "Today" : "Hoy"} · ${menu.day[lang]} ${dayNum}`
          : `${menu.day[lang]} ${dayNum}`;
      result.push({ menu, shortLabel, fullDay, dayNum });
    }
    offset += 1;
  }
  return result;
}

function renderDining() {
  const stageEl = document.getElementById("dining-stage");
  if (!stageEl) return;

  const lang = getLang();
  const en = lang === "en";
  const upcoming = getUpcomingDiningDays(lang);
  if (state.diningDayIndex >= upcoming.length) state.diningDayIndex = 0;
  const current = upcoming[state.diningDayIndex].menu;
  const slideCls =
    state.diningSlideDir === "next"
      ? "is-slide-next"
      : state.diningSlideDir === "prev"
        ? "is-slide-prev"
        : "";
  state.diningSlideDir = "";

  stageEl.innerHTML = `
    <div class="section-hero-title is-dining">
      <span class="section-hero-icon" aria-hidden="true">${HOME_ICONS.dining}</span>
      <div class="section-hero-text">
        <h2>${en ? "Aynadamar Dining Hall" : "Comedor Aynadamar"}</h2>
        <span>13:00 – 15:30 · <strong>4,00 €</strong></span>
      </div>
      <button class="section-hero-guide-btn gesture-target"
              data-action="open-indoor-guide"
              data-query="Comedor_PSS"
              data-title="${en ? "Aynadamar Dining Hall" : "Comedor Aynadamar"}"
              aria-label="${en ? "Directions" : "Cómo llegar"}"
              title="${en ? "Directions" : "Cómo llegar"}">
        <svg class="guide-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="22" ry="22" /></svg>
        ${ICON_ROUTE}
      </button>
    </div>

    <div class="dining-days-strip">
      ${upcoming
        .map(
          (d, i) => `
        <button class="dining-day-btn gesture-target ${i === state.diningDayIndex ? "active" : ""}"
                data-action="dining-day" data-day="${i}">
          ${d.shortLabel}
        </button>
      `
        )
        .join("")}
    </div>

    <div class="dining-menus-grid ${slideCls}">
      <article class="dining-menu-card is-trad">
        <div class="dining-menu-head">
          <span class="dining-menu-pill">${t("dining.traditional")}</span>
        </div>
        <div class="dining-course-list">
          <div class="dining-course">
            <span class="dining-course-num">01</span>
            <strong>${current.traditional.first[lang]}</strong>
          </div>
          <div class="dining-course">
            <span class="dining-course-num">02</span>
            <strong>${current.traditional.second[lang]}</strong>
          </div>
          <div class="dining-course">
            <span class="dining-course-num is-dessert">${en ? "DES" : "POS"}</span>
            <strong>${current.traditional.dessert[lang]}</strong>
          </div>
        </div>
      </article>

      <article class="dining-menu-card is-veg">
        <div class="dining-menu-head">
          <span class="dining-menu-pill">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>
            ${t("dining.vegetarian")}
          </span>
        </div>
        <div class="dining-course-list">
          <div class="dining-course">
            <span class="dining-course-num">01</span>
            <strong>${current.vegetarian.first[lang]}</strong>
          </div>
          <div class="dining-course">
            <span class="dining-course-num">02</span>
            <strong>${current.vegetarian.second[lang]}</strong>
          </div>
          <div class="dining-course">
            <span class="dining-course-num is-dessert">${en ? "DES" : "POS"}</span>
            <strong>${current.vegetarian.dessert[lang]}</strong>
          </div>
        </div>
      </article>
    </div>

    <div class="dining-bottom-actions">
      <button class="dining-reserve-btn gesture-target" data-action="qr-dining">
        ${ICON_QR}
        <span>${en ? "Reserve" : "Reservar"}</span>
      </button>
      <button class="lib-others-btn gesture-target" data-action="dining-open-others">
        <span>${en ? "Other dining halls" : "Otros comedores"}</span>
        <span class="lib-others-chevron" aria-hidden="true">›</span>
      </button>
    </div>
  `;
}

function renderOtherDining() {
  const container = document.getElementById("other-dining-fullscreen");
  if (!container) return;
  const en = getLang() === "en";
  const tones = ["dining-tone-crimson", "dining-tone-navy", "dining-tone-teal"];

  container.innerHTML = `
    <div class="other-libs-title-bar">
      <h2>${en ? "Other UGR Dining Halls" : "Otros Comedores UGR"}</h2>
    </div>

    <div class="other-dining-stack">
      ${OTHER_DINING_HALLS.map(
        (h, idx) => `
        <article class="other-dining-card ${tones[idx % tones.length]}">
          <img class="other-dining-bg-img" src="${h.img}" alt="${h.name}" loading="lazy" />
          <div class="other-dining-scrim" aria-hidden="true"></div>
          <div class="other-dining-head">
            <span class="other-dining-campus">${h.campus}</span>
            <h3>${h.name}</h3>
          </div>
          <div class="other-dining-meta">
            <span>🚶 ${h.dist}</span>
            <span>🚌 ${h.transit}</span>
            <span>🚗 ${h.car}</span>
          </div>
        </article>
      `
      ).join("")}
    </div>
  `;
}

/* ============================================================================
   4. BIBLIOTECA ETSIIT (OLA LÍQUIDA DE AFORO + ZONAS INTERNAS + CAJÓN UGR)
   ============================================================================ */
function renderLibraries() {
  const stageEl = document.getElementById("lib-wave-stage");
  if (!stageEl) return;

  const lang = getLang();
  const en = lang === "en";
  const lib = LIBRARIES_DATA.main;
  const occ = lib.normalOccupancy; // 68% fijo
  const freeSeats = Math.round(lib.totalSeats * (1 - occ / 100));

  const groupRooms = [
    { num: "01", name: en ? "Room 1" : "Sala 1", free: true, status: en ? "AVAILABLE" : "LIBRE AHORA", sub: en ? "Book at desk with TUI" : "Reserva en mostrador" },
    { num: "02", name: en ? "Room 2" : "Sala 2", free: false, status: en ? "OCCUPIED" : "OCUPADA", sub: en ? "Free at 19:30" : "Libre a las 19:30" },
    { num: "03", name: en ? "Room 3" : "Sala 3", free: true, status: en ? "AVAILABLE" : "LIBRE AHORA", sub: en ? "Book at desk with TUI" : "Reserva en mostrador" },
    { num: "04", name: en ? "Room 4" : "Sala 4", free: false, status: en ? "OCCUPIED" : "OCUPADA", sub: en ? "Free at 20:00" : "Libre a las 20:00" },
  ];

  stageEl.innerHTML = `
    <div class="section-hero-title is-lib">
      <span class="section-hero-icon" aria-hidden="true">${HOME_ICONS.libraries}</span>
      <div class="section-hero-text">
        <h2>${en ? "ETSIIT Library" : "Biblioteca ETSIIT"}</h2>
        <span>${en ? "Main Building · Floor 1" : "Edificio Principal · Planta 1"}</span>
      </div>
      <button class="section-hero-guide-btn gesture-target"
              data-action="open-indoor-guide"
              data-query="Biblioteca"
              data-title="${en ? "ETSIIT Library" : "Biblioteca ETSIIT"}"
              aria-label="${en ? "Directions" : "Cómo llegar"}"
              title="${en ? "Directions" : "Cómo llegar"}">
        <svg class="guide-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="22" ry="22" /></svg>
        ${ICON_ROUTE}
      </button>
    </div>

    <div class="lib-wave-hero">
      <div class="liquid-sphere" style="--fill:${occ}%">
        <div class="liquid-wave wave-back"></div>
        <div class="liquid-wave wave-front"></div>
        <div class="liquid-sphere-label">
          <strong>${occ}%</strong>
          <span>${en ? "occupied" : "ocupado"}</span>
        </div>
      </div>

      <div class="lib-wave-meta">
        <div class="lib-wave-seats"><strong>${freeSeats}</strong> <span>${en ? "free seats" : "plazas libres"}</span></div>
        <p class="lib-wave-sub">${en ? `Out of ${lib.totalSeats} total seats` : `De ${lib.totalSeats} plazas totales`}</p>
        <span class="lib-hours-pill">🕒 ${lib.hours}</span>
      </div>
    </div>

    <div class="lib-middle-stack">
      <section class="lib-accordion-panel">
        <div class="lib-feature-head">
          <div>
            <strong>${en ? "Group Study Rooms" : "Salas de Trabajo en Grupo"}</strong>
            <small>${en ? "Book at the desk with your TUI" : "Reserva en mostrador con tu TUI"}</small>
          </div>
          <span class="lib-live-badge">${en ? "2 / 4 free" : "2 / 4 libres"}</span>
        </div>

        <div class="rooms-accordion">
          ${groupRooms
            .map(
              (r) => `
              <div class="room-pillar ${r.free ? "is-free" : "is-busy"}">
                <span class="pillar-glow-bar"></span>
                <div class="pillar-heading">
                  <span class="pillar-prefix">${en ? "Room" : "Sala"}</span>
                  <span class="pillar-num">${r.num}</span>
                </div>
                <div class="pillar-detail">
                  <span class="pillar-status">${r.status}</span>
                  <small class="pillar-sub">${r.sub}</small>
                </div>
                <span class="pillar-dot"></span>
              </div>
            `
            )
            .join("")}
        </div>
      </section>

      <div class="lib-catalog-btn" role="button" tabindex="0">
        <span class="lib-catalog-icon" aria-hidden="true">${HOME_ICONS.libraries}</span>
        <div class="lib-catalog-info">
          <strong>${en ? "Book Catalog" : "Catálogo de Libros"}</strong>
          <small>${en ? "Search books and loans · TUI" : "Consultar fondos y préstamos"}</small>
        </div>
        <span class="lib-catalog-arrow" aria-hidden="true">›</span>
      </div>
    </div>

    <button class="lib-others-btn gesture-target" data-action="lib-open-others">
      <span>${en ? "View other UGR libraries" : "Ver otras bibliotecas UGR"}</span>
      <span class="lib-others-chevron" aria-hidden="true">›</span>
    </button>
  `;
}

function renderOtherLibraries() {
  const container = document.getElementById("other-libs-fullscreen");
  if (!container) return;

  const lang = getLang();
  const en = lang === "en";
  const themes = ["sphere-emerald", "sphere-blue", "sphere-amber", "sphere-purple", "sphere-rose", "sphere-cyan"];

  container.innerHTML = `
    <div class="other-libs-title-bar">
      <h2>${en ? "Other UGR Libraries" : "Otras Bibliotecas UGR"}</h2>
    </div>

    <div class="other-libs-grid">
      ${LIBRARIES_DATA.alternatives
        .map((alt, idx) => {
          const themeCls = themes[idx % themes.length];
          return `
            <article class="other-lib-card ${themeCls}">
              <div class="liquid-sphere liquid-sphere-sm" style="--fill:${alt.occupancy}%">
                <div class="liquid-wave wave-back"></div>
                <div class="liquid-wave wave-front"></div>
                <div class="liquid-sphere-label">
                  <strong>${alt.occupancy}%</strong>
                  <span>${alt.freeSeats} ${en ? "free" : "libres"}</span>
                </div>
              </div>

              <div class="other-lib-info">
                <h3>${alt.name[lang]}</h3>
                <div class="other-lib-meta">
                  <span>🚶 ${alt.distance}</span>
                  <span>🚌 ${alt.transit}</span>
                  <span>🚗 ${alt.car}</span>
                </div>
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
  `;
}

/* ============================================================================
   5. ACTIVIDADES (AGENDA CRONOLÓGICA DESLIZABLE: HOY, MAÑANA Y MÁS DÍAS)
   ============================================================================ */
function formatActivityDayWithDate(item, rawDay, en) {
  const esSched = (item.schedule.es || "").toLowerCase();
  const targetDowMap = { lunes: 1, martes: 2, miércoles: 3, jueves: 4, viernes: 5, sábado: 6, domingo: 0 };
  let offset = null;
  if (esSched.startsWith("hoy")) offset = 0;
  else if (esSched.startsWith("mañana")) offset = 1;
  else {
    for (const [word, dow] of Object.entries(targetDowMap)) {
      if (esSched.startsWith(word)) {
        const todayDow = new Date().getDay();
        let diff = (dow - todayDow + 7) % 7;
        if (diff < 2) diff += 7;
        offset = diff;
        break;
      }
    }
  }
  if (offset === null) return rawDay;
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const dateStr = d
    .toLocaleDateString(en ? "en-GB" : "es-ES", { day: "numeric", month: "short" })
    .replace(".", "");
  return `${rawDay} ${dateStr}`;
}

function renderActivities() {
  const container = document.getElementById("activities-content");
  if (!container) return;
  const lang = getLang();
  const en = lang === "en";

  const locale = en ? "en-GB" : "es-ES";
  const formatShortDate = (offsetDays) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toLocaleDateString(locale, { day: "numeric", month: "short" }).replace(".", "").toUpperCase();
  };

  // Próximo viernes respecto a hoy (0=Dom..6=Sáb -> 5=Vie)
  const todayDow = new Date().getDay();
  let daysToFri = (5 - todayDow + 7) % 7;
  if (daysToFri < 2) daysToFri += 7;

  const groups = [
    { key: "hoy", badgeClass: "is-today", label: `${en ? "TODAY" : "HOY"} · ${formatShortDate(0)}` },
    { key: "mañana", badgeClass: "is-tomorrow", label: `${en ? "TOMORROW" : "MAÑANA"} · ${formatShortDate(1)}` },
    { key: "viernes", badgeClass: "is-friday", label: `${en ? "FRIDAY" : "VIERNES"} · ${formatShortDate(daysToFri)}` },
    { key: "otros", badgeClass: "is-next", label: en ? "COMING UP" : "PRÓXIMAMENTE" },
  ];

  const getGroupKey = (item) => {
    const s = (item.schedule.es || "").toLowerCase();
    if (s.startsWith("hoy")) return "hoy";
    if (s.startsWith("mañana")) return "mañana";
    if (s.startsWith("viernes")) return "viernes";
    return "otros";
  };

  const extraAccents = {
    ciberseguridad: "accent-teal",
    prog_competitiva: "accent-blue",
    impresion3d: "accent-purple",
    senderismo: "accent-green",
  };

  const extraIcons = {
    ciberseguridad: SERVICE_SVGS.librelab,
    prog_competitiva: SERVICE_SVGS.librelab,
    impresion3d: SERVICE_SVGS.robotica,
    senderismo: SERVICE_SVGS.erasmus,
  };

  const renderEventRow = (item) => {
    const accentCls = SERVICE_ACCENTS[item.id] || extraAccents[item.id] || "accent-blue";
    const svgIcon = SERVICE_SVGS[item.id] || extraIcons[item.id] || ICON_QR;
    const rawSched = item.schedule[lang] || "";
    const timeOnly = rawSched.includes("·") ? rawSched.split("·")[1].trim() : rawSched;
    const dayPrefix = rawSched.includes("·") ? rawSched.split("·")[0].trim() : "";
    const timeLabel =
      getGroupKey(item) === "otros" && dayPrefix
        ? `${formatActivityDayWithDate(item, dayPrefix, en)} · ${timeOnly}`
        : timeOnly;

    return `
      <button class="timeline-event ${accentCls} gesture-target"
              data-action="qr-activity" data-id="${item.id}">
        <span class="timeline-node" aria-hidden="true"></span>
        <div class="timeline-card">
          <div class="timeline-card-head">
            <span class="timeline-time">${timeLabel}</span>
          </div>
          <div class="timeline-title-row">
            <span class="timeline-icon" aria-hidden="true">${svgIcon}</span>
            <h4>${item.title[lang]}</h4>
          </div>
        </div>
      </button>
    `;
  };

  const headerEl = document.getElementById("activities-header");
  if (headerEl) {
    headerEl.innerHTML = `
      <div class="section-hero-title is-act">
        <span class="section-hero-icon" aria-hidden="true">${HOME_ICONS.activities}</span>
        <div class="section-hero-text">
          <h2>${en ? "Activities" : "Actividades"}</h2>
          <span>${en ? "Campus schedule" : "Agenda del campus"}</span>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="timeline-scroll-inner">
      <div class="timeline-rail" aria-hidden="true"></div>
      ${groups
        .map((g) => {
          const items = CLUBS_DATA.filter((item) => getGroupKey(item) === g.key);
          if (items.length === 0) return "";
          return `
            <div class="timeline-group">
              <div class="timeline-day-badge ${g.badgeClass}">${g.label}</div>
              <div class="timeline-events-list">
                ${items.map(renderEventRow).join("")}
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

/* ============================================================================
   6. SERVICIOS (BASADO EN ServicesScreen.kt: PROFESORADO + SERVICIOS CENTRO)
   ============================================================================ */
function renderServices() {
  const container = document.getElementById("services-content");
  if (!container) return;
  const en = getLang() === "en";

  const items = [
    { id: "professors", title: en ? "Faculty" : "Profesores", accent: "accent-teal", icon: HOME_ICONS.professors, target: "professors" },
    { id: "secretaria", title: en ? "Secretary" : "Secretaría", accent: "accent-purple", icon: SERVICE_SVGS.secretaria, guideQuery: "Secretaria_PB", guideTitle: en ? "Secretary Office" : "Secretaría ETSIIT" },
    { id: "conserjeria", title: en ? "Reception" : "Conserjería", accent: "accent-amber", icon: SERVICE_SVGS.conserjeria, guideQuery: "Conserjeria_Desp", guideTitle: en ? "Reception" : "Conserjería" },
    { id: "cafeteria", title: en ? "Cafeteria" : "Cafetería", accent: "accent-red", icon: HOME_ICONS.dining, guideQuery: "Cafeteria_PSS", guideTitle: en ? "Cafeteria" : "Cafetería ETSIIT" },
    { id: "erasmus", title: en ? "Intl.<br>Relations" : "Relaciones<br>Inter.", accent: "accent-blue", icon: SERVICE_SVGS.erasmus, guideQuery: "Secretaria_PB", guideTitle: en ? "International Relations" : "Relaciones Internacionales" },
    { id: "practicas", title: en ? "Internships" : "Prácticas", accent: "accent-green", icon: SERVICE_SVGS.practicas, guideQuery: "Director_PB", guideTitle: en ? "Internships Office" : "Oficina de Prácticas" },
  ];

  container.innerHTML = `
    <div class="orbit-backdrop-rings" aria-hidden="true">
      <div class="orbit-track-outer"></div>
      <div class="orbit-track-inner"></div>
    </div>

    <div class="orbit-center-hub">
      <h2>${en ? "Services" : "Servicios"}</h2>
    </div>

    <div class="orbit-ring-spinner">
      ${items
        .map((s, idx) => {
          const angle = idx * 60;
          const inner = `
            <span class="orbit-icon">${s.icon}</span>
            <strong class="orbit-label">${s.title}</strong>
          `;
          return `
            <div class="orbit-slot" style="--angle:${angle}deg">
              <div class="orbit-upright">
                ${
                  s.target
                    ? `<button class="orbit-bubble ${s.accent} gesture-target" data-action="goto-tab" data-target="${s.target}">
                        <svg class="orbit-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /></svg>
                        ${inner}
                      </button>`
                    : `<button class="orbit-bubble ${s.accent} gesture-target" data-action="open-indoor-guide" data-query="${s.guideQuery}" data-title="${s.guideTitle}">
                        <svg class="orbit-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /></svg>
                        ${inner}
                      </button>`
                }
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

/* ============================================================================
   GUIADO DIRECTO POR VOZ (GESTO PULGAR + MEÑIQUE -> MICRÓFONO -> MAPA)
   ============================================================================ */
function showVoiceToast(statusText, transcriptText, mode = "listening", autoHideMs = 0) {
  const toast = document.getElementById("voice-guide-toast");
  const statusEl = document.getElementById("voice-guide-status");
  const transEl = document.getElementById("voice-guide-transcript");
  if (!toast || !statusEl || !transEl) return;

  clearTimeout(voiceHideTimer);
  statusEl.textContent = statusText;
  transEl.textContent = transcriptText;
  toast.classList.remove("hidden", "is-error", "is-success");
  if (mode === "error") toast.classList.add("is-error");
  if (mode === "success") toast.classList.add("is-success");

  if (autoHideMs > 0) {
    voiceHideTimer = setTimeout(() => {
      toast.classList.add("hidden");
      toast.classList.remove("is-error", "is-success");
    }, autoHideMs);
  }
}

function stopVoiceDestinationSearch() {
  clearTimeout(voiceHideTimer);
  if (activeVoiceRec) {
    try {
      activeVoiceRec.onresult = null;
      activeVoiceRec.onerror = null;
      activeVoiceRec.onend = null;
      activeVoiceRec.abort();
    } catch {
      // Ignorar si ya estaba detenido
    }
    activeVoiceRec = null;
  }
  const toast = document.getElementById("voice-guide-toast");
  if (toast) {
    toast.classList.add("hidden");
    toast.classList.remove("is-error", "is-success");
  }
}

function normalizeVoiceText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatNodeFriendlyName(node, en) {
  const name = node.nombre || "";
  if (/^A_Menos([12])$/i.test(name)) {
    const n = name.slice(-1);
    return en ? `Room -${n}` : `Aula -${n}`;
  }
  const mAula = name.match(/^A_(\d)(\d+)$/i);
  if (mAula) return `${en ? "Room" : "Aula"} ${mAula[1]}.${mAula[2]}`;
  const mLab = name.match(/^L_(\d)(\d+)$/i);
  if (mLab) return `${en ? "Lab" : "Laboratorio"} ${mLab[1]}.${mLab[2]}`;
  const mDesp = name.match(/^D_(\d+)$/i);
  if (mDesp) return `${en ? "Office" : "Despacho"} D-${mDesp[1]}`;
  return name.replaceAll("_", " ");
}

async function resolveVoiceDestination(candidates) {
  await indoorGraph.ensureLoaded();
  const en = getLang() === "en";

  for (const raw of candidates) {
    const node = indoorGraph.buscarNodoPorDestino(raw);
    if (node) {
      return { query: node.nombre, title: formatNodeFriendlyName(node, en) };
    }
  }

  // Fallback: buscar por nombre o apellido de profesor
  for (const raw of candidates) {
    const clean = normalizeVoiceText(raw)
      .replace(/\b(despacho|profesor|profesora|de|del|la|el|ir|a|llevame|como|llegar|office|go|to)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (clean.length < 3) continue;
    const tokens = clean.split(" ").filter((tk) => tk.length >= 3);
    const prof = state.professors.find((p) => {
      const full = normalizeVoiceText(p.nombre);
      return tokens.length > 0 && tokens.every((tk) => full.includes(tk));
    });
    if (prof?.despacho) {
      const officeLabel = prof.despacho.replaceAll("_", " ");
      return { query: prof.despacho, title: `${prof.nombre} (${officeLabel})` };
    }
  }

  return null;
}

function startVoiceDestinationSearch() {
  const en = getLang() === "en";
  if (activeVoiceRec) {
    stopVoiceDestinationSearch();
    return;
  }

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    showVoiceToast(
      en ? "Voice unavailable" : "Voz no disponible",
      en ? "Open in Chrome / Chromium with microphone" : "Usa Chrome o Chromium con micrófono",
      "error",
      2600
    );
    return;
  }

  const rec = new SpeechRec();
  rec.lang = en ? "en-US" : "es-ES";
  rec.interimResults = true;
  rec.maxAlternatives = 4;
  rec.continuous = false;
  activeVoiceRec = rec;

  let handled = false;
  showVoiceToast(
    en ? "Listening…" : "Escuchando…",
    en ? "Say a room, office or service (e.g. Room 0.3)" : "Di un aula, despacho o servicio (ej. Aula 0.3)",
    "listening"
  );

  rec.onresult = async (event) => {
    resetIdleTimer();
    const res = event.results[event.results.length - 1];
    if (!res) return;

    const alts = [];
    for (let i = 0; i < res.length; i++) {
      if (res[i]?.transcript) alts.push(res[i].transcript.trim());
    }
    const primary = alts[0] || "";
    if (!primary) return;

    showVoiceToast(en ? "Listening…" : "Escuchando…", `«${primary}»`, "listening");

    if (!res.isFinal) return;
    handled = true;
    activeVoiceRec = null;

    const resolved = await resolveVoiceDestination(alts);
    if (resolved) {
      showVoiceToast(
        en ? "Opening route…" : "Abriendo ruta…",
        resolved.title,
        "success",
        1300
      );
      closeHelpModal();
      closeQrModal();
      state.activeActivityId = null;
      openIndoorGuide(resolved.query, resolved.title, state.activeTab);
    } else {
      showVoiceToast(
        en ? "Destination not found" : "Destino no encontrado",
        `«${primary}»`,
        "error",
        2400
      );
    }
  };

  rec.onerror = (err) => {
    if (handled) return;
    handled = true;
    activeVoiceRec = null;
    const msg =
      err.error === "not-allowed"
        ? en ? "Microphone permission denied" : "Permiso de micrófono denegado"
        : err.error === "no-speech"
          ? en ? "No voice detected" : "No se ha detectado voz"
          : en ? "Could not listen, try again" : "No se pudo escuchar, inténtalo de nuevo";
    showVoiceToast(en ? "Voice route" : "Guiado por voz", msg, "error", 2400);
  };

  rec.onend = () => {
    if (activeVoiceRec === rec) {
      activeVoiceRec = null;
      if (!handled) {
        const toast = document.getElementById("voice-guide-toast");
        toast?.classList.add("hidden");
      }
    }
  };

  try {
    rec.start();
  } catch {
    activeVoiceRec = null;
    showVoiceToast(
      en ? "Voice route" : "Guiado por voz",
      en ? "Could not start microphone" : "No se pudo iniciar el micrófono",
      "error",
      2200
    );
  }
}

/* ============================================================================
   7. GUIADO INTERIOR (DIJKSTRA DESDE TÓTEM JUNTO AL AULA 0.5 + QR MÓVIL)
   ============================================================================ */
async function openIndoorGuide(query, title, returnTab = "home") {
  await indoorGraph.ensureLoaded();
  const destNode = indoorGraph.buscarNodoPorDestino(query) || indoorGraph.findNodeByName("Vestibulo");
  const route = indoorGraph.calcularRuta(destNode);
  if (!route) return;

  state.indoorNav = {
    route,
    title: title || destNode.nombre.replaceAll("_", " "),
    selectedFloor: route.plantas[0] || "PB",
    returnTab: returnTab === "indoor-nav" ? state.indoorNav.returnTab : returnTab,
    showSteps: false,
  };
  renderIndoorNav();
  switchTab("indoor-nav");
}

function getLocalizedIndoorTitle(rawTitle, lang) {
  if (!rawTitle) return "";
  const esToEn = {
    "Comedor Aynadamar": "Aynadamar Dining Hall",
    "Biblioteca ETSIIT": "ETSIIT Library",
    "Secretaría ETSIIT": "Secretary Office",
    "Conserjería": "Reception",
    "Cafetería ETSIIT": "Cafeteria",
    "Relaciones Internacionales": "International Relations",
    "Oficina de Prácticas": "Internships Office",
  };
  if (lang === "en") {
    if (esToEn[rawTitle]) return esToEn[rawTitle];
    return rawTitle
      .replace(/\bAula\b/g, "Room")
      .replace(/\bLaboratorio\b/g, "Lab")
      .replace(/\bDespacho\b/g, "Office")
      .replace(/\bPlanta Baja\b/g, "Ground Floor")
      .replace(/\bPlanta\b/g, "Floor")
      .replace(/\bSalón de Actos\b/g, "Assembly Hall")
      .replace(/\bSala de Usos Múltiples\b/g, "Multi-purpose Room")
      .replace(/\bDelegación de Estudiantes\b/g, "Student Delegation")
      .replace(/\bSalida: Puerta Principal ETSIIT\b/g, "Main Entrance ETSIIT");
  }
  const enToEs = Object.fromEntries(Object.entries(esToEn).map(([es, en]) => [en, es]));
  if (enToEs[rawTitle]) return enToEs[rawTitle];
  return rawTitle
    .replace(/\bRoom\b/g, "Aula")
    .replace(/\bLab\b/g, "Laboratorio")
    .replace(/\bOffice\b/g, "Despacho")
    .replace(/\bGround Floor\b/g, "Planta Baja")
    .replace(/\bFloor\b/g, "Planta")
    .replace(/\bAssembly Hall\b/g, "Salón de Actos")
    .replace(/\bMulti-purpose Room\b/g, "Sala de Usos Múltiples")
    .replace(/\bStudent Delegation\b/g, "Delegación de Estudiantes")
    .replace(/\bMain Entrance ETSIIT\b/g, "Salida: Puerta Principal ETSIIT");
}

function getLocalizedIndoorTitle(rawTitle, lang) {
  if (!rawTitle) return "";
  const esToEn = {
    "Comedor Aynadamar": "Aynadamar Dining Hall",
    "Biblioteca ETSIIT": "ETSIIT Library",
    "Secretaría ETSIIT": "Secretary Office",
    "Conserjería": "Reception",
    "Cafetería ETSIIT": "Cafeteria",
    "Relaciones Internacionales": "International Relations",
    "Oficina de Prácticas": "Internships Office",
  };
  if (lang === "en") {
    if (esToEn[rawTitle]) return esToEn[rawTitle];
    return rawTitle
      .replace(/\bAula\b/g, "Room")
      .replace(/\bLaboratorio\b/g, "Lab")
      .replace(/\bDespacho\b/g, "Office")
      .replace(/\bPlanta Baja\b/g, "Ground Floor")
      .replace(/\bPlanta\b/g, "Floor")
      .replace(/\bSalón de Actos\b/g, "Assembly Hall")
      .replace(/\bSala de Usos Múltiples\b/g, "Multi-purpose Room")
      .replace(/\bDelegación de Estudiantes\b/g, "Student Delegation")
      .replace(/\bSalida: Puerta Principal ETSIIT\b/g, "Main Entrance ETSIIT");
  }
  const enToEs = Object.fromEntries(Object.entries(esToEn).map(([es, en]) => [en, es]));
  if (enToEs[rawTitle]) return enToEs[rawTitle];
  return rawTitle
    .replace(/\bRoom\b/g, "Aula")
    .replace(/\bLab\b/g, "Laboratorio")
    .replace(/\bOffice\b/g, "Despacho")
    .replace(/\bGround Floor\b/g, "Planta Baja")
    .replace(/\bFloor\b/g, "Planta")
    .replace(/\bAssembly Hall\b/g, "Salón de Actos")
    .replace(/\bMulti-purpose Room\b/g, "Sala de Usos Múltiples")
    .replace(/\bStudent Delegation\b/g, "Delegación de Estudiantes")
    .replace(/\bMain Entrance ETSIIT\b/g, "Salida: Puerta Principal ETSIIT");
}

function renderIndoorNav() {
  const container = document.getElementById("indoor-nav-stage");
  if (!container || !state.indoorNav.route) return;

  const lang = getLang();
  const en = lang === "en";
  const { route, selectedFloor, showSteps } = state.indoorNav;
  const title = getLocalizedIndoorTitle(state.indoorNav.title, lang);
  const floorRank = { PSS: -1, PB: 0, P1: 1, P2: 2, P3: 3, P4: 4 };
  // Orden vertical tipo ascensor: planta más alta arriba, más baja abajo
  const routeFloorsDesc = [...(route.plantas && route.plantas.length ? route.plantas : ["PB"])].sort(
    (a, b) => (floorRank[b] ?? 0) - (floorRank[a] ?? 0)
  );
  const steps = generarPasosRuta(route, title, lang);
  const mapSvg = renderIndoorMapSvg(route, selectedFloor, lang);

  container.innerHTML = `
    <div class="indoor-nav-header">
      <div class="indoor-nav-title-row">
        <h2 class="indoor-nav-dest">${title}</h2>
        <div class="indoor-nav-stats">
          <span class="indoor-stat-pill">${route.distanciaMetros} m</span>
          <span class="indoor-stat-pill is-time">~${route.minutos} min</span>
        </div>
      </div>
      <div class="indoor-nav-origin">
        <span class="indoor-origin-dot" aria-hidden="true"></span>
        <span>${en ? "From this Totem" : "Desde este Tótem"}</span>
      </div>
    </div>

    <div class="indoor-map-card">
      ${mapSvg}

      <div id="map-v-status-pill" class="map-v-status-pill hidden" aria-live="polite"></div>

      <div class="indoor-floor-rail" aria-label="${en ? "Route floors" : "Plantas del recorrido"}">
        ${
          routeFloorsDesc.length > 1
            ? `<span class="indoor-rail-arrow" aria-hidden="true">▲</span>`
            : ""
        }
        ${routeFloorsDesc
          .map((f) => {
            const isActive = selectedFloor === f;
            return `
              <button class="indoor-floor-btn gesture-target is-route-floor ${isActive ? "is-active" : ""}"
                      data-action="select-indoor-floor"
                      data-floor="${f}"
                      title="${formatearPlanta(f, lang)}">
                ${etiquetaCortaPlanta(f, lang)}
              </button>
            `;
          })
          .join("")}
        ${
          routeFloorsDesc.length > 1
            ? `<span class="indoor-rail-arrow" aria-hidden="true">▼</span>`
            : ""
        }
      </div>

      <div class="indoor-map-legend">
        <span class="indoor-legend-item"><span class="indoor-legend-dot" style="background:#10B981"></span>${en ? "Totem" : "Tótem"}</span>
        <span class="indoor-legend-item"><span class="indoor-legend-dot" style="background:#2563EB"></span>${en ? "Route" : "Ruta"}</span>
        <span class="indoor-legend-item"><span class="indoor-legend-dot" style="background:#7C3AED"></span>${en ? "Goal" : "Destino"}</span>
      </div>

      ${
        showSteps
          ? `
        <div class="indoor-steps-overlay">
          <div class="indoor-steps-overlay-head">
            <span class="indoor-steps-title">${en ? "Step-by-step directions" : "Indicaciones paso a paso"}</span>
            <button class="indoor-steps-close gesture-target" data-action="toggle-indoor-steps" aria-label="${en ? "Close steps" : "Cerrar pasos"}">
              <svg class="close-dwell-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /></svg>
              ✕
            </button>
          </div>
          <div class="indoor-steps-list">
            ${steps
              .map(
                (s, idx) => `
              <div class="indoor-step-item is-${s.icon}">
                <span class="indoor-step-num">${idx + 1}</span>
                <span>${s.text}</span>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `
          : ""
      }
    </div>

    <div class="indoor-bottom-actions">
      <button class="indoor-steps-toggle-btn gesture-target ${showSteps ? "is-open" : ""}" data-action="toggle-indoor-steps">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
        <span>${showSteps ? (en ? "Hide steps" : "Ocultar pasos") : en ? "See steps" : "Ver pasos"}</span>
      </button>

      <button class="indoor-qr-cta gesture-target" data-action="open-route-qr">
        <div class="indoor-qr-cta-left">
          <span class="indoor-qr-cta-icon" aria-hidden="true">${ICON_QR}</span>
          <span class="indoor-qr-cta-title">${en ? "Route to phone" : "Ruta al móvil"}</span>
        </div>
        <span class="indoor-qr-cta-badge" aria-hidden="true">${GESTURE_SVGS.fist}</span>
      </button>
    </div>
  `;
  if (state.activeTab === "indoor-nav") {
    renderGestureGuide();
  }
}
