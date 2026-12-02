/**
 * Diccionario bilingüe (Español / Inglés) — sobrio e institucional.
 */
export const TRANSLATIONS = {
  es: {
    "guide.menu": "Menú principal",
    "guide.finish": "Finalizar visita",
    "cover.subtitle": "Universidad de Granada",
    "cover.prompt": "Acércate para comenzar",
    "home.buildingKicker": "PLANO INTERACTIVO",
    "home.servSub": "Centro y Clubes",
    "map.title": "Explora el edificio",
    "map.mode3d": "Modelo 3D",
    "map.modeFloor": "Plantas",
    "map.spacesTitle": "Espacios",
    "map.catClassrooms": "Aulas",
    "map.catOffices": "Despachos",
    "map.catServices": "Servicios",
    "prof.kicker": "Directorio docente",
    "prof.title": "Profesores",
    "prof.office": "Despacho",
    "prof.tutoring": "Tutorías",
    "prof.viewMap": "Localizar despacho",
    "prof.takeQr": "Código QR",
    "dining.title": "Menú de la semana",
    "dining.otherHalls": "Otros Comedores UGR",
    "dining.traditional": "Tradicional",
    "dining.vegetarian": "Vegetariano",
    "dining.first": "Primero",
    "dining.second": "Segundo",
    "dining.dessert": "Postre",
    "lib.kicker": "ESPACIOS DE ESTUDIO",
    "lib.title": "Dónde estudiar",
    "lib.simPeak": "Simular >90%",
    "lib.simNormal": "Aforo normal",
    "lib.alertTitle": "Aforo casi completo · Salas cercanas disponibles",
    "lib.freeSeats": "plazas libres",
    "act.title": "Actividades",
    "serv.title": "Servicios",
    "serv.tabClubs": "Clubes",
    "serv.tabAdmin": "Centro",
    "nav.home": "Inicio",
    "nav.map3d": "Mapa 3D",
    "nav.professors": "Profesores",
    "nav.dining": "Comedor",
    "nav.libraries": "Biblioteca",
    "nav.services": "Servicios",
    "common.all": "Todos",
    "common.prev": "Anterior",
    "common.next": "Siguiente",
    "common.qr": "Código QR",
    "qr.close": "Cerrar",
  },
  en: {
    "guide.menu": "Main menu",
    "guide.finish": "End visit",
    "cover.subtitle": "University of Granada",
    "cover.prompt": "Step closer to begin",
    "home.buildingKicker": "INTERACTIVE MAP",
    "home.servSub": "Campus & Clubs",
    "map.title": "Explore the building",
    "map.mode3d": "3D Model",
    "map.modeFloor": "Floors",
    "map.spacesTitle": "Spaces",
    "map.catClassrooms": "Rooms",
    "map.catOffices": "Offices",
    "map.catServices": "Services",
    "prof.kicker": "Faculty directory",
    "prof.title": "Faculty",
    "prof.office": "Office",
    "prof.tutoring": "Tutoring",
    "prof.viewMap": "Locate office",
    "prof.takeQr": "QR Code",
    "dining.title": "Weekly menu",
    "dining.otherHalls": "Other UGR Halls",
    "dining.traditional": "Traditional",
    "dining.vegetarian": "Vegetarian",
    "dining.first": "First",
    "dining.second": "Main",
    "dining.dessert": "Dessert",
    "lib.kicker": "STUDY SPACES",
    "lib.title": "Library",
    "lib.simPeak": "Simulate >90%",
    "lib.simNormal": "Normal load",
    "lib.alertTitle": "Almost full · Nearby study rooms available",
    "lib.freeSeats": "free seats",
    "act.title": "Activities",
    "serv.title": "Services",
    "serv.tabClubs": "Clubs",
    "serv.tabAdmin": "Campus",
    "nav.home": "Home",
    "nav.map3d": "3D Map",
    "nav.professors": "Faculty",
    "nav.dining": "Dining",
    "nav.libraries": "Library",
    "nav.services": "Services",
    "common.all": "All",
    "common.prev": "Previous",
    "common.next": "Next",
    "common.qr": "QR Code",
    "qr.close": "Close",
  },
};

let currentLang = "es";

export function getLang() {
  return currentLang;
}

export function t(key) {
  return TRANSLATIONS[currentLang]?.[key] ?? TRANSLATIONS.es[key] ?? key;
}

const FLAG_UK_SVG = `<svg class="lang-flag-svg" viewBox="0 0 60 36" aria-hidden="true"><clipPath id="uk-clip"><rect width="60" height="36" rx="4"/></clipPath><g clip-path="url(#uk-clip)"><rect width="60" height="36" fill="#012169"/><path d="M0,0 L60,36 M60,0 L0,36" stroke="#fff" stroke-width="6"/><path d="M0,0 L60,36 M60,0 L0,36" stroke="#C8102E" stroke-width="3.2"/><path d="M30,0 V36 M0,18 H60" stroke="#fff" stroke-width="10"/><path d="M30,0 V36 M0,18 H60" stroke="#C8102E" stroke-width="6"/></g></svg>`;

const FLAG_ES_SVG = `<svg class="lang-flag-svg" viewBox="0 0 60 36" aria-hidden="true"><clipPath id="es-clip"><rect width="60" height="36" rx="4"/></clipPath><g clip-path="url(#es-clip)"><rect width="60" height="9" y="0" fill="#AA151B"/><rect width="60" height="18" y="9" fill="#F1BF00"/><rect width="60" height="9" y="27" fill="#AA151B"/></g></svg>`;

export function setLang(lang) {
  currentLang = lang === "en" ? "en" : "es";
  document.documentElement.lang = currentLang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });
  const langLabel = document.getElementById("lang-label");
  if (langLabel) {
    // Mostrar solo la bandera del idioma al que se va a cambiar
    langLabel.innerHTML = currentLang === "es" ? FLAG_UK_SVG : FLAG_ES_SVG;
  }
}

export function toggleLang() {
  setLang(currentLang === "es" ? "en" : "es");
  return currentLang;
}
