/* ==========================================================================
   SteelAtlas v2.0 — Estado Global, Tema, Paletas y Puente entre Módulos
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

window.SteelApp = (() => {
  'use strict';

  const COLORS = {
    steel: '#1E3A8A',
    steelLight: '#3B82F6',
    amber: '#D97706',
    slate: '#475569',
    emerald: '#059669',
    rose: '#E11D48',
    teal: '#0D9488',
  };

  const FAMILY_COLORS = {
    '10xx (Carbono simple)': '#2563EB',
    'Aleados (41xx, 43xx, etc.)': '#D97706',
    '11xx/12xx (Resulfurados)': '#0D9488',
    '15xx (Alto Manganeso)': '#64748B',
  };

  const CONDITION_SHORT = {
    'Laminado en caliente (Hot rolled)': 'Hot rolled',
    'Estirado en frío (Cold drawn)': 'Cold drawn',
    'Normalizado (Normalized)': 'Normalized',
    'Recocido (Annealed)': 'Annealed',
    'Esferoidizado + Estirado en frío': 'Esferoid. + Frío',
    'Templado y Revenido (Q&T)': 'Q&T',
    'Recocido + Estirado en frío': 'Recoc. + Frío',
    'Normalizado + Estirado en frío': 'Norm. + Frío',
  };

  const CONDITION_COLORS = {
    'Laminado en caliente (Hot rolled)': '#2563EB',
    'Estirado en frío (Cold drawn)': '#D97706',
    'Normalizado (Normalized)': '#0D9488',
    'Recocido (Annealed)': '#64748B',
    'Esferoidizado + Estirado en frío': '#6366F1',
    'Templado y Revenido (Q&T)': '#E11D48',
    'Recocido + Estirado en frío': '#0284C7',
    'Normalizado + Estirado en frío': '#7C3AED',
  };

  const PLOTLY_CONFIG = {
    displayModeBar: false,
    responsive: true,
  };

  const state = {
    data: null,
    activeTab: 'tab1',
    renderedTabs: new Set(),
    theme: 'light',
    carbonMode: 'solo_10xx', // Por defecto solo 10xx para resaltar tendencia lineal
    boxMode: 'all',
    pareadoProp: 'uts',
    anovaProp: 'UTS',
    sortKey: 'grado',
    sortAsc: true,
    showAllCandidates: false,
    soundEnabled: true,
    compareIds: [],
    heatRecordId: null,
    datasheetRecordId: null,
    brinellHistory: [],
    charpyHistory: [],
    modules: {},
  };

  function registerModule(name, fn) {
    state.modules[name] = fn;
  }

  function getPlotlyTheme() {
    const isDark = state.theme === 'dark';
    return {
      isDark,
      text: isDark ? '#CBD5E1' : '#334155',
      muted: isDark ? '#94A3B8' : '#64748B',
      grid: isDark ? '#1E293B' : '#F1F5F9',
      plotBg: isDark ? '#0F172A' : '#FFFFFF',
      paperBg: 'rgba(0,0,0,0)',
      lineNeutral: isDark ? '#F8FAFC' : '#0F172A',
      hoverBg: isDark ? '#1E293B' : '#0F172A',
      hoverBorder: isDark ? '#475569' : '#0F172A',
    };
  }

  function getBaseLayout(overrides = {}) {
    const pt = getPlotlyTheme();
    return {
      font: { family: 'Inter, system-ui, sans-serif', size: 12, color: pt.text },
      paper_bgcolor: pt.paperBg,
      plot_bgcolor: pt.plotBg,
      margin: { t: 16, r: 18, b: 44, l: 54 },
      hoverlabel: {
        bgcolor: pt.hoverBg,
        bordercolor: pt.hoverBorder,
        font: { family: 'Inter, sans-serif', size: 12, color: '#FFFFFF' },
      },
      ...overrides,
    };
  }

  function fmtPValue(p) {
    if (p === null || p === undefined || Number.isNaN(p)) return '—';
    if (p === 0) return '< 1.00 × 10⁻⁴';
    if (p < 0.001) {
      const exp = p.toExponential(2);
      const [mant, pow] = exp.split('e');
      const supMap = { '-': '⁻', '+': '', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
      const cleanPow = String(parseInt(pow, 10)).split('').map(c => supMap[c] || c).join('');
      return `${mant} × 10${cleanPow}`;
    }
    return p.toFixed(4);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function shortCond(c) {
    return CONDITION_SHORT[c] || c;
  }

  function setupHiDPICanvas(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(logicalW * dpr);
    const targetH = Math.round(logicalH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = message;
    container.appendChild(item);
    setTimeout(() => {
      item.style.opacity = '0';
      item.style.transition = 'opacity 0.2s ease';
      setTimeout(() => item.remove(), 220);
    }, 2600);
  }

  function getRecordById(id) {
    if (!state.data || !Array.isArray(state.data.registros)) return null;
    return state.data.registros[Number(id)] || null;
  }

  function findRecord(grado, condSubstr) {
    if (!state.data) return null;
    return state.data.registros.find(r =>
      String(r.grado) === String(grado) &&
      (!condSubstr || String(r.condicion).toLowerCase().includes(condSubstr.toLowerCase()))
    ) || null;
  }

  function applyTheme(themeName, rerender = true) {
    state.theme = themeName === 'dark' ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    try { localStorage.setItem('steelatlas-theme', state.theme); } catch (_) {}

    const sun = document.getElementById('theme-icon-sun');
    const moon = document.getElementById('theme-icon-moon');
    const lbl = document.getElementById('theme-label');
    if (sun && moon) {
      sun.classList.toggle('hidden', state.theme === 'light');
      moon.classList.toggle('hidden', state.theme === 'dark');
    }
    if (lbl) lbl.textContent = state.theme === 'dark' ? 'Oscuro' : 'Claro';

    if (rerender) {
      // Fuerza re-render limpio de todas las gráficas Plotly y Canvas visibles/cargadas
      const prev = new Set(state.renderedTabs);
      state.renderedTabs.clear();
      prev.forEach(t => {
        if (t === state.activeTab) ensureTabRendered(t);
      });
      if (state.activeTab === 'tab8' && state.modules.drawBrinellScene) state.modules.drawBrinellScene();
      if (state.activeTab === 'tab9' && state.modules.drawCharpyScene) state.modules.drawCharpyScene();
      if (state.activeTab === 'tab7' && state.modules.renderHeatMicroCanvas) state.modules.renderHeatMicroCanvas();
    }
  }

  function initTheme() {
    let saved = 'light';
    try {
      const s = localStorage.getItem('steelatlas-theme');
      if (s === 'dark' || s === 'light') saved = s;
    } catch (_) {}
    applyTheme(saved, false);
  }

  function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
  }

  function ensureTabRendered(tabId) {
    if (state.renderedTabs.has(tabId)) return;
    state.renderedTabs.add(tabId);
    const map = {
      tab1: 'renderTab1',
      tab2: 'renderTab2',
      tab3: 'renderTab3',
      tab4: 'renderTab4',
      tab5: 'renderTab5',
      tab6: 'renderTab6',
      tab7: 'renderTab7',
      tab8: 'renderTab8',
      tab9: 'renderTab9',
    };
    const fnName = map[tabId];
    if (fnName && typeof state.modules[fnName] === 'function') {
      state.modules[fnName]();
    }
  }

  function switchTab(tabId) {
    if (!document.getElementById(`panel-${tabId}`)) tabId = 'tab1';
    state.activeTab = tabId;

    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `panel-${tabId}`);
    });

    ensureTabRendered(tabId);

    try {
      if (window.location.hash !== `#${tabId}`) {
        history.replaceState(null, '', `#${tabId}`);
      }
    } catch (_) {}

    requestAnimationFrame(() => {
      const panel = document.getElementById(`panel-${tabId}`);
      if (panel) {
        panel.querySelectorAll('.js-plotly-plot').forEach(plot => {
          try { Plotly.Plots.resize(plot); } catch (_) {}
        });
      }
      if (tabId === 'tab7' && state.modules.renderHeatMicroCanvas) state.modules.renderHeatMicroCanvas();
      if (tabId === 'tab8' && state.modules.drawBrinellScene) state.modules.drawBrinellScene();
      if (tabId === 'tab9' && state.modules.drawCharpyScene) state.modules.drawCharpyScene();
    });
  }

  // ==================== PUENTES DIRECTOS ENTRE MÓDULOS ====================
  function openInBrinell(recordId) {
    const rec = getRecordById(recordId);
    if (!rec) return;
    switchTab('tab8');
    if (state.modules.loadSteelInBrinell) state.modules.loadSteelInBrinell(rec._id);
    showToast(`Probeta SAE ${rec.grado} (${shortCond(rec.condicion)}) cargada en Brinell`);
  }

  function openInCharpy(recordId) {
    const rec = getRecordById(recordId);
    if (!rec) return;
    switchTab('tab9');
    if (state.modules.loadSteelInCharpy) state.modules.loadSteelInCharpy(rec._id);
    showToast(`Probeta SAE ${rec.grado} (${shortCond(rec.condicion)}) cargada en Charpy`);
  }

  function openInHeatTreatment(recordId) {
    const rec = getRecordById(recordId);
    if (!rec) return;
    state.heatRecordId = rec._id;
    switchTab('tab7');
    if (state.modules.loadSteelInHeat) state.modules.loadSteelInHeat(rec._id);
    showToast(`SAE ${rec.grado} cargado en Temple y Revenido`);
  }

  function toggleCompare(recordId) {
    const id = Number(recordId);
    const rec = getRecordById(id);
    if (!rec) return;

    const idx = state.compareIds.indexOf(id);
    if (idx >= 0) {
      state.compareIds.splice(idx, 1);
      showToast(`SAE ${rec.grado} retirado del comparador`);
    } else {
      if (state.compareIds.length >= 3) {
        const removed = getRecordById(state.compareIds.shift());
        showToast(`Se reemplazó SAE ${removed ? removed.grado : ''} por SAE ${rec.grado} (máx. 3)`);
      } else {
        showToast(`SAE ${rec.grado} (${shortCond(rec.condicion)}) fijado para comparar`);
      }
      state.compareIds.push(id);
    }

    updateCompareTray();
    if (state.renderedTabs.has('tab5') && state.modules.refreshTab5CompareBadges) {
      state.modules.refreshTab5CompareBadges();
    }
    if (state.renderedTabs.has('tab1') && state.modules.renderRegistrosTable) {
      state.modules.renderRegistrosTable();
    }
    if (state.renderedTabs.has('tab6') && state.modules.renderTab6) {
      state.modules.renderTab6();
    }
  }

  function updateCompareTray() {
    const tray = document.getElementById('compare-floating-tray');
    const chips = document.getElementById('compare-tray-chips');
    const navBadge = document.getElementById('nav-compare-count');
    if (navBadge) navBadge.textContent = String(state.compareIds.length);
    if (!tray || !chips) return;

    if (!state.compareIds.length) {
      tray.classList.add('hidden');
      return;
    }

    tray.classList.remove('hidden');
    chips.innerHTML = state.compareIds.map(id => {
      const r = getRecordById(id);
      if (!r) return '';
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-mono-num text-slate-800">
          <strong>SAE ${escapeHtml(r.grado)}</strong>
          <span class="text-[10px] text-slate-500">${escapeHtml(shortCond(r.condicion))}</span>
          <button type="button" data-unpin-id="${r._id}" class="ml-0.5 text-slate-400 hover:text-rose-600 font-bold" title="Quitar">&times;</button>
        </span>
      `;
    }).join('');

    chips.querySelectorAll('[data-unpin-id]').forEach(btn => {
      btn.addEventListener('click', () => toggleCompare(Number(btn.dataset.unpinId)));
    });
  }

  function openDatasheet(recordId) {
    if (state.modules.showDatasheetModal) {
      state.modules.showDatasheetModal(Number(recordId));
    }
  }

  return {
    COLORS,
    FAMILY_COLORS,
    CONDITION_SHORT,
    CONDITION_COLORS,
    PLOTLY_CONFIG,
    state,
    registerModule,
    getPlotlyTheme,
    getBaseLayout,
    fmtPValue,
    escapeHtml,
    shortCond,
    setupHiDPICanvas,
    showToast,
    getRecordById,
    findRecord,
    initTheme,
    toggleTheme,
    ensureTabRendered,
    switchTab,
    openInBrinell,
    openInCharpy,
    openInHeatTreatment,
    toggleCompare,
    updateCompareTray,
    openDatasheet,
  };
})();
