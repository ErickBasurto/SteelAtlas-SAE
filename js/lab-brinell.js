/* ==========================================================================
   SteelAtlas v2.0 — Laboratorio Virtual Brinell de Nivel Industrial (Tab 8)
   Prensa ASTM E10 (3000/1500/500 kgf), telemetría P–h y microscopio campo claro/oscuro
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

(() => {
  'use strict';

  const App = window.SteelApp;
  const Met = window.Metallurgy;
  const Audio = window.LabAudio;

  const brinellState = {
    records: [],
    selectedIdx: 0,
    loadTargetKgf: 3000, // 3000 (HBW 10/3000), 1500, 500
    darkFieldScope: false,
    phase: 'idle', // idle | descend | indent | dwell | retract | done
    animId: null,
    startTime: 0,
    pistonProgress: 0,
    indentFraction: 0,
    loadKgf: 0,
    hasImprint: false,
    impactSoundPlayed: false,
    releaseSoundPlayed: false,
    telemetryPts: [],
  };

  function calcBrinellPhysics(hb, loadP = 3000) {
    const D = 10.0;
    const P = Number(loadP) || 3000.0;
    const safeHb = Math.max(40, Number(hb) || 150);
    const inner = D - (2 * P) / (Math.PI * D * safeHb);
    const d = Math.sqrt(Math.max(0.01, D * D - inner * inner));
    const h = (D - Math.sqrt(Math.max(0, D * D - d * d))) / 2;
    const ratio = d / D;
    const hrc = Met.hbToHrc(safeHb);
    return { D, P, hb: safeHb, d, h, ratio, hrc };
  }

  function updateBrinellCards(rec, showMeasured) {
    const phys = calcBrinellPhysics(rec.dureza_hb, brinellState.loadTargetKgf);
    document.getElementById('brinell-val-hb').textContent = `${phys.hb.toFixed(0)} HBW`;
    document.getElementById('brinell-val-hrc').textContent = phys.hrc !== null ? `≈ ${phys.hrc} HRC (ASTM E140)` : 'Escala HRB (< 152 HB)';
    document.getElementById('brinell-val-grade').textContent = `SAE ${rec.grado} · ${App.shortCond(rec.condicion)}`;
    document.getElementById('brinell-val-d').textContent = showMeasured ? `${phys.d.toFixed(3)} mm` : 'Pendiente';
    document.getElementById('brinell-val-h').textContent = showMeasured ? `${phys.h.toFixed(3)} mm` : 'Pendiente';
    document.getElementById('brinell-val-ratio').textContent = showMeasured ? phys.ratio.toFixed(3) : '—';

    const astmEl = document.getElementById('brinell-val-astm');
    if (showMeasured) {
      if (phys.ratio >= 0.24 && phys.ratio <= 0.60) {
        astmEl.textContent = `Válido ASTM E10 (0.24–0.60) · Carga ${phys.P} kgf`;
      } else if (phys.ratio < 0.24) {
        astmEl.textContent = 'Huella muy pequeña (d/D < 0.24): aumentar carga';
      } else {
        astmEl.textContent = 'Huella amplia (d/D > 0.60): probar 1500 o 500 kgf';
      }
    } else {
      astmEl.textContent = 'Rango óptimo ASTM E10: 0.24–0.60';
    }

    const tierBadge = document.getElementById('brinell-tier-badge');
    const interpText = document.getElementById('brinell-interp-text');
    const interpCard = document.getElementById('brinell-interp-card');

    let tier, badgeCls, borderCls, text;
    if (phys.hb < 140) {
      tier = 'Blando / Alta Maquinabilidad';
      badgeCls = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
      borderCls = 'border-l-emerald-600';
      text = `Con <strong>${phys.hb.toFixed(0)} HBW</strong> (huella amplia de <strong class="font-mono-num">${phys.d.toFixed(2)} mm</strong> y profundidad <strong class="font-mono-num">${phys.h.toFixed(3)} mm</strong> bajo <span class="font-mono-num">${phys.P} kgf</span>), <strong>SAE ${App.escapeHtml(rec.grado)}</strong> (${App.escapeHtml(rec.condicion)}, ${rec.c_pct}% C) exhibe matriz predominantemente ferrítica de fácil conformado y excelente maquinabilidad.`;
    } else if (phys.hb <= 230) {
      tier = 'Dureza Media / Estructural';
      badgeCls = 'bg-blue-50 text-[#1E3A8A] border border-blue-200';
      borderCls = 'border-l-[#1E3A8A]';
      text = `Con <strong>${phys.hb.toFixed(0)} HBW</strong> (huella de <strong class="font-mono-num">${phys.d.toFixed(2)} mm</strong> y profundidad <strong class="font-mono-num">${phys.h.toFixed(3)} mm</strong>), <strong>SAE ${App.escapeHtml(rec.grado)}</strong> (${App.escapeHtml(rec.condicion)}, ${rec.c_pct}% C) entrega un balance óptimo entre resistencia (<span class="font-mono-num">UTS = ${rec.uts} MPa</span>) y tenacidad para ejes, pernos y componentes mecánicos.`;
    } else {
      tier = 'Alta Dureza / Antidesgaste';
      badgeCls = 'bg-amber-50 text-[#B45309] border border-amber-200';
      borderCls = 'border-l-[#D97706]';
      text = `Con <strong>${phys.hb.toFixed(0)} HBW</strong> (huella compacta de <strong class="font-mono-num">${phys.d.toFixed(2)} mm</strong> y apenas <strong class="font-mono-num">${phys.h.toFixed(3)} mm</strong> de penetración), <strong>SAE ${App.escapeHtml(rec.grado)}</strong> (${App.escapeHtml(rec.condicion)}, ${rec.c_pct}% C) resiste fuertemente la deformación plástica gracias a perlita fina, aleantes o martensita revenida.`;
    }

    tierBadge.textContent = tier;
    tierBadge.className = `text-xs font-semibold px-2.5 py-0.5 rounded-full ${badgeCls}`;
    interpCard.className = `sci-card p-5 border-l-4 ${borderCls} bg-white`;
    interpText.innerHTML = showMeasured
      ? text
      : `Probeta montada: <strong>SAE ${App.escapeHtml(rec.grado)}</strong> (${App.escapeHtml(rec.condicion)}, <span class="font-mono-num">${phys.hb.toFixed(0)} HBW</span>). Presiona <strong>"Aplicar Carga"</strong> para ejecutar el ciclo hidráulico con <span class="font-mono-num">${phys.P} kgf</span>.`;
  }

  function setBrinellStatus(label, dotColor) {
    const el = document.getElementById('brinell-status-pill');
    if (!el) return;
    el.innerHTML = `<span class="w-2 h-2 rounded-full ${dotColor}"></span> ${label}`;
  }

  function drawBrinellPressCanvas() {
    const canvas = document.getElementById('canvas-brinell-press');
    if (!canvas) return;
    const W = 560, H = 350;
    const ctx = App.setupHiDPICanvas(canvas, W, H);
    const rec = brinellState.records[brinellState.selectedIdx];
    if (!rec) return;
    const phys = calcBrinellPhysics(rec.dureza_hb, brinellState.loadTargetKgf);
    const isDark = App.state.theme === 'dark';

    // Fondo industrial técnico
    ctx.fillStyle = isDark ? '#0B1220' : '#F8FAFC';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = isDark ? '#1E293B' : '#E2E8F0';
    ctx.lineWidth = 0.7;
    for (let x = 20; x < W; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 20; y < H; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const cx = 232;
    const specTopY = 236;
    const specH = 58;
    const specW = 240;

    // Columnas de prensa con brillo metálico
    const colGrad = ctx.createLinearGradient(0, 0, 22, 0);
    colGrad.addColorStop(0, '#64748B');
    colGrad.addColorStop(0.5, '#E2E8F0');
    colGrad.addColorStop(1, '#475569');
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.fillRect(54, 22, 22, 294);
    ctx.strokeRect(54, 22, 22, 294);
    ctx.fillRect(388, 22, 22, 294);
    ctx.strokeRect(388, 22, 22, 294);

    // Cabezal superior
    const headGrad = ctx.createLinearGradient(0, 14, 0, 56);
    headGrad.addColorStop(0, '#334155');
    headGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = headGrad;
    ctx.fillRect(42, 14, 380, 42);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`PRENSA BRINELL ASTM E10 · HBW 10/${phys.P}`, cx, 38);

    // Yunque y mesa
    ctx.fillStyle = '#334155';
    ctx.fillRect(42, specTopY + specH, 380, 24);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(cx - 130, specTopY + specH - 4, 260, 8);

    // Cilindro hidráulico
    const cylGrad = ctx.createLinearGradient(cx - 42, 0, cx + 42, 0);
    cylGrad.addColorStop(0, '#172554');
    cylGrad.addColorStop(0.5, '#2563EB');
    cylGrad.addColorStop(1, '#1E3A8A');
    ctx.fillStyle = cylGrad;
    ctx.fillRect(cx - 42, 56, 84, 52);
    ctx.strokeStyle = '#0F172A';
    ctx.strokeRect(cx - 42, 56, 84, 52);

    // Geometría de indentación escalada
    const ballR = 30;
    const pxPerMm = ballR / 5.0;
    const maxVisualDepth = Math.min(24, phys.h * pxPerMm * 3.4);
    const activeFrac = brinellState.hasImprint ? 1 : brinellState.indentFraction;
    const currentCraterDepth = (brinellState.hasImprint || brinellState.indentFraction > 0)
      ? maxVisualDepth * activeFrac : 0;
    const craterHalfW = (phys.d / 2) * pxPerMm * (brinellState.hasImprint ? 1 : Math.sqrt(Math.max(0, brinellState.indentFraction)));

    const restBottomY = 172;
    const ballBottomY = restBottomY + (specTopY - restBottomY) * brinellState.pistonProgress + maxVisualDepth * brinellState.indentFraction;
    const ballCenterY = ballBottomY - ballR;

    // Vástago cromado
    const rodGrad = ctx.createLinearGradient(cx - 14, 0, cx + 14, 0);
    rodGrad.addColorStop(0, '#64748B');
    rodGrad.addColorStop(0.45, '#F8FAFC');
    rodGrad.addColorStop(1, '#475569');
    ctx.fillStyle = rodGrad;
    ctx.fillRect(cx - 14, 108, 28, Math.max(12, ballCenterY - 12 - 108));
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 14, 108, 28, Math.max(12, ballCenterY - 12 - 108));

    // Portabolas
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(cx - 22, ballCenterY - 24, 44, 16);

    // Probeta metálica cepillada con cráter + apilamiento plástico (pile-up)
    const specLeft = cx - specW / 2;
    const specRight = cx + specW / 2;
    const specGrad = ctx.createLinearGradient(0, specTopY, 0, specTopY + specH);
    specGrad.addColorStop(0, '#E2E8F0');
    specGrad.addColorStop(0.25, '#CBD5E1');
    specGrad.addColorStop(1, '#64748B');

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(specLeft, specTopY);
    if (currentCraterDepth > 0.3 && craterHalfW > 1) {
      const pileUp = Math.min(4.2, currentCraterDepth * 0.18);
      ctx.lineTo(cx - craterHalfW - 12, specTopY);
      ctx.quadraticCurveTo(cx - craterHalfW - 4, specTopY - pileUp, cx - craterHalfW, specTopY);
      ctx.quadraticCurveTo(cx, specTopY + currentCraterDepth * 1.9, cx + craterHalfW, specTopY);
      ctx.quadraticCurveTo(cx + craterHalfW + 4, specTopY - pileUp, cx + craterHalfW + 12, specTopY);
    }
    ctx.lineTo(specRight, specTopY);
    ctx.lineTo(specRight, specTopY + specH);
    ctx.lineTo(specLeft, specTopY + specH);
    ctx.closePath();
    ctx.fillStyle = specGrad;
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Contornos de esfuerzo de Hertz bajo el indentador durante la carga
    if (brinellState.loadKgf > 80) {
      ctx.clip();
      const stressAlpha = Math.min(0.65, brinellState.loadKgf / phys.P);
      [0.9, 1.45, 2.1].forEach((mult, idx) => {
        ctx.beginPath();
        ctx.ellipse(cx, specTopY + currentCraterDepth + 4, Math.max(8, craterHalfW * mult), Math.max(6, (currentCraterDepth + 8) * mult * 0.7), 0, 0, Math.PI);
        ctx.strokeStyle = idx === 0
          ? `rgba(225, 29, 72, ${stressAlpha})`
          : idx === 1
            ? `rgba(217, 119, 6, ${stressAlpha * 0.85})`
            : `rgba(37, 99, 235, ${stressAlpha * 0.65})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      });
    }
    ctx.restore();

    // Etiqueta de probeta
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SAE ${rec.grado} · ${phys.hb.toFixed(0)} HBW`, cx, specTopY + specH - 12);

    // Esfera de Carburo de Tungsteno (WC D=10mm)
    ctx.save();
    const ballGrad = ctx.createRadialGradient(cx - 10, ballCenterY - 10, 3, cx, ballCenterY, ballR);
    ballGrad.addColorStop(0, '#CBD5E1');
    ballGrad.addColorStop(0.45, '#334155');
    ballGrad.addColorStop(1, '#0F172A');
    ctx.beginPath();
    ctx.arc(cx, ballCenterY, ballR, 0, Math.PI * 2);
    ctx.fillStyle = ballGrad;
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.fillText('WC 10mm', cx, ballCenterY + 3);
    ctx.restore();

    // Vector de carga activo
    if (brinellState.loadKgf > 80) {
      const alpha = Math.min(1, brinellState.loadKgf / (phys.P * 0.8));
      ctx.save();
      ctx.strokeStyle = `rgba(217, 119, 6, ${alpha})`;
      ctx.fillStyle = `rgba(217, 119, 6, ${alpha})`;
      ctx.lineWidth = 2.6;
      const ay1 = 114, ay2 = Math.min(158, ballCenterY - 30);
      if (ay2 > ay1 + 10) {
        ctx.beginPath(); ctx.moveTo(cx + 34, ay1); ctx.lineTo(cx + 34, ay2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 28, ay2 - 6); ctx.lineTo(cx + 34, ay2 + 3); ctx.lineTo(cx + 40, ay2 - 6);
        ctx.fill();
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`P = ${Math.round(brinellState.loadKgf)} kgf`, cx + 44, (ay1 + ay2) / 2 + 4);
      }
      ctx.restore();
    }

    // Cotas finales
    if (brinellState.hasImprint && brinellState.phase === 'done') {
      ctx.save();
      ctx.strokeStyle = '#D97706';
      ctx.fillStyle = isDark ? '#FBBF24' : '#B45309';
      ctx.lineWidth = 1.4;
      const dimY = specTopY - 14;
      ctx.beginPath();
      ctx.moveTo(cx - craterHalfW, dimY); ctx.lineTo(cx + craterHalfW, dimY);
      ctx.moveTo(cx - craterHalfW, dimY - 4); ctx.lineTo(cx - craterHalfW, specTopY - 1);
      ctx.moveTo(cx + craterHalfW, dimY - 4); ctx.lineTo(cx + craterHalfW, specTopY - 1);
      ctx.stroke();
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`d = ${phys.d.toFixed(2)} mm`, cx, dimY - 5);
      ctx.fillStyle = isDark ? '#60A5FA' : '#1E3A8A';
      ctx.textAlign = 'left';
      ctx.fillText(`h = ${phys.h.toFixed(3)} mm`, cx + craterHalfW + 14, specTopY + 14);
      ctx.restore();
    }

    // Panel derecho de telemetría: Barra de carga + Osciloscopio P vs h
    const panelX = 422;
    ctx.fillStyle = isDark ? '#111827' : '#FFFFFF';
    ctx.strokeStyle = isDark ? '#334155' : '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(panelX, 22, 126, 294, 8);
    ctx.fill();
    ctx.stroke();

    // Barra vertical de carga
    const gx = panelX + 16, gy = 52, gw = 16, gh = 115;
    ctx.fillStyle = isDark ? '#1E293B' : '#E2E8F0';
    ctx.fillRect(gx, gy, gw, gh);
    const loadFrac = Math.max(0, Math.min(1, brinellState.loadKgf / phys.P));
    const fillH = gh * loadFrac;
    const gGrad = ctx.createLinearGradient(0, gy + gh, 0, gy);
    gGrad.addColorStop(0, '#2563EB');
    gGrad.addColorStop(1, '#D97706');
    ctx.fillStyle = gGrad;
    ctx.fillRect(gx, gy + gh - fillH, gw, fillH);
    ctx.strokeStyle = '#64748B';
    ctx.strokeRect(gx, gy, gw, gh);

    ctx.fillStyle = isDark ? '#CBD5E1' : '#334155';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CARGA (kgf)', panelX + 12, 38);
    ctx.fillText(`${phys.P}`, gx + gw + 8, gy + 8);
    ctx.fillText(`${Math.round(brinellState.loadKgf)}`, gx + gw + 8, gy + gh / 2);
    ctx.fillStyle = '#D97706';
    ctx.fillText(`d/D: ${brinellState.hasImprint ? phys.ratio.toFixed(2) : '—'}`, gx + gw + 8, gy + gh - 2);

    // Mini gráfica P vs h en tiempo real
    const ox = panelX + 12, oy = 194, ow = 102, oh = 96;
    ctx.fillStyle = isDark ? '#0B1220' : '#F8FAFC';
    ctx.fillRect(ox, oy, ow, oh);
    ctx.strokeStyle = isDark ? '#334155' : '#CBD5E1';
    ctx.strokeRect(ox, oy, ow, oh);
    ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.fillText('CURVA P vs h', ox + 4, oy - 6);

    if (brinellState.telemetryPts.length > 1) {
      ctx.beginPath();
      brinellState.telemetryPts.forEach((pt, idx) => {
        const px = ox + 4 + Math.min(1, pt.h / Math.max(0.05, phys.h)) * (ow - 8);
        const py = oy + oh - 4 - Math.min(1, pt.p / phys.P) * (oh - 8);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
    ctx.fillText(`h máx: ${phys.h.toFixed(2)}mm`, ox + 4, oy + oh + 13);
  }

  function drawBrinellMicroscopeCanvas() {
    const canvas = document.getElementById('canvas-brinell-microscope');
    if (!canvas) return;
    const W = 380, H = 350;
    const ctx = App.setupHiDPICanvas(canvas, W, H);
    const rec = brinellState.records[brinellState.selectedIdx];
    if (!rec) return;
    const phys = calcBrinellPhysics(rec.dureza_hb, brinellState.loadTargetKgf);
    const darkField = brinellState.darkFieldScope;

    ctx.fillStyle = '#0B1220';
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    const cy = H / 2 - 6;
    const viewR = 132;
    const pxPerMm = (viewR * 2) / 10.0;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, viewR, 0, Math.PI * 2);
    ctx.clip();

    // Superficie en campo claro vs campo oscuro
    const surfGrad = ctx.createRadialGradient(cx - 25, cy - 25, 10, cx, cy, viewR);
    if (darkField) {
      surfGrad.addColorStop(0, '#334155');
      surfGrad.addColorStop(0.7, '#1E293B');
      surfGrad.addColorStop(1, '#0F172A');
    } else {
      surfGrad.addColorStop(0, '#F8FAFC');
      surfGrad.addColorStop(0.7, '#CBD5E1');
      surfGrad.addColorStop(1, '#94A3B8');
    }
    ctx.fillStyle = surfGrad;
    ctx.fillRect(cx - viewR, cy - viewR, viewR * 2, viewR * 2);

    ctx.strokeStyle = darkField ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.16)';
    ctx.lineWidth = 0.8;
    for (let y = cy - viewR; y <= cy + viewR; y += 5) {
      ctx.beginPath(); ctx.moveTo(cx - viewR, y); ctx.lineTo(cx + viewR, y + 6); ctx.stroke();
    }

    const showCircle = brinellState.hasImprint || brinellState.indentFraction > 0.05;
    if (showCircle) {
      const scaleFrac = brinellState.hasImprint ? 1 : Math.sqrt(brinellState.indentFraction);
      const rPx = (phys.d / 2) * pxPerMm * scaleFrac;

      // Aro de deformación plástica (pile-up iluminado)
      ctx.beginPath();
      ctx.arc(cx, cy, rPx + 4, 0, Math.PI * 2);
      ctx.strokeStyle = darkField ? 'rgba(251, 191, 36, 0.72)' : 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 3;
      ctx.stroke();

      const craterGrad = ctx.createRadialGradient(cx + rPx * 0.25, cy + rPx * 0.25, rPx * 0.1, cx, cy, rPx);
      craterGrad.addColorStop(0, darkField ? '#94A3B8' : '#64748B');
      craterGrad.addColorStop(0.65, '#334155');
      craterGrad.addColorStop(1, '#0F172A');
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.fillStyle = craterGrad;
      ctx.fill();

      ctx.strokeStyle = darkField ? '#F59E0B' : '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      if (brinellState.hasImprint && brinellState.phase === 'done') {
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cx - rPx, cy - viewR); ctx.lineTo(cx - rPx, cy + viewR);
        ctx.moveTo(cx + rPx, cy - viewR); ctx.lineTo(cx + rPx, cy + viewR);
        ctx.stroke();
        ctx.setLineDash([]);

        const clampedDy = Math.min(cy + viewR - 18, cy + rPx + 20);
        ctx.strokeStyle = '#F59E0B';
        ctx.fillStyle = '#F59E0B';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(cx - rPx, clampedDy); ctx.lineTo(cx + rPx, clampedDy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - rPx, clampedDy); ctx.lineTo(cx - rPx + 6, clampedDy - 3.5); ctx.lineTo(cx - rPx + 6, clampedDy + 3.5); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx + rPx, clampedDy); ctx.lineTo(cx + rPx - 6, clampedDy - 3.5); ctx.lineTo(cx + rPx - 6, clampedDy + 3.5); ctx.fill();
      }
    }

    // Retícula milimétrica
    ctx.strokeStyle = darkField ? 'rgba(96, 165, 250, 0.55)' : 'rgba(30, 58, 138, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - viewR, cy); ctx.lineTo(cx + viewR, cy);
    ctx.moveTo(cx, cy - viewR); ctx.lineTo(cx, cy + viewR);
    ctx.stroke();

    ctx.fillStyle = darkField ? 'rgba(226, 232, 240, 0.85)' : 'rgba(15, 23, 42, 0.82)';
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let mm = -4.5; mm <= 4.5; mm += 0.5) {
      const isInt = Math.abs(mm - Math.round(mm)) < 0.01;
      const tickLen = isInt ? 7 : 3.5;
      const tx = cx + mm * pxPerMm;
      const ty = cy + mm * pxPerMm;
      ctx.beginPath();
      ctx.moveTo(tx, cy - tickLen); ctx.lineTo(tx, cy + tickLen);
      ctx.moveTo(cx - tickLen, ty); ctx.lineTo(cx + tickLen, ty);
      ctx.stroke();
      if (isInt && mm !== 0 && Math.abs(mm) <= 4) {
        ctx.fillText(`${Math.abs(mm)}`, tx, cy - 10);
      }
    }

    ctx.strokeStyle = darkField ? 'rgba(96, 165, 250, 0.2)' : 'rgba(30, 58, 138, 0.22)';
    ctx.lineWidth = 0.8;
    [2, 4, 6].forEach(diam => {
      ctx.beginPath();
      ctx.arc(cx, cy, (diam / 2) * pxPerMm, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, viewR, 0, Math.PI * 2);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    if (brinellState.hasImprint && brinellState.phase === 'done') {
      ctx.fillStyle = '#FBBF24';
      ctx.fillText(`Huella: d = ${phys.d.toFixed(3)} mm | ${phys.hb.toFixed(0)} HBW`, cx, H - 14);
    } else if (brinellState.phase !== 'idle') {
      ctx.fillStyle = '#93C5FD';
      ctx.fillText('Indentando probeta...', cx, H - 14);
    } else {
      ctx.fillStyle = '#94A3B8';
      ctx.fillText('Sin huella — Aplica carga para medir d', cx, H - 14);
    }
  }

  function drawBrinellScene() {
    drawBrinellPressCanvas();
    drawBrinellMicroscopeCanvas();
  }

  function renderBrinellHistory() {
    const tbody = document.getElementById('brinell-history-body');
    if (!tbody) return;
    if (!brinellState.records.length || !App.state.brinellHistory.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-4 text-center text-xs text-slate-400">Aún no se han ejecutado ensayos en esta sesión.</td></tr>';
      return;
    }
    tbody.innerHTML = App.state.brinellHistory.map(item => `
      <tr class="hover:bg-slate-50">
        <td class="px-3 py-2 font-mono-num font-semibold text-[#1E3A8A]">SAE ${App.escapeHtml(item.grado)}</td>
        <td class="px-3 py-2 text-xs text-slate-600">${App.escapeHtml(App.shortCond(item.condicion))}</td>
        <td class="px-3 py-2 text-right font-mono-num text-xs">${item.load} kgf</td>
        <td class="px-3 py-2 text-right font-mono-num font-semibold text-xs">${item.hb} HBW</td>
        <td class="px-3 py-2 text-right font-mono-num text-xs text-[#D97706]">${item.d} mm</td>
        <td class="px-3 py-2 text-right font-mono-num text-xs">${item.ratio}</td>
      </tr>
    `).join('');
  }

  function resetBrinell() {
    if (brinellState.animId) cancelAnimationFrame(brinellState.animId);
    brinellState.animId = null;
    brinellState.phase = 'idle';
    brinellState.pistonProgress = 0;
    brinellState.indentFraction = 0;
    brinellState.loadKgf = 0;
    brinellState.hasImprint = false;
    brinellState.impactSoundPlayed = false;
    brinellState.releaseSoundPlayed = false;
    brinellState.telemetryPts = [];

    document.getElementById('brinell-btn-run').disabled = false;
    document.getElementById('brinell-load-readout').textContent = '0 kgf';
    setBrinellStatus('Probeta lista', 'bg-slate-400');

    const rec = brinellState.records[brinellState.selectedIdx];
    if (rec) updateBrinellCards(rec, false);
    drawBrinellScene();
  }

  function runBrinellSimulation() {
    const rec = brinellState.records[brinellState.selectedIdx];
    if (!rec) return;
    if (brinellState.animId) cancelAnimationFrame(brinellState.animId);

    const phys = calcBrinellPhysics(rec.dureza_hb, brinellState.loadTargetKgf);
    brinellState.phase = 'descend';
    brinellState.startTime = performance.now();
    brinellState.pistonProgress = 0;
    brinellState.indentFraction = 0;
    brinellState.loadKgf = 0;
    brinellState.hasImprint = false;
    brinellState.impactSoundPlayed = false;
    brinellState.releaseSoundPlayed = false;
    brinellState.telemetryPts = [{ h: 0, p: 0 }];

    document.getElementById('brinell-btn-run').disabled = true;
    setBrinellStatus('Descendiendo pistón hidráulico...', 'bg-blue-500 animate-pulse');
    Audio.playBrinellHydraulic(1.65);

    const T_DESCEND = 780;
    const T_INDENT = 720;
    const T_DWELL = 520;
    const T_RETRACT = 680;

    function step(now) {
      const dt = now - brinellState.startTime;

      if (dt < T_DESCEND) {
        const u = dt / T_DESCEND;
        const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        brinellState.phase = 'descend';
        brinellState.pistonProgress = ease;
        brinellState.indentFraction = 0;
        brinellState.loadKgf = 0;
      } else if (dt < T_DESCEND + T_INDENT) {
        if (!brinellState.impactSoundPlayed) {
          brinellState.impactSoundPlayed = true;
          Audio.playBrinellImpact(rec.dureza_hb, phys.P);
          setBrinellStatus(`Aplicando ${phys.P} kgf...`, 'bg-amber-500 animate-pulse');
        }
        const u = (dt - T_DESCEND) / T_INDENT;
        const ease = 1 - Math.pow(1 - u, 3);
        brinellState.phase = 'indent';
        brinellState.pistonProgress = 1;
        brinellState.indentFraction = ease;
        brinellState.loadKgf = phys.P * ease;
        brinellState.telemetryPts.push({ h: phys.h * ease, p: brinellState.loadKgf });
      } else if (dt < T_DESCEND + T_INDENT + T_DWELL) {
        brinellState.phase = 'dwell';
        brinellState.pistonProgress = 1;
        brinellState.indentFraction = 1;
        brinellState.loadKgf = phys.P;
        brinellState.hasImprint = true;
        setBrinellStatus(`Manteniendo carga (${phys.P} kgf)`, 'bg-amber-600');
      } else if (dt < T_DESCEND + T_INDENT + T_DWELL + T_RETRACT) {
        if (!brinellState.releaseSoundPlayed) {
          brinellState.releaseSoundPlayed = true;
          Audio.playBrinellRelease();
        }
        const u = (dt - T_DESCEND - T_INDENT - T_DWELL) / T_RETRACT;
        const ease = 1 - Math.pow(1 - u, 2);
        brinellState.phase = 'retract';
        brinellState.hasImprint = true;
        brinellState.loadKgf = Math.max(0, phys.P * (1 - u * 2.2));
        brinellState.indentFraction = Math.max(0, 1 - ease * 1.4);
        brinellState.pistonProgress = 1 - ease;
        setBrinellStatus('Retirando indentador...', 'bg-blue-500');
      } else {
        brinellState.phase = 'done';
        brinellState.pistonProgress = 0;
        brinellState.indentFraction = 0;
        brinellState.loadKgf = 0;
        brinellState.hasImprint = true;
        brinellState.animId = null;

        document.getElementById('brinell-btn-run').disabled = false;
        document.getElementById('brinell-load-readout').textContent = '0 kgf (Finalizado)';
        setBrinellStatus('Huella medida en microscopio', 'bg-emerald-500');
        updateBrinellCards(rec, true);

        App.state.brinellHistory.unshift({
          grado: rec.grado,
          condicion: rec.condicion,
          load: phys.P,
          hb: phys.hb.toFixed(0),
          d: phys.d.toFixed(3),
          ratio: phys.ratio.toFixed(3),
        });
        App.state.brinellHistory = App.state.brinellHistory.slice(0, 6);
        renderBrinellHistory();
        drawBrinellScene();
        return;
      }

      document.getElementById('brinell-load-readout').textContent = `${Math.round(brinellState.loadKgf)} kgf`;
      drawBrinellScene();
      brinellState.animId = requestAnimationFrame(step);
    }

    brinellState.animId = requestAnimationFrame(step);
  }

  function loadSteelInBrinell(recordId) {
    if (!brinellState.records.length) {
      App.ensureTabRendered('tab8');
    }
    const idx = brinellState.records.findIndex(r => r._id === Number(recordId));
    if (idx >= 0) {
      brinellState.selectedIdx = idx;
      const sel = document.getElementById('brinell-select');
      if (sel) sel.value = String(idx);
      resetBrinell();
    }
  }

  function renderTab8() {
    const DATA = App.state.data;
    Audio.bindSoundTogglesOnce();
    const sel = document.getElementById('brinell-select');

    if (!sel.dataset.bound) {
      sel.dataset.bound = '1';
      brinellState.records = DATA.registros.filter(r => r.dureza_hb !== null && r.dureza_hb !== undefined);

      sel.innerHTML = brinellState.records.map((r, i) =>
        `<option value="${i}">SAE ${App.escapeHtml(r.grado)} — ${App.escapeHtml(r.condicion)} (${Number(r.dureza_hb).toFixed(0)} HB · ${r.c_pct}% C)</option>`
      ).join('');

      const defIdx = brinellState.records.findIndex(r => r.grado === '1045' && r.condicion.includes('Hot rolled'));
      brinellState.selectedIdx = defIdx >= 0 ? defIdx : 0;
      sel.value = String(brinellState.selectedIdx);

      const sortedByHb = [...brinellState.records.map((r, i) => ({ r, i }))].sort((a, b) => a.r.dureza_hb - b.r.dureza_hb);
      const soft = sortedByHb[0];
      const hard = sortedByHb[sortedByHb.length - 1];
      const mid = { r: brinellState.records[brinellState.selectedIdx], i: brinellState.selectedIdx };
      const presets = [
        { label: `Blando: SAE ${soft.r.grado} (${soft.r.dureza_hb} HB)`, idx: soft.i },
        { label: `Medio: SAE ${mid.r.grado} (${mid.r.dureza_hb} HB)`, idx: mid.i },
        { label: `Muy duro: SAE ${hard.r.grado} (${hard.r.dureza_hb} HB)`, idx: hard.i },
      ];
      document.getElementById('brinell-presets').innerHTML = presets.map(p => `
        <button type="button" data-b-idx="${p.idx}" class="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-[#1E3A8A] border border-slate-200 text-[11px] font-medium text-slate-700 transition">
          ${App.escapeHtml(p.label)}
        </button>
      `).join('');

      document.getElementById('brinell-presets').addEventListener('click', (e) => {
        const b = e.target.closest('[data-b-idx]');
        if (!b) return;
        brinellState.selectedIdx = Number(b.dataset.bIdx);
        sel.value = String(brinellState.selectedIdx);
        resetBrinell();
      });

      sel.addEventListener('change', () => {
        brinellState.selectedIdx = Number(sel.value);
        resetBrinell();
      });

      document.getElementById('brinell-load-select').addEventListener('change', (e) => {
        brinellState.loadTargetKgf = Number(e.target.value);
        resetBrinell();
      });

      document.getElementById('brinell-scope-dark-toggle').addEventListener('click', (e) => {
        brinellState.darkFieldScope = !brinellState.darkFieldScope;
        e.currentTarget.textContent = brinellState.darkFieldScope ? 'Campo Oscuro' : 'Campo Claro';
        drawBrinellMicroscopeCanvas();
      });

      document.getElementById('brinell-btn-run').addEventListener('click', runBrinellSimulation);
      document.getElementById('brinell-btn-reset').addEventListener('click', resetBrinell);
    }

    renderBrinellHistory();
    resetBrinell();
  }

  App.registerModule('renderTab8', renderTab8);
  App.registerModule('loadSteelInBrinell', loadSteelInBrinell);
  App.registerModule('drawBrinellScene', drawBrinellScene);
})();
