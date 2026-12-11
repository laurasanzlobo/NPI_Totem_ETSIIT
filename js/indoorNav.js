// ============================================================
// indoorNav.js — Motor Dijkstra y visor de mapa interior ETSIIT
// Portado de GrafoETSIIT.kt y MapaRutaView.kt (Práctica 1)
// Origen por defecto: Totem_ETSIIT (junto al Aula 0.5, Planta Baja)
// ============================================================

const PLANO_W = 1131;
const PLANO_H = 1600;
const TOTEM_NODE_ID = 'n_totem_etsiit';

const FLOOR_IMAGES = {
  PSS: 'assets/mapas/mapa_pss.webp',
  PB: 'assets/mapas/mapa_pb.webp',
  P1: 'assets/mapas/mapa_p1.webp',
  P2: 'assets/mapas/mapa_p2.webp',
  P3: 'assets/mapas/mapa_p3.webp',
  P4: 'assets/mapas/mapa_p4.webp'
};

const FLOOR_ORDER = { PSS: -1, PB: 0, P1: 1, P2: 2, P3: 3, P4: 4 };

export function normalizarPlanta(planta) {
  const p = String(planta || '').trim().toUpperCase();
  if (p === 'B' || p === '0' || p === 'PB') return 'PB';
  if (p === 'P-1' || p === '-1' || p === 'PSS') return 'PSS';
  if (p === '1' || p === 'P1') return 'P1';
  if (p === '2' || p === 'P2') return 'P2';
  if (p === '3' || p === 'P3') return 'P3';
  if (p === '4' || p === 'P4') return 'P4';
  return p || 'PB';
}

export function formatearPlanta(planta, lang = 'es') {
  const norm = normalizarPlanta(planta);
  if (lang === 'en') {
    const mapEn = {
      PSS: 'Floor -1',
      PB: 'Ground Floor',
      P1: 'Floor 1',
      P2: 'Floor 2',
      P3: 'Floor 3',
      P4: 'Floor 4'
    };
    return mapEn[norm] || `Floor ${norm}`;
  }
  const mapEs = {
    PSS: 'Planta -1',
    PB: 'Planta Baja',
    P1: 'Planta 1',
    P2: 'Planta 2',
    P3: 'Planta 3',
    P4: 'Planta 4'
  };
  return mapEs[norm] || `Planta ${norm}`;
}

export function etiquetaCortaPlanta(planta, lang = 'es') {
  const norm = normalizarPlanta(planta);
  if (lang === 'en') {
    const mapEn = { PSS: 'F-1', PB: 'GF', P1: 'F1', P2: 'F2', P3: 'F3', P4: 'F4' };
    return mapEn[norm] || norm;
  }
  const map = { PSS: 'P-1', PB: 'PB', P1: 'P1', P2: 'P2', P3: 'P3', P4: 'P4' };
  return map[norm] || norm;
}

class IndoorGraphEngine {
  constructor() {
    this.nodes = new Map();
    this.adj = new Map();
    this.loaded = false;
    this.loadingPromise = null;
  }

