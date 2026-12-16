"""Valida el dataset procesado y sincroniza el respaldo offline para ejecución local.

En producción (GitHub Pages o cualquier servidor HTTP), ``index.html`` carga
``datos_procesados.json`` mediante ``fetch``. Para garantizar que la aplicación
también abra sin errores al ejecutar ``index.html`` directamente con ``file://``,
este script valida la integridad de los 190 registros y genera ``js/datos_fallback.js``.

Autor: Erick Basurto Valdivieso
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "datos_procesados.json"
FALLBACK_PATH = ROOT / "js" / "datos_fallback.js"
INDEX_PATH = ROOT / "index.html"

CLAVES_OBLIGATORIAS = (
    "autores",
    "resumen_dataset",
    "anomalias",
    "correlaciones",
    "anova",
    "recocido_vs_normalizado",
    "metodologia",
    "registros",
)


def validar_dataset(data: dict) -> None:
    """Comprueba estructura mínima e integridad de los 190 registros."""
    for clave in CLAVES_OBLIGATORIAS:
        if clave not in data:
            raise ValueError(f"Falta la clave obligatoria '{clave}' en datos_procesados.json")

    registros = data["registros"]
    if len(registros) != 190:
        raise ValueError(f"Se esperaban 190 registros, se encontraron {len(registros)}")


def generar_fallback() -> None:
    """Valida ``datos_procesados.json`` y escribe ``js/datos_fallback.js``."""
    raw = DATA_PATH.read_text(encoding="utf-8")
    data = json.loads(raw)
    validar_dataset(data)

    FALLBACK_PATH.parent.mkdir(parents=True, exist_ok=True)
    header = (
        "// Respaldo automático generado desde datos_procesados.json para apertura local (file://).\n"
        "// En servidores HTTP/HTTPS (como GitHub Pages), index.html lee datos_procesados.json via fetch.\n"
    )
    FALLBACK_PATH.write_text(f"{header}window.STEELATLAS_DATA = {raw.strip()};\n", encoding="utf-8")

    if not INDEX_PATH.exists():
        raise FileNotFoundError("No se encontró index.html en la raíz del proyecto.")

    grados = len({r["grado"] for r in data["registros"]})
    print(f"Listo: '{FALLBACK_PATH.name}' sincronizado ({len(data['registros'])} registros, {grados} grados).")


if __name__ == "__main__":
    generar_fallback()
