/* ==========================================================================
   SteelAtlas v2.0 — Ficha Técnica Exportable (Datasheet) y Paleta Ctrl+K
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

(() => {
  'use strict';

  const App = window.SteelApp;
  const Met = window.Metallurgy;

  // ============================================================
  // FICHA TÉCNICA EXPORTABLE (MODAL + HTML + JSON + IMPRESIÓN)
  // ============================================================
  function buildDatasheetSummary(rec) {
    const chem = Met.getNominalChemistry(rec);
    const crit = Met.calcCriticalTemps(rec);
    const ce = Met.calcCarbonEquivalent(rec);
    const quench = Met.calcHardenabilityAndQuench(rec);
    const spec = Met.calcSpecificStrength(rec);
    const mach = Met.estimateMachinability(rec);
    const hrc = Met.hbToHrc(rec.dureza_hb);
    const phases = Met.calcEquilibriumPhases(rec.c_pct);
    const apps = Met.getEngineeringApplications(rec);
    return { chem, crit, ce, quench, spec, mach, hrc, phases, apps };
  }

  function showDatasheetModal(recordId) {
    const rec = App.getRecordById(recordId);
    if (!rec) return;
    App.state.datasheetRecordId = rec._id;
    const info = buildDatasheetSummary(rec);

    document.getElementById('ds-title').textContent = `SAE ${rec.grado} — Ficha Técnica de Ingeniería`;
    document.getElementById('ds-subtitle').textContent = `${rec.familia} · ${rec.condicion} (Original CSV: "${rec.condicion_original}")`;

    document.getElementById('ds-badges').innerHTML = `
      <span class="px-2.5 py-0.5 rounded-full text-xs font-mono-num font-semibold bg-blue-50 text-[#1E3A8A] border border-blue-200">%C: ${rec.c_pct.toFixed(3)}%</span>
      <span class="px-2.5 py-0.5 rounded-full text-xs font-mono-num font-semibold bg-amber-50 text-[#B45309] border border-amber-200">Iₜ: ${rec.indice_tenacidad.toFixed(1)} MJ/m³</span>
      <span class="px-2.5 py-0.5 rounded-full text-xs font-mono-num font-semibold bg-slate-100 text-slate-700 border border-slate-200">CE IIW: ${info.ce.ce}</span>
    `;

    const utsKsi = (rec.uts * 0.145038).toFixed(1);
    const ysKsi = (rec.ys * 0.145038).toFixed(1);
    document.getElementById('ds-props-grid').innerHTML = `
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
        <p class="text-[11px] text-slate-500">Resistencia Última (UTS)</p>
        <p class="text-lg font-bold font-mono-num text-slate-900">${rec.uts} MPa</p>
        <p class="text-[10px] font-mono-num text-slate-400">${utsKsi} ksi</p>
      </div>
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
        <p class="text-[11px] text-slate-500">Límite Elástico (YS)</p>
        <p class="text-lg font-bold font-mono-num text-[#1E3A8A]">${rec.ys} MPa</p>
        <p class="text-[10px] font-mono-num text-slate-400">${ysKsi} ksi · YS/UTS ${(rec.ys / rec.uts).toFixed(2)}</p>
      </div>
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
        <p class="text-[11px] text-slate-500">Dureza Brinell / HRC</p>
        <p class="text-lg font-bold font-mono-num text-slate-900">${Number(rec.dureza_hb).toFixed(0)} HB</p>
        <p class="text-[10px] font-mono-num text-slate-400">${info.hrc !== null ? `≈ ${info.hrc} HRC (E140)` : 'Escala HRB (< 152 HB)'}</p>
      </div>
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
        <p class="text-[11px] text-slate-500">Ductilidad (Elong. / Red.)</p>
        <p class="text-lg font-bold font-mono-num text-[#D97706]">${rec.elongacion.toFixed(1)} %</p>
        <p class="text-[10px] font-mono-num text-slate-400">Red. área: ${rec.reduccion}% · Maq. ${info.mach}%</p>
      </div>
    `;

    document.getElementById('ds-chem-summary').textContent = info.chem.summary;
    document.getElementById('ds-ce-box').innerHTML = `
      <p class="text-xs font-bold text-slate-900">${App.escapeHtml(info.ce.label)} (CE = ${info.ce.ce})</p>
      <p class="text-xs text-slate-600 mt-1 leading-relaxed">${App.escapeHtml(info.ce.guidance)}</p>
    `;

    document.getElementById('ds-crit-box').innerHTML = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono-num">
        <div class="p-2 rounded bg-slate-50 border border-slate-200"><span class="block text-[10px] text-slate-400">Ac₁</span><strong class="text-xs text-slate-900">${info.crit.ac1} °C</strong></div>
        <div class="p-2 rounded bg-slate-50 border border-slate-200"><span class="block text-[10px] text-slate-400">${info.crit.upperLabel}</span><strong class="text-xs text-slate-900">${info.crit.ac3} °C</strong></div>
        <div class="p-2 rounded bg-slate-50 border border-slate-200"><span class="block text-[10px] text-slate-400">Ms</span><strong class="text-xs text-slate-900">${info.crit.ms} °C</strong></div>
        <div class="p-2 rounded bg-slate-50 border border-slate-200"><span class="block text-[10px] text-slate-400">YS / ρ</span><strong class="text-xs text-[#1E3A8A]">${info.spec.ysSpec}</strong></div>
      </div>
      <p class="text-xs text-slate-600 mt-2"><strong>Medio de temple sugerido:</strong> ${App.escapeHtml(info.quench.medium)}.</p>
    `;

    document.getElementById('ds-apps-list').innerHTML = info.apps.map(a => `<li>${App.escapeHtml(a)}</li>`).join('');

    const microCanvas = document.getElementById('canvas-ds-micro');
    Met.drawMicrostructureCanvas(microCanvas, rec, { width: 380, height: 180, mode: 'catalog' });
    document.getElementById('ds-micro-phases').textContent =
      `Equilibrio Fe–Fe₃C: Ferrita α ≈ ${info.phases.ferritePct}% · Perlita ≈ ${info.phases.pearlitePct}%`;

    const compareBtn = document.getElementById('ds-btn-compare');
    const pinned = App.state.compareIds.includes(rec._id);
    compareBtn.textContent = pinned ? 'Quitar del Comparador' : '+ Fijar en Comparador';

    const modal = document.getElementById('modal-datasheet');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
  }

  function closeDatasheetModal() {
    const modal = document.getElementById('modal-datasheet');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.body.style.overflow = '';
  }

  function buildPrintableDatasheetHtml(rec, info, microDataUrl) {
    return `
      <div style="font-family: Inter, Arial, sans-serif; color: #0F172A; max-width: 900px; margin: 0 auto; padding: 24px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom:3px solid #1E3A8A; padding-bottom:12px; margin-bottom:18px;">
          <div>
            <div style="font-size:11px; text-transform:uppercase; letter-spacing:1.5px; color:#D97706; font-weight:700;">SteelAtlas — Ficha Técnica de Ingeniería</div>
            <h1 style="font-size:26px; margin:4px 0 0; color:#0F172A;">Acero SAE / AISI ${App.escapeHtml(rec.grado)}</h1>
            <p style="font-size:13px; color:#475569; margin:4px 0 0;">${App.escapeHtml(rec.familia)} · ${App.escapeHtml(rec.condicion)}</p>
          </div>
          <div style="text-align:right; font-size:11px; color:#64748B;">
            <div>Autor: Erick Basurto Valdivieso</div>
            <div>Índice Iₜ: <strong style="color:#B45309;">${rec.indice_tenacidad.toFixed(1)} MJ/m³</strong></div>
          </div>
        </div>

        <table style="width:100%; border-collapse:collapse; margin-bottom:18px; font-size:13px;">
          <thead>
            <tr style="background:#EFF6FF; color:#1E3A8A; text-align:left;">
              <th style="padding:8px; border:1px solid #CBD5E1;">UTS</th>
              <th style="padding:8px; border:1px solid #CBD5E1;">Límite Elástico (YS)</th>
              <th style="padding:8px; border:1px solid #CBD5E1;">Dureza</th>
              <th style="padding:8px; border:1px solid #CBD5E1;">Elongación</th>
              <th style="padding:8px; border:1px solid #CBD5E1;">Red. Área</th>
              <th style="padding:8px; border:1px solid #CBD5E1;">Maquinabilidad</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:8px; border:1px solid #CBD5E1; font-weight:700;">${rec.uts} MPa</td>
              <td style="padding:8px; border:1px solid #CBD5E1; font-weight:700;">${rec.ys} MPa</td>
              <td style="padding:8px; border:1px solid #CBD5E1;">${Number(rec.dureza_hb).toFixed(0)} HB ${info.hrc !== null ? `(≈ ${info.hrc} HRC)` : ''}</td>
              <td style="padding:8px; border:1px solid #CBD5E1;">${rec.elongacion.toFixed(1)} %</td>
              <td style="padding:8px; border:1px solid #CBD5E1;">${rec.reduccion} %</td>
              <td style="padding:8px; border:1px solid #CBD5E1;">${info.mach}% (vs 1212)</td>
            </tr>
          </tbody>
        </table>

        <div style="display:grid; grid-template-columns:1.2fr 1fr; gap:16px; margin-bottom:18px;">
          <div style="border:1px solid #CBD5E1; border-radius:8px; padding:12px;">
            <h3 style="font-size:13px; margin:0 0 8px; color:#1E3A8A;">Química Nominal, Soldabilidad y Puntos Críticos</h3>
            <p style="font-size:12px; margin:0 0 8px;"><strong>Composición:</strong> ${App.escapeHtml(info.chem.summary)}</p>
            <p style="font-size:12px; margin:0 0 8px;"><strong>Equivalente CE (IIW):</strong> ${info.ce.ce} — ${App.escapeHtml(info.ce.label)}. ${App.escapeHtml(info.ce.guidance)}</p>
            <p style="font-size:12px; margin:0 0 8px;"><strong>Temperaturas:</strong> Ac₁ = ${info.crit.ac1} °C · ${info.crit.upperLabel} = ${info.crit.ac3} °C · Austenización ≈ ${info.crit.austenitize} °C · Ms = ${info.crit.ms} °C</p>
            <p style="font-size:12px; margin:0;"><strong>Medio de temple:</strong> ${App.escapeHtml(info.quench.medium)}</p>
          </div>
          <div style="border:1px solid #CBD5E1; border-radius:8px; padding:12px;">
            <h3 style="font-size:13px; margin:0 0 8px; color:#1E3A8A;">Microestructura Óptica Estimada</h3>
            <img src="${microDataUrl}" alt="Microestructura SAE ${App.escapeHtml(rec.grado)}" style="width:100%; border-radius:6px; border:1px solid #CBD5E1;" />
            <p style="font-size:11px; color:#475569; margin:6px 0 0;">Ferrita α ≈ ${info.phases.ferritePct}% · Perlita ≈ ${info.phases.pearlitePct}% · YS/ρ = ${info.spec.ysSpec} kN·m/kg</p>
          </div>
        </div>

        <div style="border:1px solid #CBD5E1; border-radius:8px; padding:12px;">
          <h3 style="font-size:13px; margin:0 0 6px; color:#1E3A8A;">Aplicaciones Típicas de Ingeniería</h3>
          <ul style="font-size:12px; margin:0; padding-left:18px; line-height:1.6;">
            ${info.apps.map(a => `<li>${App.escapeHtml(a)}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;
  }

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function initDatasheetEvents() {
    document.getElementById('ds-btn-close').addEventListener('click', closeDatasheetModal);
    document.getElementById('modal-datasheet').addEventListener('click', (e) => {
      if (e.target.id === 'modal-datasheet') closeDatasheetModal();
    });

    document.getElementById('ds-btn-brinell').addEventListener('click', () => {
      const id = App.state.datasheetRecordId;
      closeDatasheetModal();
      App.openInBrinell(id);
    });
    document.getElementById('ds-btn-charpy').addEventListener('click', () => {
      const id = App.state.datasheetRecordId;
      closeDatasheetModal();
      App.openInCharpy(id);
    });
    document.getElementById('ds-btn-heat').addEventListener('click', () => {
      const id = App.state.datasheetRecordId;
      closeDatasheetModal();
      App.openInHeatTreatment(id);
    });
    document.getElementById('ds-btn-compare').addEventListener('click', () => {
      const id = App.state.datasheetRecordId;
      App.toggleCompare(id);
      const pinned = App.state.compareIds.includes(id);
      document.getElementById('ds-btn-compare').textContent = pinned ? 'Quitar del Comparador' : '+ Fijar en Comparador';
    });

    document.getElementById('ds-btn-print').addEventListener('click', () => {
      const rec = App.getRecordById(App.state.datasheetRecordId);
      if (!rec) return;
      const info = buildDatasheetSummary(rec);
      const microUrl = document.getElementById('canvas-ds-micro').toDataURL('image/png');
      const root = document.getElementById('datasheet-print-root');
      root.innerHTML = buildPrintableDatasheetHtml(rec, info, microUrl);
      document.body.classList.add('printing-datasheet');
      window.print();
      setTimeout(() => document.body.classList.remove('printing-datasheet'), 300);
    });

    document.getElementById('ds-btn-html').addEventListener('click', () => {
      const rec = App.getRecordById(App.state.datasheetRecordId);
      if (!rec) return;
      const info = buildDatasheetSummary(rec);
      const microUrl = document.getElementById('canvas-ds-micro').toDataURL('image/png');
      const bodyHtml = buildPrintableDatasheetHtml(rec, info, microUrl);
      const doc = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Ficha SAE ${App.escapeHtml(rec.grado)} - SteelAtlas</title></head><body style="margin:0;background:#fff;">${bodyHtml}</body></html>`;
      downloadBlob(`Ficha_SAE_${rec.grado}_${App.shortCond(rec.condicion).replace(/\s+/g, '_')}.html`, doc, 'text/html;charset=utf-8');
      App.showToast(`Ficha HTML de SAE ${rec.grado} descargada`);
    });

    document.getElementById('ds-btn-json').addEventListener('click', () => {
      const rec = App.getRecordById(App.state.datasheetRecordId);
      if (!rec) return;
      const info = buildDatasheetSummary(rec);
      const payload = { ...rec, ingenieria: { quimica_nominal: info.chem, temperaturas_criticas: info.crit, soldabilidad: info.ce, temple_recomendado: info.quench, maquinabilidad_pct: info.mach, resistencia_especifica: info.spec } };
      downloadBlob(`SAE_${rec.grado}_SteelAtlas.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
      App.showToast(`JSON técnico de SAE ${rec.grado} descargado`);
    });
  }

  // ============================================================
  // PALETA DE COMANDOS RÁPIDOS (CTRL + K)
  // ============================================================
  const paletteState = {
    items: [],
    activeIdx: 0,
  };

  const MODULE_SHORTCUTS = [
    { type: 'tab', tab: 'tab1', title: '01 · Auditoría y Catálogo (190 registros)', sub: 'Ir al módulo de inspección, anomalías y tabla completa' },
    { type: 'tab', tab: 'tab2', title: '02 · Efecto del % Carbono', sub: 'Regresiones lineales 10xx vs aleados' },
    { type: 'tab', tab: 'tab3', title: '03 · Procesamiento y Microestructura', sub: 'Boxplots y comparativa Normalizado vs Recocido' },
    { type: 'tab', tab: 'tab4', title: '04 · Análisis Estadístico (ANOVA)', sub: 'Shapiro–Wilk, Levene, ANOVA y Kruskal–Wallis' },
    { type: 'tab', tab: 'tab5', title: '05 · Selector SAE e Índice de Tenacidad', sub: 'Filtro de materiales por YS, Elongación y aplicaciones' },
    { type: 'tab', tab: 'tab6', title: '06 · Comparador Multi-Acero (Radar)', sub: 'Contrastar hasta 3 aceros en gráfico radial' },
    { type: 'tab', tab: 'tab7', title: '07 · Tratamientos Térmicos (Temple/Revenido)', sub: 'Temperaturas Ac1/Ac3, medio de temple y curva 200–650 °C' },
    { type: 'tab', tab: 'tab8', title: '08 · Laboratorio Virtual Brinell (HBW)', sub: 'Prensa hidráulica y microscopio óptico ASTM E10' },
    { type: 'tab', tab: 'tab9', title: '09 · Péndulo de Impacto Charpy', sub: 'Simulación dinámica, temperatura DBTT e inspector de fractura' },
  ];

  function openPalette() {
    const modal = document.getElementById('modal-palette');
    const input = document.getElementById('palette-input');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    input.value = '';
    paletteState.activeIdx = 0;
    renderPaletteResults('');
    setTimeout(() => input.focus(), 20);
  }

  function closePalette() {
    const modal = document.getElementById('modal-palette');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function renderPaletteResults(query) {
    const DATA = App.state.data;
    const q = query.trim().toLowerCase();
    const results = [];

    MODULE_SHORTCUTS.forEach(m => {
      if (!q || m.title.toLowerCase().includes(q) || m.sub.toLowerCase().includes(q)) {
        results.push(m);
      }
    });

    const steelMatches = DATA.registros.filter(r => {
      if (!q) return ['1018', '1045', '4140', '4340', '6150'].includes(String(r.grado));
      return (
        String(r.grado).toLowerCase().includes(q) ||
        String(r.familia).toLowerCase().includes(q) ||
        String(r.condicion).toLowerCase().includes(q)
      );
    }).slice(0, 12);

    steelMatches.forEach(r => {
      results.push({
        type: 'steel',
        id: r._id,
        title: `SAE ${r.grado} — ${App.shortCond(r.condicion)}`,
        sub: `${r.familia} · ${r.c_pct}% C · UTS ${r.uts} MPa · YS ${r.ys} MPa · ${Number(r.dureza_hb).toFixed(0)} HB`,
      });
    });

    paletteState.items = results;
    paletteState.activeIdx = Math.min(paletteState.activeIdx, Math.max(0, results.length - 1));

    const container = document.getElementById('palette-results');
    if (!results.length) {
      container.innerHTML = '<p class="p-6 text-center text-xs text-slate-400">Sin coincidencias para esa búsqueda.</p>';
      return;
    }

    container.innerHTML = results.map((item, idx) => {
      const active = idx === paletteState.activeIdx;
      return `
        <div data-pal-idx="${idx}" class="px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer border-b border-slate-100 last:border-b-0 ${active ? 'bg-[#EFF6FF]' : 'hover:bg-slate-50'}">
          <div class="min-w-0">
            <p class="text-xs sm:text-sm font-semibold text-slate-900 truncate">${App.escapeHtml(item.title)}</p>
            <p class="text-[11px] text-slate-500 truncate">${App.escapeHtml(item.sub)}</p>
          </div>
          ${item.type === 'steel' ? `
            <div class="flex items-center gap-1 flex-shrink-0">
              <button type="button" data-pal-act="datasheet" data-id="${item.id}" class="bridge-btn">Ficha</button>
              <button type="button" data-pal-act="brinell" data-id="${item.id}" class="bridge-btn">Brinell</button>
              <button type="button" data-pal-act="charpy" data-id="${item.id}" class="bridge-btn">Charpy</button>
              <button type="button" data-pal-act="heat" data-id="${item.id}" class="bridge-btn">Temple</button>
            </div>
          ` : '<span class="text-[10px] font-mono-num px-2 py-0.5 rounded bg-slate-100 text-slate-600">Módulo</span>'}
        </div>
      `;
    }).join('');
  }

  function executePaletteItem(idx, actionOverride) {
    const item = paletteState.items[idx];
    if (!item) return;
    closePalette();
    if (item.type === 'tab') {
      App.switchTab(item.tab);
      return;
    }
    const act = actionOverride || 'datasheet';
    if (act === 'brinell') App.openInBrinell(item.id);
    else if (act === 'charpy') App.openInCharpy(item.id);
    else if (act === 'heat') App.openInHeatTreatment(item.id);
    else App.openDatasheet(item.id);
  }

  function initPaletteEvents() {
    const btnOpen = document.getElementById('btn-open-palette');
    const modal = document.getElementById('modal-palette');
    const input = document.getElementById('palette-input');
    const results = document.getElementById('palette-results');

    btnOpen.addEventListener('click', openPalette);
    modal.addEventListener('click', (e) => { if (e.target === modal) closePalette(); });

    input.addEventListener('input', () => {
      paletteState.activeIdx = 0;
      renderPaletteResults(input.value);
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        paletteState.activeIdx = Math.min(paletteState.items.length - 1, paletteState.activeIdx + 1);
        renderPaletteResults(input.value);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        paletteState.activeIdx = Math.max(0, paletteState.activeIdx - 1);
        renderPaletteResults(input.value);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        executePaletteItem(paletteState.activeIdx);
      } else if (e.key === 'Escape') {
        closePalette();
      }
    });

    results.addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-pal-act]');
      if (actBtn) {
        e.stopPropagation();
        const row = e.target.closest('[data-pal-idx]');
        executePaletteItem(Number(row.dataset.palIdx), actBtn.dataset.palAct);
        return;
      }
      const row = e.target.closest('[data-pal-idx]');
      if (row) executePaletteItem(Number(row.dataset.palIdx));
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (modal.classList.contains('hidden')) openPalette();
        else closePalette();
      } else if (e.key === 'Escape') {
        if (!modal.classList.contains('hidden')) closePalette();
        if (!document.getElementById('modal-datasheet').classList.contains('hidden')) closeDatasheetModal();
      }
    });
  }

  App.registerModule('showDatasheetModal', showDatasheetModal);
  App.registerModule('initExtras', () => {
    initDatasheetEvents();
    initPaletteEvents();
  });
})();