  async ensureLoaded() {
    if (this.loaded) return;
    if (this.loadingPromise) return this.loadingPromise;
    this.loadingPromise = fetch('assets/mapas/grafo_etsiit.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        (data.nodos || []).forEach((n) => {
          this.nodes.set(n.id, n);
          if (!this.adj.has(n.id)) this.adj.set(n.id, []);
        });
        (data.aristas || []).forEach((e) => {
          const d = Number(e.distancia_metros) || 1;
          if (!this.adj.has(e.origen)) this.adj.set(e.origen, []);
          if (!this.adj.has(e.destino)) this.adj.set(e.destino, []);
          this.adj.get(e.origen).push({ to: e.destino, dist: d });
          this.adj.get(e.destino).push({ to: e.origen, dist: d });
        });
        this.loaded = true;
      });
    return this.loadingPromise;
  }

  getTotemNode() {
    return (
      this.nodes.get(TOTEM_NODE_ID) ||
      Array.from(this.nodes.values()).find((n) => n.nombre === 'A_05') ||
      Array.from(this.nodes.values())[0]
    );
  }

  findNodeByName(name) {
    const low = String(name || '').toLowerCase();
    for (const n of this.nodes.values()) {
      if (n.nombre.toLowerCase() === low) return n;
    }
    return null;
  }

  buscarNodoPorDestino(query) {
    if (!query || !String(query).trim()) return null;
    const rawOriginal = String(query).trim();
    const wordDigits = {
      cero: '0', uno: '1', una: '1', dos: '2', tres: '3', cuatro: '4',
      cinco: '5', seis: '6', siete: '7', ocho: '8', nueve: '9', diez: '10',
      zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5',
      six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
    };
    const raw = rawOriginal
      .replace(/\b(cero|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, (m) => wordDigits[m.toLowerCase()] ?? m)
      .replace(/\b(punto|point|dot)\b/gi, '.')
      .replace(/\b(menos|minus)\b/gi, '-')
      .replace(/\s*\.\s*/g, '.');
    const norm = raw.toLowerCase();
    const all = Array.from(this.nodes.values());

    // 1. Coincidencia exacta por nombre de nodo
    const exact = this.findNodeByName(rawOriginal) || this.findNodeByName(raw);
    if (exact) return exact;

    // 2. Destinos temáticos directos
    if (norm.includes('comedor') || norm.includes('dining')) {
      return this.findNodeByName('Comedor_PSS') || all.find((n) => n.nombre.toLowerCase().includes('comedor'));
    }
    if (norm.includes('cafeter')) {
      return this.findNodeByName('Cafeteria_PSS') || all.find((n) => n.nombre.toLowerCase().includes('cafeter'));
    }
    if (norm.includes('biblioteca') || norm.includes('library')) {
      return this.findNodeByName('Biblioteca') || all.find((n) => n.nombre.toLowerCase().includes('biblioteca'));
    }
    if (norm.includes('salón') || norm.includes('salon') || norm.includes('actos') || norm.includes('auditor')) {
      return this.findNodeByName('Salon_Actos_PSS') || all.find((n) => n.nombre.toLowerCase().includes('actos'));
    }
    if (norm.includes('secretar') || norm.includes('relaciones') || norm.includes('internacional')) {
      return this.findNodeByName('Secretaria_PB') || all.find((n) => n.nombre.toLowerCase().includes('secretar'));
    }
    if (norm.includes('conserjer') || norm.includes('reception')) {
      return this.findNodeByName('Conserjeria_Desp') || this.findNodeByName('Conserjeria_Aulas_PB');
    }
    if (norm.includes('delegaci')) {
      return this.findNodeByName('Delegacion_Estudiantes');
    }
    if (norm.includes('baño') || norm.includes('bano') || norm.includes('aseo') || norm.includes('toilet')) {
      return this.findNodeByName('Banos_Desp_PB');
    }
    if (norm.includes('vestibulo') || norm.includes('vestíbulo') || norm.includes('entrada') || norm.includes('puerta')) {
      return this.findNodeByName('Vestibulo');
    }
    if (norm.includes('direcci') || norm.includes('director') || norm.includes('práctica') || norm.includes('practica')) {
      return this.findNodeByName('Director_PB') || this.findNodeByName('Secretario_PB');
    }

    // 3a. Aulas semisótano ("Aula -1", "Aula menos 1", "Aula -2")
    const mMenos = norm.match(/(?:aula|clase|room)\s*-\s*([12])\b/i);
    if (mMenos) {
      const found = this.findNodeByName(`A_Menos${mMenos[1]}`);
      if (found) return found;
    }

    // 3b. Aulas y laboratorios hablados o escritos (ej. "Aula 0.3", "Aula 03", "Aula 0 3", "Lab 2.4", "Laboratorio 24")
    const mAulaDot = norm.match(/(?:aula\s*|clase\s*|laboratorio\s*|lab\s*|room\s*)?([0-4])\.(\d{1,2})\b/i);
    if (mAulaDot && !norm.includes('despacho')) {
      const p = mAulaDot[1];
      const num = mAulaDot[2];
      const preferLab = norm.includes('lab');
      const cands = preferLab
        ? [`L_${p}${num}`, `A_${p}${num}`, `A_${p}0${num}`]
        : [`A_${p}${num}`, `A_${p}0${num}`, `L_${p}${num}`];
      for (const c of cands) {
        const found = this.findNodeByName(c);
        if (found) return found;
      }
    }

    const mAulaSpoken = norm.match(/(?:aula|clase|laboratorio|lab|room)\s+([0-4])\s*[-,]?\s*(\d{1,2})\b/i);
    if (mAulaSpoken && !norm.includes('despacho')) {
      const p = mAulaSpoken[1];
      const num = mAulaSpoken[2];
      const preferLab = norm.includes('lab');
      const cands = preferLab
        ? [`L_${p}${num}`, `A_${p}${num}`, `A_${p}0${num}`]
        : [`A_${p}${num}`, `A_${p}0${num}`, `L_${p}${num}`];
      for (const c of cands) {
        const found = this.findNodeByName(c);
        if (found) return found;
      }
    }

    // 4. Despachos (ej. "Despacho D-08", "D-211", "Despacho 304", "Despacho 3 0 4", "211")
    const despCollapsed = raw.replace(/(despacho|office|d)\s+(\d)\s+(\d)\s+(\d)\b/gi, '$1 $2$3$4');
    const mDesp = despCollapsed.match(/(?:despacho\s*|office\s*)?(?:d[-_\s]*)?(\d)(?:[.\-\s]?)(\d{2})\b/i);
    if (mDesp) {
      const code = `${mDesp[1]}${mDesp[2]}`;
      const found = this.findNodeByName(`D_${code}`);
      if (found) return found;
    }
    const mDespShort = despCollapsed.match(/(?:despacho\s*|office\s*|d[-_\s]+)(\d{1,3})\b/i);
    if (mDespShort) {
      const num = mDespShort[1];
      const pad2 = num.padStart(2, '0');
      const pad3 = num.padStart(3, '0');
      const cands = [`D_${num}`, `D_${pad3}`, `D_2${pad2}`, `D_3${pad2}`, `D_4${pad2}`];
      for (const c of cands) {
        const found = this.findNodeByName(c);
        if (found) return found;
      }
    }

    // 5. Fallback: buscar por edificio/planta si el despacho es genérico (ej. "Planta 2")
    const mPlanta = norm.match(/planta\s*(-?[0-4]|baja)/i);
    if (mPlanta) {
      const p = mPlanta[1] === 'baja' ? 'PB' : normalizarPlanta(mPlanta[1]);
      const floorNode = all.find((n) => normalizarPlanta(n.planta) === p && n.tipo !== 'pasillo');
      if (floorNode) return floorNode;
    }

    // 6. Último fallback por subcadena
    const sub = all.find((n) => n.nombre.toLowerCase().includes(norm.replace(/\s+/g, '_')));
    return sub || null;
  }

  calcularRuta(destinoNode, origenNode = null) {
    const origen = origenNode || this.getTotemNode();
    if (!origen || !destinoNode) return null;

    const dist = new Map();
    const prev = new Map();
    const visited = new Set();

    for (const id of this.nodes.keys()) {
      dist.set(id, Infinity);
    }
    dist.set(origen.id, 0);

    // Priority queue simple (307 nodos -> <1ms)
    const pq = [{ id: origen.id, d: 0 }];

    while (pq.length > 0) {
      pq.sort((a, b) => a.d - b.d);
      const { id: u, d: du } = pq.shift();
      if (visited.has(u)) continue;
      visited.add(u);
      if (u === destinoNode.id) break;

      const neighbors = this.adj.get(u) || [];
      for (const edge of neighbors) {
        if (visited.has(edge.to)) continue;
        const alt = du + edge.dist;
        if (alt < (dist.get(edge.to) ?? Infinity)) {
          dist.set(edge.to, alt);
          prev.set(edge.to, u);
          pq.push({ id: edge.to, d: alt });
        }
      }
    }

    const totalDist = dist.get(destinoNode.id);
    if (!Number.isFinite(totalDist)) return null;

    const pathNodes = [];
    let curr = destinoNode.id;
    while (curr) {
      pathNodes.unshift(this.nodes.get(curr));
      curr = prev.get(curr);
    }

    const minutes = Math.max(1, Math.round(totalDist / 70));
    const floors = [];
    pathNodes.forEach((n, idx) => {
      const pf = normalizarPlanta(n.planta);
      if (esNodoActivoEnPlanta({ origen, destino: destinoNode, nodos: pathNodes }, idx, pf)) {
        if (!floors.includes(pf)) floors.push(pf);
      }
    });

    return {
      origen,
      destino: destinoNode,
      nodos: pathNodes,
      distanciaMetros: Math.round(totalDist),
      minutos: minutes,
      plantas: floors.length ? floors : [normalizarPlanta(origen.planta)]
    };
  }
}

