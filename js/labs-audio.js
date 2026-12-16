/* ==========================================================================
   SteelAtlas v2.0 — Sintetizador Procedural de Laboratorio (Web Audio API)
   Audio físico calibrado en tiempo real sin archivos externos
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

window.LabAudio = (() => {
  'use strict';

  const App = window.SteelApp;
  let ctx = null;

  function getCtx() {
    if (!App.state.soundEnabled) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function createNoiseBuffer(audioCtx, durationSec) {
    const len = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Zumbido hidráulico + flujo de aceite presurizado
  function playBrinellHydraulic(durationSec = 1.65) {
    const c = getCtx();
    if (!c) return;
    try {
      const now = c.currentTime;
      const osc = c.createOscillator();
      const sub = c.createOscillator();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.linearRampToValueAtTime(92, now + durationSec * 0.65);
      osc.frequency.linearRampToValueAtTime(60, now + durationSec);

      sub.type = 'triangle';
      sub.frequency.setValueAtTime(32, now);
      sub.frequency.linearRampToValueAtTime(46, now + durationSec * 0.65);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.16);
      gain.gain.setValueAtTime(0.05, now + durationSec * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);

      osc.start(now);
      sub.start(now);
      osc.stop(now + durationSec + 0.04);
      sub.stop(now + durationSec + 0.04);

      // Siseo suave de válvula hidráulica
      const nSrc = c.createBufferSource();
      nSrc.buffer = createNoiseBuffer(c, durationSec);
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150, now);
      bp.Q.setValueAtTime(1.4, now);
      const nGain = c.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.02, now + 0.25);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(c.destination);
      nSrc.start(now);
      nSrc.stop(now + durationSec + 0.04);
    } catch (_) {}
  }

  // Contacto metálico calibrado por dureza HB (acero más duro = frecuencia fundamental más aguda)
  function playBrinellImpact(hb, loadKgf = 3000) {
    const c = getCtx();
    if (!c) return;
    try {
      const now = c.currentTime;
      const t = Math.max(0, Math.min(1, (hb - 86) / (375 - 86)));
      const f0 = 215 + t * (820 - 215);
      const loadGainScale = 0.7 + 0.3 * (loadKgf / 3000);

      const osc1 = c.createOscillator();
      const osc2 = c.createOscillator();
      const osc3 = c.createOscillator();
      const gain1 = c.createGain();
      const gain2 = c.createGain();
      const gain3 = c.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(f0, now);
      osc1.frequency.exponentialRampToValueAtTime(f0 * 0.96, now + 0.26);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(f0 * 2.41, now);

      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(f0 * 3.92, now);

      gain1.gain.setValueAtTime(0.001, now);
      gain1.gain.linearRampToValueAtTime(0.2 * loadGainScale, now + 0.004);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);

      gain2.gain.setValueAtTime(0.001, now);
      gain2.gain.linearRampToValueAtTime(0.075 * loadGainScale, now + 0.003);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      gain3.gain.setValueAtTime(0.001, now);
      gain3.gain.linearRampToValueAtTime(0.035 * loadGainScale, now + 0.002);
      gain3.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

      osc1.connect(gain1); osc2.connect(gain2); osc3.connect(gain3);
      gain1.connect(c.destination); gain2.connect(c.destination); gain3.connect(c.destination);

      osc1.start(now); osc2.start(now); osc3.start(now);
      osc1.stop(now + 0.32); osc2.stop(now + 0.18); osc3.stop(now + 0.11);
    } catch (_) {}
  }

  function playBrinellRelease() {
    const c = getCtx();
    if (!c) return;
    try {
      const now = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = createNoiseBuffer(c, 0.28);
      const hp = c.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1600, now);
      hp.frequency.exponentialRampToValueAtTime(520, now + 0.26);
      const g = c.createGain();
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      src.connect(hp);
      hp.connect(g);
      g.connect(c.destination);
      src.start(now);
      src.stop(now + 0.28);
    } catch (_) {}
  }

  function playCharpyLatch() {
    const c = getCtx();
    if (!c) return;
    try {
      const now = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(840, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.04);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch (_) {}
  }

  function playCharpyWhoosh(durationSec = 0.65) {
    const c = getCtx();
    if (!c) return;
    try {
      const now = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = createNoiseBuffer(c, durationSec);
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.6, now);
      filter.frequency.setValueAtTime(200, now);
      filter.frequency.exponentialRampToValueAtTime(780, now + durationSec * 0.85);
      filter.frequency.exponentialRampToValueAtTime(340, now + durationSec);

      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + durationSec * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(now);
      src.stop(now + durationSec + 0.03);
    } catch (_) {}
  }

  function playCharpyImpact(regime = 'ductile') {
    const c = getCtx();
    if (!c) return;
    try {
      const now = c.currentTime;
      if (regime === 'brittle') {
        // Estallido seco de clivaje cristalino + micro-rebotes de mitades
        const src = c.createBufferSource();
        src.buffer = createNoiseBuffer(c, 0.14);
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2700, now);
        bp.Q.setValueAtTime(1.1, now);
        const nGain = c.createGain();
        nGain.gain.setValueAtTime(0.32, now);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        src.connect(bp); bp.connect(nGain); nGain.connect(c.destination);
        src.start(now); src.stop(now + 0.12);

        const osc = c.createOscillator();
        const oGain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1920, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.065);
        oGain.gain.setValueAtTime(0.24, now);
        oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        osc.connect(oGain); oGain.connect(c.destination);
        osc.start(now); osc.stop(now + 0.095);

        [0.025, 0.24, 0.36].forEach((offset, i) => {
          const o2 = c.createOscillator();
          const g2 = c.createGain();
          o2.type = 'sine';
          o2.frequency.setValueAtTime(2400 - i * 420, now + offset);
          g2.gain.setValueAtTime(0.09 / (i + 1), now + offset);
          g2.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.055);
          o2.connect(g2); g2.connect(c.destination);
          o2.start(now + offset); o2.stop(now + offset + 0.065);
        });
      } else if (regime === 'mixed') {
        // Impacto intermedio con chasquido breve + cuerpo grave
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.16);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(gain); gain.connect(c.destination);
        osc.start(now); osc.stop(now + 0.2);

        const src = c.createBufferSource();
        src.buffer = createNoiseBuffer(c, 0.1);
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1400, now);
        const ng = c.createGain();
        ng.gain.setValueAtTime(0.18, now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        src.connect(bp); bp.connect(ng); ng.connect(c.destination);
        src.start(now); src.stop(now + 0.1);
      } else {
        // Golpe sordo amortiguado por deformación plástica dúctil
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(112, now);
        osc.frequency.exponentialRampToValueAtTime(54, now + 0.25);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.34, now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.29);
        osc.connect(gain); gain.connect(c.destination);
        osc.start(now); osc.stop(now + 0.31);

        const src = c.createBufferSource();
        src.buffer = createNoiseBuffer(c, 0.17);
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(340, now);
        const nGain = c.createGain();
        nGain.gain.setValueAtTime(0.18, now);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        src.connect(lp); lp.connect(nGain); nGain.connect(c.destination);
        src.start(now); src.stop(now + 0.17);
      }
    } catch (_) {}
  }

  function syncSoundToggleButtons() {
    document.querySelectorAll('.btn-lab-sound-toggle').forEach(btn => {
      const icon = btn.querySelector('.js-sound-icon');
      const label = btn.querySelector('.js-sound-label');
      if (App.state.soundEnabled) {
        if (icon) icon.textContent = '🔊';
        if (label) label.textContent = 'Sonido: Activado';
        btn.className = 'btn-lab-sound-toggle inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-amber-50 text-[#B45309] border border-amber-200 hover:bg-amber-100 transition ml-auto';
      } else {
        if (icon) icon.textContent = '🔇';
        if (label) label.textContent = 'Sonido: Silenciado';
        btn.className = 'btn-lab-sound-toggle inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 text-slate-500 border border-slate-300 hover:bg-slate-200 transition ml-auto';
      }
    });
  }

  function bindSoundTogglesOnce() {
    document.querySelectorAll('.btn-lab-sound-toggle').forEach(btn => {
      if (btn.dataset.boundSound) return;
      btn.dataset.boundSound = '1';
      btn.addEventListener('click', () => {
        App.state.soundEnabled = !App.state.soundEnabled;
        syncSoundToggleButtons();
      });
    });
    syncSoundToggleButtons();
  }

  return {
    playBrinellHydraulic,
    playBrinellImpact,
    playBrinellRelease,
    playCharpyLatch,
    playCharpyWhoosh,
    playCharpyImpact,
    bindSoundTogglesOnce,
  };
})();
