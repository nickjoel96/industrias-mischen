# Hoja de Cambios (CHANGELOG) — Industrias Mischen SAC BI Comercial

## [v2.4] - 2026-12-24
### Nuevas funcionalidades y correcciones
- **Comparativo YoY justo (Resumen Ejecutivo):** al filtrar por un mes específico compara *mismo mes vs. mismo mes del año anterior*; al elegir *Todos los meses* compara el acumulado YTD hasta el mes/día de `fecha_referencia` contra el mismo corte del año anterior.
- **Filtro unificado en Asesores:** se eliminó el desplegable interno (`selectAsesorDetalle`) para que todo el panel (6 KPIs, gráficos, tabla de desglose y dona) responda directamente al filtro global `Asesor`.
- **Gráfico de Dona por Familia en Asesores:** nueva tarjeta junto al desglose por SKU agrupada únicamente por familia de producto, mostrando monto (`S/` o `US$`), porcentaje (`%`) y drill-down al hacer clic.

## [v2.3] - 2026-12-24
- Drill-down interactivo en gráficos (`#drilldownModal`), concordancia de moneda (`fmtM()`), ordenamiento por cabecera en tablas, renombre a **Semáforo de Clientes** (eliminando *Clientes en cartera*) y datos de contacto en modal de cliente.

## [v2.2] - 2026-12-19
- Sincronización limpia de `index.html` y `styles.css` con `app.js` para corregir el bloqueo de navegación.

## [v2.1] - 2026-12-19
- Fuente única global de semaforización (`getGlobalClientHealthMap()`), asesores inactivos en cuotas/participación, 6 KPIs de asesores, BI & Segmentación mejorado, Forecast 3 escenarios, Pipeline de recompra a 30 días y constructor avanzado de widgets con 5 presets.

## [v2.0] - 2026-12-19
- Semaforización por desfase de ciclo normal (Mediana/Promedio), filtros aislados, alerta masiva WhatsApp, CRUD completo en Datos Maestros, Participación por Sector en S/ y % y tabla de detalle de ventas en Resumen.

## [v1.0] - 2026-12-19
- Lanzamiento inicial offline-first con 8 paneles, tema naranja (`#F97316`), persistencia en IndexedDB, RFM, Pareto ABC, Cross-Sell, Forecast lineal, Funnel, constructor de widgets y Resumen Ejecutivo imprimible.