export const indoorGraph = new IndoorGraphEngine();

export function esNodoActivoEnPlanta(ruta, index, plantaNorm) {
  const nodo = ruta.nodos[index];
  if (normalizarPlanta(nodo.planta) !== plantaNorm) return false;
  if (nodo.id === ruta.origen.id || nodo.id === ruta.destino.id) return true;
  const prevSame = index > 0 && normalizarPlanta(ruta.nodos[index - 1].planta) === plantaNorm;
  const nextSame = index < ruta.nodos.length - 1 && normalizarPlanta(ruta.nodos[index + 1].planta) === plantaNorm;
  return prevSame || nextSame;
}

/**
 * Genera indicaciones claras paso a paso para personas sin móvil
 */
export function generarPasosRuta(ruta, tituloDestino, lang = 'es') {
  if (!ruta || !ruta.nodos.length) return [];
  const steps = [];
  const isEn = lang === 'en';

  steps.push({
    icon: 'start',
    floor: normalizarPlanta(ruta.origen.planta),
    text: isEn
      ? 'Start from this Totem and head into the main corridor.'
      : 'Sal desde este Tótem hacia el pasillo principal.'
  });

  // Detectar cambios de edificio o planta a lo largo de la ruta
  let currentFloor = normalizarPlanta(ruta.origen.planta);
  let currentBuilding = ruta.origen.edificio;

  for (let i = 1; i < ruta.nodos.length; i++) {
    const prev = ruta.nodos[i - 1];
    const curr = ruta.nodos[i];
    const pf = normalizarPlanta(curr.planta);

    if (curr.edificio && currentBuilding && curr.edificio !== currentBuilding && pf === currentFloor) {
      const toDesp = curr.edificio === 'despachos';
      steps.push({
        icon: 'walk',
        floor: pf,
        text: isEn
          ? toDesp
            ? 'Cross to the Main / Offices Building.'
            : 'Cross to the Classrooms & Labs Building.'
          : toDesp
            ? 'Cruza hacia el Edificio Principal (zona de despachos y servicios).'
            : 'Cruza hacia el Edificio de Aulas y Laboratorios.'
      });
      currentBuilding = curr.edificio;
    }

    if (pf !== currentFloor) {
      // Buscar la planta final de este tramo vertical
      let targetFloor = pf;
      let j = i;
      while (j + 1 < ruta.nodos.length && normalizarPlanta(ruta.nodos[j + 1].planta) !== normalizarPlanta(ruta.nodos[j].planta)) {
        j++;
        targetFloor = normalizarPlanta(ruta.nodos[j].planta);
      }
      const goingUp = (FLOOR_ORDER[targetFloor] ?? 0) > (FLOOR_ORDER[currentFloor] ?? 0);
      const isLift = (prev.nombre + curr.nombre).toLowerCase().includes('ascensor');
      const via = isEn
        ? (isLift ? 'elevator' : 'stairs or elevator')
        : (isLift ? 'el ascensor' : 'las escaleras o el ascensor');
      const floorLabel = formatearPlanta(targetFloor, lang);

      steps.push({
        icon: goingUp ? 'up' : 'down',
        floor: targetFloor,
        text: isEn
          ? `${goingUp ? 'Go up' : 'Go down'} via ${via} to ${floorLabel}.`
          : `${goingUp ? 'Sube' : 'Baja'} por ${via} hasta ${floorLabel}.`
      });

      currentFloor = targetFloor;
      currentBuilding = ruta.nodos[j].edificio || currentBuilding;
      i = j;
    }
  }

  steps.push({
    icon: 'end',
    floor: normalizarPlanta(ruta.destino.planta),
    text: isEn
      ? `Follow the blue path to ${tituloDestino}.`
      : `Sigue el recorrido azul hasta llegar a ${tituloDestino}.`
  });

  return steps;
}

