"""Ejecuta todas las pruebas de Planet Me. Uso:  python3 tests/run_all.py   (necesita: pip install playwright && playwright install chromium)"""
import os, shutil, subprocess, sys, glob
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); SITE = os.path.join(HERE, "site")
shutil.rmtree(SITE, ignore_errors=True)
shutil.copytree(ROOT, SITE, ignore=shutil.ignore_patterns("tests", ".git", "node_modules", "*.md"))
shutil.copy(os.path.join(HERE, "firebase-config.null.js"), os.path.join(SITE, "firebase-config.null.js"))
fails = []
for p in sorted(glob.glob(os.path.join(HERE, "t*.py"))):
    if os.path.basename(p) in ("run_all.py", "server.py"): continue
    out = subprocess.run([sys.executable, p], capture_output=True, text=True, timeout=300).stdout
    good = "TODO OK" in out and "FALLO" not in out
    print(("OK    " if good else "FALLA ") + os.path.basename(p))
    if not good: fails.append(p); print("\n".join(l for l in out.splitlines() if "FALLO" in l))
sys.exit(1 if fails else 0)
