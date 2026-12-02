# NPI — Tótem Punto de Información ETSIIT (Leap Motion)

Punto de información interactivo en **formato vertical (`9:16`)** para la **ETSIIT (Universidad de Granada)** controlado mediante gestos aéreos con **Leap Motion**, desarrollado para la Práctica 2 de **Nuevos Paradigmas de Interacción (NPI)**.

## Arranque rápido (100 % offline)

Desde la raíz del repositorio ejecuta un servidor estático local:

```bash
python3 -m http.server 8080
```

Abre `http://localhost:8080` en Chrome/Firefox:
- **En el portátil (horizontal):** el tótem se centra automáticamente en un marco vertical `9:16` junto a una barra lateral de simulación de gestos (puedes ocultarla con la tecla `D`).
- **En la TV vertical del laboratorio (o rotando la pantalla a vertical):** ocupa el `100 %` de la pantalla a pantalla completa (`F11`) y se conecta automáticamente al servicio de Leap Motion en `ws://localhost:6437/v6.json`.

## Funcionalidades y Pestañas
1. **Inicio:** Resumen en directo (biblioteca, menú del día, docentes, clubes) + guía visual de gestos.
2. **Mapa 3D:** Visor interactivo `Three.js` con `MODELOETSIIT.stl`, selector de 8 vistas/plantas (`Transparencias/`) y espacios cargados desde `grafo_etsiit_completo.json`.
3. **Profesorado:** Directorio real (`docentes.json`) filtrable por departamento, paginación con `Swipe`, ficha detallada y salto directo a su planta en el Mapa 3D.
4. **Comedores UGR:** Menú semanal (Tradicional y Vegetariano) navegable con `Swipe` + otros comedores.
5. **Bibliotecas:** Semáforo de aforo de la ETSIIT y recomendación proactiva de alternativas cuando supera el 90 %.
6. **Servicios y Clubes:** Trámites administrativos ETSIIT y cartelera de clubes/actividades.

## Gestos Implementados (Leap Motion)
- **Estándar del SDK:** `Swipe` (cambiar pestaña/día/página/planta), `Screen Tap` / `Key Tap` (confirmar selección) + cursor aéreo con anillo de carga (*dwell*).
- **Propios (no estándar):**
  - **Pellizco (`Pinch` pulgar–índice):** rotar y hacer zoom en el modelo 3D.
  - **Puño cerrado («¡Llévame!»):** genera el código QR dinámico para continuar en la App Android (Práctica 1).
  - **Palma abierta frontal (`Stop`):** cierra el modal QR o vuelve a la pantalla de Inicio.

## Flujo de Trabajo
Consulta [DEVELOP.md](DEVELOP.md) para ver la guía de ramas y Pull Requests del equipo.