/**
 * Renderiza el plano + overlay SVG de la ruta para una planta concreta
 */
export function renderIndoorMapSvg(ruta, plantaSeleccionada, lang = 'es') {
  const plantaNorm = normalizarPlanta(plantaSeleccionada);
  const imgSrc = FLOOR_IMAGES[plantaNorm] || FLOOR_IMAGES.PB;

  const segments = [];
  let currentSeg = [];
  if (ruta && ruta.nodos) {
    for (let i = 0; i < ruta.nodos.length; i++) {
      const n = ruta.nodos[i];
      if (esNodoActivoEnPlanta(ruta, i, plantaNorm)) {
        currentSeg.push(n);
      } else {
        if (currentSeg.length >= 2) segments.push(currentSeg);
        currentSeg = [];
      }
    }
    if (currentSeg.length >= 2) segments.push(currentSeg);
  }

  const pathsSvg = segments
    .map((seg) => {
      const d = seg.map((n, idx) => `${idx === 0 ? 'M' : 'L'} ${n.x} ${n.y}`).join(' ');
      return `
        <path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" />
        <path d="${d}" fill="none" stroke="#2563EB" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" class="indoor-route-line" />
      `;
    })
    .join('');

  // Marcadores de transición (escaleras/ascensor)
  let markersSvg = '';
  if (ruta && ruta.nodos) {
    for (let i = 0; i < ruta.nodos.length; i++) {
      const n = ruta.nodos[i];
      if (!esNodoActivoEnPlanta(ruta, i, plantaNorm)) continue;
      if (n.id === ruta.origen.id || n.id === ruta.destino.id) continue;

      const prevDiff = i > 0 && normalizarPlanta(ruta.nodos[i - 1].planta) !== plantaNorm;
      const nextDiff = i < ruta.nodos.length - 1 && normalizarPlanta(ruta.nodos[i + 1].planta) !== plantaNorm;
      if (prevDiff || nextDiff) {
        const other = nextDiff ? ruta.nodos[i + 1] : ruta.nodos[i - 1];
        const otherNorm = normalizarPlanta(other.planta);
        const up = (FLOOR_ORDER[otherNorm] ?? 0) > (FLOOR_ORDER[plantaNorm] ?? 0);
        const arrow = nextDiff ? (up ? '↑' : '↓') : (up ? '↓' : '↑');
        markersSvg += `
          <g transform="translate(${n.x}, ${n.y})">
            <circle r="24" fill="#FFFFFF" stroke="#F59E0B" stroke-width="6" />
            <circle r="16" fill="#F59E0B" />
            <text y="6" text-anchor="middle" fill="#FFFFFF" font-size="18" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">${arrow}</text>
          </g>
        `;
      }
    }

    // Origen (Tótem)
    if (normalizarPlanta(ruta.origen.planta) === plantaNorm) {
      const o = ruta.origen;
      const lbl = lang === 'en' ? 'TOTEM' : 'TÓTEM';
      markersSvg += `
        <g transform="translate(${o.x}, ${o.y})">
          <circle r="34" fill="rgba(16,185,129,0.22)" />
          <circle r="20" fill="#FFFFFF" />
          <circle r="13" fill="#10B981" />
          <rect x="-46" y="-58" width="92" height="30" rx="15" fill="#065F46" stroke="#FFFFFF" stroke-width="3" />
          <text y="-38" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">${lbl}</text>
        </g>
      `;
    }

    // Destino
    if (normalizarPlanta(ruta.destino.planta) === plantaNorm) {
      const d = ruta.destino;
      const lbl = lang === 'en' ? 'GOAL' : 'DESTINO';
      markersSvg += `
        <g transform="translate(${d.x}, ${d.y})">
          <circle r="38" fill="rgba(124,58,237,0.24)" class="indoor-dest-pulse" />
          <circle r="22" fill="#FFFFFF" />
          <circle r="14" fill="#7C3AED" />
          <rect x="-56" y="-62" width="112" height="32" rx="16" fill="#5B21B6" stroke="#FFFFFF" stroke-width="3" />
          <text y="-41" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">${lbl}</text>
        </g>
      `;
    }
  }

  return `
    <svg class="indoor-map-svg" viewBox="0 0 ${PLANO_W} ${PLANO_H}" preserveAspectRatio="xMidYMid meet">
      <image href="${imgSrc}" x="0" y="0" width="${PLANO_W}" height="${PLANO_H}" preserveAspectRatio="xMidYMid meet" />
      ${pathsSvg}
      ${markersSvg}
    </svg>
  `;
}
