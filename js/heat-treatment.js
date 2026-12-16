/* ==========================================================================
   SteelAtlas v2.0 — Estimador Interactivo de Temple y Revenido (Tab 7)
   Temperaturas críticas Ac1/Ac3/Ms, medio de temple, curva 200–650 °C y microestructura
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

(() => {
  'use strict';

  const App = window.SteelApp;
  const Met = window.Metallurgy;

  const heatState = {
    selectedId: 0,
    temperC: 540,
    microMode: 'qt', // 'qt' | 'catalog'
  };

  function renderHeatMicroCanvas() {
    const rec = App.getRecordById(heatState.selectedId);
    const canvas = document.getElementById('canvas-heat-micro');
    if (!rec || !canvas) return;

    Met.drawMicrostructureCanvas(canvas, rec, {
      width: 440,
      height: 220,
      mode: heatState.microMode,
      temperC: heatState.temperC,
    });

    const cap = document.getElementById('heat-micro-caption');
    if (cap) {
      if (heatState.microMode === 'qt') {
        const curve = Met.calcTemperingCurve(rec);
        const pt = curve.evalAtTemp(heatState.temperC);
        cap.innerHTML = `<strong>Martensita Revenida a ${heatState.temperC} °C:</strong> ${App.escapeHtml(pt.micro)}`;
      } else {
        const ph = Met.calcEquilibriumPhases(rec.c_pct);
        cap.innerHTML = `<strong>Condición catálogo (${App.escapeHtml(App.shortCond(rec.condicion))}):</strong> Ferrita α ≈ ${ph.ferritePct}% · Perlita ≈ ${ph.pearlitePct}%${ph.cementiteNetPct > 0 ? ` · Cementita proeutectoide ≈ ${ph.cementiteNetPct}%` : ''}.`;
      }
    }
  }

  function updateTemperingReadouts(rec) {
    const curve = Met.calcTemperingCurve(rec);
    const pt = curve.evalAtTemp(heatState.temperC);

    document.getElementById('val-temper-temp').textContent = `${heatState.temperC} °C`;
    document.getElementById('heat-kpi-hrc').textContent = `${pt.hrc.toFixed(1)} HRC`;
    document.getElementById('heat-kpi-hb').textContent = `${pt.hb} HB`;
    document.getElementById('heat-kpi-uts').textContent = `~${pt.utsEst} MPa`;
    document.getElementById('heat-kpi-charpy').textContent = `~${pt.charpyJ} J`;

    document.getElementById('heat-stage-title').textContent = pt.stage;
    document.getElementById('heat-stage-desc').textContent = pt.micro;
  }

  function renderTemperingChart(rec) {
    const DATA = App.state.data;
    const ptTheme = App.getPlotlyTheme();
    const curve = Met.calcTemperingCurve(rec);
    const curPt = curve.evalAtTemp(heatState.temperC);

    const traces = [
      {
        type: 'scatter',
        mode: 'lines',
        name: 'Dureza estimada (HRC)',
        x: curve.temps,
        y: curve.hrcSeries,
        line: { color: '#2563EB', width: 3 },
        hovertemplate: 'Revenido: %{x} °C<br>Dureza: <b>%{y:.1f} HRC</b><extra></extra>',
      },
      {
        type: 'scatter',
        mode: 'lines',
        name: 'Tenacidad Charpy est. (J)',
        x: curve.temps,
        y: curve.charpySeries,
        yaxis: 'y2',
        line: { color: '#D97706', width: 3 },
        hovertemplate: 'Revenido: %{x} °C<br>Charpy est.: <b>%{y} J</b><extra></extra>',
      },
      {
        type: 'scatter',
        mode: 'markers',
        name: `Punto actual (${heatState.temperC} °C)`,
        x: [heatState.temperC, heatState.temperC],
        y: [curPt.hrc],
        marker: { size: 11, color: '#2563EB', line: { color: '#FFFFFF', width: 2 } },
        showlegend: false,
        hoverinfo: 'skip',
      },
    ];

    // Si existe un registro real Q&T a 540 °C en el catálogo para este mismo grado, marcarlo como referencia
    const realQt = DATA.registros.find(r =>
      String(r.grado) === String(rec.grado) && r.condicion.includes('Templado y Revenido')
    );
    if (realQt) {
      const realHrc = Met.hbToHrc(realQt.dureza_hb);
      if (realHrc !== null) {
        traces.push({
          type: 'scatter',
          mode: 'markers',
          name: `Dato real catálogo Q&T (${realQt.dureza_hb} HB)`,
          x: [540],
          y: [realHrc],
          marker: { symbol: 'star', size: 14, color: '#059669', line: { color: '#FFFFFF', width: 1.5 } },
          hovertemplate: `<b>Dato real SAE ${realQt.grado} Q&T (540 °C)</b><br>${realQt.dureza_hb} HB (≈ ${realHrc} HRC)<br>UTS: ${realQt.uts} MPa<extra></extra>`,
        });
      }
    }

    Plotly.react('chart-tempering', traces, App.getBaseLayout({
      margin: { t: 24, r: 58, b: 48, l: 56 },
      xaxis: { title: 'Temperatura de Revenido (°C)', gridcolor: ptTheme.grid, range: [195, 655] },
      yaxis: { title: 'Dureza Rockwell C (HRC)', gridcolor: ptTheme.grid, range: [10, 68], zeroline: false },
      yaxis2: {
        title: 'Energía Charpy Est. (J)',
        overlaying: 'y',
        side: 'right',
        range: [0, 185],
        showgrid: false,
        zeroline: false,
      },
      legend: { orientation: 'h', y: 1.13, x: 0.5, xanchor: 'center', font: { size: 11 } },
      shapes: [
        // Banda de fragilidad de revenido (TME: 300–350 °C)
        {
          type: 'rect',
          xref: 'x',
          yref: 'paper',
          x0: 300,
          x1: 350,
          y0: 0,
          y1: 1,
          fillcolor: 'rgba(225, 29, 72, 0.12)',
          line: { width: 0 },
        },
        // Cursor vertical sincronizado con slider
        {
          type: 'line',
          xref: 'x',
          yref: 'paper',
          x0: heatState.temperC,
          x1: heatState.temperC,
          y0: 0,
          y1: 1,
          line: { color: ptTheme.lineNeutral, width: 1.6, dash: 'dash' },
        },
      ],
      annotations: [
        {
          x: 325,
          y: 0.96,
          yref: 'paper',
          text: 'Zona TME<br>(300–350°C)',
          showarrow: false,
          font: { size: 9, color: '#E11D48', family: 'JetBrains Mono' },
        },
      ],
    }), App.PLOTLY_CONFIG);
  }

  function renderHeatDetails() {
    const rec = App.getRecordById(heatState.selectedId);
    if (!rec) return;

    const crit = Met.calcCriticalTemps(rec);
    const ce = Met.calcCarbonEquivalent(rec);
    const quench = Met.calcHardenabilityAndQuench(rec);

    const lowCarbonAlert = document.getElementById('heat-lowcarbon-alert');
    lowCarbonAlert.classList.toggle('hidden', !crit.isLowCarbon);

    document.getElementById('heat-ac1').textContent = `${crit.ac1} °C`;
    document.getElementById('heat-ac3-label').textContent = `Temperatura ${crit.upperLabel}`;
    document.getElementById('heat-ac3').textContent = `${crit.ac3} °C`;
    document.getElementById('heat-aust').textContent = `${crit.austenitize} °C`;
    document.getElementById('heat-ms').textContent = `${crit.ms} °C`;
    document.getElementById('heat-ce').textContent = `CE = ${ce.ce} · ${ce.label}`;

    document.getElementById('heat-quench-medium').textContent = quench.medium;
    document.getElementById('heat-quench-severity').textContent = `${quench.severity} (Índice D ≈ ${quench.hardenabilityScore})`;
    document.getElementById('heat-quench-risk').textContent = quench.risk;
    document.getElementById('heat-quench-note').textContent = quench.note;

    updateTemperingReadouts(rec);
    renderTemperingChart(rec);
    renderHeatMicroCanvas();
  }

  function loadSteelInHeat(recordId) {
    heatState.selectedId = Number(recordId);
    const sel = document.getElementById('heat-select');
    if (sel) sel.value = String(heatState.selectedId);
    renderHeatDetails();
  }

  function renderTab7() {
    const DATA = App.state.data;
    const sel = document.getElementById('heat-select');
    if (!sel.dataset.bound) {
      sel.dataset.bound = '1';
      sel.innerHTML = DATA.registros.map(r =>
        `<option value="${r._id}">SAE ${App.escapeHtml(r.grado)} — ${App.escapeHtml(App.shortCond(r.condicion))} (${r.c_pct}% C · ${r.uts} MPa)</option>`
      ).join('');

      const defRec = App.state.heatRecordId !== null
        ? App.getRecordById(App.state.heatRecordId)
        : (App.findRecord('4140', 'Templado') || App.findRecord('1045', 'Hot rolled') || DATA.registros[0]);
      heatState.selectedId = defRec ? defRec._id : 0;
      sel.value = String(heatState.selectedId);

      // Botones rápidos de grados representativos
      const quickGrades = ['1018', '1045', '1080', '4140', '4340', '5160', '6150'];
      const quickHtml = quickGrades.map(g => {
        const match = App.findRecord(g, 'Templado') || App.findRecord(g, 'Normalizado') || App.findRecord(g, '');
        if (!match) return '';
        return `<button type="button" data-heat-id="${match._id}" class="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-[#1E3A8A] border border-slate-200 text-[11px] font-mono-num font-semibold text-slate-700 transition">SAE ${g}</button>`;
      }).join('');
      document.getElementById('heat-presets').innerHTML = quickHtml;

      document.getElementById('heat-presets').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-heat-id]');
        if (!btn) return;
        loadSteelInHeat(Number(btn.dataset.heatId));
      });

      sel.addEventListener('change', () => {
        heatState.selectedId = Number(sel.value);
        renderHeatDetails();
      });

      const slider = document.getElementById('slider-temper');
      slider.addEventListener('input', () => {
        heatState.temperC = Number(slider.value);
        const rec = App.getRecordById(heatState.selectedId);
        if (!rec) return;
        updateTemperingReadouts(rec);
        renderTemperingChart(rec);
        renderHeatMicroCanvas();
      });

      const btnQt = document.getElementById('btn-heat-micro-qt');
      const btnEq = document.getElementById('btn-heat-micro-eq');
      btnQt.addEventListener('click', () => {
        heatState.microMode = 'qt';
        btnQt.className = 'px-2.5 py-1 text-[11px] font-semibold rounded-md bg-white text-[#1E3A8A] shadow-sm transition';
        btnEq.className = 'px-2.5 py-1 text-[11px] font-medium rounded-md text-slate-600 transition';
        renderHeatMicroCanvas();
      });
      btnEq.addEventListener('click', () => {
        heatState.microMode = 'catalog';
        btnEq.className = 'px-2.5 py-1 text-[11px] font-semibold rounded-md bg-white text-[#1E3A8A] shadow-sm transition';
        btnQt.className = 'px-2.5 py-1 text-[11px] font-medium rounded-md text-slate-600 transition';
        renderHeatMicroCanvas();
      });
    }

    renderHeatDetails();
  }

  App.registerModule('renderTab7', renderTab7);
  App.registerModule('loadSteelInHeat', loadSteelInHeat);
  App.registerModule('renderHeatMicroCanvas', renderHeatMicroCanvas);
})();
