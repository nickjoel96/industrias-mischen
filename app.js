/* Industrias Mischen SAC — BI Gestión Comercial v2.1 (Offline-First Engine) */
const DB_NAME = 'MischenBI_DB_v21';
const DB_VERSION = 1;
const STORE = 'appState';

let STATE = null;
let CHARTS = {};
let CURRENT_PANEL = 'resumen';
let ACTIVE_RFM_FILTER = 'ALL';

const fmtS = (n) => 'S/ ' + (Number(n) || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtN = (n) => (Number(n) || 0).toLocaleString('es-PE', { maximumFractionDigits: 1 });
const fmtPct = (n) => (Number(n) || 0).toFixed(1) + '%';
const fmtUSD = (n) => 'US$ ' + (Number(n) || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function getCurrMode() {
  const el = document.getElementById('fMoneda');
  return el ? el.value : 'CONSOL';
}
function getCurrSym() { return getCurrMode() === 'USD' ? 'US$' : 'S/'; }
function fmtM(n) { return getCurrMode() === 'USD' ? fmtUSD(n) : fmtS(n); }
function openDrilldownModal(title, subtitle, rows) {
  const totalMonto = rows.reduce((s, r) => s + (Number(r.monto) || 0), 0);
  const totalVol = rows.reduce((s, r) => s + (Number(r.volumen) || 0), 0);
  const factCount = new Set(rows.map(r => r.n)).size;
  const cliCount = new Set(rows.map(r => r.r || r.c)).size;
  document.getElementById('ddTitle').textContent = title;
  document.getElementById('ddSub').textContent = subtitle || `${rows.length} líneas de operación`;
  document.getElementById('thDdMonto').textContent = `Monto (${getCurrSym()})`;
  document.getElementById('ddKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Monto Total</div><div class="kpi-value">${fmtM(totalMonto)}</div><div class="kpi-meta">${getCurrMode() === 'USD' ? 'Dólares (USD)' : 'Soles (PEN consolidado)'}</div></div>
    <div class="kpi-card"><div class="kpi-label">Volumen Equiv.</div><div class="kpi-value">${fmtN(totalVol)}</div><div class="kpi-meta">Unidades resultantes</div></div>
    <div class="kpi-card"><div class="kpi-label">Facturas</div><div class="kpi-value">${fmtN(factCount)}</div><div class="kpi-meta">${rows.length} líneas</div></div>
    <div class="kpi-card"><div class="kpi-label">Clientes</div><div class="kpi-value">${fmtN(cliCount)}</div><div class="kpi-meta">Únicos</div></div>
  `;
  const sorted = [...rows].sort((a, b) => b.f.localeCompare(a.f));
  document.getElementById('ddTbody').innerHTML = sorted.slice(0, 300).map(r => `
    <tr>
      <td>${r.f}</td><td class="font-mono">${r.n}</td><td>${r.c}</td><td>${formatAsesorLabel(r.a, true)}</td>
      <td>${r.familia}</td><td>${r.p}</td><td class="text-right">${fmtN(r.q)}</td>
      <td class="text-right">${fmtN(r.volumen)} ${r.unidad_res}</td><td>${r.cp}</td><td>${r.m}</td>
      <td class="text-right font-mono">${fmtM(r.monto)}</td>
    </tr>
  `).join('') || `<tr><td colspan="11" style="text-align:center;color:var(--text-muted);padding:18px;">Sin operaciones para esta selección.</td></tr>`;
  openModal('drilldownModal');
}

/* ======================== ORDENAMIENTO DE TABLAS ======================== */
function parseSortValue(txt) {
  const s = (txt || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return { type: 'date', val: s };
  const cleaned = s.replace(/S\/|US\$|\$|,|%|\+|\s+d$/gi, '').trim();
  if (cleaned !== '' && /^-?\d+(\.\d+)?$/.test(cleaned)) return { type: 'num', val: parseFloat(cleaned) };
  return { type: 'str', val: s.toLowerCase() };
}
function attachTableSorting() {
  document.querySelectorAll('table').forEach(tbl => {
    const thead = tbl.querySelector('thead');
    const tbody = tbl.querySelector('tbody');
    if (!thead || !tbody) return;
    thead.querySelectorAll('th').forEach((th, colIdx) => {
      if (th.dataset.sortBound) return;
      th.dataset.sortBound = '1';
      const label = th.textContent.trim();
      if (!label || ['alerta', 'acciones'].includes(label.toLowerCase())) return;
      th.classList.add('sortable');
      th.title = 'Clic para ordenar';
      if (!th.querySelector('.sort-ind')) {
        const sp = document.createElement('span');
        sp.className = 'sort-ind';
        sp.textContent = '⇅';
        th.appendChild(sp);
      }
      th.addEventListener('click', () => {
        const isAsc = th.classList.contains('sort-asc');
        thead.querySelectorAll('th.sortable').forEach(h => {
          h.classList.remove('sort-asc', 'sort-desc');
          const ind = h.querySelector('.sort-ind');
          if (ind) ind.textContent = '⇅';
        });
        const dir = isAsc ? -1 : 1;
        th.classList.add(dir === 1 ? 'sort-asc' : 'sort-desc');
        th.querySelector('.sort-ind').textContent = dir === 1 ? '▲' : '▼';
        const rows = Array.from(tbody.querySelectorAll('tr'));
        rows.sort((ra, rb) => {
          const ca = ra.children[colIdx];
          const cb = rb.children[colIdx];
          if (!ca || !cb) return 0;
          const va = parseSortValue(ca.textContent);
          const vb = parseSortValue(cb.textContent);
          if (va.type === 'num' && vb.type === 'num') return (va.val - vb.val) * dir;
          if (va.type === 'date' && vb.type === 'date') return va.val.localeCompare(vb.val) * dir;
          return va.val.localeCompare(vb.val, 'es', { numeric: true }) * dir;
        });
        rows.forEach(r => tbody.appendChild(r));
      });
    });
  });
}
const daysDiff = (d1, d2) => Math.max(0, Math.round((new Date(d2 + 'T00:00:00') - new Date(d1 + 'T00:00:00')) / 86400000));
const addDaysStr = (d, days) => {
  const dt = new Date(d + 'T00:00:00');
  dt.setDate(dt.getDate() + Math.round(days));
  return dt.toISOString().slice(0, 10);
};

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}
function toggleSidebar(open) {
  document.getElementById('sidebar').classList.toggle('open', open);
  document.getElementById('sidebarOverlay').classList.toggle('open', open);
}
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
function destroyChart(id) { if (CHARTS[id]) { CHARTS[id].destroy(); delete CHARTS[id]; } }

/* ======================== ASESOR ACTIVO / INACTIVO ======================== */
function isAsesorActive(nombre) {
  const norm = (nombre || '').toUpperCase().trim();
  return STATE.asesores.some(a => a.nombre.toUpperCase().trim() === norm && (a.estado || 'ACTIVO') === 'ACTIVO');
}
function formatAsesorLabel(nombre, html = false) {
  if (!nombre) return '-';
  if (isAsesorActive(nombre)) return nombre;
  return html ? `${nombre} <span class="badge-inactive">⚪ Inactivo</span>` : `${nombre} ⚪ (Inactivo)`;
}

/* ======================== INDEXEDDB ======================== */
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function saveState() {
  try {
    const db = await openDB();
    db.transaction(STORE, 'readwrite').objectStore(STORE).put(STATE, 'main');
  } catch (e) { console.warn('IndexedDB save fallback', e); }
}
async function loadState() {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get('main');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (e) { return null; }
}

/* ======================== INIT ======================== */
async function init() {
  const saved = await loadState();
  STATE = saved ? saved : structuredClone(window.MISCHEN_SEED);
  if (!STATE.customWidgets) STATE.customWidgets = [];
  if (!STATE.config.metodo_ciclo) STATE.config.metodo_ciclo = 'mediana';
  applyBranding();
  populateFilterDropdowns();
  bindEvents();
  attachTableSorting();
  renderAll();
}

function applyBranding() {
  const cfg = STATE.config;
  document.documentElement.style.setProperty('--primary', cfg.color_primario || '#F97316');
  document.getElementById('profileName').textContent = cfg.usuario || 'Nick Joel Aguilar Garcia';
  document.getElementById('profileRole').textContent = cfg.rol || 'Administrador Comercial';
  document.getElementById('profileAvatar').textContent = (cfg.usuario || 'NA').split(' ').filter(Boolean).slice(0,2).map(w => w[0]).join('').toUpperCase();
  const logoBox = document.getElementById('brandLogoBox');
  logoBox.innerHTML = cfg.logoBase64 ? `<img src="${cfg.logoBase64}" alt="Logo" />` : 'M';
  if (cfg.faviconBase64) document.getElementById('favicon').href = cfg.faviconBase64;
}

/* ======================== MAPAS Y ENRIQUECIMIENTO ======================== */
function getMaps() {
  const prodMap = new Map();
  STATE.productos.forEach(p => prodMap.set(p.producto.toUpperCase().trim(), p));
  const cliMap = new Map();
  STATE.clientes.forEach(c => { if (c.ruc) cliMap.set(c.ruc.trim(), c); });
  const aseMap = new Map();
  STATE.asesores.forEach(a => aseMap.set(a.nombre.toUpperCase().trim(), a));
  return { prodMap, cliMap, aseMap };
}

function enrichRow(v, prodMap, cliMap, tc, fMoneda) {
  const prod = prodMap.get((v.p || '').toUpperCase().trim());
  const cli = cliMap.get(v.r);
  const factor = prod ? Number(prod.factor_unidad) || 1 : 1;
  const montoConsol = (v.pen || 0) + (v.usd || 0) * tc;
  return {
    ...v,
    familia: prod ? prod.familia : 'OTROS',
    presentacion: prod ? prod.presentacion : '',
    unidad_res: prod ? prod.unidad_resultante : 'UND',
    volumen: (v.q || 0) * factor,
    sector: cli ? cli.sector : 'SIN SECTOR',
    ciudad: cli ? cli.ciudad : 'SIN CIUDAD',
    monto: fMoneda === 'USD' ? (v.usd || 0) : montoConsol
  };
}

function getFilteredSales(ignoreYearMonth = false, ignoreAllFilters = false) {
  const { prodMap, cliMap } = getMaps();
  const tc = Number(STATE.config.tipo_cambio_dolar) || 3.4;
  if (ignoreAllFilters) return STATE.ventas.map(v => enrichRow(v, prodMap, cliMap, tc, 'CONSOL'));

  const fAnio = document.getElementById('fAnio').value;
  const fMes = document.getElementById('fMes').value;
  const fAsesor = document.getElementById('fAsesor').value;
  const fFamilia = document.getElementById('fFamilia').value;
  const fSector = document.getElementById('fSector').value;
  const fCiudad = document.getElementById('fCiudad').value;
  const fMoneda = document.getElementById('fMoneda').value;

  return STATE.ventas.filter(v => {
    const prod = prodMap.get((v.p || '').toUpperCase().trim());
    const cli = cliMap.get(v.r);
    const familia = prod ? prod.familia : 'OTROS';
    const sector = cli ? cli.sector : 'SIN SECTOR';
    const ciudad = cli ? cli.ciudad : 'SIN CIUDAD';
    if (!ignoreYearMonth) {
      if (fAnio !== 'ALL' && v.f.slice(0,4) !== fAnio) return false;
      if (fMes !== 'ALL' && v.f.slice(5,7) !== fMes) return false;
    }
    if (fAsesor !== 'ALL' && v.a !== fAsesor) return false;
    if (fFamilia !== 'ALL' && familia !== fFamilia) return false;
    if (fSector !== 'ALL' && sector !== fSector) return false;
    if (fCiudad !== 'ALL' && ciudad !== fCiudad) return false;
    if (fMoneda === 'PEN' && v.m !== 'PEN') return false;
    if (fMoneda === 'USD' && v.m !== 'USD') return false;
    return true;
  }).map(v => enrichRow(v, prodMap, cliMap, tc, fMoneda));
}

/* ======================== FUENTE ÚNICA GLOBAL DE SEMAFORIZACIÓN ======================== */
function calcCicloNormal(sortedUniqueDates) {
  if (sortedUniqueDates.length < 2) return null;
  const diffs = [];
  for (let i = 1; i < sortedUniqueDates.length; i++) {
    diffs.push(daysDiff(sortedUniqueDates[i - 1], sortedUniqueDates[i]));
  }
  const metodo = STATE.config.metodo_ciclo || 'mediana';
  if (metodo === 'promedio') return Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length);
  diffs.sort((a, b) => a - b);
  const mid = Math.floor(diffs.length / 2);
  return diffs.length % 2 !== 0 ? diffs[mid] : Math.round((diffs[mid - 1] + diffs[mid]) / 2);
}

function classifyByDesfase(diasCompra, diasSinCompra, desfase) {
  if (diasCompra <= 1) {
    if (diasSinCompra <= 180) return { key: 'unica', label: 'Compra Única', color: '#9333EA' };
    return { key: 'inactivo', label: 'Inactivo', color: '#6B7280' };
  }
  if (desfase <= 7) return { key: 'normal', label: 'Normal', color: '#16A34A' };
  if (desfase <= 30) return { key: 'riesgoso', label: 'Riesgoso', color: '#EAB308' };
  if (desfase <= 365) return { key: 'critico', label: 'Crítico', color: '#F97316' };
  return { key: 'perdido', label: 'Perdido', color: '#DC2626' };
}

function getGlobalClientHealthMap() {
  const refDate = STATE.config.fecha_referencia || new Date().toISOString().slice(0, 10);
  const { prodMap, cliMap } = getMaps();
  const tc = Number(STATE.config.tipo_cambio_dolar) || 3.4;
  const map = new Map();

  STATE.ventas.forEach(v => {
    const key = v.r || v.c;
    const prod = prodMap.get((v.p || '').toUpperCase().trim());
    const cli = cliMap.get(v.r);
    const familia = prod ? prod.familia : 'OTROS';
    const factor = prod ? Number(prod.factor_unidad) || 1 : 1;
    const montoConsol = (v.pen || 0) + (v.usd || 0) * tc;

    if (!map.has(key)) {
      map.set(key, {
        key, ruc: v.r, nombre: v.c,
        sector: cli ? cli.sector : 'SIN SECTOR',
        ciudad: cli ? cli.ciudad : 'SIN CIUDAD',
        fechasSet: new Set(), facturasSet: new Set(), familiasSet: new Set(),
        monto: 0, volumen: 0,
        primeraFecha: v.f, ultimaFecha: v.f,
        primerAsesor: v.a, ultimoAsesor: v.a
      });
    }
    const o = map.get(key);
    o.fechasSet.add(v.f);
    o.facturasSet.add(v.n);
    o.familiasSet.add(familia);
    o.monto += montoConsol;
    o.volumen += (v.q || 0) * factor;
    if (v.f >= o.ultimaFecha) { o.ultimaFecha = v.f; o.ultimoAsesor = v.a; }
    if (v.f < o.primeraFecha) { o.primeraFecha = v.f; o.primerAsesor = v.a; }
  });

  const out = new Map();
  map.forEach((o, key) => {
    const sortedDates = Array.from(o.fechasSet).sort();
    const diasCompra = sortedDates.length;
    const numFacturas = o.facturasSet.size;
    const diasSinCompra = daysDiff(o.ultimaFecha, refDate);
    const cicloNormal = calcCicloNormal(sortedDates);
    const desfase = cicloNormal !== null ? (diasSinCompra - cicloNormal) : null;
    const sem = classifyByDesfase(diasCompra, diasSinCompra, desfase ?? 0);
    const ticketProm = numFacturas > 0 ? o.monto / numFacturas : 0;
    const proxFechaEst = cicloNormal !== null ? addDaysStr(o.ultimaFecha, cicloNormal) : null;
    out.set(key, {
      ...o, diasCompra, numFacturas, diasSinCompra, cicloNormal, desfase, sem, ticketProm, proxFechaEst
    });
  });
  return out;
}

/* ======================== FILTROS & EVENTOS ======================== */
function populateFilterDropdowns() {
  const years = [...new Set(STATE.ventas.map(v => v.f.slice(0, 4)))].sort().reverse();
  const selAnio = document.getElementById('fAnio');
  const prevAnio = selAnio.value;
  selAnio.innerHTML = `<option value="ALL">Todos los años</option>` + years.map(y => `<option value="${y}">${y}</option>`).join('');
  if (years.includes(prevAnio)) selAnio.value = prevAnio;
  else if (years.includes('2026')) selAnio.value = '2026';

  const allAsesores = [...new Set([...STATE.asesores.map(a => a.nombre), ...STATE.ventas.map(v => v.a)])].sort();
  const aseOptions = `<option value="ALL">Todos los asesores</option>` + allAsesores.map(a => `<option value="${a}">${formatAsesorLabel(a, false)}</option>`).join('');
  document.getElementById('fAsesor').innerHTML = aseOptions;
  document.getElementById('cfAsesor').innerHTML = aseOptions;

  const familias = [...new Set(STATE.productos.map(p => p.familia).filter(Boolean))].sort();
  document.getElementById('fFamilia').innerHTML = `<option value="ALL">Todas</option>` + familias.map(f => `<option value="${f}">${f}</option>`).join('');
  document.getElementById('wFixFam').innerHTML = `<option value="ALL">Sin filtro fijo</option>` + familias.map(f => `<option value="${f}">${f}</option>`).join('');

  const sectores = [...new Set(STATE.sectores)].sort();
  document.getElementById('fSector').innerHTML = `<option value="ALL">Todos</option>` + sectores.map(s => `<option value="${s}">${s}</option>`).join('');

  const ciudades = [...new Set(STATE.ciudades)].sort();
  document.getElementById('fCiudad').innerHTML = `<option value="ALL">Todas</option>` + ciudades.map(c => `<option value="${c}">${c}</option>`).join('');
}

function resetFilters() {
  ['fAnio', 'fMes', 'fAsesor', 'fFamilia', 'fSector', 'fCiudad'].forEach(id => document.getElementById(id).value = 'ALL');
  document.getElementById('fMoneda').value = 'CONSOL';
  renderAll();
}

function bindEvents() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.panel));
  });

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const parent = btn.closest('section.panel');
      parent.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      parent.querySelectorAll('.subpanel').forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.sub).classList.add('active');
    });
  });

  ['fAnio', 'fMes', 'fAsesor', 'fFamilia', 'fSector', 'fCiudad', 'fMoneda'].forEach(id => {
    document.getElementById(id).addEventListener('change', renderAll);
  });
  document.getElementById('searchResDetalle').addEventListener('input', renderResumenDetalle);
  document.getElementById('cfAsesor').addEventListener('change', renderCartera);
  document.getElementById('cfEstado').addEventListener('change', renderCartera);
  document.getElementById('searchSemaforo').addEventListener('input', renderCartera);
  document.getElementById('searchMProd').addEventListener('input', renderMaestros);
  document.getElementById('searchMCli').addEventListener('input', renderMaestros);

  document.getElementById('excelInput').addEventListener('change', handleExcelUpload);
  document.getElementById('jsonRestoreInput').addEventListener('change', handleJsonRestore);
  document.getElementById('cfgLogo').addEventListener('change', (e) => handleImageUpload(e, 'logoBase64'));
  document.getElementById('cfgFavicon').addEventListener('change', (e) => handleImageUpload(e, 'faviconBase64'));
}

function navigateTo(panel) {
  CURRENT_PANEL = panel;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.panel === panel));
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.getElementById('panel-' + panel).classList.add('active');
  const activeBtn = document.querySelector(`.nav-btn[data-panel="${panel}"]`);
  if (activeBtn) document.getElementById('pageTitle').textContent = activeBtn.textContent.replace(/^[^\s]+\s/, '');
  document.getElementById('filtersBar').classList.toggle('hidden', panel === 'cartera' || panel === 'maestros' || panel === 'config');
  toggleSidebar(false);
  renderAll();
}

function jumpToCarteraEstado(estadoKey) {
  document.getElementById('cfAsesor').value = 'ALL';
  document.getElementById('cfEstado').value = estadoKey || 'ALL';
  navigateTo('cartera');
  const semTab = document.querySelector('#panel-cartera .tab-btn[data-sub="cartera-semaforo"]');
  if (semTab) semTab.click();
}

function renderAll() {
  if (CURRENT_PANEL === 'resumen') renderResumen();
  if (CURRENT_PANEL === 'cartera') renderCartera();
  if (CURRENT_PANEL === 'asesores') renderAsesores();
  if (CURRENT_PANEL === 'bi') renderBI();
  if (CURRENT_PANEL === 'proyecciones') renderProyecciones();
  if (CURRENT_PANEL === 'maestros') renderMaestros();
  if (CURRENT_PANEL === 'custom') renderCustomWidgets();
  if (CURRENT_PANEL === 'config') renderConfigPanel();
}

/* ======================== PANEL 1: RESUMEN EJECUTIVO ======================== */
function renderResumen() {
  const rows = getFilteredSales();
  const healthMap = getGlobalClientHealthMap();
  const totalMonto = rows.reduce((s, r) => s + r.monto, 0);
  const totalVol = rows.reduce((s, r) => s + r.volumen, 0);
  const facturasSet = new Set(rows.map(r => r.n));
  const cliKeys = [...new Set(rows.map(r => r.r || r.c))];
  const cliGlobalList = cliKeys.map(k => healthMap.get(k)).filter(Boolean);
  const ticketProm = facturasSet.size ? totalMonto / facturasSet.size : 0;

  const fAnio = document.getElementById('fAnio').value;
  const fMesYoy = document.getElementById('fMes').value;
  let yoyHtml = `<span class="delta flat">Sin filtro de año</span>`;
  const allNoDate = getFilteredSales(true);
  if (fAnio !== 'ALL') {
    const prevYear = String(Number(fAnio) - 1);
    const refMD = (STATE.config.fecha_referencia || new Date().toISOString().slice(0, 10)).slice(5, 10);
    let prevRows = [];
    let labelVs = prevYear;
    if (fMesYoy !== 'ALL') {
      prevRows = allNoDate.filter(r => r.f.startsWith(`${prevYear}-${fMesYoy}`));
      labelVs = `${prevYear}-${fMesYoy}`;
    } else {
      const cutoff = `${prevYear}-${refMD}`;
      prevRows = allNoDate.filter(r => r.f.startsWith(prevYear) && r.f <= cutoff);
      labelVs = `${prevYear} YTD`;
    }
    const prevMonto = prevRows.reduce((s, r) => s + r.monto, 0);
    if (prevMonto > 0) {
      const pct = ((totalMonto - prevMonto) / prevMonto) * 100;
      yoyHtml = `<span class="delta ${pct >= 0 ? 'up' : 'down'}">${pct >= 0 ? '▲' : '▼'} ${fmtPct(Math.abs(pct))} vs ${labelVs}</span>`;
    } else {
      yoyHtml = `<span class="delta flat">Sin base ${labelVs}</span>`;
    }
  }
  const saludables = cliGlobalList.filter(c => c.sem.key === 'normal').length;
  const saludPct = cliGlobalList.length ? (saludables / cliGlobalList.length) * 100 : 0;

  document.getElementById('resumenKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Venta Total (${getCurrSym()})</div><div class="kpi-value">${fmtM(totalMonto)}</div><div class="kpi-meta">${yoyHtml}</div></div>
    <div class="kpi-card"><div class="kpi-label">Volumen Equivalente</div><div class="kpi-value">${fmtN(totalVol)}</div><div class="kpi-meta">LT / GL / KG / UND equiv.</div></div>
    <div class="kpi-card"><div class="kpi-label">Facturas Únicas</div><div class="kpi-value">${fmtN(facturasSet.size)}</div><div class="kpi-meta">Ticket prom: ${fmtM(ticketProm)}</div></div>
    <div class="kpi-card"><div class="kpi-label">Clientes Atendidos</div><div class="kpi-value">${cliGlobalList.length}</div><div class="kpi-meta">Salud global (Verde): ${fmtPct(saludPct)}</div></div>
  `;

  // YoY
  const months = ['01','02','03','04','05','06','07','08','09','10','11','12'];
  const monthLabels = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const currY = fAnio !== 'ALL' ? fAnio : '2026';
  const prevY = String(Number(currY) - 1);
  destroyChart('chartYoY');
  CHARTS['chartYoY'] = new Chart(document.getElementById('chartYoY'), {
    type: 'bar',
    data: {
      labels: monthLabels,
      datasets: [
        { label: currY, data: months.map(m => allNoDate.filter(r => r.f.startsWith(`${currY}-${m}`)).reduce((s, r) => s + r.monto, 0)), backgroundColor: '#F97316', borderRadius: 6 },
        { label: prevY, data: months.map(m => allNoDate.filter(r => r.f.startsWith(`${prevY}-${m}`)).reduce((s, r) => s + r.monto, 0)), backgroundColor: '#CBD5E1', borderRadius: 6 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'top' }, tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtM(ctx.parsed.y)}` } } },
      onClick: (evt, els) => {
        if (!els.length) return;
        const mIdx = els[0].index;
        const dsIdx = els[0].datasetIndex;
        const yr = dsIdx === 0 ? currY : prevY;
        const m = months[mIdx];
        const drillRows = allNoDate.filter(r => r.f.startsWith(`${yr}-${m}`));
        openDrilldownModal(`Ventas ${monthLabels[mIdx]} ${yr}`, `Comparativo interanual · ${drillRows.length} registros`, drillRows);
      }
    }
  });

  // Participación por Sector (S/ y %)
  const secMap = {};
  rows.forEach(r => { secMap[r.sector] = (secMap[r.sector] || 0) + r.monto; });
  const secKeys = Object.keys(secMap).sort((a,b) => secMap[b] - secMap[a]);
  const secVals = secKeys.map(k => secMap[k]);
  const secTotal = secVals.reduce((a,b) => a + b, 0) || 1;
  destroyChart('chartSector');
  CHARTS['chartSector'] = new Chart(document.getElementById('chartSector'), {
    type: 'doughnut',
    data: {
      labels: secKeys.map(k => `${k}: ${fmtM(secMap[k])} (${fmtPct((secMap[k]/secTotal)*100)})`),
      datasets: [{ data: secVals, backgroundColor: ['#F97316','#0F172A','#FB923C','#64748B','#FDBA74','#94A3B8'] }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'right', labels: { font: { size: 11 } } } },
      onClick: (evt, els) => {
        if (!els.length) return;
        const sec = secKeys[els[0].index];
        openDrilldownModal(`Sector: ${sec}`, `Operaciones filtradas`, rows.filter(r => r.sector === sec));
      }
    }
  });

  // Volumen Familia
  const famMap = {};
  rows.forEach(r => { famMap[r.familia] = (famMap[r.familia] || 0) + r.volumen; });
  destroyChart('chartFamiliaVol');
  CHARTS['chartFamiliaVol'] = new Chart(document.getElementById('chartFamiliaVol'), {
    type: 'bar',
    data: { labels: Object.keys(famMap), datasets: [{ label: 'Volumen Equiv.', data: Object.values(famMap), backgroundColor: '#EA580C', borderRadius: 6 }] },
    options: {
      responsive: true, maintainAspectRatio: false, indexAxis: 'y',
      plugins: { legend: { display: false } },
      onClick: (evt, els) => {
        if (!els.length) return;
        const fam = Object.keys(famMap)[els[0].index];
        openDrilldownModal(`Familia: ${fam}`, `Volumen equivalente y detalle`, rows.filter(r => r.familia === fam));
      }
    }
  });

  // Cuotas y Participación (incluye asesores inactivos con ventas en el periodo)
  const fMes = document.getElementById('fMes').value;
  const periodo = (fAnio !== 'ALL' && fMes !== 'ALL') ? `${fAnio}-${fMes}` : (fAnio !== 'ALL' ? fAnio : (STATE.config.fecha_referencia || '2026-12').slice(0, 7));
  document.getElementById('cuotaPeriodoLabel').textContent = `Periodo: ${periodo} · Incluye asesores inactivos con participación`;

  const cuotasHist = STATE.config.cuotas_historicas || {};
  const asesoresEnPeriodo = [...new Set([...STATE.asesores.map(a => a.nombre), ...rows.map(r => r.a)])];

  const boxHtml = asesoresEnPeriodo.map(nombre => {
    const active = isAsesorActive(nombre);
    const ventaA = rows.filter(r => r.a === nombre).reduce((s, r) => s + r.monto, 0);
    if (!active && ventaA <= 0) return '';

    // Calcular cuota del periodo (mes exacto o suma del año)
    let meta = 0;
    if (fAnio !== 'ALL' && fMes !== 'ALL') {
      meta = Number((cuotasHist[periodo] && cuotasHist[periodo][nombre]) || 0);
    } else if (fAnio !== 'ALL') {
      Object.keys(cuotasHist).filter(k => k.startsWith(fAnio)).forEach(k => { meta += Number(cuotasHist[k][nombre] || 0); });
    } else {
      meta = Number((cuotasHist[periodo] && cuotasHist[periodo][nombre]) || 0);
    }
    if (active && meta === 0) {
      const aObj = STATE.asesores.find(a => a.nombre === nombre);
      meta = Number(aObj ? aObj.cuota_mensual : 0);
    }

    if (!meta) {
      return `<div style="margin-bottom:12px;padding:8px 10px;background:#F8FAFC;border-radius:8px;border:1px solid var(--border);">
        <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:600;">
          <span>${formatAsesorLabel(nombre, true)}</span>
          <span>${fmtS(ventaA)} <span style="color:var(--text-muted);font-weight:500;">(Sin cuota asignada)</span></span>
        </div>
      </div>`;
    }
    const pct = (ventaA / meta) * 100;
    return `<div style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:600;margin-bottom:4px;">
        <span>${formatAsesorLabel(nombre, true)}</span>
        <span>${fmtS(ventaA)} / ${fmtS(meta)} (${fmtPct(pct)})</span>
      </div>
      <div class="progress"><div class="progress-bar" style="width:${Math.min(100, pct)}%;background:${active?'var(--primary)':'#64748B'}"></div></div>
    </div>`;
  }).join('');
  document.getElementById('resumenCuotasBox').innerHTML = boxHtml || `<p style="color:var(--text-muted);font-size:12.5px;">Sin datos en el periodo.</p>`;

  renderResumenDetalle();
}

function renderResumenDetalle() {
  const rows = getFilteredSales().sort((a,b) => b.f.localeCompare(a.f));
  const q = (document.getElementById('searchResDetalle').value || '').toLowerCase();
  const list = q ? rows.filter(r => r.c.toLowerCase().includes(q) || r.n.toLowerCase().includes(q) || r.p.toLowerCase().includes(q)) : rows;
  const thRM = document.getElementById('thResMonto'); if (thRM) thRM.childNodes[0].textContent = `Monto (${getCurrSym()}) `;
  document.getElementById('resDetalleCount').textContent = list.length;
  document.getElementById('tbodyResDetalle').innerHTML = list.slice(0, 200).map(r => `
    <tr>
      <td>${r.f}</td><td class="font-mono">${r.n}</td><td>${r.c}</td><td>${formatAsesorLabel(r.a, true)}</td>
      <td>${r.familia}</td><td>${r.p}</td><td class="text-right">${fmtN(r.q)}</td>
      <td class="text-right">${fmtN(r.volumen)} ${r.unidad_res}</td><td>${r.cp}</td><td>${r.m}</td>
      <td class="text-right font-mono">${fmtM(r.monto)}</td>
    </tr>
  `).join('');
}

/* ======================== PANEL 2: CARTERA Y SEMAFORIZACIÓN ======================== */
function getCarteraFilteredClients() {
  const healthArr = Array.from(getGlobalClientHealthMap().values()).sort((a,b) => b.monto - a.monto);
  const fA = document.getElementById('cfAsesor').value;
  const fE = document.getElementById('cfEstado').value;
  return healthArr.filter(c => (fA === 'ALL' || c.ultimoAsesor === fA) && (fE === 'ALL' || c.sem.key === fE));
}

function renderCartera() {
  const { aseMap } = getMaps();
  const baseAsesor = document.getElementById('cfAsesor').value;
  const clientesAsesor = Array.from(getGlobalClientHealthMap().values())
    .sort((a,b) => b.monto - a.monto)
    .filter(c => baseAsesor === 'ALL' || c.ultimoAsesor === baseAsesor);
  const fE = document.getElementById('cfEstado').value;

  document.getElementById('semMethodLabel').textContent = `Facturas del mismo día = 1 compra · Cálculo: ${(STATE.config.metodo_ciclo || 'mediana').toUpperCase()} (Cartera Global)`;

  // Pills
  const counts = { ALL: clientesAsesor.length, normal: 0, riesgoso: 0, critico: 0, perdido: 0, unica: 0, inactivo: 0 };
  clientesAsesor.forEach(c => counts[c.sem.key] = (counts[c.sem.key] || 0) + 1);
  const pillDefs = [
    { key: 'ALL', label: 'Todos', color: '#0F172A' },
    { key: 'normal', label: 'Normal', color: '#16A34A' },
    { key: 'riesgoso', label: 'Riesgoso', color: '#EAB308' },
    { key: 'critico', label: 'Crítico', color: '#F97316' },
    { key: 'perdido', label: 'Perdido', color: '#DC2626' },
    { key: 'unica', label: 'Compra Única', color: '#9333EA' },
    { key: 'inactivo', label: 'Inactivo', color: '#6B7280' }
  ];
  document.getElementById('semaforoPills').innerHTML = pillDefs.map(p => {
    const pct = clientesAsesor.length ? ((counts[p.key] || 0) / clientesAsesor.length) * 100 : 0;
    return `<div class="sem-pill ${fE === p.key ? 'active' : ''}" style="border-left-color:${p.color}" onclick="document.getElementById('cfEstado').value='${p.key}';renderCartera();">
      <div class="sem-name">${p.label}</div><div class="sem-count">${counts[p.key] || 0}</div><div class="sem-pct">${fmtPct(pct)}</div>
    </div>`;
  }).join('');

  // Tab 2: Semáforo
  const q2 = (document.getElementById('searchSemaforo').value || '').toLowerCase();
  const list2 = clientesAsesor.filter(c => (fE === 'ALL' || c.sem.key === fE) && (!q2 || c.nombre.toLowerCase().includes(q2) || c.ultimoAsesor.toLowerCase().includes(q2)));
  document.getElementById('tbodySemaforo').innerHTML = list2.slice(0, 350).map(c => {
    const aseObj = aseMap.get(c.ultimoAsesor.toUpperCase());
    const phone = aseObj ? aseObj.celular : '';
    const cicloTxt = c.cicloNormal !== null ? `${c.cicloNormal} d` : 'Sin ciclo';
    const desfTxt = c.desfase === null ? 'N/A' : (c.desfase > 0 ? `+${c.desfase} d` : `${c.desfase} d`);
    const msg = encodeURIComponent(`Hola ${c.ultimoAsesor}, alerta de cartera de Industrias Mischen SAC:\n• Cliente: ${c.nombre} (${c.ruc})\n• Estado Semáforo: ${c.sem.label.toUpperCase()}\n• Ciclo habitual: ${cicloTxt}\n• Última compra: ${c.ultimaFecha} (hace ${c.diasSinCompra} días)\n• Desfase: ${desfTxt}\nPor favor realizar seguimiento comercial.`);
    const waHref = phone ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/?text=${msg}`;
    const desfHtml = c.desfase === null ? '—' : (c.desfase > 0 ? `<strong style="color:#DC2626">+${c.desfase} d</strong>` : `<span style="color:#16A34A">${c.desfase} d</span>`);
    return `<tr class="clickable" onclick="openClientModal('${c.ruc || c.nombre.replace(/'/g,"")}')">
      <td><span class="badge" style="background:${c.sem.color}">${c.sem.label}</span></td>
      <td><strong>${c.nombre}</strong></td>
      <td>${formatAsesorLabel(c.ultimoAsesor, true)}</td>
      <td class="text-right">${c.diasCompra}</td>
      <td class="text-right">${cicloTxt}</td>
      <td class="text-right">${c.diasSinCompra} d</td>
      <td class="text-right">${desfHtml}</td>
      <td>${c.ultimaFecha}</td>
      <td onclick="event.stopPropagation()"><a href="${waHref}" target="_blank" class="btn btn-wa btn-sm">💬 WA</a></td>
    </tr>`;
  }).join('');
}

function sendBulkWhatsAppAlert() {
  const { aseMap } = getMaps();
  const fA = document.getElementById('cfAsesor').value;
  const fE = document.getElementById('cfEstado').value;
  const list = getCarteraFilteredClients();
  if (!list.length) { showToast('No hay clientes en el filtro actual'); return; }

  const headerAsesor = fA !== 'ALL' ? fA : 'Equipo Comercial';
  const estadoTxt = fE !== 'ALL' ? fE.toUpperCase() : 'TODOS';
  const maxLines = 25;
  const lines = list.slice(0, maxLines).map((c, i) => {
    const desf = c.desfase === null ? `${c.diasSinCompra}d sin compra` : `desfase ${c.desfase > 0 ? '+' : ''}${c.desfase}d`;
    return `${i+1}. ${c.nombre} [${c.sem.label.toUpperCase()}] — ${desf} (últ: ${c.ultimaFecha})`;
  });
  if (list.length > maxLines) lines.push(`... y ${list.length - maxLines} clientes más.`);
  const fullMsg = `Hola ${headerAsesor}, resumen de alertas de cartera (${estadoTxt}) — Industrias Mischen SAC:\n\n${lines.join('\n')}\n\nPor favor priorizar seguimiento.`;

  const aseObj = fA !== 'ALL' ? aseMap.get(fA.toUpperCase()) : null;
  const phone = aseObj ? aseObj.celular : '';
  if (navigator.clipboard) navigator.clipboard.writeText(fullMsg).catch(()=>{});
  const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(fullMsg)}` : `https://wa.me/?text=${encodeURIComponent(fullMsg)}`;
  window.open(url, '_blank');
  showToast(`Alerta preparada para ${list.length} clientes (copiada al portapapeles)`);
}

function openClientModal(rucOrName) {
  const { aseMap } = getMaps();
  const healthMap = getGlobalClientHealthMap();
  const hist = STATE.ventas.filter(v => v.r === rucOrName || v.c === rucOrName).sort((a,b) => b.f.localeCompare(a.f));
  if (!hist.length) return;
  const h = healthMap.get(rucOrName) || healthMap.get(hist[0].r) || healthMap.get(hist[0].c);
  const ase = h ? h.ultimoAsesor : hist[0].a;
  const aseObj = aseMap.get(ase.toUpperCase());

  const { cliMap } = getMaps();
  const cliInfo = cliMap.get(hist[0].r) || STATE.clientes.find(c => (c.razon_social || '').toUpperCase().trim() === (hist[0].c || '').toUpperCase().trim()) || {};
  document.getElementById('cmTitle').textContent = hist[0].c;
  document.getElementById('cmSub').innerHTML = `RUC/DNI: ${hist[0].r} · Último asesor: ${formatAsesorLabel(ase, true)}`;
  const cBox = document.getElementById('cmContactBox');
  if (cBox) {
    cBox.innerHTML = `
      <div class="cc-item"><strong>Contacto</strong>${cliInfo.contacto || 'No registrado'}</div>
      <div class="cc-item"><strong>Celular / Teléfono</strong>${cliInfo.celular ? `<a href="tel:${cliInfo.celular}" style="color:var(--primary-dark);font-weight:700;text-decoration:none;">${cliInfo.celular}</a>` : 'No registrado'}</div>
      <div class="cc-item"><strong>Sector</strong>${cliInfo.sector || (h ? h.sector : 'SIN SECTOR')}</div>
      <div class="cc-item"><strong>Ciudad</strong>${cliInfo.ciudad || (h ? h.ciudad : 'SIN CIUDAD')}</div>
      <div class="cc-item"><strong>Línea de Crédito</strong>${cliInfo.linea_credito ? fmtS(cliInfo.linea_credito) : 'S/ 0.00'}</div>
      <div class="cc-item" style="grid-column:1/-1;"><strong>Dirección</strong>${cliInfo.direccion || 'No registrada'}</div>
      ${cliInfo.observaciones ? `<div class="cc-item" style="grid-column:1/-1;"><strong>Observaciones</strong>${cliInfo.observaciones}</div>` : ''}
    `;
  }
  document.getElementById('cmKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Estado Global</div><div class="kpi-value" style="font-size:18px;color:${h.sem.color}">${h.sem.label}</div><div class="kpi-meta">${h.cicloNormal !== null ? `Ciclo: ${h.cicloNormal}d · Desfase: ${h.desfase > 0 ? '+' : ''}${h.desfase}d` : `Hace ${h.diasSinCompra} días`}</div></div>
    <div class="kpi-card"><div class="kpi-label">Operaciones (Días)</div><div class="kpi-value" style="font-size:20px">${h.diasCompra}</div><div class="kpi-meta">${h.numFacturas} facturas totales</div></div>
    <div class="kpi-card"><div class="kpi-label">Histórico Total</div><div class="kpi-value" style="font-size:20px">${fmtS(h.monto)}</div><div class="kpi-meta">Última: ${h.ultimaFecha}</div></div>
  `;
  document.getElementById('cmTbody').innerHTML = hist.map(r => `
    <tr><td>${r.f}</td><td class="font-mono">${r.n}</td><td>${formatAsesorLabel(r.a, true)}</td><td>${r.p}</td><td class="text-right">${r.q}</td><td>${r.cp}</td><td>${r.m}</td><td class="text-right font-mono">${r.m === 'USD' ? '$ ' + r.usd.toFixed(2) : fmtS(r.pen)}</td></tr>
  `).join('');

  const msg = encodeURIComponent(`Hola ${ase}, seguimiento de cliente ${hist[0].c} (${hist[0].r}) — Estado: ${h.sem.label}, ciclo: ${h.cicloNormal ?? 'N/A'}d, última compra hace ${h.diasSinCompra}d.`);
  document.getElementById('cmWaBtn').href = (aseObj && aseObj.celular) ? `https://wa.me/${aseObj.celular}?text=${msg}` : `https://wa.me/?text=${msg}`;
  openModal('clientModal');
}

/* ======================== PANEL 3: ASESORES (6 KPIs GLOBALES) ======================== */
function renderAsesores() {
  const allRows = getFilteredSales(false);
  const healthMap = getGlobalClientHealthMap();
  const asesores = [...new Set(allRows.map(r => r.a))].sort();
  const fAsesorGlobal = document.getElementById('fAsesor').value;
  const activeAsesor = fAsesorGlobal !== 'ALL' ? fAsesorGlobal : 'ALL';
  const aRows = activeAsesor === 'ALL' ? allRows : allRows.filter(r => r.a === activeAsesor);
  const mixSub = document.getElementById('asesorMixSubtitle');
  if (mixSub) mixSub.textContent = activeAsesor === 'ALL' ? 'Consolidado del equipo · Volumen equivalente por SKU' : `Asesor: ${formatAsesorLabel(activeAsesor, false)} · Volumen equivalente por SKU`;
  const aMonto = aRows.reduce((s, r) => s + r.monto, 0);
  const aVol = aRows.reduce((s, r) => s + r.volumen, 0);
  const aCliKeys = [...new Set(aRows.map(r => r.r || r.c))];
  const aCliGlobal = aCliKeys.map(k => healthMap.get(k)).filter(Boolean);

  // Tasa de recompra histórica global (cliente con >=2 días distintos en TODO su histórico)
  const conRecompra = aCliGlobal.filter(c => c.diasCompra >= 2).length;
  const tasaRecompra = aCliGlobal.length ? (conRecompra / aCliGlobal.length) * 100 : 0;

  // Clientes nuevos capturados en el periodo (primeraFecha global cae dentro del periodo filtrado)
  const fAnio = document.getElementById('fAnio').value;
  const fMes = document.getElementById('fMes').value;
  const clientesNuevos = aCliGlobal.filter(c => {
    if (fAnio !== 'ALL' && c.primeraFecha.slice(0,4) !== fAnio) return false;
    if (fMes !== 'ALL' && c.primeraFecha.slice(5,7) !== fMes) return false;
    return true;
  }).length;

  // Avance de cuota (individual o consolidado si es ALL)
  const cuotasHist = STATE.config.cuotas_historicas || {};
  const periodo = (fAnio !== 'ALL' && fMes !== 'ALL') ? `${fAnio}-${fMes}` : (fAnio !== 'ALL' ? fAnio : (STATE.config.fecha_referencia || '2026-12').slice(0,7));
  let meta = 0;
  const targets = activeAsesor === 'ALL' ? STATE.asesores.map(a => a.nombre) : [activeAsesor];
  targets.forEach(tName => {
    let mInd = 0;
    if (fAnio !== 'ALL' && fMes !== 'ALL') mInd = Number((cuotasHist[periodo] && cuotasHist[periodo][tName]) || 0);
    else if (fAnio !== 'ALL') Object.keys(cuotasHist).filter(k => k.startsWith(fAnio)).forEach(k => { mInd += Number(cuotasHist[k][tName] || 0); });
    if (isAsesorActive(tName) && mInd === 0) {
      const aObj = STATE.asesores.find(a => a.nombre === tName);
      mInd = Number(aObj ? aObj.cuota_mensual : 0);
    }
    meta += mInd;
  });
  const avancePct = meta > 0 ? (aMonto / meta) * 100 : 0;

  document.getElementById('asesorKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Venta Asesor</div><div class="kpi-value">${fmtS(aMonto)}</div><div class="kpi-meta">${new Set(aRows.map(r=>r.n)).size} facturas</div></div>
    <div class="kpi-card"><div class="kpi-label">Avance de Cuota</div><div class="kpi-value">${meta > 0 ? fmtPct(avancePct) : '—'}</div><div class="kpi-meta">${meta > 0 ? `Meta: ${fmtS(meta)}` : 'Sin cuota asignada'}</div>${meta > 0 ? `<div class="progress" style="margin-top:6px;"><div class="progress-bar" style="width:${Math.min(100,avancePct)}%"></div></div>` : ''}</div>
    <div class="kpi-card"><div class="kpi-label">Volumen Equiv.</div><div class="kpi-value">${fmtN(aVol)}</div><div class="kpi-meta">Unidades resultantes</div></div>
    <div class="kpi-card"><div class="kpi-label">Clientes Atendidos</div><div class="kpi-value">${aCliGlobal.length}</div><div class="kpi-meta">En ciclo (Verde): ${aCliGlobal.filter(c=>c.sem.key==='normal').length}</div></div>
    <div class="kpi-card"><div class="kpi-label">Tasa Recompra (Global)</div><div class="kpi-value">${fmtPct(tasaRecompra)}</div><div class="kpi-meta">${conRecompra} clientes recurrentes</div></div>
    <div class="kpi-card"><div class="kpi-label">Clientes Nuevos</div><div class="kpi-value" style="color:var(--primary-dark)">${clientesNuevos}</div><div class="kpi-meta">1ra compra en el periodo</div></div>
  `;

  // Comparativo Ventas
  const vMap = {};
  allRows.forEach(r => { vMap[r.a] = (vMap[r.a] || 0) + r.monto; });
  const vKeys = Object.keys(vMap);
  destroyChart('chartAsesorVentas');
  CHARTS['chartAsesorVentas'] = new Chart(document.getElementById('chartAsesorVentas'), {
    type: 'bar',
    data: { labels: vKeys.map(a => formatAsesorLabel(a, false)), datasets: [{ label: `Ventas (${getCurrSym()})`, data: vKeys.map(k => vMap[k]), backgroundColor: '#F97316', borderRadius: 6 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => fmtM(ctx.parsed.y) } } },
      onClick: (evt, els) => {
        if (!els.length) return;
        const aName = vKeys[els[0].index];
        openDrilldownModal(`Asesor: ${formatAsesorLabel(aName, false)}`, `Ventas en el periodo filtrado`, allRows.filter(r => r.a === aName));
      }
    }
  });

  // Salud por asesor (Semáforo GLOBAL de clientes atendidos en el periodo)
  const states = [
    { key: 'normal', label: 'Normal', color: '#16A34A' },
    { key: 'riesgoso', label: 'Riesgoso', color: '#EAB308' },
    { key: 'critico', label: 'Crítico', color: '#F97316' },
    { key: 'perdido', label: 'Perdido', color: '#DC2626' },
    { key: 'unica', label: 'Única', color: '#9333EA' },
    { key: 'inactivo', label: 'Inactivo', color: '#6B7280' }
  ];
  const byAsesor = {};
  asesores.forEach(a => {
    const keys = [...new Set(allRows.filter(r => r.a === a).map(r => r.r || r.c))];
    byAsesor[a] = keys.map(k => healthMap.get(k)).filter(Boolean);
  });
  destroyChart('chartAsesorSalud');
  CHARTS['chartAsesorSalud'] = new Chart(document.getElementById('chartAsesorSalud'), {
    type: 'bar',
    data: {
      labels: asesores.map(a => formatAsesorLabel(a, false)),
      datasets: states.map(st => ({ label: st.label, backgroundColor: st.color, data: asesores.map(a => byAsesor[a].filter(c => c.sem.key === st.key).length) }))
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true } } }
  });

  // Mix por familia y producto
  const mix = {};
  aRows.forEach(r => {
    const k = `${r.familia}||${r.p}||${r.unidad_res}`;
    if (!mix[k]) mix[k] = { familia: r.familia, p: r.p, u: r.unidad_res, q: 0, v: 0, f: new Set() };
    mix[k].q += r.q; mix[k].v += r.volumen; mix[k].f.add(r.n);
  });
  document.getElementById('tbodyAsesorMix').innerHTML = Object.values(mix).sort((a,b) => b.v - a.v)
    .map(m => `<tr><td>${m.familia}</td><td>${m.p}</td><td class="text-right">${fmtN(m.q)}</td><td class="text-right"><strong>${fmtN(m.v)}</strong></td><td>${m.u}</td><td class="text-right">${m.f.size}</td></tr>`).join('');

  // Gráfico de Dona agrupado solo por Familia
  const famMontoMap = {};
  aRows.forEach(r => { famMontoMap[r.familia] = (famMontoMap[r.familia] || 0) + r.monto; });
  const famKeys = Object.keys(famMontoMap).sort((a, b) => famMontoMap[b] - famMontoMap[a]);
  const famVals = famKeys.map(k => famMontoMap[k]);
  const famTotal = famVals.reduce((a, b) => a + b, 0) || 1;
  destroyChart('chartAsesorFamiliaDona');
  CHARTS['chartAsesorFamiliaDona'] = new Chart(document.getElementById('chartAsesorFamiliaDona'), {
    type: 'doughnut',
    data: {
      labels: famKeys.map(k => `${k}: ${fmtM(famMontoMap[k])} (${fmtPct((famMontoMap[k] / famTotal) * 100)})`),
      datasets: [{ data: famVals, backgroundColor: ['#F97316', '#0F172A', '#FB923C', '#16A34A', '#64748B', '#FDBA74', '#94A3B8'] }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'right', labels: { font: { size: 11 } } } },
      onClick: (evt, els) => {
        if (!els.length) return;
        const fam = famKeys[els[0].index];
        openDrilldownModal(`Familia: ${fam}`, activeAsesor === 'ALL' ? 'Consolidado del equipo' : `Asesor: ${formatAsesorLabel(activeAsesor, false)}`, aRows.filter(r => r.familia === fam));
      }
    }
  });
}

/* ======================== PANEL 4: BI & SEGMENTACIÓN (MEJORADO) ======================== */
function renderBI() {
  const rows = getFilteredSales();
  const healthMap = getGlobalClientHealthMap();
  const periodMontoMap = {};
  rows.forEach(r => { const k = r.r || r.c; periodMontoMap[k] = (periodMontoMap[k] || 0) + r.monto; });

  const clientes = Object.keys(periodMontoMap).map(k => {
    const h = healthMap.get(k);
    if (!h) return null;
    return { ...h, montoPeriodo: periodMontoMap[k] };
  }).filter(Boolean).sort((a,b) => b.montoPeriodo - a.montoPeriodo);

  const totalMonto = clientes.reduce((s, c) => s + c.montoPeriodo, 0) || 1;
  let acc = 0;
  clientes.forEach(c => {
    acc += c.montoPeriodo;
    const pct = (acc / totalMonto) * 100;
    c.abc = pct <= 80 ? 'A' : (pct <= 95 ? 'B' : 'C');
    if (c.diasCompra >= 5 && c.sem.key === 'normal') c.rfm = 'Campeón';
    else if (c.diasCompra >= 3 && (c.sem.key === 'normal' || c.sem.key === 'riesgoso')) c.rfm = 'Leal';
    else if (c.abc === 'A' && (c.sem.key === 'critico' || c.sem.key === 'riesgoso')) c.rfm = 'Alto Valor en Riesgo';
    else if (c.sem.key === 'unica') c.rfm = 'Nuevo / Única';
    else if (c.sem.key === 'perdido' || c.sem.key === 'inactivo') c.rfm = 'Dormido / Perdido';
    else c.rfm = 'Regular';
  });

  // Insights Automáticos
  const claseA = clientes.filter(c => c.abc === 'A');
  const claseAPct = clientes.length ? (claseA.length / clientes.length) * 100 : 0;
  const riesgoA = clientes.filter(c => c.rfm === 'Alto Valor en Riesgo');
  const riesgoMonto = riesgoA.reduce((s, c) => s + c.montoPeriodo, 0);
  const crossGap = claseA.filter(c => c.familiasSet.has('UREA AUTOMOTRIZ') && !c.familiasSet.has('REFRIGERANTE') && !c.familiasSet.has('ACEITE'));

  document.getElementById('biInsightsBar').innerHTML = `
    <div class="insight-card"><strong>🎯 Concentración Pareto</strong>El <b>${fmtPct(claseAPct)}</b> de tus clientes (${claseA.length}) genera el <b>80%</b> de tus ventas en el periodo.</div>
    <div class="insight-card"><strong>🚨 Alerta de Fuga (Clase A)</strong>Tienes <b>${riesgoA.length}</b> clientes de Alto Valor en Riesgo/Crítico que suman <b>${fmtS(riesgoMonto)}</b>.</div>
    <div class="insight-card"><strong>🧪 Brecha Cross-Sell</strong><b>${crossGap.length}</b> clientes Clase A compran <em>Urea</em> pero aún no compran <em>Refrigerante</em> ni <em>Aceite</em>.</div>
  `;

  // RFM Cards clicables
  const rfmDefs = [
    { name: 'Campeón', color: '#16A34A', action: 'Fidelizar / Cross-sell' },
    { name: 'Leal', color: '#3B82F6', action: 'Subir ticket' },
    { name: 'Alto Valor en Riesgo', color: '#DC2626', action: 'Rescate urgente' },
    { name: 'Nuevo / Única', color: '#9333EA', action: '2da compra' },
    { name: 'Regular', color: '#F97316', action: 'Aumentar frec.' },
    { name: 'Dormido / Perdido', color: '#6B7280', action: 'Reactivación' }
  ];
  document.getElementById('rfmCardsGrid').innerHTML = rfmDefs.map(d => {
    const grp = clientes.filter(c => c.rfm === d.name);
    const m = grp.reduce((s, c) => s + c.montoPeriodo, 0);
    return `<div class="rfm-card ${ACTIVE_RFM_FILTER === d.name ? 'active' : ''}" style="border-top-color:${d.color}" onclick="ACTIVE_RFM_FILTER = (ACTIVE_RFM_FILTER==='${d.name}'?'ALL':'${d.name}'); renderBI();">
      <div class="rfm-name">${d.name}</div>
      <div class="rfm-count">${grp.length}</div>
      <div class="rfm-monto">${fmtS(m)}</div>
      <span class="rfm-action">${d.action}</span>
    </div>`;
  }).join('');

  // RFM Chart
  destroyChart('chartRFM');
  CHARTS['chartRFM'] = new Chart(document.getElementById('chartRFM'), {
    type: 'bar',
    data: {
      labels: rfmDefs.map(d => d.name),
      datasets: [{ label: 'Clientes', data: rfmDefs.map(d => clientes.filter(c => c.rfm === d.name).length), backgroundColor: rfmDefs.map(d => d.color), borderRadius: 6 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      onClick: (evt, els) => {
        if (!els.length) return;
        const seg = rfmDefs[els[0].index].name;
        const segKeys = new Set(clientes.filter(c => c.rfm === seg).map(c => c.key));
        openDrilldownModal(`Segmento RFM: ${seg}`, `Operaciones de clientes en este segmento`, rows.filter(r => segKeys.has(r.r || r.c)));
      }
    }
  });

  // Pareto Chart con colores A/B/C y líneas 80% / 95%
  const top = clientes.slice(0, 18);
  let cum = 0;
  const cumPct = top.map(c => { cum += c.montoPeriodo; return (cum / totalMonto) * 100; });
  destroyChart('chartPareto');
  CHARTS['chartPareto'] = new Chart(document.getElementById('chartPareto'), {
    type: 'bar',
    data: {
      labels: top.map(c => c.nombre.slice(0, 15)),
      datasets: [
        { label: 'Venta (S/)', data: top.map(c => c.montoPeriodo), backgroundColor: top.map(c => c.abc === 'A' ? '#F97316' : (c.abc === 'B' ? '#334155' : '#CBD5E1')), yAxisID: 'y', borderRadius: 4 },
        { label: '% Acumulado', data: cumPct, type: 'line', borderColor: '#0F172A', tension: .3, yAxisID: 'y1', pointRadius: 2 },
        { label: 'Corte 80% (A)', data: top.map(() => 80), type: 'line', borderColor: '#DC2626', borderDash: [5,5], pointRadius: 0, yAxisID: 'y1' },
        { label: 'Corte 95% (B)', data: top.map(() => 95), type: 'line', borderColor: '#64748B', borderDash: [3,3], pointRadius: 0, yAxisID: 'y1' }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { position: 'left' }, y1: { position: 'right', max: 100, min: 0, grid: { drawOnChartArea: false } } } }
  });
  document.getElementById('paretoHelpNote').textContent = `Lectura: Tus ${claseA.length} clientes Clase A concentran el 80% de la venta. Perder 1 cliente A promedio equivale a perder ${fmtS(claseA.length ? (totalMonto * 0.8) / claseA.length : 0)}.`;

  // Cross-Sell Table
  const fams = ['UREA AUTOMOTRIZ', 'REFRIGERANTE', 'ACEITE', 'GRASA', 'EQUIPOS'];
  const csList = clientes.filter(c => (ACTIVE_RFM_FILTER === 'ALL' ? c.abc !== 'C' : c.rfm === ACTIVE_RFM_FILTER));
  document.getElementById('csCount').textContent = csList.length;
  document.getElementById('btnResetRFM').style.display = ACTIVE_RFM_FILTER !== 'ALL' ? 'inline-flex' : 'none';
  document.getElementById('tbodyCrossSell').innerHTML = csList.slice(0, 60).map(c => `
    <tr class="clickable" onclick="openClientModal('${c.ruc || c.nombre.replace(/'/g,"")}')">
      <td><strong>${c.nombre}</strong></td>
      <td><span class="badge badge-soft">${c.rfm}</span></td>
      <td><strong>${c.abc}</strong></td>
      <td class="text-right font-mono">${fmtS(c.montoPeriodo)}</td>
      ${fams.map(f => `<td style="text-align:center">${c.familiasSet.has(f) ? '<span class="badge-buy">✓ Compra</span>' : '<span class="badge-offer">+ Ofrecer</span>'}</td>`).join('')}
    </tr>
  `).join('');
}

/* ======================== PANEL 5: PROYECCIONES & FUNNEL (MEJORADO) ======================== */
function renderProyecciones() {
  const allRows = getFilteredSales(true);
  const horizon = parseInt(document.getElementById('projHorizonte').value, 10) || 3;
  const metric = document.getElementById('projMetrica').value || 'monto';
  const monthly = {};
  allRows.forEach(r => { const ym = r.f.slice(0, 7); monthly[ym] = (monthly[ym] || 0) + (metric === 'volumen' ? r.volumen : r.monto); });
  const keys = Object.keys(monthly).sort().slice(-12);
  const vals = keys.map(k => monthly[k]);
  const n = vals.length || 1;
  let sx = 0, sy = 0, sxy = 0, sxx = 0;
  vals.forEach((y, i) => { sx += i; sy += y; sxy += i * y; sxx += i * i; });
  const slope = (n * sxx - sx * sx) !== 0 ? (n * sxy - sx * sy) / (n * sxx - sx * sx) : 0;
  const intercept = (sy - slope * sx) / n;

  const baseProj = Array.from({ length: horizon }, (_, k) => Math.max(0, intercept + slope * (n + k)));
  const optProj = baseProj.map(v => v * 1.15);
  const consProj = baseProj.map(v => v * 0.85);
  const projLabels = Array.from({ length: horizon }, (_, k) => `Mes +${k + 1}`);

  // Gap vs Cuota mensual (solo cuando métrica es monto)
  const refYM = (STATE.config.fecha_referencia || '2026-12').slice(0, 7);
  const cuotasMes = (STATE.config.cuotas_historicas && STATE.config.cuotas_historicas[refYM]) || {};
  const cuotaTotal = Object.values(cuotasMes).reduce((a,b) => a + Number(b || 0), 0) || STATE.asesores.reduce((a,b) => a + Number(b.cuota_mensual || 0), 0);
  const gap = baseProj[0] - cuotaTotal;
  const isVol = metric === 'volumen';

  document.getElementById('projKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Forecast Base (Mes +1)</div><div class="kpi-value">${isVol ? fmtN(baseProj[0]) : fmtS(baseProj[0])}</div><div class="kpi-meta">Optimista: ${isVol ? fmtN(optProj[0]) : fmtS(optProj[0])}</div></div>
    <div class="kpi-card"><div class="kpi-label">Forecast Acumulado (${horizon}m)</div><div class="kpi-value">${isVol ? fmtN(baseProj.reduce((a,b)=>a+b,0)) : fmtS(baseProj.reduce((a,b)=>a+b,0))}</div><div class="kpi-meta">Conservador: ${isVol ? fmtN(consProj.reduce((a,b)=>a+b,0)) : fmtS(consProj.reduce((a,b)=>a+b,0))}</div></div>
    <div class="kpi-card"><div class="kpi-label">Tendencia Mensual</div><div class="kpi-value" style="color:${slope>=0?'#16A34A':'#DC2626'}">${slope>=0?'+':''}${isVol ? fmtN(slope) : fmtS(slope)}</div><div class="kpi-meta">Pendiente lineal</div></div>
    <div class="kpi-card"><div class="kpi-label">${isVol ? 'Cuota (S/ ref.)' : 'Brecha vs. Cuota Mensual'}</div><div class="kpi-value" style="color:${!isVol && gap<0 ? '#DC2626':'#16A34A'}">${isVol ? fmtS(cuotaTotal) : (gap>=0?'+':'')+fmtS(gap)}</div><div class="kpi-meta">${isVol ? 'Cambiar métrica a Ventas' : `Cuota total: ${fmtS(cuotaTotal)}`}</div></div>
  `;

  destroyChart('chartForecast');
  const padNull = Array(vals.length - 1).fill(null);
  const lastVal = vals[vals.length - 1] || 0;
  CHARTS['chartForecast'] = new Chart(document.getElementById('chartForecast'), {
    type: 'line',
    data: {
      labels: [...keys, ...projLabels],
      datasets: [
        { label: isVol ? 'Histórico (Vol.)' : 'Histórico (S/)', data: [...vals, ...Array(horizon).fill(null)], borderColor: '#0F172A', backgroundColor: 'rgba(15,23,42,.08)', fill: true, tension: .3 },
        { label: 'Optimista (+15%)', data: [...padNull, lastVal, ...optProj], borderColor: '#16A34A', borderDash: [4,4], tension: .3 },
        { label: 'Base', data: [...padNull, lastVal, ...baseProj], borderColor: '#F97316', borderWidth: 3, tension: .3 },
        { label: 'Conservador (-15%)', data: [...padNull, lastVal, ...consProj], borderColor: '#DC2626', borderDash: [4,4], tension: .3 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });
  document.getElementById('projHelpNote').textContent = isVol
    ? `Proyección de volumen equivalente en los próximos ${horizon} meses.`
    : (gap >= 0 ? `✅ Superávit proyectado de ${fmtS(gap)} sobre la cuota mensual de ${fmtS(cuotaTotal)}.` : `⚠️ Brecha proyectada de ${fmtS(Math.abs(gap))} por debajo de la cuota mensual de ${fmtS(cuotaTotal)}. Prioriza el pipeline de recompra.`);

  // Funnel global con % conversión y valor en S/
  const allClients = Array.from(getGlobalClientHealthMap().values());
  const sumM = (arr) => arr.reduce((s, c) => s + c.monto, 0);
  const rec = allClients.filter(c => c.diasCompra >= 2);
  const act = allClients.filter(c => c.sem.key === 'normal');
  const risk = allClients.filter(c => c.sem.key === 'riesgoso' || c.sem.key === 'critico');
  const steps = [
    { label: 'Base Maestra', val: allClients.length + Math.max(0, STATE.clientes.length - allClients.length), monto: sumM(allClients), color: '#0F172A', go: 'ALL' },
    { label: 'Con Compra', val: allClients.length, monto: sumM(allClients), color: '#334155', go: 'ALL' },
    { label: 'Recurrentes (≥2)', val: rec.length, monto: sumM(rec), color: '#F97316', go: 'ALL' },
    { label: 'En Ciclo (Verde)', val: act.length, monto: sumM(act), color: '#16A34A', go: 'normal' },
    { label: 'Riesgo / Crítico', val: risk.length, monto: sumM(risk), color: '#EAB308', go: 'critico' }
  ];
  const maxV = Math.max(1, ...steps.map(s => s.val));
  document.getElementById('funnelBox').innerHTML = steps.map((s, i) => {
    const conv = i === 0 ? 100 : (steps[0].val ? (s.val / steps[0].val) * 100 : 0);
    return `<div class="funnel-step" onclick="jumpToCarteraEstado('${s.go}')">
      <div class="funnel-label">${s.label}<div class="funnel-sub">${fmtPct(conv)} del total</div></div>
      <div class="funnel-bar-bg">
        <div class="funnel-bar" style="width:${Math.max(18, (s.val/maxV)*100)}%;background:${s.color}">
          <span>${s.val} cli.</span><span>${fmtS(s.monto)}</span>
        </div>
      </div>
    </div>`;
  }).join('');

  // Pipeline de Recompra a 30 días
  const refDate = STATE.config.fecha_referencia || new Date().toISOString().slice(0,10);
  const { aseMap } = getMaps();
  const rec30 = allClients.filter(c => {
    if (!c.proxFechaEst || c.sem.key === 'perdido' || c.sem.key === 'inactivo') return false;
    const dToNext = Math.round((new Date(c.proxFechaEst + 'T00:00:00') - new Date(refDate + 'T00:00:00')) / 86400000);
    return dToNext >= -15 && dToNext <= 30;
  }).sort((a,b) => a.proxFechaEst.localeCompare(b.proxFechaEst));

  document.getElementById('rec30Count').textContent = rec30.length;
  document.getElementById('rec30TotalBadge').textContent = fmtS(rec30.reduce((s, c) => s + c.ticketProm, 0));
  document.getElementById('tbodyRec30').innerHTML = rec30.slice(0, 60).map(c => {
    const aseObj = aseMap.get(c.ultimoAsesor.toUpperCase());
    const phone = aseObj ? aseObj.celular : '';
    const msg = encodeURIComponent(`Hola ${c.ultimoAsesor}, recordatorio de recompra estimada:\n• Cliente: ${c.nombre}\n• Ciclo habitual: ${c.cicloNormal} días\n• Próxima compra estimada: ${c.proxFechaEst}\n• Ticket promedio: ${fmtS(c.ticketProm)}`);
    const waHref = phone ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/?text=${msg}`;
    return `<tr class="clickable" onclick="openClientModal('${c.ruc || c.nombre.replace(/'/g,"")}')">
      <td><strong>${c.nombre}</strong></td><td>${formatAsesorLabel(c.ultimoAsesor, true)}</td>
      <td class="text-right">${c.cicloNormal} d</td><td>${c.proxFechaEst}</td>
      <td class="text-right font-mono">${fmtS(c.ticketProm)}</td>
      <td><span class="badge" style="background:${c.sem.color}">${c.sem.label}</span></td>
      <td onclick="event.stopPropagation()"><a href="${waHref}" target="_blank" class="btn btn-wa btn-xs">💬 WA</a></td>
    </tr>`;
  }).join('');
}

/* ======================== PANEL 6: DATOS MAESTROS (CRUD) ======================== */
function renderMaestros() {
  document.getElementById('tbodyMAsesores').innerHTML = STATE.asesores.map((a, idx) => `
    <tr><td><strong>${a.nombre}</strong></td><td>${a.celular}</td><td>${a.correo}</td>
    <td><span class="badge" style="background:#16A34A">${a.estado || 'ACTIVO'}</span></td>
    <td><button class="btn btn-danger btn-sm" onclick="STATE.asesores.splice(${idx},1);saveState();renderMaestros();populateFilterDropdowns();">Eliminar</button></td></tr>
  `).join('');

  const qp = (document.getElementById('searchMProd').value || '').toLowerCase();
  const plist = STATE.productos.map((p, idx) => ({ ...p, idx })).filter(p => p.producto.toLowerCase().includes(qp) || p.familia.toLowerCase().includes(qp));
  document.getElementById('mProdCount').textContent = plist.length;
  document.getElementById('tbodyMProductos').innerHTML = plist.map(p => `
    <tr><td><strong>${p.producto}</strong></td><td>${p.familia}</td><td>${p.presentacion}</td><td>${p.unidad_venta}</td><td class="text-right">${p.factor_unidad}</td><td>${p.unidad_resultante}</td><td>${p.lectura_equivalencia}</td>
    <td><button class="btn btn-outline btn-sm" onclick="openProductoModal(${p.idx})">Editar</button></td></tr>
  `).join('');

  const qc = (document.getElementById('searchMCli').value || '').toLowerCase();
  const clist = STATE.clientes.map((c, idx) => ({ ...c, idx })).filter(c => c.razon_social.toLowerCase().includes(qc) || c.ruc.includes(qc));
  document.getElementById('mCliCount').textContent = clist.length;
  document.getElementById('tbodyMClientes').innerHTML = clist.slice(0, 200).map(c => `
    <tr><td class="font-mono">${c.codigo}</td><td class="font-mono">${c.ruc}</td><td><strong>${c.razon_social}</strong></td><td>${c.sector}</td><td>${c.ciudad}</td><td>${c.contacto}</td><td class="text-right">${fmtS(c.linea_credito)}</td>
    <td><button class="btn btn-outline btn-sm" onclick="openClienteEditModal(${c.idx})">Editar</button></td></tr>
  `).join('');

  document.getElementById('mCiuCount').textContent = STATE.ciudades.length;
  document.getElementById('ciudadesTags').innerHTML = STATE.ciudades.map((c, i) => `
    <span class="tag-chip">${c}<button onclick="editCiudad(${i})">✎</button><button onclick="delCiudad(${i})">×</button></span>
  `).join('');
  document.getElementById('mSecCount').textContent = STATE.sectores.length;
  document.getElementById('sectoresTags').innerHTML = STATE.sectores.map((s, i) => `
    <span class="tag-chip orange">${s}<button onclick="editSector(${i})">✎</button><button onclick="delSector(${i})">×</button></span>
  `).join('');
}

function addAsesorPrompt() {
  const nombre = prompt('Nombre completo del asesor:'); if (!nombre) return;
  STATE.asesores.push({ nombre: nombre.toUpperCase().trim(), celular: (prompt('Celular WhatsApp:')||'').trim(), correo: (prompt('Correo:')||'').trim(), estado: 'ACTIVO', cuota_mensual: 80000 });
  saveState(); renderMaestros(); populateFilterDropdowns(); showToast('Asesor agregado');
}
function openProductoModal(idx) {
  document.getElementById('pmIdx').value = idx;
  const p = idx >= 0 ? STATE.productos[idx] : { producto:'', familia:'UREA AUTOMOTRIZ', presentacion:'', unidad_venta:'UND', factor_unidad:1, unidad_resultante:'LT' };
  document.getElementById('pmTitle').textContent = idx >= 0 ? 'Editar Producto' : 'Agregar Producto';
  document.getElementById('pmNombre').value = p.producto; document.getElementById('pmFamilia').value = p.familia;
  document.getElementById('pmPres').value = p.presentacion; document.getElementById('pmUVenta').value = p.unidad_venta;
  document.getElementById('pmFactor').value = p.factor_unidad; document.getElementById('pmURes').value = p.unidad_resultante;
  openModal('productoModal');
}
function saveProducto() {
  const idx = parseInt(document.getElementById('pmIdx').value, 10);
  const f = parseFloat(document.getElementById('pmFactor').value) || 1;
  const uv = document.getElementById('pmUVenta').value.trim().toUpperCase();
  const ur = document.getElementById('pmURes').value.trim().toUpperCase();
  const obj = { producto: document.getElementById('pmNombre').value.trim().toUpperCase(), familia: document.getElementById('pmFamilia').value.trim().toUpperCase(), presentacion: document.getElementById('pmPres').value.trim().toUpperCase(), unidad_venta: uv, factor_unidad: f, unidad_resultante: ur, lectura_equivalencia: `${f} ${ur} por ${uv}` };
  if (!obj.producto) return;
  if (idx >= 0) STATE.productos[idx] = obj; else STATE.productos.unshift(obj);
  saveState(); closeModal('productoModal'); populateFilterDropdowns(); renderMaestros(); showToast('Producto guardado');
}
function openClienteEditModal(idx) {
  document.getElementById('cemIdx').value = idx;
  document.getElementById('cemSector').innerHTML = STATE.sectores.map(s => `<option value="${s}">${s}</option>`).join('') + `<option value="SIN SECTOR">SIN SECTOR</option>`;
  document.getElementById('cemCiudad').innerHTML = STATE.ciudades.map(c => `<option value="${c}">${c}</option>`).join('') + `<option value="SIN CIUDAD">SIN CIUDAD</option>`;
  const c = idx >= 0 ? STATE.clientes[idx] : { codigo:'', ruc:'', razon_social:'', sector:STATE.sectores[0]||'FLOTA', ciudad:'TRUJILLO', contacto:'', celular:'', linea_credito:0, direccion:'' };
  document.getElementById('cemTitle').textContent = idx >= 0 ? 'Editar Cliente' : 'Agregar Cliente';
  document.getElementById('cemCodigo').value = c.codigo; document.getElementById('cemRuc').value = c.ruc;
  document.getElementById('cemRazon').value = c.razon_social; document.getElementById('cemSector').value = c.sector;
  document.getElementById('cemCiudad').value = c.ciudad; document.getElementById('cemContacto').value = c.contacto;
  document.getElementById('cemCelular').value = c.celular; document.getElementById('cemLinea').value = c.linea_credito;
  document.getElementById('cemDir').value = c.direccion;
  openModal('clienteEditModal');
}
function saveClienteEdit() {
  const idx = parseInt(document.getElementById('cemIdx').value, 10);
  const obj = { codigo: document.getElementById('cemCodigo').value.trim().toUpperCase(), ruc: document.getElementById('cemRuc').value.trim(), razon_social: document.getElementById('cemRazon').value.trim().toUpperCase(), sector: document.getElementById('cemSector').value, ciudad: document.getElementById('cemCiudad').value, contacto: document.getElementById('cemContacto').value.trim(), celular: document.getElementById('cemCelular').value.trim(), linea_credito: parseFloat(document.getElementById('cemLinea').value) || 0, direccion: document.getElementById('cemDir').value.trim(), observaciones: '' };
  if (!obj.razon_social) return;
  if (idx >= 0) STATE.clientes[idx] = obj; else STATE.clientes.unshift(obj);
  saveState(); closeModal('clienteEditModal'); renderMaestros(); showToast('Cliente guardado');
}
function addCiudad() { const n = prompt('Nueva ciudad:'); if (!n) return; const v = n.trim().toUpperCase(); if (!STATE.ciudades.includes(v)) { STATE.ciudades.push(v); STATE.ciudades.sort(); saveState(); populateFilterDropdowns(); renderMaestros(); } }
function editCiudad(i) { const n = prompt('Renombrar ciudad:', STATE.ciudades[i]); if (!n) return; STATE.ciudades[i] = n.trim().toUpperCase(); STATE.ciudades.sort(); saveState(); populateFilterDropdowns(); renderMaestros(); }
function delCiudad(i) { if (!confirm('¿Eliminar ciudad?')) return; STATE.ciudades.splice(i,1); saveState(); populateFilterDropdowns(); renderMaestros(); }
function addSector() { const n = prompt('Nuevo sector:'); if (!n) return; const v = n.trim().toUpperCase(); if (!STATE.sectores.includes(v)) { STATE.sectores.push(v); STATE.sectores.sort(); saveState(); populateFilterDropdowns(); renderMaestros(); } }
function editSector(i) { const n = prompt('Renombrar sector:', STATE.sectores[i]); if (!n) return; STATE.sectores[i] = n.trim().toUpperCase(); STATE.sectores.sort(); saveState(); populateFilterDropdowns(); renderMaestros(); }
function delSector(i) { if (!confirm('¿Eliminar sector?')) return; STATE.sectores.splice(i,1); saveState(); populateFilterDropdowns(); renderMaestros(); }

/* ======================== PANEL 7: MIS PANELES AVANZADO ======================== */
const PALETTES = {
  orange: ['#F97316','#EA580C','#FB923C','#FDBA74','#FED7AA','#9A3412','#C2410C','#FFEDD5'],
  semaforo: ['#16A34A','#EAB308','#F97316','#DC2626','#9333EA','#6B7280'],
  dark: ['#0F172A','#1E293B','#334155','#475569','#64748B','#94A3B8','#CBD5E1'],
  multi: ['#F97316','#3B82F6','#16A34A','#9333EA','#EAB308','#DC2626','#06B6D4','#EC4899']
};

function getWidgetDimension(r, group, healthMap) {
  const h = healthMap.get(r.r || r.c);
  switch (group) {
    case 'asesor': return formatAsesorLabel(r.a, false);
    case 'cliente': return r.c;
    case 'ciudad': return r.ciudad;
    case 'sector': return r.sector;
    case 'familia': return r.familia;
    case 'producto': return r.p;
    case 'condicion': return r.cp;
    case 'moneda': return r.m;
    case 'estado': return h ? h.sem.label : 'Sin dato';
    case 'mes': return r.f.slice(0, 7);
    case 'anio': return r.f.slice(0, 4);
    default: return r.familia;
  }
}

function calcMetricVal(bucket, metric) {
  switch (metric) {
    case 'monto': return bucket.monto;
    case 'volumen': return bucket.volumen;
    case 'facturas': return bucket.facturas.size;
    case 'operaciones': return bucket.dias.size;
    case 'clientes': return bucket.clientes.size;
    case 'ticket': return bucket.facturas.size ? bucket.monto / bucket.facturas.size : 0;
    default: return bucket.monto;
  }
}

function renderCustomWidgets() {
  const grid = document.getElementById('customWidgetsGrid');
  if (!STATE.customWidgets.length) {
    grid.innerHTML = `<div class="card span-full" style="text-align:center;padding:34px;color:var(--text-muted);">No hay widgets aún. Elige un <strong>Preset a 1 clic</strong> arriba o haz clic en <strong>+ Nuevo Widget</strong>.</div>`;
    return;
  }
  const baseRows = getFilteredSales();
  const healthMap = getGlobalClientHealthMap();

  grid.innerHTML = STATE.customWidgets.map((w, i) => `
    <div class="card ${w.span === 'full' ? 'span-full' : ''}">
      <div class="card-header">
        <div>
          <div class="card-title">${w.title}</div>
          ${w.sub ? `<div class="card-sub">${w.sub}</div>` : ''}
        </div>
        <div style="display:flex;gap:4px;">
          <button class="btn btn-outline btn-xs" onclick="moveWidget(${i},-1)" title="Subir">↑</button>
          <button class="btn btn-outline btn-xs" onclick="moveWidget(${i},1)" title="Bajar">↓</button>
          <button class="btn btn-outline btn-xs" onclick="toggleWidgetSpan(${i})" title="Cambiar ancho">⇄</button>
          <button class="btn btn-outline btn-xs" onclick="openWidgetModal(${i})" title="Editar">✎</button>
          <button class="btn btn-danger btn-xs" onclick="STATE.customWidgets.splice(${i},1);saveState();renderCustomWidgets();" title="Eliminar">×</button>
        </div>
      </div>
      <div id="cw_body_${i}"></div>
    </div>
  `).join('');

  STATE.customWidgets.forEach((w, i) => {
    const body = document.getElementById(`cw_body_${i}`);
    // Aplicar filtros fijos del widget
    const rows = baseRows.filter(r => {
      if (w.fixFam && w.fixFam !== 'ALL' && r.familia !== w.fixFam) return false;
      if (w.fixEst && w.fixEst !== 'ALL') {
        const h = healthMap.get(r.r || r.c);
        if (!h || h.sem.key !== w.fixEst) return false;
      }
      return true;
    });

    const pal = PALETTES[w.palette || 'orange'] || PALETTES.orange;
    const map = {};
    rows.forEach(r => {
      const k = getWidgetDimension(r, w.group, healthMap);
      if (!map[k]) map[k] = { monto: 0, volumen: 0, facturas: new Set(), dias: new Set(), clientes: new Set() };
      map[k].monto += r.monto; map[k].volumen += r.volumen;
      map[k].facturas.add(r.n); map[k].dias.add(r.f); map[k].clientes.add(r.r || r.c);
    });

    let entries = Object.keys(map).map(k => ({ label: k, val: calcMetricVal(map[k], w.metric) }));
    if (w.sort === 'asc') entries.sort((a,b) => a.val - b.val);
    else if (w.sort === 'alpha') entries.sort((a,b) => a.label.localeCompare(b.label));
    else entries.sort((a,b) => b.val - a.val);
    const limit = parseInt(w.limit, 10) || 10;
    entries = entries.slice(0, limit);

    const fmtVal = (v) => (w.metric === 'monto' || w.metric === 'ticket') ? fmtS(v) : fmtN(v);

    if (w.type === 'kpi') {
      const total = calcMetricVal({
        monto: rows.reduce((s,r)=>s+r.monto,0),
        volumen: rows.reduce((s,r)=>s+r.volumen,0),
        facturas: new Set(rows.map(r=>r.n)),
        dias: new Set(rows.map(r=>r.f)),
        clientes: new Set(rows.map(r=>r.r||r.c))
      }, w.metric);
      const tVal = Number(w.target) || 0;
      body.innerHTML = `<div style="padding:12px 4px;"><div style="font-size:32px;font-weight:800;color:var(--primary-dark)">${fmtVal(total)}</div>${tVal>0?`<div class="kpi-meta" style="margin-top:6px;">Meta: ${fmtVal(tVal)} (${fmtPct((total/tVal)*100)})</div><div class="progress" style="margin-top:6px;"><div class="progress-bar" style="width:${Math.min(100,(total/tVal)*100)}%"></div></div>`:`<div class="kpi-meta" style="margin-top:4px;">${rows.length} líneas de venta evaluadas</div>`}</div>`;
      return;
    }

    if (w.type === 'gauge') {
      const total = rows.reduce((s,r)=>s+(w.metric==='volumen'?r.volumen:r.monto),0);
      const target = Number(w.target) || Math.max(1, total * 1.15);
      const pct = (total / target) * 100;
      body.innerHTML = `<div style="padding:14px 4px;"><div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:6px;"><span>${fmtVal(total)}</span><span>Meta: ${fmtVal(target)} (${fmtPct(pct)})</span></div><div class="progress" style="height:18px;"><div class="progress-bar" style="width:${Math.min(100,pct)}%;"></div></div></div>`;
      return;
    }

    if (w.type === 'table') {
      body.innerHTML = `<div class="table-wrap" style="max-height:260px;"><table><thead><tr><th>${w.group.toUpperCase()}</th><th class="text-right">${w.metric.toUpperCase()}</th></tr></thead><tbody>${entries.map(e => `<tr><td>${e.label}</td><td class="text-right font-mono">${fmtVal(e.val)}</td></tr>`).join('')}</tbody></table></div>`;
      return;
    }

    body.innerHTML = `<div class="chart-wrap sm"><canvas id="cw_${i}"></canvas></div>`;
    destroyChart('cw_' + i);

    if (w.type === 'scatter') {
      const cliPts = Array.from(healthMap.values()).filter(c => rows.some(r => (r.r||r.c)===c.key)).slice(0,80)
        .map(c => ({ x: c.diasCompra, y: c.ticketProm, label: c.nombre }));
      CHARTS['cw_' + i] = new Chart(document.getElementById('cw_' + i), {
        type: 'scatter',
        data: { datasets: [{ label: 'Clientes (Días Compra vs Ticket S/)', data: cliPts, backgroundColor: pal[0] }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { tooltip: { callbacks: { label: (ctx) => `${ctx.raw.label}: ${ctx.raw.x} compras, ${fmtS(ctx.raw.y)}` } } } }
      });
      return;
    }

    if (w.type === 'stacked') {
      const ases = [...new Set(rows.map(r => r.a))];
      const states = [{k:'normal',l:'Normal',c:'#16A34A'},{k:'riesgoso',l:'Riesgoso',c:'#EAB308'},{k:'critico',l:'Crítico',c:'#F97316'},{k:'perdido',l:'Perdido',c:'#DC2626'},{k:'unica',l:'Única',c:'#9333EA'},{k:'inactivo',l:'Inactivo',c:'#6B7280'}];
      CHARTS['cw_' + i] = new Chart(document.getElementById('cw_' + i), {
        type: 'bar',
        data: {
          labels: ases.map(a => formatAsesorLabel(a, false)),
          datasets: states.map(st => ({
            label: st.l, backgroundColor: st.c,
            data: ases.map(a => {
              const keys = [...new Set(rows.filter(r=>r.a===a).map(r=>r.r||r.c))];
              return keys.map(k=>healthMap.get(k)).filter(h=>h&&h.sem.key===st.k).length;
            })
          }))
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true } } }
      });
      return;
    }

    const chartType = w.type === 'hbar' ? 'bar' : w.type;
    CHARTS['cw_' + i] = new Chart(document.getElementById('cw_' + i), {
      type: chartType,
      data: {
        labels: entries.map(e => e.label.slice(0, 22)),
        datasets: [{
          label: w.metric,
          data: entries.map(e => e.val),
          backgroundColor: chartType === 'line' ? 'rgba(249,115,22,.16)' : pal,
          borderColor: pal[0],
          fill: chartType === 'line',
          tension: .3,
          borderRadius: chartType === 'bar' ? 5 : 0
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        indexAxis: w.type === 'hbar' ? 'y' : 'x',
        plugins: { legend: { display: chartType === 'doughnut' || chartType === 'radar' } }
      }
    });
  });
}

function openWidgetModal(idx) {
  document.getElementById('wIdx').value = idx;
  const w = idx >= 0 ? STATE.customWidgets[idx] : { title:'', sub:'', type:'bar', group:'ciudad', metric:'monto', limit:10, sort:'desc', palette:'orange', span:'half', target:'', fixFam:'ALL', fixEst:'ALL' };
  document.getElementById('wmTitle').textContent = idx >= 0 ? 'Editar Widget' : 'Nuevo Widget Personalizado';
  document.getElementById('wTitle').value = w.title;
  document.getElementById('wSub').value = w.sub || '';
  document.getElementById('wType').value = w.type;
  document.getElementById('wGroup').value = w.group;
  document.getElementById('wMetric').value = w.metric;
  document.getElementById('wLimit').value = w.limit || 10;
  document.getElementById('wSort').value = w.sort || 'desc';
  document.getElementById('wPalette').value = w.palette || 'orange';
  document.getElementById('wSpan').value = w.span || 'half';
  document.getElementById('wTarget').value = w.target || '';
  document.getElementById('wFixFam').value = w.fixFam || 'ALL';
  document.getElementById('wFixEst').value = w.fixEst || 'ALL';
  openModal('widgetModal');
}

function saveWidget() {
  const idx = parseInt(document.getElementById('wIdx').value, 10);
  const obj = {
    title: document.getElementById('wTitle').value.trim() || 'Widget Personalizado',
    sub: document.getElementById('wSub').value.trim(),
    type: document.getElementById('wType').value,
    group: document.getElementById('wGroup').value,
    metric: document.getElementById('wMetric').value,
    limit: parseInt(document.getElementById('wLimit').value, 10),
    sort: document.getElementById('wSort').value,
    palette: document.getElementById('wPalette').value,
    span: document.getElementById('wSpan').value,
    target: document.getElementById('wTarget').value,
    fixFam: document.getElementById('wFixFam').value,
    fixEst: document.getElementById('wFixEst').value
  };
  if (idx >= 0) STATE.customWidgets[idx] = obj; else STATE.customWidgets.push(obj);
  saveState(); closeModal('widgetModal'); renderCustomWidgets(); showToast('Widget guardado');
}

function moveWidget(i, dir) {
  const j = i + dir;
  if (j < 0 || j >= STATE.customWidgets.length) return;
  [STATE.customWidgets[i], STATE.customWidgets[j]] = [STATE.customWidgets[j], STATE.customWidgets[i]];
  saveState(); renderCustomWidgets();
}
function toggleWidgetSpan(i) {
  STATE.customWidgets[i].span = STATE.customWidgets[i].span === 'full' ? 'half' : 'full';
  saveState(); renderCustomWidgets();
}
function clearCustomWidgets() {
  if (!confirm('¿Vaciar todos los widgets de Mis Paneles?')) return;
  STATE.customWidgets = []; saveState(); renderCustomWidgets();
}

function loadPresetPack(pack) {
  const packs = {
    fuga: [
      { title: 'Monto en Riesgo / Crítico (S/)', sub: 'Clientes con desfase > 7 días', type: 'kpi', group: 'estado', metric: 'monto', limit: 10, sort: 'desc', palette: 'semaforo', span: 'half', fixEst: 'critico' },
      { title: 'Salud Global por Asesor', sub: 'Barras apiladas por semáforo', type: 'stacked', group: 'asesor', metric: 'clientes', limit: 10, sort: 'desc', palette: 'semaforo', span: 'half' },
      { title: 'Top 10 Clientes Críticos', type: 'hbar', group: 'cliente', metric: 'monto', limit: 10, sort: 'desc', palette: 'orange', span: 'full', fixEst: 'critico' }
    ],
    mix: [
      { title: 'Volumen Equiv. por Familia', type: 'hbar', group: 'familia', metric: 'volumen', limit: 10, sort: 'desc', palette: 'orange', span: 'half' },
      { title: 'Participación por Familia (S/)', type: 'doughnut', group: 'familia', metric: 'monto', limit: 10, sort: 'desc', palette: 'multi', span: 'half' },
      { title: 'Evolución Mensual Urea Automotriz', type: 'line', group: 'mes', metric: 'volumen', limit: 24, sort: 'alpha', palette: 'orange', span: 'full', fixFam: 'UREA AUTOMOTRIZ' }
    ],
    geo: [
      { title: 'Top 10 Ciudades por Venta (S/)', type: 'hbar', group: 'ciudad', metric: 'monto', limit: 10, sort: 'desc', palette: 'orange', span: 'half' },
      { title: 'Ticket Promedio por Sector (S/)', type: 'bar', group: 'sector', metric: 'ticket', limit: 10, sort: 'desc', palette: 'dark', span: 'half' },
      { title: 'Resumen por Ciudad', type: 'table', group: 'ciudad', metric: 'monto', limit: 20, sort: 'desc', palette: 'orange', span: 'full' }
    ],
    cobranza: [
      { title: 'Mix por Condición de Pago', type: 'doughnut', group: 'condicion', metric: 'facturas', limit: 10, sort: 'desc', palette: 'multi', span: 'half' },
      { title: 'Ventas por Condición (S/)', type: 'bar', group: 'condicion', metric: 'monto', limit: 10, sort: 'desc', palette: 'dark', span: 'half' },
      { title: 'Tendencia de Facturación Mensual', type: 'line', group: 'mes', metric: 'monto', limit: 24, sort: 'alpha', palette: 'orange', span: 'full' }
    ],
    pareto: [
      { title: 'Dispersión: Frecuencia vs. Ticket (S/)', sub: 'Cada punto es un cliente', type: 'scatter', group: 'cliente', metric: 'monto', limit: 80, sort: 'desc', palette: 'orange', span: 'half' },
      { title: 'Top 10 Clientes por Volumen Equiv.', type: 'hbar', group: 'cliente', metric: 'volumen', limit: 10, sort: 'desc', palette: 'orange', span: 'half' },
      { title: 'Ranking Detallado de Clientes', type: 'table', group: 'cliente', metric: 'monto', limit: 15, sort: 'desc', palette: 'orange', span: 'full' }
    ]
  };
  STATE.customWidgets = structuredClone(packs[pack] || []);
  saveState(); renderCustomWidgets(); showToast('Preset cargado en Mis Paneles');
}

/* ======================== PANEL 8: CONFIGURACIÓN ======================== */
function renderConfigPanel() {
  const c = STATE.config;
  document.getElementById('cfgUsuario').value = c.usuario || '';
  document.getElementById('cfgRol').value = c.rol || '';
  document.getElementById('cfgColor').value = c.color_primario || '#F97316';
  document.getElementById('cfgTC').value = c.tipo_cambio_dolar || 3.4;
  document.getElementById('cfgFechaRef').value = c.fecha_referencia || '2026-12-19';
  document.getElementById('cfgMetodoCiclo').value = c.metodo_ciclo || 'mediana';
  renderCuotasConfig();
}
function saveGeneralConfig() {
  STATE.config.usuario = document.getElementById('cfgUsuario').value.trim();
  STATE.config.rol = document.getElementById('cfgRol').value.trim();
  STATE.config.color_primario = document.getElementById('cfgColor').value;
  STATE.config.tipo_cambio_dolar = parseFloat(document.getElementById('cfgTC').value) || 3.4;
  STATE.config.fecha_referencia = document.getElementById('cfgFechaRef').value;
  STATE.config.metodo_ciclo = document.getElementById('cfgMetodoCiclo').value;
  applyBranding(); saveState(); showToast('Configuración guardada');
}
function resetBranding() { delete STATE.config.logoBase64; delete STATE.config.faviconBase64; STATE.config.color_primario = '#F97316'; applyBranding(); saveState(); showToast('Branding restaurado'); }
function handleImageUpload(e, key) {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { STATE.config[key] = reader.result; applyBranding(); saveState(); showToast('Imagen actualizada'); };
  reader.readAsDataURL(file);
}
function renderCuotasConfig() {
  const mes = document.getElementById('cfgCuotaMes').value;
  const cuotas = (STATE.config.cuotas_historicas && STATE.config.cuotas_historicas[mes]) || {};
  document.getElementById('cfgCuotasForm').innerHTML = STATE.asesores.map(a => `<div class="field"><label>${a.nombre} (S/)</label><input type="number" data-asesor="${a.nombre}" value="${cuotas[a.nombre] || a.cuota_mensual || 80000}" /></div>`).join('');
}
function saveCuotasMes() {
  const mes = document.getElementById('cfgCuotaMes').value;
  if (!STATE.config.cuotas_historicas) STATE.config.cuotas_historicas = {};
  const obj = {};
  document.querySelectorAll('#cfgCuotasForm input').forEach(inp => { obj[inp.dataset.asesor] = parseFloat(inp.value) || 0; });
  STATE.config.cuotas_historicas[mes] = obj;
  saveState(); showToast('Cuotas guardadas para ' + mes);
}

/* ======================== IMPORTADOR EXCEL ======================== */
function handleExcelUpload(e) {
  const file = e.target.files[0]; if (!file) return;
  if (typeof XLSX === 'undefined') { alert('SheetJS no está disponible offline.'); return; }
  const reader = new FileReader();
  reader.onload = (ev) => {
    const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
    const sheetName = wb.SheetNames.includes('Ventas históricas') ? 'Ventas históricas' : wb.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
    const existingKeys = new Set(STATE.ventas.map(v => `${v.n}|${v.p}|${v.q}`));
    let added = 0;
    rows.forEach(r => {
      const n = String(r['Factura'] || '').trim();
      const p = String(r['Producto o presentación'] || '').trim();
      const q = Number(r['Cantidad']) || 0;
      if (!n || !p) return;
      const key = `${n}|${p}|${q}`;
      if (existingKeys.has(key)) return;
      let a = String(r['Asesor de la venta'] || '').trim().toUpperCase();
      if (STATE.config.alias_asesores && STATE.config.alias_asesores[a]) a = STATE.config.alias_asesores[a];
      const fRaw = r['Fecha de factura'];
      const f = typeof fRaw === 'number' ? new Date(Math.round((fRaw - 25569) * 86400 * 1000)).toISOString().slice(0, 10) : String(fRaw).slice(0, 10);
      STATE.ventas.push({ c: String(r['Cliente'] || '').trim(), r: String(r['RUC / DNI'] || '').replace(/\.0$/, '').trim(), f, n, a, p, q, cp: String(r['Condición de pago'] || '').trim(), m: String(r['Moneda'] || 'PEN').trim(), pen: Number(r['Total factura S/ (una vez)']) || 0, usd: Number(r['Total factura US$ (una vez)']) || 0 });
      existingKeys.add(key); added++;
    });
    saveState(); populateFilterDropdowns();
    document.getElementById('importLog').innerHTML = `✅ Hoja <strong>${sheetName}</strong> procesada. Nuevos: <strong>${added}</strong>. Total histórico: <strong>${STATE.ventas.length}</strong>.`;
    showToast(`${added} nuevos registros importados`);
  };
  reader.readAsArrayBuffer(file);
}

/* ======================== EXPORTACIONES ======================== */
function exportFullBackupJSON() {
  const blob = new Blob([JSON.stringify(STATE, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `respaldo_mischen_v21_${new Date().toISOString().slice(0,10)}.json`; a.click();
}
function handleJsonRestore(e) {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { try { STATE = JSON.parse(reader.result); saveState(); applyBranding(); populateFilterDropdowns(); renderAll(); showToast('Respaldo restaurado'); } catch (err) { alert('JSON inválido'); } };
  reader.readAsText(file);
}
function resetToSeedData() {
  if (!confirm('¿Restablecer todos los datos a la carga inicial v2.1?')) return;
  STATE = structuredClone(window.MISCHEN_SEED); saveState(); applyBranding(); populateFilterDropdowns(); renderAll(); showToast('Datos restablecidos');
}
function exportClientesCSV() {
  const clientes = getCarteraFilteredClients();
  const header = ['RUC', 'Cliente', 'Asesor', 'Operaciones_Dias', 'Facturas', 'Ciclo_Normal', 'Recencia', 'Desfase', 'Monto_Soles', 'Ultima_Compra', 'Estado'];
  const lines = [header.join(','), ...clientes.map(c => [c.ruc, `"${c.nombre}"`, `"${formatAsesorLabel(c.ultimoAsesor, false)}"`, c.diasCompra, c.numFacturas, c.cicloNormal ?? '', c.diasSinCompra, c.desfase ?? '', c.monto.toFixed(2), c.ultimaFecha, c.sem.label].join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `cartera_mischen_v21_${new Date().toISOString().slice(0,10)}.csv`; a.click();
}
function exportCurrentViewExcel() {
  if (typeof XLSX === 'undefined') { exportClientesCSV(); return; }
  const clientes = CURRENT_PANEL === 'cartera' ? getCarteraFilteredClients() : Array.from(getGlobalClientHealthMap().values());
  const ws = XLSX.utils.json_to_sheet(clientes.map(c => ({ RUC: c.ruc, Cliente: c.nombre, Asesor: formatAsesorLabel(c.ultimoAsesor, false), Operaciones_Dias: c.diasCompra, Facturas: c.numFacturas, Ciclo_Normal: c.cicloNormal ?? 'N/A', Recencia: c.diasSinCompra, Desfase: c.desfase ?? 'N/A', Monto_Soles: Number(c.monto.toFixed(2)), Ultima_Compra: c.ultimaFecha, Estado: c.sem.label })));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Cartera'); XLSX.writeFile(wb, `Mischen_v21_${CURRENT_PANEL}_${new Date().toISOString().slice(0,10)}.xlsx`);
}
function exportExecutiveSummary(scope) {
  const rows = getFilteredSales();
  const healthMap = getGlobalClientHealthMap();
  const isAsesor = scope === 'asesor';
  const targetAsesor = document.getElementById('fAsesor').value;
  const scopedRows = (isAsesor && targetAsesor !== 'ALL') ? rows.filter(r => r.a === targetAsesor) : rows;
  const clientes = [...new Set(scopedRows.map(r => r.r || r.c))].map(k => healthMap.get(k)).filter(Boolean).sort((a,b)=>b.monto-a.monto);
  const totalMonto = scopedRows.reduce((s, r) => s + r.monto, 0);
  const totalVol = scopedRows.reduce((s, r) => s + r.volumen, 0);
  const facturas = new Set(scopedRows.map(r => r.n)).size;
  const titulo = (isAsesor && targetAsesor !== 'ALL') ? `Resumen Ejecutivo — Asesor: ${formatAsesorLabel(targetAsesor, false)}` : 'Resumen Ejecutivo General — Gestión Comercial';
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${titulo}</title>
  <style>body{font-family:Arial,sans-serif;padding:28px;color:#0f172a;max-width:900px;margin:auto}h1{color:#EA580C;border-bottom:3px solid #F97316;padding-bottom:8px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:20px 0}.box{border:1px solid #e2e8f0;border-top:4px solid #F97316;padding:12px;border-radius:8px}.lbl{font-size:11px;color:#64748b;text-transform:uppercase}.val{font-size:20px;font-weight:bold;margin-top:4px}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12px}th,td{border:1px solid #e2e8f0;padding:8px;text-align:left}th{background:#FFF7ED}</style></head>
  <body><h1>Industrias Mischen SAC — ${titulo}</h1>
  <p>Generado por: <strong>${STATE.config.usuario}</strong> · Versión 2.1 · Fecha: ${new Date().toLocaleDateString('es-PE')}</p>
  <div class="grid"><div class="box"><div class="lbl">Venta Total</div><div class="val">${fmtS(totalMonto)}</div></div><div class="box"><div class="lbl">Volumen Equiv.</div><div class="val">${fmtN(totalVol)}</div></div><div class="box"><div class="lbl">Facturas</div><div class="val">${facturas}</div></div><div class="box"><div class="lbl">Clientes</div><div class="val">${clientes.length}</div></div></div>
  <h3>Top 15 Clientes (Estado Global)</h3>
  <table><tr><th>Cliente</th><th>Asesor</th><th>Operaciones</th><th>Facturas</th><th>Ciclo</th><th>Desfase</th><th>Estado</th><th>Monto Global (S/)</th></tr>
  ${clientes.slice(0,15).map(c => `<tr><td>${c.nombre}</td><td>${formatAsesorLabel(c.ultimoAsesor, false)}</td><td>${c.diasCompra}</td><td>${c.numFacturas}</td><td>${c.cicloNormal ?? 'N/A'} d</td><td>${c.desfase ?? 'N/A'} d</td><td>${c.sem.label}</td><td>${fmtS(c.monto)}</td></tr>`).join('')}
  </table><script>window.print();</script></body></html>`;
  const w = window.open('', '_blank'); w.document.write(html); w.document.close();
}

window.addEventListener('DOMContentLoaded', init);
