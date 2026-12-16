# SteelAtlas — Explorador Metalúrgico, Selector y Laboratorio Virtual de Aceros SAE

**SteelAtlas** es una plataforma web interactiva pensada para ingenieros, estudiantes de ciencia de materiales y diseñadores mecánicos que quieren ir más allá de las tablas estáticas de propiedades. A partir de una base de datos auditada con **190 registros reales de aceros SAE/AISI** (85 grados químicos distintos), reúne en un solo lugar análisis estadístico reproducible, selección multicriterio, estimación de tratamientos térmicos, fichas técnicas exportables y dos laboratorios virtuales con física e instrumentación en tiempo real.

🔗 **Explora la aplicación en vivo (GitHub Pages):** [https://erickbasurto.github.io/SteelAtlas-SAE/](https://erickbasurto.github.io/SteelAtlas-SAE/)

---

## ¿Qué puedes hacer dentro de SteelAtlas?

La interfaz está organizada en **9 módulos interactivos** con soporte completo para **modo claro y modo oscuro**, paleta de búsqueda rápida (`Ctrl + K` / `⌘ + K`) y enlace directo entre el catálogo y los simuladores:

### 1. Análisis Estadístico y Exploración de Datos (Pestañas 01 a 04)
- **01 · Auditoría y Catálogo Completo:** Presenta la radiografía de los 190 registros limpios, la bitácora transparente de anomalías corregidas del CSV original (como el `15.0% C` erróneo en SAE 12L14 o errores de OCR en unidades) y una tabla filtrable y ordenable desde la cual puedes abrir la ficha técnica o enviar cualquier acero directo a ensayo.
- **02 · Efecto del % de Carbono:** Muestra regresiones lineales de Pearson ($r$, $R^2$ y valor $p$) para `UTS`, `YS`, `Dureza HB` y `Elongación`. Por defecto aísla los aceros al carbono simple **`10xx` ($n = 87$, $R^2 = 0.8718$ en UTS)** ocultando los aleados al inicio para dejar ver claramente la tendencia lineal de la perlita/cementita, y permite activar con un clic el contraste con todos los aceros ($n = 190$).
- **03 · Procesamiento Termomecánico:** Compara mediante diagramas de caja las 8 rutas de fabricación (`Hot rolled`, `Cold drawn`, `Normalized`, `Annealed`, `Q&T`, entre otras), incluye esquemas microestructurales y aísla el efecto real de la velocidad de enfriamiento comparando de forma pareada los 20 grados SAE comunes entre recocido y normalizado.
- **04 · Análisis Estadístico (ANOVA y Kruskal–Wallis):** Verifica formalmente normalidad (Shapiro–Wilk) y homogeneidad de varianzas (Levene) con un semáforo claro, contrastando las pruebas paramétricas y no paramétricas.

### 2. Ingeniería Aplicada y Selección de Materiales (Pestañas 05 a 07)
- **05 · Selector SAE e Índice de Tenacidad ($I_T$):** Permite filtrar por límite elástico mínimo ($YS$), elongación mínima, familia o condición, o cargar al instante **perfiles por aplicación industrial** (*Ejes y transmisiones*, *Engranajes*, *Resortes*, *Mecanizado CNC*, *Estructuras soldables*, *Máxima tenacidad*). Cada candidato incluye su resistencia específica ($YS/\rho$), equivalente de carbono ($CE_{IIW}$) y **botones puente directos** para probarlo al instante en Brinell, Charpy, Temple o Comparador.
- **06 · Comparador Multi-Acero con Gráfico de Radar:** Fija 2 o 3 aceros al mismo tiempo (precargado con `SAE 1018`, `SAE 1045` y `SAE 4140 Q&T`) para contrastar **UTS, YS, Dureza HB, Elongación, Tenacidad $I_T$ y Maquinabilidad estimada** en un gráfico radial interactivo junto con una tabla de diferencias absolutas y porcentuales.
- **07 · Estimador de Temple y Revenido:** Calcula temperaturas críticas estimadas ($Ac_1$, $Ac_3$/$A_{cm}$, austenización y $M_s$) mediante ecuaciones de Andrews, evalúa la templabilidad para recomendar el medio de temple adecuado (agua/salmuera, aceite o cementación en bajo carbono) y traza la curva interactiva de revenido de **200 °C a 650 °C** mostrando la caída de dureza frente a la ganancia de tenacidad y la ventana crítica de fragilidad TME (300–350 °C), acompañada de un visor Canvas de microestructura dinámica.

### 3. Laboratorios Virtuales de Nivel Industrial (Pestañas 08 y 09)
- **08 · Ensayo Virtual de Dureza Brinell (ASTM E10):** Prensa hidráulica animada en HTML5 Canvas con esfera de carburo de tungsteno ($D = 10\text{ mm}$), carga seleccionable (`3000`, `1500` o `500 kgf`), contornos de esfuerzo subsuperficial, curva telemetría $P\text{–}h$ en vivo y un microscopio óptico con retícula milimétrica y modo **Campo Claro / Campo Oscuro** para medir el diámetro real $d$ de la huella y su equivalente aproximado en HRC.
- **09 · Péndulo de Impacto Charpy (ASTM E23 · 300 J):** Torre pendular liberada desde $140°$ con control de **temperatura de ensayo (`-60 °C` a `+80 °C`)** para explorar la transición dúctil–frágil ($DBTT$). Incluye un **Macro-Inspector de Superficie de Fractura** que distingue facetas cristalinas brillantes de clivaje frente a desgarro fibroso y expansión lateral, además de audio procedural sintetizado en tiempo real con **Web Audio API** (sin archivos externos).

### Extras de Productividad
- **Ficha Técnica Exportable (Datasheet):** Genera una hoja técnica completa de cualquier acero seleccionado con propiedades en MPa/ksi, química nominal, soldabilidad $CE_{IIW}$, micrografía estimada y aplicaciones típicas, lista para **imprimir/guardar en PDF**, descargar en **HTML autónomo** o exportar en **JSON**.
- **Paleta de Comandos (`Ctrl + K` / `⌘ + K`):** Salta a cualquier módulo o busca entre los 190 registros al instante desde el teclado.

---

## Flujo de Datos y Estructura del Repositorio

El proyecto mantiene separados el procesamiento estadístico reproducible en Python y la interfaz web modular para garantizar precisión matemática y cero dependencias pesadas de compilación:

1. **`analizar_aceros.py`**: Lee el archivo original `Steel- Property and Composition (Carbon Steel).csv`, aplica las correcciones documentadas, calcula las correlaciones, ANOVA, Kruskal–Wallis e Índice de Tenacidad ($I_T$) y genera `datos_procesados.json` con los 190 registros limpios.
2. **`armar_web.py`**: Valida la integridad de `datos_procesados.json` y sincroniza `js/datos_fallback.js` para que la aplicación también funcione al abrir `index.html` directamente de forma local (`file://`), mientras que en GitHub Pages carga `datos_procesados.json` vía `fetch`.

```text
SteelAtlas-SAE/
├── index.html                    # Punto de entrada principal (GitHub Pages y uso local)
├── datos_procesados.json         # 190 registros auditados y resultados estadísticos
├── analizar_aceros.py            # Auditoría, limpieza y análisis estadístico en Python
├── armar_web.py                  # Validador de integridad y sincronizador de respaldo local
├── Steel- Property and Composition (Carbon Steel).csv  # Dataset crudo de origen
├── css/
│   └── styles.css                # Sistema visual industrial (modos claro/oscuro e impresión)
└── js/
    ├── datos_fallback.js         # Respaldo offline sincronizado desde datos_procesados.json
    ├── metallurgy.js             # Motor metalúrgico (Andrews, IIW CE, E140, DBTT y micrografías)
    ├── state.js                  # Estado compartido, tema y puentes directos entre módulos
    ├── charts-analysis.js        # Módulos 01–04 (auditoría, %C, procesamiento y ANOVA)
    ├── selector-comparator.js    # Módulos 05–06 (selector por aplicación y radar multi-acero)
    ├── heat-treatment.js         # Módulo 07 (estimador de temple, revenido y microestructura)
    ├── datasheet-palette.js      # Ficha técnica exportable y paleta rápida Ctrl+K
    ├── labs-audio.js             # Síntesis procedural de sonido con Web Audio API
    ├── lab-brinell.js            # Módulo 08 (laboratorio virtual Brinell)
    ├── lab-charpy.js             # Módulo 09 (laboratorio virtual Charpy + inspector de fractura)
    └── app.js                    # Orquestador principal de carga y ciclo de vida
```

---

## Créditos y Autoría

- **Autor y creador del proyecto:** **Erick Basurto Valdivieso**
- **Recurso de desarrollo e ingeniería asistida:** **Google Antigravity (v2.10.0) impulsado por Gemini 4 Neon**
