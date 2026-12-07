# Pruebas de Planet Me

Abren la app en un Chromium sin cabeza (Playwright) con datos de ejemplo y comprueban lo que hace cada pantalla.

```
pip install playwright
playwright install chromium
python3 tests/run_all.py
```

Cada archivo `t*.py` es una suite. Tras cada cambio, ejecuta `run_all.py`: si algo sale como `FALLA`, te dice qué comprobación falló. `tests/site/` se genera solo (no lo subas).
