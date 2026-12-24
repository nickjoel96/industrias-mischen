# Hoja de Cambios (CHANGELOG) — Industrias Mischen SAC BI Comercial

## [v2.3] - 2026-12-24
### Nuevas funcionalidades y correcciones
- **Drill-down interactivo en gráficos:** al hacer clic en barras, sectores, líneas o puntos de los gráficos (`Evolución YoY`, `Participación por Sector`, `Volumen por Familia`, `Ventas por Asesor`, `RFM`, etc.) se abre un modal desplegable (`#drilldownModal`) con KPIs y el detalle exacto de operaciones asociadas.
- **Concordancia de moneda:** helpers dinámicos (`fmtM()`, `getCurrSym()`) para mostrar `S/` o `US$` de forma coherente en KPIs, tooltips de gráficos, tablas de detalle y modales según el filtro de moneda seleccionado.
- **Ordenamiento por cabecera en tablas:** todas las tablas (excepto columnas de acciones/alerta) permiten ordenar ascendente o descendente con un clic, detectando automáticamente fecha (`YYYY-MM-DD`), número/moneda/porcentaje o texto.
- **Renombre y limpieza de Cartera:** *Cartera y Semáforo* se renombra a **Semáforo de Clientes** y se elimina la pestaña duplicada *Clientes en cartera*, dejando la semaforización por desfase de ciclo accesible directamente.
- **Datos de contacto en modal de cliente:** el panel desplegable de cada cliente ahora incluye una tarjeta con *Contacto*, *Celular/Teléfono* (con enlace `tel:`), *Sector*, *Ciudad*, *Línea de Crédito*, *Dirección* y *Observaciones*.

## [v2.2] - 2026-12-19
- Sincronización limpia de `index.html` y `styles.css` con `app.js` para corregir el bloqueo de navegación en el paquete comprimido.

## [v2.1] - 2026-12-19
- Fuente única global de semaforización (`getGlobalClientHealthMap()`), inclusión de asesores inactivos en cuotas/participación, 6 KPIs de asesores, BI & Segmentación mejorado, Forecast 3 escenarios, Pipeline de recompra a 30 días y constructor avanzado de widgets con 5 presets.

## [v2.0] - 2026-12-19
- Semaforización por desfase de ciclo normal (Mediana/Promedio), filtros aislados, alerta masiva WhatsApp, CRUD completo en Datos Maestros, Participación por Sector en S/ y % y tabla de detalle de ventas en Resumen.

## [v1.0] - 2026-12-19
- Lanzamiento inicial offline-first con 8 paneles, tema naranja (`#F97316`), persistencia en IndexedDB, RFM, Pareto ABC, Cross-Sell, Forecast lineal, Funnel, constructor de widgets y Resumen Ejecutivo imprimible.
