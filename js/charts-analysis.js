/* ==========================================================================
   SteelAtlas v2.0 — Pestañas 1 a 4 (Auditoría, %C, Procesamiento, ANOVA)
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

(() => {
  'use strict';

  const App = window.SteelApp;

  // ============================================================
  // TAB 1: AUDITORÍA Y CATÁLOGO DE 190 REGISTROS
  // ============================================================
  function renderTab1() {
    const DATA = App.state.data;
    const resumen = DATA.resumen_dataset;
    const pt = App.getPlotlyTheme();

    document.getElementById('kpi-total-registros').textContent = resumen.total_registros;
    document.getElementById('kpi-grados-unicos').textContent = resumen.total_grados_unicos;
    document.getElementById('kpi-familias').textContent = `${Object.keys(resumen.conteo_familias).length} Familias SAE`;
    document.getElementById('kpi-anomalias').textContent = `${DATA.anomalias.length} Grupos Auditados`;

    // Gráfica 1: Familias SAE
    const famEntries = Object.entries(resumen.conteo_familias).sort((a, b) => a[1] - b[1]);
    Plotly.react('chart-familias', [{
      type: 'bar',
      orientation: 'h',
      y: famEntries.map(e => e[0]),
      x: famEntries.map(e => e[1]),
      text: famEntries.map(e => `${e[1]} (${((e[1] / resumen.total_registros) * 100).toFixed(1)}%)`),
      textposition: 'outside',
      cliponaxis: false,
      marker: {
        color: famEntries.map(e => App.FAMILY_COLORS[e[0]] || App.COLORS.steel),
        line: { width: 0 },
      },
      hovertemplate: '<b>%{y}</b><br>Registros: %{x}<extra></extra>',
    }], App.getBaseLayout({
      margin: { t: 10, r: 92, b: 38, l: 175 },
      xaxis: {
        title: 'Número de registros',
        gridcolor: pt.grid,
        zeroline: false,
        automargin: true,
        range: [0, Math.max(...famEntries.map(e => e[1])) * 1.34],
      },
      yaxis: { automargin: true },
    }), App.PLOTLY_CONFIG);

    // Gráfica 2: Condiciones de procesamiento
    const condEntries = Object.entries(resumen.conteo_condiciones).sort((a, b) => a[1] - b[1]);
    Plotly.react('chart-condiciones', [{
      type: 'bar',
      orientation: 'h',
      y: condEntries.map(e => App.shortCond(e[0])),
      x: condEntries.map(e => e[1]),
      customdata: condEntries.map(e => e[0]),
      text: condEntries.map(e => `${e[1]}`),
      textposition: 'outside',
      cliponaxis: false,
      marker: {
        color: condEntries.map(e => App.CONDITION_COLORS[e[0]] || App.COLORS.steel),
      },
      hovertemplate: '<b>%{customdata}</b><br>Registros: %{x}<extra></extra>',
    }], App.getBaseLayout({
      margin: { t: 10, r: 70, b: 38, l: 120 },
      xaxis: {
        title: 'Número de registros',
        gridcolor: pt.grid,
        zeroline: false,
        automargin: true,
        range: [0, Math.max(...condEntries.map(e => e[1])) * 1.25],
      },
      yaxis: { automargin: true },
    }), App.PLOTLY_CONFIG);

    // Tarjetas de anomalías
    const anomGrid = document.getElementById('anomalias-grid');
    anomGrid.innerHTML = DATA.anomalias.map((a, idx) => `
      <div class="sci-card p-4 flex flex-col justify-between border-l-4 border-l-[#D97706]">
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-slate-900">${App.escapeHtml(a.registro)}</span>
            <span class="text-[10px] font-mono-num font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-[#B45309] border border-amber-200">Caso #${idx + 1}</span>
          </div>
          <div class="text-xs text-slate-700 leading-relaxed">
            <span class="font-semibold text-rose-700">Problema detectado:</span> ${App.escapeHtml(a.problema)}
          </div>
        </div>
        <div class="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-700 leading-relaxed">
          <span class="font-semibold text-emerald-700">Decisión aplicada:</span> ${App.escapeHtml(a.decision)}
        </div>
      </div>
    `).join('');

    // Filtro por familia en tabla
    const famSelect = document.getElementById('filter-familia-tabla');
    if (famSelect.options.length === 1) {
      Object.keys(resumen.conteo_familias).forEach(fam => {
        const opt = document.createElement('option');
        opt.value = fam;
        opt.textContent = fam;
        famSelect.appendChild(opt);
      });
    }

    if (!famSelect.dataset.bound) {
      famSelect.dataset.bound = '1';
      let searchTimer;
      document.getElementById('search-registros').addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(renderRegistrosTable, 90);
      });
      famSelect.addEventListener('change', renderRegistrosTable);
      document.querySelectorAll('#panel-tab1 th[data-sort]').forEach(th => {
        th.addEventListener('click', () => {
          const key = th.dataset.sort;
          if (App.state.sortKey === key) App.state.sortAsc = !App.state.sortAsc;
          else { App.state.sortKey = key; App.state.sortAsc = true; }
          renderRegistrosTable();
        });
      });

      // Delegación de eventos para acciones rápidas por fila
      document.getElementById('tbody-registros').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-row-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const action = btn.dataset.rowAction;
        if (action === 'datasheet') App.openDatasheet(id);
        else if (action === 'compare') App.toggleCompare(id);
        else if (action === 'brinell') App.openInBrinell(id);
        else if (action === 'charpy') App.openInCharpy(id);
        else if (action === 'heat') App.openInHeatTreatment(id);
      });
    }

    renderRegistrosTable();
  }

  function renderRegistrosTable() {
    const DATA = App.state.data;
    const q = document.getElementById('search-registros').value.trim().toLowerCase();
    const fam = document.getElementById('filter-familia-tabla').value;

    const filtered = DATA.registros.filter(r => {
      if (fam !== 'ALL' && r.familia !== fam) return false;
      if (!q) return true;
      return (
        String(r.grado).toLowerCase().includes(q) ||
        String(r.familia).toLowerCase().includes(q) ||
        String(r.condicion).toLowerCase().includes(q) ||
        String(r.condicion_original || '').toLowerCase().includes(q)
      );
    });

    filtered.sort((a, b) => {
      const va = a[App.state.sortKey];
      const vb = b[App.state.sortKey];
      if (typeof va === 'number' && typeof vb === 'number') {
        return App.state.sortAsc ? va - vb : vb - va;
      }
      return App.state.sortAsc
        ? String(va).localeCompare(String(vb), 'es', { numeric: true })
        : String(vb).localeCompare(String(va), 'es', { numeric: true });
    });

    document.getElementById('tabla-count-badge').textContent = `${filtered.length} de ${DATA.registros.length} registros`;

    const tbody = document.getElementById('tbody-registros');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="px-4 py-8 text-center text-slate-400 text-xs">No se encontraron registros que coincidan con el criterio de búsqueda.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(r => {
      const pinned = App.state.compareIds.includes(r._id);
      return `
        <tr class="hover:bg-slate-50/90 transition-colors">
          <td class="px-3 py-2 font-mono-num font-semibold text-[#1E3A8A] whitespace-nowrap">SAE ${App.escapeHtml(r.grado)}</td>
          <td class="px-3 py-2 text-slate-700 whitespace-nowrap">
            <span class="inline-flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full flex-shrink-0" style="background:${App.FAMILY_COLORS[r.familia] || '#64748B'}"></span>
              <span class="text-xs">${App.escapeHtml(r.familia)}</span>
            </span>
          </td>
          <td class="px-3 py-2 text-slate-600 text-xs" title="${App.escapeHtml(r.condicion_original || r.condicion)}">${App.escapeHtml(App.shortCond(r.condicion))}</td>
          <td class="px-3 py-2 text-right font-mono-num text-slate-700 text-xs">${Number(r.c_pct).toFixed(3)}</td>
          <td class="px-3 py-2 text-right font-mono-num font-semibold text-slate-900 text-xs">${r.uts}</td>
          <td class="px-3 py-2 text-right font-mono-num text-slate-700 text-xs">${r.ys}</td>
          <td class="px-3 py-2 text-right font-mono-num text-slate-700 text-xs">${Number(r.dureza_hb).toFixed(0)}</td>
          <td class="px-3 py-2 text-right font-mono-num text-slate-700 text-xs">${Number(r.elongacion).toFixed(1)}</td>
          <td class="px-3 py-2 text-right whitespace-nowrap no-print">
            <div class="inline-flex items-center gap-1">
              <button type="button" data-row-action="datasheet" data-id="${r._id}" class="bridge-btn" title="Ver ficha técnica">Ficha</button>
              <button type="button" data-row-action="compare" data-id="${r._id}" class="bridge-btn ${pinned ? 'is-pinned' : ''}" title="Comparar en gráfico radial">${pinned ? 'Fijado' : 'Comp.'}</button>
              <button type="button" data-row-action="brinell" data-id="${r._id}" class="bridge-btn" title="Ensayar en Brinell">HB</button>
              <button type="button" data-row-action="charpy" data-id="${r._id}" class="bridge-btn" title="Ensayar en Charpy">Charpy</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ============================================================
  // TAB 2: EFECTO DEL % DE CARBONO (SOLO 10xx POR DEFECTO)
  // ============================================================
  function initTab2Controls() {
    const DATA = App.state.data;
    const btnTodos = document.getElementById('btn-c-todos');
    const btn10xx = document.getElementById('btn-c-10xx');
    if (btnTodos.dataset.bound) return;
    btnTodos.dataset.bound = '1';

    const cTodos = DATA.correlaciones.todos;
    const c10xx = DATA.correlaciones.solo_10xx;
    document.getElementById('lbl-n-todos').textContent = `n = ${cTodos.UTS.n}`;
    document.getElementById('lbl-n-10xx').textContent = `n = ${c10xx.UTS.n}`;
    document.getElementById('exp-n-todos').textContent = `n = ${cTodos.UTS.n}`;
    document.getElementById('exp-n-10xx').textContent = `n = ${c10xx.UTS.n}`;
    document.getElementById('exp-r2-todos').textContent = `R² = ${cTodos.UTS.r2.toFixed(4)}`;
    document.getElementById('exp-r2-10xx').textContent = `R² = ${c10xx.UTS.r2.toFixed(4)}`;
    document.getElementById('exp-r2-hb-10xx').textContent = `R² = ${c10xx.Dureza_HB.r2.toFixed(4)}`;
    document.getElementById('exp-r2-ys-10xx').textContent = `R² = ${c10xx.YS.r2.toFixed(4)}`;

    const pctTodos = (cTodos.UTS.r2 * 100).toFixed(1);
    const pct10xx = (c10xx.UTS.r2 * 100).toFixed(1);
    document.getElementById('bar-lbl-todos').textContent = `${pctTodos}%`;
    document.getElementById('bar-fill-todos').style.width = `${pctTodos}%`;
    document.getElementById('bar-lbl-10xx').textContent = `${pct10xx}%`;
    document.getElementById('bar-fill-10xx').style.width = `${pct10xx}%`;

    const setMode = (mode) => {
      App.state.carbonMode = mode;
      if (mode === 'todos') {
        btnTodos.className = 'px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition bg-white text-[#1E3A8A] shadow-sm';
        btn10xx.className = 'px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition text-slate-600 hover:text-slate-900';
      } else {
        btn10xx.className = 'px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition bg-white text-[#1E3A8A] shadow-sm';
        btnTodos.className = 'px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition text-slate-600 hover:text-slate-900';
      }
      renderTab2();
    };

    btnTodos.addEventListener('click', () => setMode('todos'));
    btn10xx.addEventListener('click', () => setMode('solo_10xx'));
  }

  function renderTab2() {
    initTab2Controls();
    const DATA = App.state.data;
    const pt = App.getPlotlyTheme();
    const mode = App.state.carbonMode;
    const corrSet = DATA.correlaciones[mode];
    const rows = mode === 'solo_10xx'
      ? DATA.registros.filter(r => r.es_10xx)
      : DATA.registros;

    document.getElementById('carbon-mode-desc').innerHTML = mode === 'todos'
      ? `Vista completa: <strong>incluyendo aleados y resulfurados (n = ${rows.length})</strong>. Los aleados (41xx/43xx) endurecen por Cr, Mo, Ni y temple, generando dispersión frente al % C.`
      : `Vista principal por defecto: <strong>solo aceros al carbono simple 10xx (n = ${rows.length})</strong>. Los aleados permanecen ocultos al inicio para resaltar la tendencia lineal real del % C.`;
    document.getElementById('carbon-mode-r2-highlight').textContent = `R² (UTS) = ${corrSet.UTS.r2.toFixed(4)} · r = ${corrSet.UTS.r.toFixed(4)}`;

    const specs = [
      { corrKey: 'UTS', field: 'uts', label: 'UTS (MPa)', div: 'chart-c-UTS' },
      { corrKey: 'YS', field: 'ys', label: 'YS (MPa)', div: 'chart-c-YS' },
      { corrKey: 'Dureza_HB', field: 'dureza_hb', label: 'Dureza Brinell (HB)', div: 'chart-c-Dureza_HB' },
      { corrKey: 'Elongacion', field: 'elongacion', label: 'Elongación (%)', div: 'chart-c-Elongacion' },
    ];

    const minC = Math.min(...rows.map(r => r.c_pct));
    const maxC = Math.max(...rows.map(r => r.c_pct));
    const groupField = mode === 'todos' ? 'familia' : 'condicion';
    const colorMap = mode === 'todos' ? App.FAMILY_COLORS : App.CONDITION_COLORS;
    const uniqueGroups = [...new Set(rows.map(r => r[groupField]))];

    specs.forEach(s => {
      const st = corrSet[s.corrKey];
      const sign = st.intercepto >= 0 ? '+' : '-';
      document.getElementById(`eq-${s.corrKey}`).textContent =
        `Regresión: y = ${st.pendiente.toFixed(2)}·(%C) ${sign} ${Math.abs(st.intercepto).toFixed(2)}  (n = ${st.n})`;

      document.getElementById(`stats-${s.corrKey}`).innerHTML = `
        <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">r = ${st.r.toFixed(4)}</span>
        <span class="px-2 py-0.5 rounded bg-blue-50 text-[#1E3A8A] border border-blue-200 font-semibold">R² = ${st.r2.toFixed(4)}</span>
        <span class="px-2 py-0.5 rounded bg-amber-50 text-[#B45309] border border-amber-200">p = ${App.fmtPValue(st.p_value)}</span>
      `;

      const traces = uniqueGroups.map(g => {
        const subset = rows.filter(r => r[groupField] === g);
        return {
          type: 'scatter',
          mode: 'markers',
          name: mode === 'todos' ? g.split(' (')[0] : App.shortCond(g),
          x: subset.map(r => r.c_pct),
          y: subset.map(r => r[s.field]),
          customdata: subset.map(r => [r.grado, r.familia, r.condicion, r._id]),
          marker: {
            size: 7.5,
            color: colorMap[g] || App.COLORS.steel,
            opacity: 0.85,
            line: { color: pt.isDark ? '#0F172A' : '#FFFFFF', width: 0.9 },
          },
          hovertemplate:
            `<b>SAE %{customdata[0]}</b><br>%{customdata[1]}<br>%{customdata[2]}<br>` +
            `% C: %{x:.3f}%<br>${s.label}: %{y}<br><i>Clic para abrir Ficha Técnica</i><extra></extra>`,
        };
      });

      const xLine = [minC, maxC];
      const yLine = xLine.map(x => st.pendiente * x + st.intercepto);
      traces.push({
        type: 'scatter',
        mode: 'lines',
        name: 'Recta lineal',
        x: xLine,
        y: yLine,
        line: { color: pt.lineNeutral, width: 2.2, dash: 'dash' },
        hovertemplate: `Tendencia lineal<br>% C: %{x:.2f}%<br>${s.label} est.: %{y:.1f}<extra></extra>`,
      });

      Plotly.react(s.div, traces, App.getBaseLayout({
        margin: { l: 64, r: 18, t: 22, b: 56 },
        xaxis: { title: 'Contenido de Carbono (% C)', gridcolor: pt.grid, zeroline: false, automargin: true },
        yaxis: { title: s.label, gridcolor: pt.grid, zeroline: false, automargin: true },
        legend: { orientation: 'h', y: -0.28, x: 0.5, xanchor: 'center', font: { size: 10 } },
      }), App.PLOTLY_CONFIG);

      const divEl = document.getElementById(s.div);
      if (!divEl.dataset.clickBound) {
        divEl.dataset.clickBound = '1';
        divEl.on('plotly_click', (evt) => {
          const ptData = evt?.points?.[0]?.customdata;
          if (ptData && ptData[3] !== undefined) {
            App.openDatasheet(Number(ptData[3]));
          }
        });
      }
    });
  }

  // ============================================================
  // TAB 3: PROCESAMIENTO, RECOCIDO Y NORMALIZADO
  // ============================================================
  function initTab3Controls() {
    const btnAll = document.getElementById('btn-box-all');
    const btnMain4 = document.getElementById('btn-box-main4');
    const selPareado = document.getElementById('select-pareado-prop');
    if (btnAll.dataset.bound) return;
    btnAll.dataset.bound = '1';

    btnAll.addEventListener('click', () => {
      App.state.boxMode = 'all';
      btnAll.className = 'px-3 py-1.5 text-xs font-semibold rounded-md bg-white text-[#1E3A8A] shadow-sm transition';
      btnMain4.className = 'px-3 py-1.5 text-xs font-medium rounded-md text-slate-600 hover:text-slate-900 transition';
      renderTab3Boxplots();
    });

    btnMain4.addEventListener('click', () => {
      App.state.boxMode = 'main4';
      btnMain4.className = 'px-3 py-1.5 text-xs font-semibold rounded-md bg-white text-[#1E3A8A] shadow-sm transition';
      btnAll.className = 'px-3 py-1.5 text-xs font-medium rounded-md text-slate-600 hover:text-slate-900 transition';
      renderTab3Boxplots();
    });

    selPareado.addEventListener('change', (e) => {
      App.state.pareadoProp = e.target.value;
      renderTab3Pareado();
    });
  }

  function renderTab3() {
    initTab3Controls();
    renderTab3Boxplots();
    renderTab3Pareado();
  }

  function renderTab3Boxplots() {
    const DATA = App.state.data;
    const pt = App.getPlotlyTheme();
    const main4 = DATA.anova.UTS.grupos;
    const condOrder = App.state.boxMode === 'main4'
      ? main4
      : Object.keys(DATA.resumen_dataset.conteo_condiciones);

    const props = [
      { field: 'uts', label: 'UTS (MPa)', div: 'chart-box-uts' },
      { field: 'ys', label: 'YS (MPa)', div: 'chart-box-ys' },
      { field: 'dureza_hb', label: 'Dureza Brinell (HB)', div: 'chart-box-hb' },
      { field: 'elongacion', label: 'Elongación (%)', div: 'chart-box-elong' },
    ];

    props.forEach(p => {
      const traces = condOrder.map(cond => {
        const subset = DATA.registros.filter(r => r.condicion === cond);
        const col = App.CONDITION_COLORS[cond] || App.COLORS.steel;
        return {
          type: 'box',
          name: App.shortCond(cond),
          y: subset.map(r => r[p.field]),
          text: subset.map(r => `SAE ${r.grado} (${r.c_pct}% C)`),
          boxpoints: 'outliers',
          marker: { color: col, size: 5 },
          line: { width: 1.6 },
          fillcolor: `${col}24`,
          hovertemplate: `<b>${cond}</b><br>%{text}<br>${p.label}: %{y}<extra></extra>`,
        };
      });

      Plotly.react(p.div, traces, App.getBaseLayout({
        showlegend: false,
        margin: { t: 10, r: 14, b: 68, l: 54 },
        xaxis: { tickangle: -24, automargin: true },
        yaxis: { title: p.label, gridcolor: pt.grid, zeroline: false },
      }), App.PLOTLY_CONFIG);
    });
  }

  function renderTab3Pareado() {
    const DATA = App.state.data;
    const pt = App.getPlotlyTheme();
    const pairs = DATA.recocido_vs_normalizado;

    const avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
    const dUts = avg(pairs.map(p => p.uts_norm - p.uts_ann));
    const dYs = avg(pairs.map(p => p.ys_norm - p.ys_ann));
    const dHb = avg(pairs.map(p => p.hb_norm - p.hb_ann));
    const dElong = avg(pairs.map(p => p.elong_norm - p.elong_ann));

    document.getElementById('pareado-kpis').innerHTML = `
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
        <p class="text-[11px] text-slate-500">Δ UTS promedio (Norm − Rec)</p>
        <p class="text-base font-bold font-mono-num text-[#1E3A8A] mt-0.5">${dUts >= 0 ? '+' : ''}${dUts.toFixed(1)} MPa</p>
      </div>
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
        <p class="text-[11px] text-slate-500">Δ YS promedio (Norm − Rec)</p>
        <p class="text-base font-bold font-mono-num text-[#1E3A8A] mt-0.5">${dYs >= 0 ? '+' : ''}${dYs.toFixed(1)} MPa</p>
      </div>
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
        <p class="text-[11px] text-slate-500">Δ Dureza HB promedio</p>
        <p class="text-base font-bold font-mono-num text-[#1E3A8A] mt-0.5">${dHb >= 0 ? '+' : ''}${dHb.toFixed(1)} HB</p>
      </div>
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
        <p class="text-[11px] text-slate-500">Δ Elongación promedio</p>
        <p class="text-base font-bold font-mono-num text-[#D97706] mt-0.5">${dElong >= 0 ? '+' : ''}${dElong.toFixed(2)} %</p>
      </div>
    `;

    const propMap = {
      uts: { norm: 'uts_norm', ann: 'uts_ann', label: 'UTS (MPa)' },
      ys: { norm: 'ys_norm', ann: 'ys_ann', label: 'Límite Elástico YS (MPa)' },
      hb: { norm: 'hb_norm', ann: 'hb_ann', label: 'Dureza Brinell (HB)' },
      elong: { norm: 'elong_norm', ann: 'elong_ann', label: 'Elongación (%)' },
    };
    const cfg = propMap[App.state.pareadoProp];
    const sorted = [...pairs].sort((a, b) => b[cfg.norm] - a[cfg.norm]);
    const grados = sorted.map(p => `SAE ${p.grado}`);

    Plotly.react('chart-pareado', [
      {
        type: 'bar',
        name: 'Normalizado (aire)',
        x: grados,
        y: sorted.map(p => p[cfg.norm]),
        customdata: sorted.map(p => [p.cond_norm, p.c_pct]),
        marker: { color: '#2563EB' },
        hovertemplate: '<b>%{x}</b> (%{customdata[1]}% C)<br>Normalizado: <b>%{y}</b><br><i>%{customdata[0]}</i><extra></extra>',
      },
      {
        type: 'bar',
        name: 'Recocido (horno)',
        x: grados,
        y: sorted.map(p => p[cfg.ann]),
        customdata: sorted.map(p => [p.cond_ann, p.c_pct]),
        marker: { color: '#D97706' },
        hovertemplate: '<b>%{x}</b> (%{customdata[1]}% C)<br>Recocido: <b>%{y}</b><br><i>%{customdata[0]}</i><extra></extra>',
      },
    ], App.getBaseLayout({
      barmode: 'group',
      bargap: 0.24,
      bargroupgap: 0.08,
      margin: { t: 16, r: 16, b: 64, l: 58 },
      xaxis: { tickangle: -35, automargin: true },
      yaxis: { title: cfg.label, gridcolor: pt.grid, zeroline: false },
      legend: { orientation: 'h', y: 1.08, x: 1, xanchor: 'right' },
    }), App.PLOTLY_CONFIG);
  }

  // ============================================================
  // TAB 4: ANÁLISIS ESTADÍSTICO (ANOVA Y KRUSKAL–WALLIS)
  // ============================================================
  function initTab4Controls() {
    const container = document.getElementById('anova-prop-buttons');
    if (container.dataset.bound) return;
    container.dataset.bound = '1';

    container.querySelectorAll('.anova-prop-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        App.state.anovaProp = btn.dataset.anovaProp;
        container.querySelectorAll('.anova-prop-btn').forEach(b => {
          b.className = b.dataset.anovaProp === App.state.anovaProp
            ? 'anova-prop-btn px-3 py-1.5 text-xs font-semibold rounded-md bg-white text-[#1E3A8A] shadow-sm transition'
            : 'anova-prop-btn px-3 py-1.5 text-xs font-medium rounded-md text-slate-600 hover:text-slate-900 transition';
        });
        renderTab4();
      });
    });
  }

  function renderTab4() {
    initTab4Controls();
    const DATA = App.state.data;
    const pt = App.getPlotlyTheme();
    const prop = App.state.anovaProp;
    const d = DATA.anova[prop];
    const propLabels = {
      UTS: 'UTS (MPa)',
      YS: 'Límite Elástico YS (MPa)',
      Dureza_HB: 'Dureza Brinell (HB)',
      Elongacion: 'Elongación (%)',
    };
    const unitLabel = propLabels[prop] || prop;

    const badge = document.getElementById('anova-supuestos-badge');
    if (d.cumple_supuestos) {
      badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200';
      badge.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500"></span> Cumple supuestos paramétricos';
    } else {
      badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200';
      badge.innerHTML = '<span class="w-2 h-2 rounded-full bg-rose-500"></span> No cumple supuestos estrictos';
    }

    document.getElementById('anova-shapiro-grid').innerHTML = d.grupos.map((g, i) => {
      const p = d.shapiro_p[i];
      const ok = p >= 0.05;
      return `
        <div class="flex items-center justify-between p-2.5 rounded-lg border ${ok ? 'bg-emerald-50/60 border-emerald-200' : 'bg-rose-50/60 border-rose-200'}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full flex-shrink-0 ${ok ? 'bg-emerald-500' : 'bg-rose-500'}"></span>
            <span class="text-xs font-medium text-slate-800 truncate" title="${App.escapeHtml(g)}">${App.escapeHtml(App.shortCond(g))}</span>
          </div>
          <span class="text-xs font-mono-num font-semibold ml-2 ${ok ? 'text-emerald-700' : 'text-rose-700'}">p = ${p.toFixed(4)}</span>
        </div>
      `;
    }).join('');

    const levOk = d.levene_p >= 0.05;
    const levBox = document.getElementById('anova-levene-box');
    levBox.className = `flex items-center justify-between p-3 rounded-lg border ${levOk ? 'bg-emerald-50/60 border-emerald-200' : 'bg-rose-50/60 border-rose-200'}`;
    levBox.innerHTML = `
      <div class="flex items-center gap-2.5">
        <span class="w-3 h-3 rounded-full ${levOk ? 'bg-emerald-500' : 'bg-rose-500'}"></span>
        <div>
          <p class="text-xs font-semibold ${levOk ? 'text-emerald-900' : 'text-rose-900'}">${levOk ? 'Varianzas homogéneas (homocedasticidad)' : 'Varianzas heterogéneas (heterocedasticidad)'}</p>
          <p class="text-[11px] text-slate-600">${levOk ? 'No se rechaza igualdad de varianzas entre grupos.' : 'La dispersión difiere significativamente entre tratamientos.'}</p>
        </div>
      </div>
      <span class="text-xs font-mono-num font-bold ${levOk ? 'text-emerald-700' : 'text-rose-700'}">p = ${d.levene_p.toFixed(4)}</span>
    `;

    document.getElementById('anova-f-stat').textContent = d.F_stat.toFixed(2);
    document.getElementById('anova-p-val').textContent = App.fmtPValue(d.anova_p);
    document.getElementById('anova-verdict-param').innerHTML = d.anova_p < 0.05
      ? `<strong>Rechaza H<sub>0</sub> (p &lt; 0.001):</strong> Existen diferencias altamente significativas en las medias de <strong>${unitLabel}</strong> entre condiciones.`
      : 'No se rechaza H<sub>0</sub> (&alpha; = 0.05).';

    document.getElementById('anova-kw-stat').textContent = d.KW_stat.toFixed(2);
    document.getElementById('anova-kw-p').textContent = App.fmtPValue(d.kw_p);
    document.getElementById('anova-verdict-noparam').innerHTML = d.kw_p < 0.05
      ? `<strong>Confirmado sin normalidad (p &lt; 0.001):</strong> Las distribuciones/medianas de <strong>${unitLabel}</strong> difieren significativamente por tratamiento.`
      : 'No se rechaza H<sub>0</sub> (&alpha; = 0.05).';

    document.getElementById('anova-chart-title').textContent = `${unitLabel}: Media (± DE) vs. Mediana`;
    document.getElementById('anova-table-title').textContent = `Resumen Estadístico por Condición — ${unitLabel}`;

    const xLabels = d.grupos.map(App.shortCond);
    Plotly.react('chart-anova-summary', [
      {
        type: 'bar',
        name: 'Media ± DE',
        x: xLabels,
        y: d.medias,
        error_y: {
          type: 'data',
          array: d.desv_est,
          visible: true,
          color: pt.lineNeutral,
          thickness: 1.6,
          width: 5,
        },
        marker: { color: '#2563EB', opacity: 0.86 },
        hovertemplate: '<b>%{x}</b><br>Media: %{y:.1f}<extra></extra>',
      },
      {
        type: 'scatter',
        mode: 'markers',
        name: 'Mediana',
        x: xLabels,
        y: d.medianas,
        marker: { symbol: 'diamond', size: 10, color: '#D97706', line: { color: '#FFFFFF', width: 1.5 } },
        hovertemplate: '<b>%{x}</b><br>Mediana: %{y:.1f}<extra></extra>',
      },
    ], App.getBaseLayout({
      margin: { t: 16, r: 14, b: 52, l: 54 },
      yaxis: { title: unitLabel, gridcolor: pt.grid, zeroline: false },
      legend: { orientation: 'h', y: 1.12, x: 1, xanchor: 'right' },
    }), App.PLOTLY_CONFIG);

    document.getElementById('tbody-anova').innerHTML = d.grupos.map((g, i) => {
      const sp = d.shapiro_p[i];
      const ok = sp >= 0.05;
      return `
        <tr class="hover:bg-slate-50">
          <td class="px-3.5 py-2.5 font-medium text-slate-900">
            <span class="inline-flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background:${App.CONDITION_COLORS[g] || '#2563EB'}"></span>
              ${App.escapeHtml(g)}
            </span>
          </td>
          <td class="px-3 py-2.5 text-right font-mono-num text-slate-600">${d.n_por_grupo[i]}</td>
          <td class="px-3 py-2.5 text-right font-mono-num font-semibold text-[#1E3A8A]">${d.medias[i].toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right font-mono-num text-slate-600">± ${d.desv_est[i].toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right font-mono-num font-semibold text-[#D97706]">${d.medianas[i].toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right font-mono-num">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}">
              ${sp.toFixed(4)}
            </span>
          </td>
        </tr>
      `;
    }).join('');
  }

  App.registerModule('renderTab1', renderTab1);
  App.registerModule('renderRegistrosTable', renderRegistrosTable);
  App.registerModule('renderTab2', renderTab2);
  App.registerModule('renderTab3', renderTab3);
  App.registerModule('renderTab4', renderTab4);
})();
