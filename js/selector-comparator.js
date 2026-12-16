/* ==========================================================================
   SteelAtlas v2.0 — Selector SAE (Tab 5) y Comparador Radar Multi-Acero (Tab 6)
   Incluye puente directo hacia Brinell, Charpy, Temple/Revenido y Ficha Técnica
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

(() => {
  'use strict';

  const App = window.SteelApp;
  const Met = window.Metallurgy;

  // Presets de aplicación de ingeniería para el Selector SAE
  const ENGINEERING_PRESETS = [
    {
      id: 'shafts',
      label: 'Ejes y Transmisiones',
      ys: 450,
      elong: 14,
      familia: 'ALL',
      cond: 'ALL',
      note: 'Prioriza límite elástico medio-alto (>= 450 MPa) manteniendo suficiente ductilidad ante torsión y flexión cíclica.',
    },
    {
      id: 'gears',
      label: 'Engranajes / Alta Carga',
      ys: 700,
      elong: 12,
      familia: 'Aleados (41xx, 43xx, etc.)',
      cond: 'ALL',
      note: 'Aceros aleados templados y revenidos o normalizados de alta resistencia para transmisión de par elevado.',
    },
    {
      id: 'springs',
      label: 'Resortes y Ballestas',
      ys: 800,
      elong: 12,
      familia: 'ALL',
      cond: 'Templado y Revenido (Q&T)',
      note: 'Alto límite elástico para almacenar energía elástica sin fluencia permanente (ej. SAE 5160, 6150, 9255).',
    },
    {
      id: 'cnc',
      label: 'Mecanizado CNC Masivo',
      ys: 220,
      elong: 10,
      familia: '11xx/12xx (Resulfurados)',
      cond: 'ALL',
      note: 'Aceros resulfurados/plomados (11xx/12xx) optimizados para rotura de viruta y alta velocidad de corte.',
    },
    {
      id: 'weldable',
      label: 'Estructuras Soldables',
      ys: 220,
      elong: 22,
      familia: '10xx (Carbono simple)',
      cond: 'Laminado en caliente (Hot rolled)',
      note: 'Bajo carbono laminado en caliente: excelente soldabilidad (CE < 0.35) y amplia reserva plástica.',
    },
    {
      id: 'toughness',
      label: 'Máxima Tenacidad (Iₜ)',
      ys: 350,
      elong: 20,
      familia: 'ALL',
      cond: 'ALL',
      note: 'Equilibrio superior entre resistencia y deformación antes de fractura (Iₜ > 150 MJ/m³).',
    },
  ];

  // ============================================================
  // TAB 5: SELECTOR SAE E ÍNDICE DE TENACIDAD
  // ============================================================
  let tab5Raf = null;

  function scheduleTab5Render() {
    if (tab5Raf) cancelAnimationFrame(tab5Raf);
    tab5Raf = requestAnimationFrame(() => {
      tab5Raf = null;
      renderTab5();
    });
  }

  function initTab5Controls() {
    const DATA = App.state.data;
    const selCond = document.getElementById('select-condicion-prop');
    const selFam = document.getElementById('select-familia-prop');
    if (selCond.dataset.bound) return;
    selCond.dataset.bound = '1';

    const ysVals = DATA.registros.map(r => r.ys);
    const elVals = DATA.registros.map(r => r.elongacion);
    const minYs = Math.floor(Math.min(...ysVals) / 10) * 10;
    const maxYs = Math.ceil(Math.max(...ysVals) / 10) * 10;
    const minEl = Math.floor(Math.min(...elVals));
    const maxEl = Math.ceil(Math.max(...elVals));

    const sYs = document.getElementById('slider-ys');
    const sEl = document.getElementById('slider-elong');
    sYs.min = minYs; sYs.max = maxYs; sYs.value = 300;
    sEl.min = minEl; sEl.max = maxEl; sEl.value = 15;

    document.getElementById('lbl-ys-min').textContent = `${minYs} MPa`;
    document.getElementById('lbl-ys-max').textContent = `${maxYs} MPa`;
    document.getElementById('lbl-elong-min').textContent = `${minEl.toFixed(1)} %`;
    document.getElementById('lbl-elong-max').textContent = `${maxEl.toFixed(1)} %`;

    Object.keys(DATA.resumen_dataset.conteo_condiciones).forEach(cond => {
      const opt = document.createElement('option');
      opt.value = cond;
      opt.textContent = `${cond} (${DATA.resumen_dataset.conteo_condiciones[cond]})`;
      selCond.appendChild(opt);
    });

    Object.keys(DATA.resumen_dataset.conteo_familias).forEach(fam => {
      const opt = document.createElement('option');
      opt.value = fam;
      opt.textContent = `${fam} (${DATA.resumen_dataset.conteo_familias[fam]})`;
      selFam.appendChild(opt);
    });

    // Presets de aplicación de ingeniería
    const presetsWrap = document.getElementById('selector-presets');
    const noteEl = document.getElementById('selector-preset-note');
    presetsWrap.innerHTML = ENGINEERING_PRESETS.map(p => `
      <button type="button" data-preset-id="${p.id}" class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-blue-50 hover:text-[#1E3A8A] border border-slate-200 text-slate-700 transition">
        ${App.escapeHtml(p.label)}
      </button>
    `).join('');

    presetsWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset-id]');
      if (!btn) return;
      const p = ENGINEERING_PRESETS.find(item => item.id === btn.dataset.presetId);
      if (!p) return;

      sYs.value = p.ys;
      sEl.value = p.elong;
      selFam.value = p.familia;
      selCond.value = p.cond;
      App.state.showAllCandidates = false;
      if (noteEl) noteEl.textContent = p.note;

      presetsWrap.querySelectorAll('button').forEach(b => {
        b.classList.toggle('ring-2', b === btn);
        b.classList.toggle('ring-[#1E3A8A]', b === btn);
      });
      renderTab5();
    });

    const onChange = () => {
      App.state.showAllCandidates = false;
      scheduleTab5Render();
    };
    sYs.addEventListener('input', () => {
      document.getElementById('val-slider-ys').textContent = `${sYs.value} MPa`;
      onChange();
    });
    sEl.addEventListener('input', () => {
      document.getElementById('val-slider-elong').textContent = `${Number(sEl.value).toFixed(1)} %`;
      onChange();
    });
    selCond.addEventListener('change', onChange);
    selFam.addEventListener('change', onChange);

    document.getElementById('btn-reset-selector').addEventListener('click', () => {
      sYs.value = 300;
      sEl.value = 15;
      selCond.value = 'ALL';
      selFam.value = 'ALL';
      App.state.showAllCandidates = false;
      if (noteEl) noteEl.textContent = 'Ajusta los umbrales manualmente o elige un perfil de aplicación industrial.';
      presetsWrap.querySelectorAll('button').forEach(b => b.classList.remove('ring-2', 'ring-[#1E3A8A]'));
      renderTab5();
    });

    document.getElementById('btn-toggle-all-cand').addEventListener('click', () => {
      App.state.showAllCandidates = !App.state.showAllCandidates;
      renderTab5();
    });

    // Delegación para botones puente dentro de las tarjetas de candidatos
    document.getElementById('candidatos-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cand-action]');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      const action = btn.dataset.candAction;
      if (action === 'brinell') App.openInBrinell(id);
      else if (action === 'charpy') App.openInCharpy(id);
      else if (action === 'heat') App.openInHeatTreatment(id);
      else if (action === 'compare') App.toggleCompare(id);
      else if (action === 'datasheet') App.openDatasheet(id);
    });
  }

  function refreshTab5CompareBadges() {
    document.querySelectorAll('#candidatos-grid [data-cand-action="compare"]').forEach(btn => {
      const id = Number(btn.dataset.id);
      const pinned = App.state.compareIds.includes(id);
      btn.classList.toggle('is-pinned', pinned);
      btn.textContent = pinned ? 'Comparando ✓' : '+ Comparar';
    });
  }

  function renderTab5() {
    initTab5Controls();
    const DATA = App.state.data;
    const pt = App.getPlotlyTheme();
    const minYs = Number(document.getElementById('slider-ys').value);
    const minEl = Number(document.getElementById('slider-elong').value);
    const condFilter = document.getElementById('select-condicion-prop').value;
    const famFilter = document.getElementById('select-familia-prop').value;

    document.getElementById('val-slider-ys').textContent = `${minYs} MPa`;
    document.getElementById('val-slider-elong').textContent = `${minEl.toFixed(1)} %`;

    const matches = [];
    const nonMatches = [];

    DATA.registros.forEach(r => {
      const ok =
        r.ys >= minYs &&
        r.elongacion >= minEl &&
        (condFilter === 'ALL' || r.condicion === condFilter) &&
        (famFilter === 'ALL' || r.familia === famFilter);
      if (ok) matches.push(r);
      else nonMatches.push(r);
    });

    matches.sort((a, b) => b.indice_tenacidad - a.indice_tenacidad);
    document.getElementById('selector-match-badge').textContent = `${matches.length} de ${DATA.registros.length} cumplen`;

    if (matches.length) {
      const maxIt = matches[0].indice_tenacidad;
      const avgIt = matches.reduce((s, r) => s + r.indice_tenacidad, 0) / matches.length;
      document.getElementById('kpi-it-max').textContent = `${maxIt.toFixed(1)} MJ/m³`;
      document.getElementById('kpi-it-avg').textContent = `${avgIt.toFixed(1)} MJ/m³`;
    } else {
      document.getElementById('kpi-it-max').textContent = '—';
      document.getElementById('kpi-it-avg').textContent = '—';
    }

    // Curvas iso-tenacidad
    const isoLevels = [75, 100, 150, 200];
    const xGrid = [];
    for (let e = 8.5; e <= 34; e += 0.5) xGrid.push(e);

    const traces = isoLevels.map(lvl => {
      const xs = [];
      const ys = [];
      xGrid.forEach(e => {
        const u = (lvl * 100) / e;
        if (u >= 220 && u <= 1400) { xs.push(e); ys.push(u); }
      });
      return {
        type: 'scatter',
        mode: 'lines',
        x: xs,
        y: ys,
        line: { color: pt.isDark ? '#334155' : '#CBD5E1', width: 1.1, dash: 'dot' },
        hoverinfo: 'skip',
        showlegend: false,
      };
    });

    if (nonMatches.length) {
      traces.push({
        type: 'scatter',
        mode: 'markers',
        name: 'Fuera de criterio',
        x: nonMatches.map(r => r.elongacion),
        y: nonMatches.map(r => r.uts),
        customdata: nonMatches.map(r => [r.grado, r.condicion, r.ys, r.indice_tenacidad, r._id]),
        marker: { size: 6.5, color: pt.isDark ? '#475569' : '#CBD5E1', opacity: 0.45 },
        hovertemplate:
          '<b>SAE %{customdata[0]}</b> (fuera de filtro)<br>%{customdata[1]}<br>' +
          'UTS: %{y} MPa · YS: %{customdata[2]} MPa<br>Elong.: %{x}% · I<sub>T</sub>: %{customdata[3]:.1f} MJ/m³<extra></extra>',
      });
    }

    traces.push({
      type: 'scatter',
      mode: 'markers',
      name: 'Candidatos válidos',
      x: matches.map(r => r.elongacion),
      y: matches.map(r => r.uts),
      customdata: matches.map(r => [r.grado, r.familia, r.condicion, r.ys, r.dureza_hb, r.c_pct, r.indice_tenacidad, r._id]),
      marker: {
        size: 10.5,
        color: matches.map(r => r.indice_tenacidad),
        colorscale: [
          [0.0, '#94A3B8'],
          [0.25, '#60A5FA'],
          [0.55, '#1E3A8A'],
          [0.82, '#D97706'],
          [1.0, '#9A3412'],
        ],
        cmin: 50,
        cmax: 205,
        colorbar: { title: { text: 'I<sub>T</sub> (MJ/m³)', font: { size: 11 } }, thickness: 12, len: 0.85 },
        line: { color: pt.isDark ? '#0F172A' : '#FFFFFF', width: 1.1 },
      },
      hovertemplate:
        '<b>SAE %{customdata[0]}</b> (%{customdata[5]}% C)<br>%{customdata[1]}<br>%{customdata[2]}<br>' +
        'UTS: <b>%{y} MPa</b> · YS: <b>%{customdata[3]} MPa</b><br>' +
        'Elongación: <b>%{x}%</b> · Dureza: %{customdata[4]} HB<br>' +
        '<b>I<sub>T</sub> = %{customdata[6]:.2f} MJ/m³</b><br><i>Clic para ver Ficha Técnica</i><extra></extra>',
    });

    const annotations = [
      { x: 32.8, y: (75 * 100) / 32.8 + 18, text: '75', showarrow: false, font: { size: 10, color: pt.muted, family: 'JetBrains Mono' } },
      { x: 32.8, y: (100 * 100) / 32.8 + 18, text: '100', showarrow: false, font: { size: 10, color: pt.muted, family: 'JetBrains Mono' } },
      { x: 32.8, y: (150 * 100) / 32.8 + 18, text: '150', showarrow: false, font: { size: 10, color: pt.muted, family: 'JetBrains Mono' } },
      { x: 32.8, y: (200 * 100) / 32.8 + 18, text: '200 MJ/m³', showarrow: false, font: { size: 10, color: pt.muted, family: 'JetBrains Mono' } },
    ];

    Plotly.react('chart-tenacidad', traces, App.getBaseLayout({
      margin: { t: 14, r: 22, b: 48, l: 58 },
      xaxis: { title: 'Elongación a la Fractura (%)', gridcolor: pt.grid, zeroline: false, range: [8, 35] },
      yaxis: { title: 'Resistencia Última a la Tracción — UTS (MPa)', gridcolor: pt.grid, zeroline: false, range: [220, 1400] },
      showlegend: false,
      annotations,
      shapes: [{ type: 'line', x0: minEl, x1: minEl, y0: 220, y1: 1400, line: { color: '#D97706', width: 1.3, dash: 'dash' } }],
    }), App.PLOTLY_CONFIG);

    const plotEl = document.getElementById('chart-tenacidad');
    if (!plotEl.dataset.clickBound) {
      plotEl.dataset.clickBound = '1';
      plotEl.on('plotly_click', (evt) => {
        const cd = evt?.points?.[0]?.customdata;
        const recId = cd && cd.length >= 8 ? cd[7] : (cd && cd.length >= 5 ? cd[4] : null);
        if (recId !== null && recId !== undefined) App.openDatasheet(Number(recId));
      });
    }

    // Tarjetas de candidatos con puente directo
    const grid = document.getElementById('candidatos-grid');
    const toggleBtn = document.getElementById('btn-toggle-all-cand');
    const subtitle = document.getElementById('candidatos-subtitulo');

    if (!matches.length) {
      toggleBtn.classList.add('hidden');
      subtitle.textContent = 'Ningún grado cumple simultáneamente las restricciones actuales.';
      grid.innerHTML = `
        <div class="md:col-span-2 lg:col-span-3 sci-card p-8 text-center text-slate-500 text-sm">
          No se encontraron aceros con <strong>YS &ge; ${minYs} MPa</strong> y <strong>Elongación &ge; ${minEl.toFixed(1)} %</strong>. Ajusta los deslizadores o selecciona "Todas las condiciones / familias".
        </div>
      `;
      return;
    }

    const limit = App.state.showAllCandidates ? matches.length : Math.min(9, matches.length);
    if (matches.length > 9) {
      toggleBtn.classList.remove('hidden');
      toggleBtn.textContent = App.state.showAllCandidates ? 'Mostrar solo Top 9' : `Ver todos (${matches.length})`;
    } else {
      toggleBtn.classList.add('hidden');
    }
    subtitle.textContent = `Mostrando ${limit} de ${matches.length} aceros válidos ordenados por mayor Índice de Tenacidad (Iₜ).`;

    grid.innerHTML = matches.slice(0, limit).map((r, idx) => {
      const spec = Met.calcSpecificStrength(r);
      const ce = Met.calcCarbonEquivalent(r);
      const pinned = App.state.compareIds.includes(r._id);

      return `
        <div class="sci-card p-4 hover:border-[#1E3A8A]/50 transition flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-[11px] font-mono-num font-bold text-slate-400">#${idx + 1}</span>
                  <h4 class="text-base font-bold font-mono-num text-[#1E3A8A]">SAE ${App.escapeHtml(r.grado)}</h4>
                </div>
                <p class="text-[11px] text-slate-500 mt-0.5">${App.escapeHtml(r.familia)} · <span class="font-mono-num">${r.c_pct}% C</span></p>
              </div>
              <div class="text-right">
                <span class="inline-block px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-xs font-mono-num font-bold text-[#B45309]">
                  I<sub>T</sub> ${r.indice_tenacidad.toFixed(1)}
                </span>
                <p class="text-[10px] text-slate-400 mt-0.5">MJ/m³</p>
              </div>
            </div>

            <div class="mt-2 flex flex-wrap items-center gap-1.5">
              <span class="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                <span class="w-2 h-2 rounded-full" style="background:${App.CONDITION_COLORS[r.condicion] || '#1E3A8A'}"></span>
                ${App.escapeHtml(App.shortCond(r.condicion))}
              </span>
              <span class="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-slate-100 text-slate-600" title="Resistencia específica YS / densidad">
                YS/ρ ${spec.ysSpec}
              </span>
              <span class="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-slate-100 text-slate-600" title="${App.escapeHtml(ce.label)}">
                CE ${ce.ce}
              </span>
            </div>
          </div>

          <div class="grid grid-cols-4 gap-2 pt-2.5 border-t border-slate-100 text-center">
            <div>
              <p class="text-[10px] text-slate-400">UTS</p>
              <p class="text-xs font-mono-num font-semibold text-slate-900">${r.uts}</p>
            </div>
            <div>
              <p class="text-[10px] text-slate-400">YS</p>
              <p class="text-xs font-mono-num font-semibold text-[#1E3A8A]">${r.ys}</p>
            </div>
            <div>
              <p class="text-[10px] text-slate-400">Elong.</p>
              <p class="text-xs font-mono-num font-semibold text-[#D97706]">${r.elongacion}%</p>
            </div>
            <div>
              <p class="text-[10px] text-slate-400">Dureza</p>
              <p class="text-xs font-mono-num font-semibold text-slate-700">${Number(r.dureza_hb).toFixed(0)} HB</p>
            </div>
          </div>

          <!-- Puente Directo a Laboratorios, Temple, Comparador y Ficha -->
          <div class="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5 no-print">
            <button type="button" data-cand-action="brinell" data-id="${r._id}" class="bridge-btn" title="Ensayar dureza de este acero en Brinell">Brinell</button>
            <button type="button" data-cand-action="charpy" data-id="${r._id}" class="bridge-btn" title="Ensayar impacto de este acero en Charpy">Charpy</button>
            <button type="button" data-cand-action="heat" data-id="${r._id}" class="bridge-btn" title="Estimar temple y revenido">Temple</button>
            <button type="button" data-cand-action="compare" data-id="${r._id}" class="bridge-btn ${pinned ? 'is-pinned' : ''}" title="Fijar en Comparador Radar">${pinned ? 'Comparando ✓' : '+ Comparar'}</button>
            <button type="button" data-cand-action="datasheet" data-id="${r._id}" class="bridge-btn ml-auto" title="Ver y exportar Ficha Técnica">Ficha</button>
          </div>
        </div>
      `;
    }).join('');
  }

  // ============================================================
  // TAB 6: COMPARADOR MULTI-ACERO CON GRÁFICO DE RADAR
  // ============================================================
  const RADAR_PALETTE = ['#2563EB', '#D97706', '#059669'];

  function ensureDefaultCompareSelection() {
    if (App.state.compareIds.length >= 2) return;
    const defaults = [
      App.findRecord('1018', 'Cold drawn'),
      App.findRecord('1045', 'Hot rolled'),
      App.findRecord('4140', 'Templado y Revenido'),
    ].filter(Boolean);

    defaults.forEach(r => {
      if (!App.state.compareIds.includes(r._id) && App.state.compareIds.length < 3) {
        App.state.compareIds.push(r._id);
      }
    });
    App.updateCompareTray();
  }

  function initTab6Controls() {
    const presetsEl = document.getElementById('compare-presets');
    if (presetsEl.dataset.bound) return;
    presetsEl.dataset.bound = '1';

    const presets = [
      {
        label: 'Clásico: 1018 vs 1045 vs 4140 Q&T',
        picks: [['1018', 'Cold drawn'], ['1045', 'Hot rolled'], ['4140', 'Templado']],
      },
      {
        label: 'Carbono 1020 vs 1045 vs 1095',
        picks: [['1020', 'Hot rolled'], ['1045', 'Hot rolled'], ['1095', 'Hot rolled']],
      },
      {
        label: 'Aleados Q&T: 4130 vs 4140 vs 4340',
        picks: [['4130', 'Templado'], ['4140', 'Templado'], ['4340', 'Templado']],
      },
      {
        label: 'Norm. vs Recoc. en SAE 4140',
        picks: [['4140', 'Normalizado'], ['4140', 'Recocido'], ['4140', 'Templado']],
      },
    ];

    presetsEl.innerHTML = presets.map((p, i) => `
      <button type="button" data-cp-idx="${i}" class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-blue-50 hover:text-[#1E3A8A] border border-slate-200 text-slate-700 transition">
        ${App.escapeHtml(p.label)}
      </button>
    `).join('');

    presetsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cp-idx]');
      if (!btn) return;
      const p = presets[Number(btn.dataset.cpIdx)];
      App.state.compareIds = p.picks.map(([g, c]) => App.findRecord(g, c)?._id).filter(id => id !== undefined && id !== null);
      App.updateCompareTray();
      renderTab6();
    });
  }

  function renderTab6() {
    initTab6Controls();
    ensureDefaultCompareSelection();

    const DATA = App.state.data;
    const pt = App.getPlotlyTheme();
    const slotsEl = document.getElementById('compare-slots');

    const optionsHtml = DATA.registros.map(r =>
      `<option value="${r._id}">SAE ${App.escapeHtml(r.grado)} — ${App.escapeHtml(App.shortCond(r.condicion))} (${r.uts} MPa · ${r.c_pct}% C)</option>`
    ).join('');

    // Renderizar 3 selectores de ranura
    slotsEl.innerHTML = [0, 1, 2].map(slotIdx => {
      const recId = App.state.compareIds[slotIdx];
      const rec = recId !== undefined ? App.getRecordById(recId) : null;
      const col = RADAR_PALETTE[slotIdx];

      return `
        <div class="sci-card p-4 border-t-4" style="border-top-color: ${col}">
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="text-xs font-bold uppercase tracking-wider" style="color: ${col}">Acero #${slotIdx + 1}</span>
            ${rec ? `<button type="button" data-slot-ficha="${rec._id}" class="text-[11px] font-medium text-[#1E3A8A] hover:underline">Ver ficha</button>` : '<span class="text-[11px] text-slate-400">Opcional</span>'}
          </div>
          <select data-compare-slot="${slotIdx}" class="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none">
            <option value="">— Sin seleccionar —</option>
            ${optionsHtml}
          </select>
          ${rec ? `
            <div class="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-mono-num text-slate-600">
              <span class="px-1.5 py-0.5 rounded bg-slate-100">UTS ${rec.uts}</span>
              <span class="px-1.5 py-0.5 rounded bg-slate-100">YS ${rec.ys}</span>
              <span class="px-1.5 py-0.5 rounded bg-slate-100">${Number(rec.dureza_hb).toFixed(0)} HB</span>
              <span class="px-1.5 py-0.5 rounded bg-slate-100">Iₜ ${rec.indice_tenacidad.toFixed(0)}</span>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    slotsEl.querySelectorAll('select[data-compare-slot]').forEach((sel, idx) => {
      const curId = App.state.compareIds[idx];
      sel.value = curId !== undefined ? String(curId) : '';
      sel.addEventListener('change', () => {
        const nextIds = [];
        slotsEl.querySelectorAll('select[data-compare-slot]').forEach(s => {
          if (s.value !== '') {
            const v = Number(s.value);
            if (!nextIds.includes(v)) nextIds.push(v);
          }
        });
        App.state.compareIds = nextIds.slice(0, 3);
        App.updateCompareTray();
        renderTab6();
      });
    });

    slotsEl.querySelectorAll('[data-slot-ficha]').forEach(btn => {
      btn.addEventListener('click', () => App.openDatasheet(Number(btn.dataset.slotFicha)));
    });

    const selectedRecords = App.state.compareIds.map(id => App.getRecordById(id)).filter(Boolean);
    if (selectedRecords.length < 2) {
      Plotly.purge('chart-radar');
      document.getElementById('compare-table-head').innerHTML = '';
      document.getElementById('compare-table-body').innerHTML = '<tr><td class="p-6 text-center text-slate-500 text-xs">Selecciona al menos 2 grados SAE arriba para generar la comparativa radial y de diferencias.</td></tr>';
      document.getElementById('compare-insights').innerHTML = '';
      return;
    }

    // Máximos de referencia del catálogo para normalizar el radar de 0 a 100%
    const maxRefs = {
      uts: Math.max(...DATA.registros.map(r => r.uts)),
      ys: Math.max(...DATA.registros.map(r => r.ys)),
      hb: Math.max(...DATA.registros.map(r => r.dureza_hb)),
      elong: Math.max(...DATA.registros.map(r => r.elongacion)),
      it: Math.max(...DATA.registros.map(r => r.indice_tenacidad)),
      mach: 175,
    };

    const axes = ['UTS (MPa)', 'Límite Elástico (YS)', 'Dureza (HB)', 'Elongación (%)', 'Tenacidad (Iₜ)', 'Maquinabilidad (%)'];
    const radarTraces = selectedRecords.map((r, i) => {
      const mach = Met.estimateMachinability(r);
      const normVals = [
        (r.uts / maxRefs.uts) * 100,
        (r.ys / maxRefs.ys) * 100,
        (r.dureza_hb / maxRefs.hb) * 100,
        (r.elongacion / maxRefs.elong) * 100,
        (r.indice_tenacidad / maxRefs.it) * 100,
        (mach / maxRefs.mach) * 100,
      ];
      const realVals = [
        `${r.uts} MPa`,
        `${r.ys} MPa`,
        `${Number(r.dureza_hb).toFixed(0)} HB`,
        `${r.elongacion.toFixed(1)} %`,
        `${r.indice_tenacidad.toFixed(1)} MJ/m³`,
        `${mach}% (vs 1212)`,
      ];
      const col = RADAR_PALETTE[i % RADAR_PALETTE.length];

      return {
        type: 'scatterpolar',
        name: `SAE ${r.grado} (${App.shortCond(r.condicion)})`,
        r: [...normVals, normVals[0]],
        theta: [...axes, axes[0]],
        customdata: [...realVals, realVals[0]],
        fill: 'toself',
        fillcolor: `${col}26`,
        line: { color: col, width: 2.4 },
        marker: { size: 6, color: col },
        hovertemplate: '<b>%{fullData.name}</b><br>%{theta}: <b>%{customdata}</b> (%{r:.1f}% del máx. catálogo)<extra></extra>',
      };
    });

    Plotly.react('chart-radar', radarTraces, App.getBaseLayout({
      margin: { t: 36, r: 62, b: 48, l: 62 },
      polar: {
        bgcolor: pt.plotBg,
        radialaxis: {
          visible: true,
          range: [0, 100],
          ticksuffix: '%',
          gridcolor: pt.grid,
          tickfont: { size: 9, color: pt.muted },
        },
        angularaxis: {
          gridcolor: pt.grid,
          tickfont: { size: 11, color: pt.text },
        },
      },
      legend: { orientation: 'h', y: -0.14, x: 0.5, xanchor: 'center', font: { size: 11 } },
    }), App.PLOTLY_CONFIG);

    // Tabla comparativa detallada con delta vs Acero #1
    const base = selectedRecords[0];
    document.getElementById('compare-table-head').innerHTML = `
      <tr>
        <th class="px-3.5 py-2.5 text-left font-semibold text-slate-700">Propiedad / Indicador</th>
        ${selectedRecords.map((r, i) => `
          <th class="px-3 py-2.5 text-right font-semibold" style="color:${RADAR_PALETTE[i]}">
            SAE ${App.escapeHtml(r.grado)}
            <span class="block text-[10px] font-normal text-slate-500">${App.escapeHtml(App.shortCond(r.condicion))}</span>
          </th>
        `).join('')}
      </tr>
    `;

    const metrics = [
      { label: 'Contenido de Carbono (% C)', get: r => r.c_pct, fmt: v => `${v.toFixed(3)} %`, higherBest: null },
      { label: 'Resistencia Última — UTS', get: r => r.uts, fmt: v => `${v} MPa`, higherBest: true },
      { label: 'Límite Elástico — YS', get: r => r.ys, fmt: v => `${v} MPa`, higherBest: true },
      { label: 'Dureza Brinell (HB)', get: r => r.dureza_hb, fmt: v => `${Number(v).toFixed(0)} HB`, higherBest: true },
      { label: 'Elongación a la Fractura', get: r => r.elongacion, fmt: v => `${v.toFixed(1)} %`, higherBest: true },
      { label: 'Índice de Tenacidad (Iₜ)', get: r => r.indice_tenacidad, fmt: v => `${v.toFixed(1)} MJ/m³`, higherBest: true },
      { label: 'Resistencia Específica (YS/ρ)', get: r => Met.calcSpecificStrength(r).ysSpec, fmt: v => `${v.toFixed(1)} kN·m/kg`, higherBest: true },
      { label: 'Maquinabilidad Est. (vs 1212)', get: r => Met.estimateMachinability(r), fmt: v => `${v}%`, higherBest: true },
      { label: 'Equivalente de Carbono (CE IIW)', get: r => Met.calcCarbonEquivalent(r).ce, fmt: v => `${v.toFixed(3)}`, higherBest: false },
    ];

    document.getElementById('compare-table-body').innerHTML = metrics.map(m => {
      const vals = selectedRecords.map(m.get);
      const bestVal = m.higherBest === null ? null : (m.higherBest ? Math.max(...vals) : Math.min(...vals));
      const baseVal = vals[0];

      return `
        <tr class="hover:bg-slate-50">
          <td class="px-3.5 py-2.5 font-medium text-slate-800 text-xs">${m.label}</td>
          ${selectedRecords.map((r, i) => {
            const v = vals[i];
            const isBest = bestVal !== null && Math.abs(v - bestVal) < 1e-6;
            let deltaHtml = '';
            if (i > 0 && baseVal > 0) {
              const pct = ((v - baseVal) / baseVal) * 100;
              const sign = pct >= 0 ? '+' : '';
              deltaHtml = `<span class="block text-[10px] font-mono-num ${pct >= 0 ? 'text-emerald-600' : 'text-rose-600'}">${sign}${pct.toFixed(1)}% vs #1</span>`;
            }
            return `
              <td class="px-3 py-2.5 text-right font-mono-num text-xs ${isBest ? 'font-bold text-[#1E3A8A]' : 'text-slate-700'}">
                ${m.fmt(v)}${isBest ? ' ★' : ''}
                ${deltaHtml}
              </td>
            `;
          }).join('')}
        </tr>
      `;
    }).join('');

    // Resumen de interpretación comparativa
    const maxUtsRec = [...selectedRecords].sort((a, b) => b.uts - a.uts)[0];
    const maxItRec = [...selectedRecords].sort((a, b) => b.indice_tenacidad - a.indice_tenacidad)[0];
    const bestMachRec = [...selectedRecords].sort((a, b) => Met.estimateMachinability(b) - Met.estimateMachinability(a))[0];

    document.getElementById('compare-insights').innerHTML = `
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
        <span class="font-bold text-[#1E3A8A]">Mayor resistencia mecánica:</span> SAE ${App.escapeHtml(maxUtsRec.grado)} (${App.shortCond(maxUtsRec.condicion)}) con <strong class="font-mono-num">${maxUtsRec.uts} MPa</strong>.
      </div>
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
        <span class="font-bold text-[#D97706]">Mejor absorción de energía:</span> SAE ${App.escapeHtml(maxItRec.grado)} (${App.shortCond(maxItRec.condicion)}) con <strong class="font-mono-num">Iₜ = ${maxItRec.indice_tenacidad.toFixed(1)} MJ/m³</strong>.
      </div>
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
        <span class="font-bold text-emerald-700">Mejor maquinabilidad:</span> SAE ${App.escapeHtml(bestMachRec.grado)} (${App.shortCond(bestMachRec.condicion)}) con <strong class="font-mono-num">${Met.estimateMachinability(bestMachRec)}%</strong> respecto al AISI 1212.
      </div>
    `;
  }

  App.registerModule('renderTab5', renderTab5);
  App.registerModule('refreshTab5CompareBadges', refreshTab5CompareBadges);
  App.registerModule('renderTab6', renderTab6);
})();
