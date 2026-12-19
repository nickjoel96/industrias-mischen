# Hoja de Cambios (CHANGELOG) — Industrias Mischen SAC BI Comercial

## [v2.1] - 2026-12-19
### Nuevas funcionalidades y correcciones
- **Fuente única global de semaforización (`getGlobalClientHealthMap()`):** el estado de cada cliente (*Normal, Riesgoso, Crítico, Perdido, Compra Única, Inactivo*), su ciclo normal y desfase se calculan ahora sobre todo el histórico global, garantizando consistencia en todos los paneles, gráficos, modales y exportaciones.
- **Resumen Ejecutivo:** el bloque *Avance de Cuota / Participación por Asesor* incluye ahora también a asesores inactivos que tuvieron ventas en el periodo filtrado (marcados como `⚪ Inactivo` y con etiqueta *Sin cuota asignada* si no tienen meta).
- **Cartera y Semáforo (Opción A):** columnas separadas **`Operaciones (Días)`** (1 por día) y **`Facturas`** (total de comprobantes emitidos).
- **Panel Asesores (6 KPIs):** *Tasa de Recompra* evaluada sobre la cartera histórica global del cliente + nuevas tarjetas de **Clientes Nuevos** (primera compra histórica en el periodo) y **Avance de Cuota** (S/ real vs. meta + barra de progreso).
- **BI & Segmentación mejorado:** guía de lectura colapsable, 3 **Insights Automáticos**, tarjetas **RFM clicables**, **Curva Pareto ABC** con cortes 80%/95% y colores A/B/C, y **Matriz Cross-Sell** con badges (`✓ Compra` / `+ Ofrecer`) y clic directo al modal de WhatsApp.
- **Proyecciones & Funnel mejorado:** **Forecast de 3 escenarios** (*Optimista, Base, Conservador*) con horizonte seleccionable (3/6/12 meses en S/ o Volumen), **Brecha vs. Cuota Mensual**, **Funnel enriquecido** (% de conversión + valor en S/ + clic a cartera) y **Pipeline de Recompra a 30 días**.
- **Mis Paneles Avanzado:** 10 tipos de widgets (KPI, Barras, Barras Horizontales, Apiladas, Dona, Área, Radar, Dispersión, Tabla Dinámica y Barra de Progreso/Gauge), edición completa, filtros propios por widget, reordenamiento, ancho 1/2 o Full y **5 presets a 1 clic**.

## [v2.0] - 2026-12-19
- Semaforización por desfase de ciclo normal (Mediana/Promedio), filtros aislados en Cartera y Semáforo, alerta masiva por WhatsApp, CRUD completo en Datos Maestros, Participación por Sector en S/ y %, tabla de detalle de ventas en Resumen y hoja de cambios integrada.

## [v1.0] - 2026-12-19
- Lanzamiento inicial offline-first con 8 paneles, tema naranja (`#F97316`), persistencia en IndexedDB, RFM, Pareto ABC, Cross-Sell, Forecast lineal, Funnel, constructor de widgets y Resumen Ejecutivo imprimible.
