/* ==========================================================================
   SteelAtlas v2.0 — Laboratorio Virtual Charpy de Nivel Industrial (Tab 9)
   Torre ASTM E23 (300 J), control DBTT (-60 a +80 °C) e Inspector de Fractura
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

(() => {
  'use strict';

  const App = window.SteelApp;
  const Met = window.Metallurgy;
  const Audio = window.LabAudio;

  const charpyState = {
    records: [],
    selectedIdx: 0,
    testTempC: 20,
    phase: 'idle', // idle | falling | follow | done
    animId: null,
    startTime: 0,
    angleDeg: -140,
    peakAngleDeg: null,
    impactTriggered: false,
    regime: 'ductile',
    isBrittle: false,
    energyPct: 0,
    energyJ: 0,
    shearPct: 80,
    targetFinalDeg: 90,
    bendAngle: 0,
    leftHalf: { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0 },
    rightHalf: { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0 },
    lastFrameTime: 0,
  };

  function updateCharpyInfoCards(rec, completed) {
    const phys = Met.calcCharpyAtTemp(rec, charpyState.testTempC);
    document.getElementById('charpy-val-it').textContent = `${phys.it.toFixed(1)} MJ/m³`;
    document.getElementById('charpy-val-elong').textContent = `${phys.elong.toFixed(1)} %`;
    document.getElementById('charpy-val-dbtt').textContent = `DBTT est.: ${phys.dbttC} °C`;
    document.getElementById('charpy-val-abs').textContent = completed ? `${phys.energyJ} J (${phys.energyPct}%)` : 'Pendiente';
    document.getElementById('charpy-val-angles').textContent = completed
      ? `θ₀ = 140° → θf = ${phys.thetaFDeg.toFixed(1)}°`
      : 'θ₀ = 140° → θf = —';
    document.getElementById('charpy-val-grade').textContent = `SAE ${rec.grado}`;
    document.getElementById('charpy-val-cond').textContent = `${rec.condicion} (${rec.c_pct}% C)`;

    const alertBox = document.getElementById('charpy-alert-box');
    const alertIcon = document.getElementById('charpy-alert-icon');
    const alertTitle = document.getElementById('charpy-alert-title');
    const alertDesc = document.getElementById('charpy-alert-desc');
    const regimePill = document.getElementById('charpy-regime-pill');

    if (!completed) {
      alertBox.classList.add('hidden');
      regimePill.className = 'ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600';
      regimePill.innerHTML = '<span class="w-2 h-2 rounded-full bg-slate-400"></span> Listo para impacto';
    } else if (phys.regime === 'brittle') {
      alertBox.className = 'rounded-xl p-4 border bg-rose-50 border-rose-200 flex items-start gap-3';
      alertIcon.textContent = '⚠️';
      alertTitle.className = 'text-sm font-bold text-rose-900';
      alertTitle.textContent = `Fractura Frágil por Clivaje (${phys.energyJ} J a ${phys.tempC} °C)`;
      alertDesc.className = 'text-xs sm:text-sm text-rose-800 mt-0.5 leading-relaxed';
      alertDesc.innerHTML = `La probeta de <strong>SAE ${App.escapeHtml(rec.grado)}</strong> se fracturó en dos mitades con <strong>${phys.cleavagePct}% de facetas cristalinas brillantes</strong>. El péndulo apenas cedió energía (<span class="font-mono-num">${phys.energyPct}%</span>) y ascendió hasta <strong class="font-mono-num">${phys.thetaFDeg.toFixed(1)}°</strong>.`;
      regimePill.className = 'ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200';
      regimePill.innerHTML = '<span class="w-2 h-2 rounded-full bg-rose-500"></span> Fractura Frágil';
    } else if (phys.regime === 'mixed') {
      alertBox.className = 'rounded-xl p-4 border bg-amber-50 border-amber-200 flex items-start gap-3';
      alertIcon.textContent = '⚡';
      alertTitle.className = 'text-sm font-bold text-amber-950';
      alertTitle.textContent = `Fractura Mixta de Transición (${phys.energyJ} J a ${phys.tempC} °C)`;
      alertDesc.className = 'text-xs sm:text-sm text-amber-900/90 mt-0.5 leading-relaxed';
      alertDesc.innerHTML = `Probeta cercana a su transición dúctil–frágil (<strong>DBTT ≈ ${phys.dbttC} °C</strong>): exhibe un <strong>${phys.shearPct}% de área fibrosa</strong> y <strong>${phys.cleavagePct}% de clivaje</strong>, absorbiendo <strong class="font-mono-num">${phys.energyPct}%</strong> del péndulo (<span class="font-mono-num">θf = ${phys.thetaFDeg.toFixed(1)}°</span>).`;
      regimePill.className = 'ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-[#B45309] border border-amber-200';
      regimePill.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-500"></span> Transición Mixta';
    } else {
      alertBox.className = 'rounded-xl p-4 border bg-emerald-50 border-emerald-200 flex items-start gap-3';
      alertIcon.textContent = '🛡️';
      alertTitle.className = 'text-sm font-bold text-emerald-900';
      alertTitle.textContent = `Comportamiento Dúctil / Alta Tenacidad (${phys.energyJ} J a ${phys.tempC} °C)`;
      alertDesc.className = 'text-xs sm:text-sm text-emerald-800 mt-0.5 leading-relaxed';
      alertDesc.innerHTML = `La probeta de <strong>SAE ${App.escapeHtml(rec.grado)}</strong> se deformó plásticamente en V (<span class="font-mono-num">${phys.shearPct}% desgarro fibroso</span>), absorbiendo <strong class="font-mono-num">${phys.energyPct}%</strong> de la energía del martillo (<strong class="font-mono-num">${phys.energyJ} J</strong>) y frenándolo en <strong class="font-mono-num">${phys.thetaFDeg.toFixed(1)}°</strong>.`;
      regimePill.className = 'ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200';
      regimePill.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500"></span> Comportamiento Dúctil';
    }

    const microEl = document.getElementById('charpy-micro-text');
    const condLower = rec.condicion.toLowerCase();
    let reason = '';
    if (phys.regime === 'brittle') {
      if (charpyState.testTempC < phys.dbttC) {
        reason = `La temperatura de ensayo (<span class="font-mono-num">${charpyState.testTempC} °C</span>) se ubica por debajo de la temperatura de transición dúctil–frágil estimada (<span class="font-mono-num">DBTT ≈ ${phys.dbttC} °C</span>); la movilidad de dislocaciones en la red BCC cae y favorece el clivaje transgranular.`;
      } else if (condLower.includes('frío') || condLower.includes('cold')) {
        reason = 'El <strong>estirado en frío</strong> introduce alta densidad de dislocaciones enmarañadas (acritud) que bloquean la fluencia plástica en la raíz de la entalla en V.';
      } else if (rec.familia.includes('Resulfurados')) {
        reason = 'Las inclusiones alargadas de sulfuro de manganeso (MnS) actúan como concentradores de esfuerzos que aceleran la propagación frágil bajo impacto.';
      } else {
        reason = `El elevado contenido de carbono (<span class="font-mono-num">${rec.c_pct}% C</span>) y limitada ductilidad restringen el trabajo plástico antes de la propagación de grieta.`;
      }
    } else if (phys.regime === 'mixed') {
      reason = `En la zona de transición térmica (<span class="font-mono-num">${charpyState.testTempC} °C</span> cerca de <span class="font-mono-num">DBTT ≈ ${phys.dbttC} °C</span>), coexisten zonas centrales de clivaje plano con bordes externos de corte dúctil.`;
    } else {
      if (condLower.includes('templado') || condLower.includes('q&t')) {
        reason = 'La <strong>martensita revenida</strong> con carburos finos dispersos y aleantes (Cr, Mo, Ni) combina gran resistencia con alta tenacidad al impacto en la raíz de la muesca.';
      } else if (condLower.includes('normalizado')) {
        reason = 'El <strong>normalizado</strong> refina el grano ferrito-perlítico (efecto Hall–Petch), multiplicando los límites de grano que desvían las microgrietas.';
      } else {
        reason = 'La matriz ferrítica libre de acritud absorbe extensa deformación plástica y expansión lateral antes de iniciar cualquier rasgado.';
      }
    }
    microEl.innerHTML = `<strong>SAE ${App.escapeHtml(rec.grado)}</strong> (${App.escapeHtml(rec.familia)}, ${App.escapeHtml(rec.condicion)}): ${reason}`;
  }

  // Macro-Inspector de Superficie de Fractura (Canvas secundario)
  function drawFractureSurfaceCanvas() {
    const canvas = document.getElementById('canvas-charpy-fracture');
    if (!canvas) return;
    const W = 320, H = 260;
    const ctx = App.setupHiDPICanvas(canvas, W, H);
    const rec = charpyState.records[charpyState.selectedIdx];
    if (!rec) return;
    const phys = Met.calcCharpyAtTemp(rec, charpyState.testTempC);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    const cy = H / 2 - 12;
    const boxW = 148;
    const boxH = 148;
    const x0 = cx - boxW / 2;
    const y0 = cy - boxH / 2;

    if (!charpyState.impactTriggered) {
      // Sección transversal intacta (10 × 10 mm con muesca V superior de 2 mm)
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.fillRect(x0, y0, boxW, boxH);
      ctx.strokeRect(x0, y0, boxW, boxH);
      // Zona de muesca superior
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(x0 + 2, y0 + 2, boxW - 4, 24);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MUESCA EN V (2 mm)', cx, y0 + 18);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText('SECCIÓN 10 × 10 mm', cx, cy + 12);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 9.5px "JetBrains Mono", monospace';
      ctx.fillText('Suelta el martillo para inspeccionar', cx, H - 18);
      return;
    }

    // Expansión lateral proporcional a ductilidad
    const latExp = phys.regime === 'brittle' ? 0 : phys.regime === 'mixed' ? 7 : 15;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + boxW, y0);
    ctx.quadraticCurveTo(x0 + boxW + latExp, y0 + boxH * 0.65, x0 + boxW + latExp * 0.5, y0 + boxH);
    ctx.lineTo(x0 - latExp * 0.5, y0 + boxH);
    ctx.quadraticCurveTo(x0 - latExp, y0 + boxH * 0.65, x0, y0);
    ctx.closePath();

    // Base dúctil fibrosa mate o base cristalina brillante
    if (phys.regime === 'brittle') {
      ctx.fillStyle = '#CBD5E1';
    } else if (phys.regime === 'mixed') {
      ctx.fillStyle = '#64748B';
    } else {
      ctx.fillStyle = '#475569';
    }
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.clip();

    // Banda superior de la raíz de muesca en V
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(x0 - 20, y0, boxW + 40, 22);

    // PRNG determinista para textura micro-fractográfica
    let seed = (rec._id + 11) * 7919 + Math.round((charpyState.testTempC + 100) * 13);
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    if (phys.regime === 'brittle' || phys.regime === 'mixed') {
      // Facetas cristalinas brillantes de clivaje en el centro
      const coreScale = phys.regime === 'brittle' ? 1.0 : 0.62;
      const cw = boxW * coreScale;
      const ch = (boxH - 28) * coreScale;
      const cx0 = cx - cw / 2;
      const cy0 = y0 + 24 + ((boxH - 28) - ch) * 0.45;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(cx0, cy0, cw, ch);
      const facets = phys.regime === 'brittle' ? 280 : 140;
      for (let i = 0; i < facets; i++) {
        const fx = cx0 + rand() * cw;
        const fy = cy0 + rand() * ch;
        const sz = 3 + rand() * 5;
        ctx.fillStyle = rand() > 0.45 ? '#FFFFFF' : '#94A3B8';
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + sz, fy + (rand() - 0.5) * sz);
        ctx.lineTo(fx + sz * 0.4, fy + sz);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (phys.regime !== 'brittle') {
      // Textura fibrosa de coalescencia de microhuecos (hoyuelos dúctiles) + labios de corte
      for (let i = 0; i < 320; i++) {
        const dx = x0 - 10 + rand() * (boxW + 20);
        const dy = y0 + 22 + rand() * (boxH - 22);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(30, 41, 59, 0.45)' : 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(dx, dy, 2.2, 2.2);
      }
      // Labios de corte laterales inclinados (shear lips)
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x0 + 3, y0 + 26); ctx.lineTo(x0 - latExp * 0.5 + 3, y0 + boxH - 4);
      ctx.moveTo(x0 + boxW - 3, y0 + 26); ctx.lineTo(x0 + boxW + latExp * 0.5 - 3, y0 + boxH - 4);
      ctx.stroke();
    }
    ctx.restore();

    // Leyenda inferior de % Fibroso vs % Clivaje
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Fibroso: ${phys.shearPct}%  |  Clivaje: ${phys.cleavagePct}%`, cx, H - 30);
    ctx.fillStyle = phys.regime === 'brittle' ? '#FDA4AF' : phys.regime === 'mixed' ? '#FCD34D' : '#6EE7B7';
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    ctx.fillText(`Expansión lateral est.: ${latExp > 0 ? `+${(latExp * 0.14).toFixed(1)} mm` : 'Nula (~0 mm)'}`, cx, H - 14);

    const capEl = document.getElementById('charpy-fracture-caption');
    if (capEl) {
      capEl.textContent = phys.regime === 'brittle'
        ? 'Superficie plana granular con brillo cristalino (clivaje rápido).'
        : phys.regime === 'mixed'
          ? 'Núcleo cristalino rodeado por bordes de desgarro dúctil.'
          : 'Superficie mate fibrosa con labios de corte y marcada expansión lateral.';
    }
  }

  function drawCharpyScene() {
    const canvas = document.getElementById('canvas-charpy');
    if (!canvas) return;
    const W = 760, H = 390;
    const ctx = App.setupHiDPICanvas(canvas, W, H);
    const rec = charpyState.records[charpyState.selectedIdx];
    if (!rec) return;
    const isDark = App.state.theme === 'dark';

    ctx.fillStyle = isDark ? '#0B1220' : '#F8FAFC';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = isDark ? '#1E293B' : '#E2E8F0';
    ctx.lineWidth = 0.6;
    for (let x = 20; x < W; x += 38) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 20; y < H; y += 38) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    const pivotX = 380;
    const pivotY = 172;
    const armLen = 146;
    const floorY = 346;
    const thetaToCanvasRad = (deg) => ((90 - deg) * Math.PI) / 180;

    // Dial graduado
    const dialR = 108;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.arc(pivotX, pivotY, dialR, thetaToCanvasRad(140), thetaToCanvasRad(-140), false);
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.82)';
    ctx.fill();
    ctx.strokeStyle = isDark ? '#334155' : '#CBD5E1';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    for (let deg = -140; deg <= 140; deg += 10) {
      const rad = thetaToCanvasRad(deg);
      const major = deg % 20 === 0;
      const rIn = major ? dialR - 11 : dialR - 6;
      ctx.beginPath();
      ctx.moveTo(pivotX + Math.cos(rad) * rIn, pivotY + Math.sin(rad) * rIn);
      ctx.lineTo(pivotX + Math.cos(rad) * dialR, pivotY + Math.sin(rad) * dialR);
      ctx.strokeStyle = major ? '#64748B' : (isDark ? '#334155' : '#CBD5E1');
      ctx.lineWidth = major ? 1.3 : 0.8;
      ctx.stroke();

      if (major && deg % 40 === 0) {
        const rLbl = dialR - 22;
        ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.abs(deg)}°`, pivotX + Math.cos(rad) * rLbl, pivotY + Math.sin(rad) * rLbl);
      }
    }

    const r140 = thetaToCanvasRad(-140);
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX + Math.cos(r140) * (armLen + 8), pivotY + Math.sin(r140) * (armLen + 8));
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.setLineDash([]);

    if (charpyState.peakAngleDeg !== null && charpyState.peakAngleDeg > 2) {
      const rPeak = thetaToCanvasRad(charpyState.peakAngleDeg);
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.arc(pivotX, pivotY, dialR - 2, thetaToCanvasRad(charpyState.peakAngleDeg), thetaToCanvasRad(0), false);
      ctx.closePath();
      ctx.fillStyle = charpyState.regime === 'brittle'
        ? 'rgba(225, 29, 72, 0.14)'
        : charpyState.regime === 'mixed'
          ? 'rgba(245, 158, 11, 0.14)'
          : 'rgba(16, 185, 129, 0.14)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX + Math.cos(rPeak) * (dialR + 12), pivotY + Math.sin(rPeak) * (dialR + 12));
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const tx = pivotX + Math.cos(rPeak) * (dialR + 28);
      const ty = pivotY + Math.sin(rPeak) * (dialR + 28);
      ctx.fillStyle = isDark ? '#FBBF24' : '#B45309';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`θf = ${charpyState.peakAngleDeg.toFixed(1)}°`, tx, ty);
    }
    ctx.restore();

    // Torre A-Frame y base metálica
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.fillRect(110, floorY, 540, 18);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(100, floorY + 16, 560, 10);

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pivotX - 92, floorY); ctx.lineTo(pivotX - 16, pivotY);
    ctx.moveTo(pivotX + 92, floorY); ctx.lineTo(pivotX + 16, pivotY);
    ctx.stroke();

    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(pivotX - 92, floorY); ctx.lineTo(pivotX - 16, pivotY);
    ctx.moveTo(pivotX + 92, floorY); ctx.lineTo(pivotX + 16, pivotY);
    ctx.stroke();

    const specY = pivotY + armLen + 2;
    ctx.fillStyle = '#475569';
    ctx.fillRect(pivotX - 36, specY + 6, 72, floorY - (specY + 6));
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(pivotX - 24, specY - 12, 16, 20);
    ctx.fillRect(pivotX + 8, specY - 12, 16, 20);
    ctx.restore();

    const drawHalfBar = (x, y, rot, isLeft) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = '#64748B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (isLeft) {
        ctx.moveTo(-26, -6); ctx.lineTo(0, -6); ctx.lineTo(-3, 0); ctx.lineTo(0, 6); ctx.lineTo(-26, 6);
      } else {
        ctx.moveTo(0, -6); ctx.lineTo(26, -6); ctx.lineTo(26, 6); ctx.lineTo(0, 6); ctx.lineTo(3, 0);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -5); ctx.lineTo(isLeft ? -2.5 : 2.5, 0); ctx.lineTo(0, 5);
      ctx.stroke();
      ctx.restore();
    };

    if (!charpyState.impactTriggered) {
      ctx.save();
      ctx.translate(pivotX + 2, specY);
      const barGrad = ctx.createLinearGradient(0, -8, 0, 8);
      barGrad.addColorStop(0, '#CBD5E1');
      barGrad.addColorStop(0.5, '#94A3B8');
      barGrad.addColorStop(1, '#475569');
      ctx.fillStyle = barGrad;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-28, -7); ctx.lineTo(-4, -7); ctx.lineTo(0, -1); ctx.lineTo(4, -7);
      ctx.lineTo(28, -7); ctx.lineTo(28, 7); ctx.lineTo(-28, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (charpyState.regime === 'brittle') {
      drawHalfBar(charpyState.leftHalf.x, charpyState.leftHalf.y, charpyState.leftHalf.rot, true);
      drawHalfBar(charpyState.rightHalf.x, charpyState.rightHalf.y, charpyState.rightHalf.rot, false);
    } else {
      ctx.save();
      const shiftX = Math.min(24, charpyState.bendAngle * 24);
      ctx.translate(pivotX + 6 + shiftX, specY - 2);
      const halfBend = charpyState.bendAngle * 0.72;

      ctx.save();
      ctx.rotate(-halfBend);
      ctx.fillStyle = '#64748B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-27, -6, 28, 12, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(halfBend);
      ctx.fillStyle = '#64748B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-1, -6, 28, 12, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = charpyState.regime === 'mixed' ? 'rgba(225, 29, 72, 0.8)' : 'rgba(217, 119, 6, 0.8)';
      ctx.fill();
      ctx.restore();
    }

    // Brazo y martillo pendular
    const pRad = thetaToCanvasRad(charpyState.angleDeg);
    const bobX = pivotX + Math.cos(pRad) * armLen;
    const bobY = pivotY + Math.sin(pRad) * armLen;

    ctx.save();
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(bobX, bobY); ctx.stroke();

    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(bobX, bobY); ctx.stroke();

    ctx.translate(bobX, bobY);
    ctx.rotate(pRad - Math.PI / 2);
    const hamGrad = ctx.createLinearGradient(-22, -16, 22, 16);
    hamGrad.addColorStop(0, '#2563EB');
    hamGrad.addColorStop(1, '#172554');
    ctx.fillStyle = hamGrad;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-22, -14, 44, 28, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(18, -8); ctx.lineTo(28, 0); ctx.lineTo(18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.beginPath(); ctx.arc(pivotX, pivotY, 12, 0, Math.PI * 2); ctx.fillStyle = '#1E293B'; ctx.fill();
    ctx.beginPath(); ctx.arc(pivotX, pivotY, 5, 0, Math.PI * 2); ctx.fillStyle = '#E2E8F0'; ctx.fill();

    // HUD Telemetría en vivo
    ctx.fillStyle = isDark ? '#E2E8F0' : '#1E293B';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Probeta: SAE ${rec.grado} (${App.shortCond(rec.condicion)})`, 18, 26);
    ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(`Iₜ = ${rec.indice_tenacidad.toFixed(1)} MJ/m³ · T = ${charpyState.testTempC} °C`, 18, 42);
    ctx.fillStyle = isDark ? '#60A5FA' : '#1E3A8A';
    ctx.fillText('Capacidad ASTM E23: 300 J · v₀ = 5.24 m/s', 18, 58);

    drawFractureSurfaceCanvas();
  }

  function renderCharpyHistory() {
    const tbody = document.getElementById('charpy-history-body');
    if (!tbody) return;
    if (!App.state.charpyHistory.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-4 text-center text-xs text-slate-400">Aún no se han ejecutado impactos en esta sesión.</td></tr>';
      return;
    }
    tbody.innerHTML = App.state.charpyHistory.map(item => `
      <tr class="hover:bg-slate-50">
        <td class="px-3 py-2 font-mono-num font-semibold text-[#1E3A8A]">SAE ${App.escapeHtml(item.grado)}</td>
        <td class="px-3 py-2 text-xs text-slate-600">${App.escapeHtml(App.shortCond(item.condicion))}</td>
        <td class="px-3 py-2 text-right font-mono-num text-xs">${item.tempC} °C</td>
        <td class="px-3 py-2 text-right font-mono-num font-semibold text-xs">${item.energyJ} J</td>
        <td class="px-3 py-2 text-right font-mono-num text-xs">${item.thetaF}°</td>
        <td class="px-3 py-2 text-right text-xs font-semibold ${item.regime === 'brittle' ? 'text-rose-600' : item.regime === 'mixed' ? 'text-amber-600' : 'text-emerald-600'}">${item.label}</td>
      </tr>
    `).join('');
  }

  function resetCharpy() {
    if (charpyState.animId) cancelAnimationFrame(charpyState.animId);
    charpyState.animId = null;
    charpyState.phase = 'idle';
    charpyState.angleDeg = -140;
    charpyState.peakAngleDeg = null;
    charpyState.impactTriggered = false;
    charpyState.bendAngle = 0;

    document.getElementById('charpy-btn-run').disabled = false;
    document.getElementById('charpy-live-angle').textContent = 'θ = 140.0° (Listo)';

    const rec = charpyState.records[charpyState.selectedIdx];
    if (rec) updateCharpyInfoCards(rec, false);
    drawCharpyScene();
  }

  function runCharpySimulation() {
    const rec = charpyState.records[charpyState.selectedIdx];
    if (!rec) return;
    if (charpyState.animId) cancelAnimationFrame(charpyState.animId);

    const phys = Met.calcCharpyAtTemp(rec, charpyState.testTempC);
    charpyState.phase = 'falling';
    charpyState.startTime = performance.now();
    charpyState.lastFrameTime = charpyState.startTime;
    charpyState.angleDeg = -140;
    charpyState.peakAngleDeg = 0;
    charpyState.impactTriggered = false;
    charpyState.regime = phys.regime;
    charpyState.isBrittle = phys.isBrittle;
    charpyState.energyPct = phys.energyPct;
    charpyState.energyJ = phys.energyJ;
    charpyState.shearPct = phys.shearPct;
    charpyState.targetFinalDeg = phys.thetaFDeg;
    charpyState.bendAngle = 0;

    const pivotX = 380;
    const specY = 172 + 146 + 2;
    const floorY = 346;

    charpyState.leftHalf = { x: pivotX - 10, y: specY, vx: 160, vy: -240, rot: 0, vrot: -7.5 };
    charpyState.rightHalf = { x: pivotX + 14, y: specY, vx: 300, vy: -190, rot: 0, vrot: 9.2 };

    document.getElementById('charpy-btn-run').disabled = true;
    Audio.playCharpyLatch();
    Audio.playCharpyWhoosh(0.66);

    const T_FALL = 660;
    const T_RISE = 760;
    const T_SETTLE = 860;

    function step(now) {
      const dtTotal = now - charpyState.startTime;
      const dtSec = Math.min(0.04, (now - charpyState.lastFrameTime) / 1000);
      charpyState.lastFrameTime = now;

      if (dtTotal < T_FALL) {
        const u = dtTotal / T_FALL;
        const easeIn = Math.pow(u, 1.95);
        charpyState.angleDeg = -140 * (1 - easeIn);
        document.getElementById('charpy-live-angle').textContent = `θ = ${Math.abs(charpyState.angleDeg).toFixed(1)}° (Caída)`;
      } else {
        if (!charpyState.impactTriggered) {
          charpyState.impactTriggered = true;
          charpyState.phase = 'follow';
          Audio.playCharpyImpact(charpyState.regime);
          updateCharpyInfoCards(rec, true);
        }

        const tAfter = dtTotal - T_FALL;
        if (tAfter < T_RISE) {
          const u = tAfter / T_RISE;
          const easeOut = 1 - Math.pow(1 - u, 2.2);
          charpyState.angleDeg = charpyState.targetFinalDeg * easeOut;
          charpyState.peakAngleDeg = Math.max(charpyState.peakAngleDeg || 0, charpyState.angleDeg);
          document.getElementById('charpy-live-angle').textContent = `θ = ${charpyState.angleDeg.toFixed(1)}° (Ascenso)`;
        } else if (tAfter < T_RISE + T_SETTLE) {
          const u = (tAfter - T_RISE) / T_SETTLE;
          charpyState.peakAngleDeg = charpyState.targetFinalDeg;
          const damp = Math.exp(-3.2 * u);
          charpyState.angleDeg = charpyState.targetFinalDeg * Math.cos(u * Math.PI * 1.35) * damp;
          document.getElementById('charpy-live-angle').textContent = `θf máx = ${charpyState.targetFinalDeg.toFixed(1)}°`;
        } else {
          charpyState.phase = 'done';
          charpyState.peakAngleDeg = charpyState.targetFinalDeg;
          charpyState.angleDeg = 0;
          charpyState.animId = null;
          document.getElementById('charpy-btn-run').disabled = false;
          document.getElementById('charpy-live-angle').textContent = `θf = ${charpyState.targetFinalDeg.toFixed(1)}° (${phys.energyJ} J)`;

          const label = phys.regime === 'brittle' ? 'Frágil' : phys.regime === 'mixed' ? 'Mixta' : 'Dúctil';
          App.state.charpyHistory.unshift({
            grado: rec.grado,
            condicion: rec.condicion,
            tempC: charpyState.testTempC,
            energyJ: phys.energyJ,
            thetaF: phys.thetaFDeg.toFixed(1),
            regime: phys.regime,
            label,
          });
          App.state.charpyHistory = App.state.charpyHistory.slice(0, 6);
          renderCharpyHistory();
          drawCharpyScene();
          return;
        }

        if (charpyState.regime === 'brittle') {
          const g = 680;
          [charpyState.leftHalf, charpyState.rightHalf].forEach(h => {
            h.vy += g * dtSec;
            h.x += h.vx * dtSec;
            h.y += h.vy * dtSec;
            h.rot += h.vrot * dtSec;
            if (h.y > floorY - 7) {
              h.y = floorY - 7;
              h.vy *= -0.34;
              h.vx *= 0.68;
              h.vrot *= 0.55;
            }
            if (h.x > 730) { h.x = 730; h.vx *= -0.4; }
          });
        } else {
          const targetBend = Math.min(1.05, 0.5 + (rec.elongacion / 35) * 0.5);
          charpyState.bendAngle += (targetBend - charpyState.bendAngle) * Math.min(1, dtSec * 12);
        }
      }

      drawCharpyScene();
      charpyState.animId = requestAnimationFrame(step);
    }

    charpyState.animId = requestAnimationFrame(step);
  }

  function loadSteelInCharpy(recordId) {
    if (!charpyState.records.length) {
      App.ensureTabRendered('tab9');
    }
    const idx = charpyState.records.findIndex(r => r._id === Number(recordId));
    if (idx >= 0) {
      charpyState.selectedIdx = idx;
      const sel = document.getElementById('charpy-select');
      if (sel) sel.value = String(idx);
      resetCharpy();
    }
  }

  function renderTab9() {
    const DATA = App.state.data;
    Audio.bindSoundTogglesOnce();
    const sel = document.getElementById('charpy-select');

    if (!sel.dataset.bound) {
      sel.dataset.bound = '1';
      charpyState.records = DATA.registros;

      sel.innerHTML = charpyState.records.map((r, i) => {
        const tag = (r.elongacion < 15 || r.indice_tenacidad < 85) ? 'Frágil' : 'Dúctil';
        return `<option value="${i}">SAE ${App.escapeHtml(r.grado)} — ${App.escapeHtml(r.condicion)} (Iₜ: ${r.indice_tenacidad.toFixed(1)} · Elong: ${r.elongacion}% · ${tag})</option>`;
      }).join('');

      const defIdx = charpyState.records.findIndex(r => r.grado === '6150' && r.condicion.includes('Normalizado'));
      charpyState.selectedIdx = defIdx >= 0 ? defIdx : 0;
      sel.value = String(charpyState.selectedIdx);

      const idxBrittle = charpyState.records.findIndex(r => r.grado === '1211' && r.condicion.includes('Cold drawn'));
      const idxMidBrittle = charpyState.records.findIndex(r => r.grado === '1045' && r.condicion.includes('Cold drawn'));
      const idxDuctile = charpyState.selectedIdx;
      const presets = [];
      if (idxBrittle >= 0) presets.push({ label: 'Frágil: SAE 1211 Cold drawn', idx: idxBrittle, cls: 'hover:bg-rose-50 hover:text-rose-700' });
      if (idxMidBrittle >= 0) presets.push({ label: 'Acritud: SAE 1045 Cold drawn', idx: idxMidBrittle, cls: 'hover:bg-amber-50 hover:text-[#B45309]' });
      if (idxDuctile >= 0) presets.push({ label: `Alta Tenacidad: SAE ${charpyState.records[idxDuctile].grado}`, idx: idxDuctile, cls: 'hover:bg-emerald-50 hover:text-emerald-700' });

      document.getElementById('charpy-presets').innerHTML = presets.map(p => `
        <button type="button" data-c-idx="${p.idx}" class="px-2.5 py-1 rounded-md bg-slate-100 ${p.cls} border border-slate-200 text-[11px] font-medium text-slate-700 transition">
          ${App.escapeHtml(p.label)}
        </button>
      `).join('');

      document.getElementById('charpy-presets').addEventListener('click', (e) => {
        const b = e.target.closest('[data-c-idx]');
        if (!b) return;
        charpyState.selectedIdx = Number(b.dataset.cIdx);
        sel.value = String(charpyState.selectedIdx);
        resetCharpy();
      });

      sel.addEventListener('change', () => {
        charpyState.selectedIdx = Number(sel.value);
        resetCharpy();
      });

      const tempSlider = document.getElementById('charpy-temp-slider');
      tempSlider.addEventListener('input', () => {
        charpyState.testTempC = Number(tempSlider.value);
        document.getElementById('charpy-temp-val').textContent = `${charpyState.testTempC} °C`;
        resetCharpy();
      });

      document.getElementById('charpy-btn-run').addEventListener('click', runCharpySimulation);
      document.getElementById('charpy-btn-reset').addEventListener('click', resetCharpy);
    }

    renderCharpyHistory();
    resetCharpy();
  }

  App.registerModule('renderTab9', renderTab9);
  App.registerModule('loadSteelInCharpy', loadSteelInCharpy);
  App.registerModule('drawCharpyScene', drawCharpyScene);
})();
