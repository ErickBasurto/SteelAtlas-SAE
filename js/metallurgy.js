/* ==========================================================================
   SteelAtlas v2.0 — Motor Metalúrgico y Físico Computacional
   Ecuaciones empíricas: Andrews (1965), IIW CE, ASTM E10, ASTM E140, ASTM E23
   Autor: Erick Basurto Valdivieso
   ========================================================================== */

window.Metallurgy = (() => {
  'use strict';

  const STEEL_DENSITY = 7.85; // g/cm^3 (kg/dm^3)

  // Composición nominal promedio (% en peso) según normas SAE J403 / J404
  // para elementos adicionales no desglosados en el resumen JSON.
  const ALLOY_NOMINAL = {
    '1340': { si: 0.25, cr: 0.0, ni: 0.0, mo: 0.0, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '3140': { si: 0.25, cr: 0.65, ni: 1.25, mo: 0.0, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '4130': { si: 0.25, cr: 0.95, ni: 0.0, mo: 0.20, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '4140': { si: 0.25, cr: 0.95, ni: 0.0, mo: 0.20, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '4150': { si: 0.25, cr: 0.95, ni: 0.0, mo: 0.20, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '4320': { si: 0.25, cr: 0.50, ni: 1.80, mo: 0.25, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '4340': { si: 0.25, cr: 0.80, ni: 1.83, mo: 0.25, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '4419': { si: 0.25, cr: 0.0, ni: 0.0, mo: 0.52, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '4620': { si: 0.25, cr: 0.0, ni: 1.83, mo: 0.25, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '4820': { si: 0.25, cr: 0.0, ni: 3.50, mo: 0.25, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '5140': { si: 0.25, cr: 0.80, ni: 0.0, mo: 0.0, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '5150': { si: 0.25, cr: 0.80, ni: 0.0, mo: 0.0, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '5160': { si: 0.25, cr: 0.80, ni: 0.0, mo: 0.0, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '6150': { si: 0.25, cr: 0.95, ni: 0.0, mo: 0.0, v: 0.18, s: 0.02, p: 0.02, pb: 0 },
    '8620': { si: 0.25, cr: 0.50, ni: 0.55, mo: 0.20, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '8630': { si: 0.25, cr: 0.50, ni: 0.55, mo: 0.20, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '8650': { si: 0.25, cr: 0.50, ni: 0.55, mo: 0.20, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '8740': { si: 0.25, cr: 0.50, ni: 0.55, mo: 0.25, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '9255': { si: 2.00, cr: 0.0, ni: 0.0, mo: 0.0, v: 0.0, s: 0.02, p: 0.02, pb: 0 },
    '9310': { si: 0.25, cr: 1.20, ni: 3.25, mo: 0.12, v: 0.0, s: 0.015, p: 0.015, pb: 0 },
  };

  // Tabla ASTM E140 abreviada para conversión HRC <-> HBW (esfera WC 10/3000)
  const E140_TABLE = [
    [68, 767], [65, 739], [60, 654], [58, 615], [56, 577], [54, 543],
    [52, 512], [50, 481], [48, 455], [46, 432], [44, 409], [42, 390],
    [40, 371], [38, 353], [36, 336], [34, 319], [32, 301], [30, 286],
    [28, 271], [26, 258], [24, 247], [22, 237], [20, 226], [16, 208],
    [12, 192], [8, 179], [4, 166], [0, 152],
  ];

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function getNominalChemistry(rec) {
    const grade = String(rec.grado || '').trim();
    const c = Number(rec.c_pct) || 0.2;
    const mnMax = Number(rec.mn_max) || 0.6;
    const mnNom = Math.max(0.1, mnMax - 0.15);
    const nom = ALLOY_NOMINAL[grade];

    let si = nom ? nom.si : 0.2;
    const cr = nom ? nom.cr : 0;
    const ni = nom ? nom.ni : 0;
    const mo = nom ? nom.mo : 0;
    const v = nom ? nom.v : 0;
    let s = nom ? nom.s : 0.03;
    let p = nom ? nom.p : 0.025;
    let pb = 0;

    if (grade.startsWith('11')) {
      s = grade === '1119' || grade === '1144' ? 0.28 : 0.10;
      si = 0.15;
    } else if (grade.startsWith('12')) {
      s = grade === '1211' ? 0.12 : grade === '1212' ? 0.20 : 0.30;
      p = 0.08;
      si = 0.08;
      if (grade === '12L14') pb = 0.25;
    }

    const parts = [`C ${c.toFixed(3)}%`, `Mn ~${mnNom.toFixed(2)}%`];
    if (si >= 0.4) parts.push(`Si ${si.toFixed(2)}%`);
    if (cr > 0) parts.push(`Cr ${cr.toFixed(2)}%`);
    if (ni > 0) parts.push(`Ni ${ni.toFixed(2)}%`);
    if (mo > 0) parts.push(`Mo ${mo.toFixed(2)}%`);
    if (v > 0) parts.push(`V ${v.toFixed(2)}%`);
    if (s >= 0.08) parts.push(`S ${s.toFixed(2)}%`);
    if (pb > 0) parts.push(`Pb ${pb.toFixed(2)}%`);

    return {
      C: c,
      Mn: Number(mnNom.toFixed(2)),
      MnMax: mnMax,
      Si: si,
      Cr: cr,
      Ni: ni,
      Mo: mo,
      V: v,
      S: s,
      P: p,
      Pb: pb,
      isAlloy: Boolean(nom) && (cr > 0 || ni > 0 || mo > 0 || v > 0 || si > 0.5),
      isResulfurized: grade.startsWith('11') || grade.startsWith('12'),
      summary: parts.join(' · '),
    };
  }

  // Ecuaciones empíricas de Andrews (1965) en °C
  function calcCriticalTemps(rec) {
    const ch = getNominalChemistry(rec);
    const ac1 = 723 - 10.7 * ch.Mn - 16.9 * ch.Ni + 29.1 * ch.Si + 16.9 * ch.Cr + 290 * 0 + 6.38 * 0;
    const isHyper = ch.C >= 0.77;

    let ac3;
    let upperLabel = 'Ac₃';
    if (!isHyper) {
      ac3 = 910 - 203 * Math.sqrt(ch.C) - 15.2 * ch.Ni + 44.7 * ch.Si + 104 * ch.V + 31.5 * ch.Mo - 30 * ch.Mn - 11 * ch.Cr;
      ac3 = Math.max(ac1 + 25, ac3);
    } else {
      // Para aceros hipereutectoides la austenización de temple suele fijarse ~30–50 °C sobre Ac1 (temple incompleto de cementita globular)
      // y Acm crece rápidamente con %C.
      ac3 = 727 + (ch.C - 0.77) * 380;
      upperLabel = 'Acm';
    }

    const austenitize = isHyper ? Math.round(ac1 + 45) : Math.round(ac3 + 35);
    const ms = 539 - 423 * ch.C - 30.4 * ch.Mn - 17.7 * ch.Ni - 12.1 * ch.Cr - 7.5 * ch.Mo - 7.5 * ch.Si;

    return {
      ac1: Math.round(ac1),
      ac3: Math.round(ac3),
      upperLabel,
      austenitize,
      ms: Math.round(ms),
      isHypereutectoid: isHyper,
      isLowCarbon: ch.C < 0.25,
    };
  }

  // Equivalente de Carbono del Instituto Internacional de Soldadura (IIW)
  function calcCarbonEquivalent(rec) {
    const ch = getNominalChemistry(rec);
    const ce = ch.C + ch.Mn / 6 + (ch.Cr + ch.Mo + ch.V) / 5 + (ch.Ni) / 15;
    let label, tone, guidance;

    if (ch.isResulfurized) {
      label = 'No recomendado (Resulfurado)';
      tone = 'rose';
      guidance = 'Alto contenido de azufre (y Pb en 12L14) provoca fisuración en caliente durante la soldadura por fusión.';
    } else if (ce <= 0.35) {
      label = 'Excelente soldabilidad';
      tone = 'emerald';
      guidance = 'Soldable con procesos convencionales (SMAW, GMAW, TIG) sin precalentamiento en espesores estándar.';
    } else if (ce <= 0.45) {
      label = 'Buena / Precalentamiento ligero';
      tone = 'blue';
      guidance = 'Se recomienda precalentar entre 100–175 °C en secciones medianas y usar electrodos de bajo hidrógeno.';
    } else if (ce <= 0.55) {
      label = 'Moderada / Control térmico requerido';
      tone = 'amber';
      guidance = 'Requiere precalentamiento (150–250 °C) y control de aporte térmico para evitar martensita frágil en la ZAT.';
    } else {
      label = 'Difícil / Post-calentamiento obligatorio';
      tone = 'rose';
      guidance = 'Alta templabilidad en la Zona Afectada Térmicamente (ZAT). Exige precalentamiento (250–350 °C) y relevado de tensiones.';
    }

    return { ce: Number(ce.toFixed(3)), label, tone, guidance };
  }

  function calcHardenabilityAndQuench(rec) {
    const ch = getNominalChemistry(rec);
    // Índice simplificado de templabilidad tipo Grossmann
    const dFactor =
      (0.5 + 1.8 * ch.C) *
      (1 + 3.33 * ch.Mn) *
      (1 + 2.16 * ch.Cr) *
      (1 + 3.0 * ch.Mo) *
      (1 + 0.36 * ch.Ni) *
      (1 + 0.7 * ch.Si);

    if (ch.C < 0.25) {
      return {
        hardenabilityScore: Number(dFactor.toFixed(1)),
        requiresCarburizing: true,
        medium: 'Cementación + Aceite / Agua',
        severity: 'Baja templabilidad en núcleo',
        risk: 'Bajo riesgo de grietas; núcleo tenaz',
        note: `Con ${ch.C.toFixed(3)}% C la martensita directa apenas alcanza ~35–42 HRC. En industria, este grado se usa para cementado (carburizado) para endurecer la superficie manteniendo núcleo dúctil.`,
      };
    }

    if (dFactor >= 14) {
      return {
        hardenabilityScore: Number(dFactor.toFixed(1)),
        requiresCarburizing: false,
        medium: 'Aceite tranquilo o polímero suave',
        severity: 'H ≈ 0.35–0.50 (Moderada-baja)',
        risk: 'Bajo — los aleantes Cr/Mo/Ni evitan choque térmico severo',
        note: 'Su elevada templabilidad permite transformar austenita en martensita con enfriamiento suave en aceite, minimizando distorsiones y grietas de temple.',
      };
    }

    if (dFactor >= 6) {
      return {
        hardenabilityScore: Number(dFactor.toFixed(1)),
        requiresCarburizing: false,
        medium: 'Aceite agitado (60–80 °C)',
        severity: 'H ≈ 0.50–0.80 (Media)',
        risk: 'Moderado — evitar cambios bruscos de sección',
        note: 'Equilibrio óptimo entre velocidad de enfriamiento para esquivar la nariz perlítica y control dimensional durante el temple.',
      };
    }

    return {
      hardenabilityScore: Number(dFactor.toFixed(1)),
      requiresCarburizing: false,
      medium: 'Agua agitada o salmuera al 5–10%',
      severity: 'H ≈ 1.0–1.5 (Severa)',
      risk: 'Alto en piezas complejas o alto %C (>0.60%)',
      note: 'Acero al carbono con baja templabilidad: requiere extracción rápida de calor en agua/salmuera para superar la velocidad crítica de enfriamiento.',
    };
  }

  function hrcToHb(hrc) {
    const x = clamp(hrc, 0, 68);
    for (let i = 0; i < E140_TABLE.length - 1; i++) {
      const [h1, b1] = E140_TABLE[i];
      const [h2, b2] = E140_TABLE[i + 1];
      if (x <= h1 && x >= h2) {
        const t = (x - h2) / (h1 - h2);
        return Math.round(b2 + t * (b1 - b2));
      }
    }
    return 152;
  }

  function hbToHrc(hb) {
    const val = Number(hb) || 150;
    if (val < 152) {
      // Conversión aproximada de referencia en escala Rockwell B equivalente
      return null;
    }
    const clamped = clamp(val, 152, 767);
    for (let i = 0; i < E140_TABLE.length - 1; i++) {
      const [h1, b1] = E140_TABLE[i];
      const [h2, b2] = E140_TABLE[i + 1];
      if (clamped <= b1 && clamped >= b2) {
        const t = (clamped - b2) / (b1 - b2);
        return Number((h2 + t * (h1 - h2)).toFixed(1));
      }
    }
    return 65;
  }

  // Modelo fenomenológico calibrado contra los datos Q&T reales del catálogo (540 °C)
  function calcTemperingCurve(rec) {
    const ch = getNominalChemistry(rec);
    // Dureza máxima de martensita recién templada según %C (curva clásica Grange/Bain)
    const cEff = Math.min(ch.C, 0.85);
    const asQuenchedHrc = clamp(20 + 62 * (1 - Math.exp(-3.15 * cEff)) + (ch.Cr + ch.Mo) * 1.4, 24, 65.5);

    // Resistencia al ablandamiento por revenido gracias a carburos aleados (Cr, Mo, V, Si)
    const temperResistance = 1 + 0.14 * ch.Cr + 0.28 * ch.Mo + 0.35 * ch.V + 0.08 * Math.max(0, ch.Si - 0.3);

    function evalAtTemp(tempC) {
      const T = clamp(tempC, 200, 650);
      const u = (T - 150) / 500; // 0.1 a 1.0
      const dropFactor = (0.045 + 0.44 * Math.pow(u, 1.38)) / Math.pow(temperResistance, 0.35);
      const hrc = clamp(asQuenchedHrc * (1 - dropFactor), 12, 64);
      const hb = hrcToHb(hrc);
      const utsEst = Math.round(hb * 3.38);

      // Tenacidad Charpy (J): aumenta al revenir a alta T, pero cae en la ventana de fragilidad 300–350 °C (TME)
      const baseToughness = clamp(18 + 135 * Math.pow(u, 1.65) * (1 - 0.48 * Math.min(ch.C, 0.85)) + ch.Ni * 9, 8, 175);
      const tmeCenter = 325;
      const tmeWidth = 34;
      const tmeDip = 0.28 * Math.exp(-Math.pow((T - tmeCenter) / tmeWidth, 2));
      const charpyJ = Math.round(clamp(baseToughness * (1 - tmeDip), 6, 175));

      let stage = '';
      let micro = '';
      if (T < 260) {
        stage = 'Revenido bajo (Alivio de tensiones)';
        micro = 'Martensita tetragonal con precipitación de carburos épsilon (Fe₂.₄C). Máxima resistencia al desgaste.';
      } else if (T < 370) {
        stage = 'Zona crítica de fragilidad TME (300–350 °C)';
        micro = 'Descomposición de austenita retenida y películas continuas de cementita en bordes de listón. Evitar este rango si hay impacto.';
      } else if (T < 520) {
        stage = 'Revenido medio (Resortes y elementos elásticos)';
        micro = 'Martensita revenida con cementita fina esferoidizada; alto límite elástico y resistencia a la fatiga.';
      } else {
        stage = 'Revenido alto (Máquina / Estructural Q&T)';
        micro = 'Ferrita recuperada con carburos globulares dispersos (sorbita). Compromiso industrial óptimo entre tenacidad y resistencia.';
      }

      return { tempC: T, hrc: Number(hrc.toFixed(1)), hb, utsEst, charpyJ, stage, micro };
    }

    const temps = [];
    const hrcSeries = [];
    const hbSeries = [];
    const charpySeries = [];
    for (let t = 200; t <= 650; t += 10) {
      const pt = evalAtTemp(t);
      temps.push(t);
      hrcSeries.push(pt.hrc);
      hbSeries.push(pt.hb);
      charpySeries.push(pt.charpyJ);
    }

    return { asQuenchedHrc: Number(asQuenchedHrc.toFixed(1)), temps, hrcSeries, hbSeries, charpySeries, evalAtTemp };
  }

  // Maquinabilidad estimada (% relativa frente a AISI 1212 = 100%)
  function estimateMachinability(rec) {
    const ch = getNominalChemistry(rec);
    let score = 76 - (Number(rec.dureza_hb) - 120) * 0.18 - ch.C * 22;

    if (ch.Pb > 0) score += 88;
    else if (ch.isResulfurized) score += 28;

    const cond = String(rec.condicion || '').toLowerCase();
    if (cond.includes('estirado en frío') && !cond.includes('esferoidizado')) score += 6;
    if (cond.includes('recocido')) score += 7;
    if (cond.includes('esferoidizado')) score += 12;
    if (cond.includes('templado')) score -= 10;

    return Math.round(clamp(score, 32, 175));
  }

  function calcSpecificStrength(rec) {
    const ysSpec = Number(rec.ys) / STEEL_DENSITY;
    const utsSpec = Number(rec.uts) / STEEL_DENSITY;
    return {
      density: STEEL_DENSITY,
      ysSpec: Number(ysSpec.toFixed(1)),
      utsSpec: Number(utsSpec.toFixed(1)),
    };
  }

  // Modelo Charpy (300 J max, θ0 = 140°) sensible a temperatura de ensayo (DBTT)
  function calcCharpyAtTemp(rec, tempC = 20) {
    const ch = getNominalChemistry(rec);
    const it = Number(rec.indice_tenacidad) || 80;
    const elong = Number(rec.elongacion) || 12;
    const cond = String(rec.condicion || '').toLowerCase();

    // Estimación de temperatura de transición dúctil-frágil (DBTT en °C)
    let dbtt = -18 + (ch.C - 0.25) * 85 - ch.Ni * 18 - ch.Mn * 8;
    if (cond.includes('normalizado')) dbtt -= 16;
    if (cond.includes('templado')) dbtt -= 26;
    if (cond.includes('estirado en frío')) dbtt += 24;
    if (ch.isResulfurized) dbtt += 22;
    dbtt = Math.round(clamp(dbtt, -75, 45));

    // A 20 °C preservamos exactamente el criterio físico original del catálogo
    const baseBrittleAt20 = elong < 15 || it < 85;
    let basePct = (it / 235) * 100;
    if (baseBrittleAt20) basePct = clamp(basePct * 0.85, 14, 36);
    else basePct = clamp(basePct, 40, 90);

    // Modulación suave por temperatura respecto a T_ref = 20 °C mediante curva sigmoidea DBTT
    let energyPct = basePct;
    if (Math.abs(tempC - 20) > 0.5) {
      const sigAt20 = 1 / (1 + Math.exp(-(20 - dbtt) / 14));
      const sigAtT = 1 / (1 + Math.exp(-(tempC - dbtt) / 14));
      const upperShelf = clamp(Math.max(basePct, 52 + elong * 1.15), 42, 92);
      const lowerShelf = clamp(Math.min(basePct * 0.55, 16), 8, 22);
      const rawAtT = lowerShelf + (upperShelf - lowerShelf) * sigAtT;
      const rawAt20 = lowerShelf + (upperShelf - lowerShelf) * sigAt20;
      energyPct = clamp(basePct + (rawAtT - rawAt20), 8, 92);
    }

    const energyJ = Number(((energyPct / 100) * 300).toFixed(1));
    let regime = 'ductile';
    if (energyPct < 36.5) regime = 'brittle';
    else if (energyPct < 48) regime = 'mixed';

    const cos140 = Math.cos((140 * Math.PI) / 180);
    const h0 = 1 - cos140;
    const hF = h0 * (1 - energyPct / 100);
    const cosThetaF = clamp(1 - hF, -1, 1);
    const thetaFDeg = (Math.acos(cosThetaF) * 180) / Math.PI;

    const shearPct = regime === 'brittle'
      ? Math.round(clamp(energyPct * 0.65, 5, 28))
      : regime === 'mixed'
        ? Math.round(clamp(30 + (energyPct - 36) * 2.8, 30, 68))
        : Math.round(clamp(70 + (energyPct - 48) * 0.7, 70, 98));

    return {
      it,
      elong,
      tempC,
      dbttC: dbtt,
      energyPct: Number(energyPct.toFixed(1)),
      energyJ,
      thetaFDeg: Number(thetaFDeg.toFixed(1)),
      regime,
      isBrittle: regime === 'brittle',
      shearPct,
      cleavagePct: 100 - shearPct,
    };
  }

  function calcEquilibriumPhases(cPct) {
    const c = clamp(Number(cPct) || 0.2, 0.02, 1.1);
    if (c <= 0.77) {
      const pearlite = clamp((c / 0.77) * 100, 2, 100);
      return { ferritePct: Number((100 - pearlite).toFixed(1)), pearlitePct: Number(pearlite.toFixed(1)), cementiteNetPct: 0 };
    }
    const cementiteNet = clamp(((c - 0.77) / (6.67 - 0.77)) * 100, 0, 12);
    return { ferritePct: 0, pearlitePct: Number((100 - cementiteNet).toFixed(1)), cementiteNetPct: Number(cementiteNet.toFixed(1)) };
  }

  function getEngineeringApplications(rec) {
    const ch = getNominalChemistry(rec);
    const g = String(rec.grado);
    if (ch.isResulfurized) {
      return [
        'Tornillería de precisión y bujes en tornos automáticos CNC',
        'Racores hidráulicos, conectores y pernos roscados en serie',
        'Componentes no sometidos a soldadura ni cargas de choque severas',
      ];
    }
    if (g === '9255' || g === '5160' || g === '6150' || (ch.isAlloy && ch.C >= 0.48)) {
      return [
        'Resortes helicoidales, barras de torsión y ballestas de suspensión',
        'Ejes de transmisión de alta potencia y cigüeñales forjados',
        'Engranajes endurecidos superficialmente o por temple y revenido',
      ];
    }
    if (ch.isAlloy && ch.C <= 0.25) {
      return [
        'Engranajes cementados, coronas diferenciales y pasadores de pistón',
        'Ejes estriados que requieren superficie dura y núcleo tenaz',
        'Estructuras soldadas de alta exigencia (especialmente SAE 4130/8620)',
      ];
    }
    if (ch.isAlloy) {
      return [
        'Árboles de transmisión, bielas, pernos de alta resistencia (Grado 8)',
        'Portaherramientas, husillos y componentes aeroespaciales/automotrices',
        'Piezas estructurales críticas bajo fatiga e impacto (Q&T)',
      ];
    }
    if (ch.C < 0.25) {
      return [
        'Perfiles estructurales, lámina embutida, soportes y chasis soldados',
        'Ejes ligeros, pasadores y piezas destinadas a cementación',
        'Tornillería estándar y herrajes conformados en frío',
      ];
    }
    if (ch.C <= 0.55) {
      return [
        'Ejes mecánicos, flechas, engranes sin carga extrema y chavetas',
        'Cigüeñales, bielas forjadas y pernos de maquinaria industrial',
        'Piezas templables a la llama o por inducción superficial',
      ];
    }
    return [
      'Cuchillas industriales, matrices simples, alambres de alto esfuerzo y muelles',
      'Rieles, componentes resistentes a la abrasión y herramientas manuales',
      'Resortes planos y flejes tras tratamiento térmico de temple y revenido',
    ];
  }

  // Renderizador procedural de microestructura óptica sobre HTML5 Canvas
  function drawMicrostructureCanvas(canvas, rec, options = {}) {
    if (!canvas || !rec) return;
    const W = options.width || 440;
    const H = options.height || 230;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const mode = options.mode || 'catalog'; // 'catalog' | 'qt'
    const temperC = options.temperC || 540;
    const cond = String(rec.condicion || '').toLowerCase();
    const isDark = document.documentElement.classList.contains('dark');
    const phases = calcEquilibriumPhases(rec.c_pct);
    const pearliteRatio = phases.pearlitePct / 100;

    // Fondo base metálico pulido (atacado con Nital 2%)
    ctx.fillStyle = isDark ? '#CBD5E1' : '#F1F5F9';
    ctx.fillRect(0, 0, W, H);

    // PRNG determinista por grado para que cada acero mantenga su patrón estable
    let seed = String(rec.grado).split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17) + Math.round(rec.c_pct * 1000);
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const drawQTMartensite = (tTemp) => {
      const u = clamp((tTemp - 200) / 450, 0, 1);
      // Fondo ferrítico recuperado progresivamente más claro con mayor revenido
      ctx.fillStyle = `rgb(${210 + Math.round(u * 25)}, ${218 + Math.round(u * 20)}, ${228 + Math.round(u * 16)})`;
      ctx.fillRect(0, 0, W, H);

      // Paquetes de listones de martensita / carburos precipitados
      const lathCount = Math.round(280 - u * 110);
      for (let i = 0; i < lathCount; i++) {
        const x = rand() * W;
        const y = rand() * H;
        const len = 14 + rand() * (28 - u * 12);
        const angle = (Math.floor(rand() * 3) * Math.PI) / 3 + (rand() - 0.5) * 0.25;
        ctx.strokeStyle = i % 3 === 0 ? `rgba(30, 41, 59, ${0.58 - u * 0.25})` : `rgba(71, 85, 105, ${0.42 - u * 0.16})`;
        ctx.lineWidth = 1.1 + (1 - u) * 0.8;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(angle) * len * 0.5, y - Math.sin(angle) * len * 0.5);
        ctx.lineTo(x + Math.cos(angle) * len * 0.5, y + Math.sin(angle) * len * 0.5);
        ctx.stroke();
      }
      // Carburos esferoidizados crecen con la temperatura de revenido
      const carbideCount = Math.round(45 + u * 260);
      for (let i = 0; i < carbideCount; i++) {
        ctx.beginPath();
        ctx.arc(rand() * W, rand() * H, 0.9 + u * 1.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fill();
      }
    };

    if (mode === 'qt' || cond.includes('templado')) {
      drawQTMartensite(mode === 'qt' ? temperC : 540);
    } else if (cond.includes('esferoidizado')) {
      // Matriz ferrítica con cementita globular (esferoidita)
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < W; gx += 75) {
        for (let gy = 35; gy < H; gy += 65) {
          ctx.beginPath();
          ctx.arc(gx + (rand() - 0.5) * 18, gy + (rand() - 0.5) * 16, 36, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      const globs = Math.round(120 + pearliteRatio * 420);
      for (let i = 0; i < globs; i++) {
        ctx.beginPath();
        ctx.arc(rand() * W, rand() * H, 1.4 + rand() * 2.1, 0, Math.PI * 2);
        ctx.fillStyle = '#1E293B';
        ctx.fill();
      }
    } else if (cond.includes('estirado en frío') && !cond.includes('normalizado') && !cond.includes('recocido')) {
      // Granos fibrosos alargados en dirección horizontal
      const bands = 11;
      const bh = H / bands;
      for (let b = 0; b < bands; b++) {
        const y0 = b * bh;
        const isPearlite = rand() < pearliteRatio;
        ctx.fillStyle = isPearlite ? '#475569' : '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(0, y0);
        for (let x = 0; x <= W; x += 40) {
          ctx.lineTo(x, y0 + (rand() - 0.5) * 5);
        }
        ctx.lineTo(W, y0 + bh);
        ctx.lineTo(0, y0 + bh);
        ctx.closePath();
        ctx.fill();
        if (isPearlite) {
          ctx.strokeStyle = 'rgba(241, 245, 249, 0.35)';
          ctx.lineWidth = 0.9;
          for (let ly = y0 + 3; ly < y0 + bh - 2; ly += 3.5) {
            ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(W, ly); ctx.stroke();
          }
        }
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(0, y0, W, bh);
      }
    } else {
      // Granos poligonales (Hot Rolled, Normalized = grano fino, Annealed = grano grueso)
      const isFine = cond.includes('normalizado');
      const isCoarse = cond.includes('recocido');
      const cols = isFine ? 11 : isCoarse ? 6 : 8;
      const rows = isFine ? 6 : isCoarse ? 4 : 5;
      const cw = W / cols;
      const ch = H / rows;

      const pts = [];
      for (let r = 0; r <= rows; r++) {
        pts[r] = [];
        for (let c = 0; c <= cols; c++) {
          const jx = (c === 0 || c === cols) ? 0 : (rand() - 0.5) * cw * 0.45;
          const jy = (r === 0 || r === rows) ? 0 : (rand() - 0.5) * ch * 0.45;
          pts[r][c] = { x: c * cw + jx, y: r * ch + jy };
        }
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p1 = pts[r][c];
          const p2 = pts[r][c + 1];
          const p3 = pts[r + 1][c + 1];
          const p4 = pts[r + 1][c];
          const isPearlite = rand() < pearliteRatio;

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.lineTo(p4.x, p4.y);
          ctx.closePath();
          ctx.fillStyle = isPearlite ? '#CBD5E1' : '#FFFFFF';
          ctx.fill();

          if (isPearlite) {
            ctx.clip();
            const ang = (rand() - 0.5) * Math.PI;
            const cx = (p1.x + p3.x) / 2;
            const cy = (p1.y + p3.y) / 2;
            ctx.translate(cx, cy);
            ctx.rotate(ang);
            ctx.strokeStyle = isFine ? '#1E3A8A' : '#334155';
            ctx.lineWidth = isFine ? 1.1 : 1.7;
            const step = isFine ? 3.2 : isCoarse ? 5.8 : 4.4;
            for (let y = -cw; y <= cw; y += step) {
              ctx.beginPath();
              ctx.moveTo(-cw, y);
              ctx.lineTo(cw, y);
              ctx.stroke();
            }
          }
          ctx.restore();

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.lineTo(p4.x, p4.y);
          ctx.closePath();
          ctx.strokeStyle = phases.cementiteNetPct > 0 ? '#0F172A' : '#475569';
          ctx.lineWidth = phases.cementiteNetPct > 0 ? 2.1 : 1.15;
          ctx.stroke();
        }
      }
    }

    // Etiqueta de escala 50 µm y ataque Nital
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(W - 92, H - 26, 82, 18);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W - 84, H - 14);
    ctx.lineTo(W - 44, H - 14);
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('50 µm', W - 40, H - 11);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(10, 10, 146, 18);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.fillText(mode === 'qt' ? `Nital 2% · Revenido ${temperC}°C` : `Nital 2% · ${rec.c_pct}% C`, 16, 22);
  }

  return {
    STEEL_DENSITY,
    getNominalChemistry,
    calcCriticalTemps,
    calcCarbonEquivalent,
    calcHardenabilityAndQuench,
    calcTemperingCurve,
    hrcToHb,
    hbToHrc,
    estimateMachinability,
    calcSpecificStrength,
    calcCharpyAtTemp,
    calcEquilibriumPhases,
    getEngineeringApplications,
    drawMicrostructureCanvas,
  };
})();
