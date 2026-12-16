/* ==========================================================================
   SteelAtlas v2.0 — Orquestador Principal y Carga de Datos
   Compatible con GitHub Pages (fetch) y apertura local (datos_fallback.js)
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

(() => {
  'use strict';

  const App = window.SteelApp;

  async function loadDataset() {
    if (window.location.protocol !== 'file:') {
      try {
        const res = await fetch('./datos_procesados.json', { cache: 'no-cache' });
        if (res.ok) return await res.json();
      } catch (_) {}
    }
    if (window.STEELATLAS_DATA) return window.STEELATLAS_DATA;
    const res = await fetch('./datos_procesados.json');
    return await res.json();
  }

  function initGlobalMeta(DATA) {
    const autores = Array.isArray(DATA.autores) && DATA.autores.length
      ? DATA.autores
      : ['Erick Basurto Valdivieso'];
    const autorText = autores.join(' · ');
    const headerAutor = document.getElementById('header-autores');
    const footerAutor = document.getElementById('footer-autores');
    const modalAutor = document.getElementById('modal-met-autores');
    if (headerAutor) headerAutor.textContent = autorText;
    if (footerAutor) footerAutor.textContent = autorText;
    if (modalAutor) modalAutor.textContent = `Autoría: ${autorText}`;

    const totalReg = DATA.resumen_dataset?.total_registros ?? DATA.registros.length;
    const totalGrados = DATA.resumen_dataset?.total_grados_unicos ?? new Set(DATA.registros.map(r => r.grado)).size;
    document.getElementById('header-dataset-badge').textContent = `Base SAE/AISI · ${totalReg} registros · ${totalGrados} grados`;
    document.querySelectorAll('.js-n-total').forEach(el => { el.textContent = totalReg; });
    const introGradosEl = document.getElementById('intro-grados-unicos');
    if (introGradosEl) introGradosEl.textContent = totalGrados;

    // Modal Metodología
    const met = DATA.metodologia || { titulo: 'Metodología y Pasos', resumen: '', pasos: [] };
    document.getElementById('modal-met-titulo').textContent = met.titulo;
    document.getElementById('modal-met-resumen').textContent = met.resumen;
    document.getElementById('modal-met-pasos').innerHTML = (met.pasos || []).map((item, idx) => `
      <div class="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:border-[#BFDBFE] transition">
        <div class="flex items-center gap-2 mb-1.5">
          <span class="w-6 h-6 rounded-md bg-[#1E3A8A] text-white text-xs font-mono-num font-semibold flex items-center justify-center flex-shrink-0">${idx + 1}</span>
          <h4 class="text-sm font-bold text-slate-900">${App.escapeHtml(item.paso.replace(/^\d+\.\s*/, ''))}</h4>
        </div>
        <p class="text-xs text-slate-600 leading-relaxed">${App.escapeHtml(item.descripcion)}</p>
      </div>
    `).join('');

    const modal = document.getElementById('modal-metodologia');
    const openModal = () => { modal.classList.remove('hidden'); modal.classList.add('flex'); document.body.style.overflow = 'hidden'; };
    const closeModal = () => { modal.classList.add('hidden'); modal.classList.remove('flex'); document.body.style.overflow = ''; };

    document.getElementById('btn-metodologia-top').addEventListener('click', openModal);
    document.getElementById('btn-metodologia-footer').addEventListener('click', openModal);
    document.getElementById('btn-close-modal').addEventListener('click', closeModal);
    document.getElementById('btn-close-modal-footer').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
    });

    // Imprimir reporte completo
    document.getElementById('btn-print-pdf').addEventListener('click', () => {
      ['tab1', 'tab2', 'tab3', 'tab4', 'tab5', 'tab6', 'tab7', 'tab8', 'tab9'].forEach(t => App.ensureTabRendered(t));
      setTimeout(() => {
        document.querySelectorAll('.js-plotly-plot').forEach(p => {
          try { Plotly.Plots.resize(p); } catch (_) {}
        });
        if (App.state.modules.drawBrinellScene) App.state.modules.drawBrinellScene();
        if (App.state.modules.drawCharpyScene) App.state.modules.drawCharpyScene();
        if (App.state.modules.renderHeatMicroCanvas) App.state.modules.renderHeatMicroCanvas();
        window.print();
      }, 300);
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    App.initTheme();

    let DATA;
    try {
      DATA = await loadDataset();
    } catch (err) {
      console.error('Error al cargar el dataset de aceros SAE:', err);
      return;
    }

    if (!DATA || !Array.isArray(DATA.registros)) {
      console.error('Estructura inválida en datos_procesados.json.');
      return;
    }

    // Asignar índice estable _id a cada registro
    DATA.registros.forEach((r, idx) => { r._id = idx; });
    App.state.data = DATA;

    initGlobalMeta(DATA);
    if (App.state.modules.initExtras) App.state.modules.initExtras();

    document.getElementById('btn-theme-toggle').addEventListener('click', App.toggleTheme);

    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => App.switchTab(btn.dataset.tab));
    });

    // Botones de la bandeja flotante del comparador
    document.getElementById('btn-tray-open-compare').addEventListener('click', () => App.switchTab('tab6'));
    document.getElementById('btn-tray-clear-compare').addEventListener('click', () => {
      App.state.compareIds = [];
      App.updateCompareTray();
      if (App.state.renderedTabs.has('tab5') && App.state.modules.refreshTab5CompareBadges) {
        App.state.modules.refreshTab5CompareBadges();
      }
      if (App.state.renderedTabs.has('tab1') && App.state.modules.renderRegistrosTable) {
        App.state.modules.renderRegistrosTable();
      }
      if (App.state.renderedTabs.has('tab6') && App.state.modules.renderTab6) {
        App.state.modules.renderTab6();
      }
    });

    // Respetar hash inicial (#tab1..#tab9)
    const initialHash = window.location.hash.replace('#', '');
    const startTab = /^tab[1-9]$/.test(initialHash) ? initialHash : 'tab1';
    App.switchTab(startTab);

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const panel = document.getElementById(`panel-${App.state.activeTab}`);
        if (!panel) return;
        panel.querySelectorAll('.js-plotly-plot').forEach(plot => {
          try { Plotly.Plots.resize(plot); } catch (_) {}
        });
        if (App.state.activeTab === 'tab7' && App.state.modules.renderHeatMicroCanvas) App.state.modules.renderHeatMicroCanvas();
        if (App.state.activeTab === 'tab8' && App.state.modules.drawBrinellScene) App.state.modules.drawBrinellScene();
        if (App.state.activeTab === 'tab9' && App.state.modules.drawCharpyScene) App.state.modules.drawCharpyScene();
      }, 120);
    });
  });
})();
